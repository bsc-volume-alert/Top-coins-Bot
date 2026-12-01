// LIVE WIRING (owner 30 Nov 2026 22:27 UK: "let's get it working and everything functional"). Joins the paper engine to the live
// controller WITHOUT changing how the paper engine decides anything. OFF unless the env file says LIVE=1.
//   BUY:  when the paper wallet's own buy of a coin is filled by a live book (HIT50-NOW) in a live mode (SLEEP) and it is not a
//         research buy → one real buy (controller.buy applies every limit and says why when it refuses).
//   SELL: every second, each real position looks at its paper wallet buy's WALLET ROW (policy "mode"): half sold at 2× → sell half;
//         the row sold (20% stop, rug guard, 24 h) → sell the rest. His hand-sell button on that paper buy → the same share for real.
//   The page shows real positions and orders; "pause buys" and "sell everything" are separate buttons.
import { LiveController } from "./controller.mjs";
import { COST } from "../book.mjs";
const live = (v) => v && (v.status === "open" || v.status === "scaling" || v.status === "selling");
import { SPL_TOKEN, TOKEN_2022 } from "../risk.mjs";
const TOKEN_PROGRAMS = [SPL_TOKEN, TOKEN_2022];
export function startLive({ engine, log = () => {}, dir, makeExecutor, limits = {}, clock, rpc = null, address = null } = {}) {
  const lc = new LiveController({ path: dir + "/live.db", executor: makeExecutor(), limits: { standby: true, ...limits }, clock, log });
  // WHICH PAPER BUY A REAL POSITION FOLLOWS — always read from the journal (ChatGPT final review 1 Dec, P0-01): the newest CONFIRMED buy of the
  // coin carries its paper buy's id as its signal, whenever and however it was confirmed (at once, later, or during recovery after a restart)
  const paperOf = (mint) => { const o = lc.db.prepare("SELECT signal FROM orders WHERE mint=? AND side='buy' AND state='confirmed' ORDER BY id DESC LIMIT 1").get(mint); const m = /paper (\d+)/.exec(o?.signal || ""); return m ? Number(m[1]) : null; };
  const link = { get: paperOf }; // (the page and the ledger ask link.get)
  const stats = { signals: 0, bought: 0, refused: {}, sold: 0, errors: 0, last: null };
  // THE REAL VALUE OF A POSITION (P0-12): the REAL tokens held × the current price per token, read from the paper buy's own position in the
  // same coin (an open row that has sold nothing: its value now ÷ its tokens). null when no such price is known (counted as worth 0 in the loss check).
  const priceOf = (mint) => { const e = engine.entries.get(paperOf(mint)); const x = (e?.versions || []).find((v) => (v.status === "open" || v.status === "selling" || v.status === "scaling") && !v.half && v.tok > 0 && v.lastX != null && !(v.got > 0)); return x ? (x.lastX * COST) / x.tok : null; };
  const valueOf = (mint) => { const inv = lc.inventory(mint), px = priceOf(mint); return inv && inv.tok > 0 && px != null ? inv.tok * px : null; };
  let ready = lc.reconcile().then((r) => { log(`[live] ON — wallet journal reconciled: ${r.ready ? "ready" : "WAITING on " + r.unresolved.join(", ")}`); return r; });
  const balOk = () => bal.t != null && !bal.err && Date.now() / 1000 - bal.t < 300; // P0-09: a balance older than 5 minutes, or a failed read, is no balance
  async function onFill(e) { if (e.research || !e.fill || !e.families?.length) return; await ready; stats.signals++;
    const book = e.families.find((f) => lc.L.books.includes(f)); if (!book) return;
    // P0-13: the real buy may not give much fewer tokens than the paper buy's price implies (15% at most): the price must not have run away
    const min_tok = e.fill?.tok > 0 && e.fill?.cost > 0 ? (e.fill.tok / e.fill.cost) * lc.L.stake_sol * 0.85 : e.fill?.tok > 0 ? (e.fill.tok / COST) * lc.L.stake_sol * 0.85 : null;
    const r = await lc.buy({ mint: e.mint, book, mode: engine.mode, research: !!e.research, valueOf, signal: `paper ${e.id}`, min_tok, ...(rpc && address ? { walletSol: balOk() ? bal.sol : null } : {}) }); /* signal: one real buy per paper buy, ever; walletSol: the reserve check (fails closed when the balance is stale) */
    if (r.ok) { stats.bought++; log(`[live] BUY ${e.mint.slice(0, 6)} ${book} (paper ${e.id}) confirmed`); }
    else { stats.refused[r.why] = (stats.refused[r.why] || 0) + 1; if (r.state) log(`[live] buy ${e.mint.slice(0, 6)} ${r.state}: ${r.why}`); }
    stats.last = { t: Date.now() / 1000, mint: e.mint, ok: r.ok, why: r.why ?? null }; }
  // HIS HAND SALES (P0-03): a sale that cannot go now (another order of the coin still open) is QUEUED in the journal and sent as soon as it can
  const queue = () => lc._meta("hand_queue") || [], setQueue = (q) => lc._meta("hand_queue", q.length ? q : null);
  async function onHand(id, frac) { const e = engine.entries.get(id); if (!e || paperOf(e.mint) !== id) return null; const r = await lc.sell({ mint: e.mint, frac, by: "hand" });
    if (!r.ok && /still open/.test(r.why || "")) { setQueue([...queue(), { mint: e.mint, frac, t: Date.now() / 1000 }]); log(`[live] HAND SALE ${Math.round(frac * 100)}% ${e.mint.slice(0, 6)} queued: another order of this coin is open`); return { ok: false, queued: true, why: "queued until the open order of this coin is resolved" }; }
    log(`[live] HAND SALE ${Math.round(frac * 100)}% ${e.mint.slice(0, 6)}: ${r.ok ? "confirmed" : r.state + " " + (r.why || "")}`); if (r.ok) stats.sold++; return r; }
  // FAILED AUTOMATIC SALES WAIT before the next try (P0-06): 5 s, 10 s, 20 s … up to 2 minutes; a success resets it
  const backoff = new Map(), due = (m) => (backoff.get(m)?.at ?? 0) <= Date.now() / 1000, failed = (m) => { const n = (backoff.get(m)?.n ?? 0) + 1; backoff.set(m, { n, at: Date.now() / 1000 + Math.min(120, 5 * 2 ** (n - 1)) }); };
  // THE HALF AT 2× IS SOLD ONCE PER POSITION (P0-02): its intent is the sale's own journal entry ("rule-half paper <id>"); any such sale not
  // failed/expired means the half has been dealt with — kept in the same journal as the inventory, so a timeout, a crash or a later re-buy of
  // the same coin (a new paper id) can never repeat or block it
  const halfDone = (mint, pid) => !!lc.db.prepare("SELECT id FROM orders WHERE mint=? AND side='sell' AND by=? AND state NOT IN ('failed','expired')").get(mint, `rule-half paper ${pid}`);
  let busy = false;
  async function tick() { if (busy) return; busy = true; try { await ready;
      await lc.step(); // open orders resolved (readiness restored when none is left); a sell-everything instruction carried on until flat
      const q = queue(); if (q.length) { const left = []; for (const h of q) { if (lc.open(h.mint) || !(lc.inventory(h.mint)?.tok > 0)) { if (lc.inventory(h.mint)?.tok > 0) left.push(h); continue; } const r = await lc.sell({ mint: h.mint, frac: h.frac, by: "hand" }); log(`[live] QUEUED HAND SALE ${Math.round(h.frac * 100)}% ${h.mint.slice(0, 6)}: ${r.ok ? "confirmed" : r.state + " " + (r.why || "")}`); if (!r.ok && !["unknown", "submitted", "planned"].includes(r.state)) left.push(h); } setQueue(left); }
      for (const p of lc.positions()) { if (lc.open(p.mint) || !due(p.mint)) continue; const pid = paperOf(p.mint), e = engine.entries.get(pid); if (!e) continue; const v = e.versions?.find((x) => x.policy === "mode");
        let frac = 0, by = null; if (!v || (!live(v) && v.status === "closed") || e.manual?.closed) { frac = 1; by = `rule-all paper ${pid}`; } else if (v.half && !halfDone(p.mint, pid)) { frac = 0.5; by = `rule-half paper ${pid}`; }
        if (!frac) continue; const r = await lc.sell({ mint: p.mint, frac, by });
        if (r.ok) { backoff.delete(p.mint); stats.sold++; log(`[live] SALE ${frac < 1 ? "half" : "all"} ${p.mint.slice(0, 6)} (${v?.reason || "rule"})`); } else if (!["unknown", "submitted", "planned"].includes(r.state)) { failed(p.mint); /* sent and not yet known is not a failure */ stats.errors++; log(`[live] sale ${p.mint.slice(0, 6)} ${r.state || "refused"}: ${r.why} — next try in ${Math.round(backoff.get(p.mint).at - Date.now() / 1000)} s`); } }
    } catch (x) { stats.errors++; log(`[live] tick error: ${String(x.message || x).slice(0, 160)}`); } finally { busy = false; } }
  // THE WALLET ITSELF (owner 30 Nov 2026 22:38 UK: no Solscan, no Termius): SOL balance and token accounts read from a public RPC every
  // 2 minutes and published with the rest — so every check can compare the journal with the real wallet. Read-only; no Helius.
  const bal = { sol: null, token_accounts: null, t: null, err: null }; const rpcUrl = rpc || null;
  const call = async (method, params) => { const r = await fetch(rpcUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(10000) }); const j = await r.json(); if (j.error) throw new Error(j.error.message); return j.result; };
  async function balance() { if (!rpcUrl || !address) return; try { const b = await call("getBalance", [address]); let n = 0;
      const held = {}; for (const prog of TOKEN_PROGRAMS) { const t = await call("getTokenAccountsByOwner", [address, { programId: prog }, { encoding: "jsonParsed" }]); for (const a of t?.value || []) { const i = a.account?.data?.parsed?.info, amt = Number(i?.tokenAmount?.amount || 0); if (amt > 0 && i?.mint) { held[i.mint] = (held[i.mint] || 0) + amt; n++; } } }
      bal.sol = b?.value != null ? b.value / 1e9 : null; bal.token_accounts = n; bal.t = Date.now() / 1000; bal.err = null;
      // THE WALLET AGAINST THE JOURNAL (ChatGPT review 30 Nov): every coin the journal holds (with no order open) must be in the wallet in that
      // amount, and the wallet must hold no coin the journal does not know. A difference pauses new buys and is shown; sales go on.
      const diff = []; for (const p of lc.positions()) if (!lc.open(p.mint) && (held[p.mint] || 0) !== p.tok) diff.push(`${p.mint.slice(0, 6)}: wallet ${held[p.mint] || 0}, journal ${p.tok}`);
      for (const m of Object.keys(held)) if (!lc.inventory(m)?.tok && !lc.open(m)) diff.push(`${m.slice(0, 6)}: in the wallet (${held[m]}), not in the journal`);
      bal.mismatch = diff.length ? diff : null; if (diff.length && !lc.paused) { lc.pauseBuys(true, "wallet differs from the journal"); log(`[live] WALLET DIFFERS FROM THE JOURNAL — new buys paused: ${diff.join("; ")}`); } } catch (x) { bal.err = String(x.message || x).slice(0, 100); } }
  if (rpcUrl && address) { balance(); const bt = setInterval(balance, 120000); bt.unref?.(); }
  const timer = setInterval(tick, 1000); timer.unref?.();
  const view = () => ({ on: true, started: lc.standby ? null : lc._meta("started") || { t: null }, ready: lc.ready, paused: lc._meta("paused"), limits: lc.L, positions: lc.positions().map((p) => ({ ...p, paper: link.get(p.mint) ?? null, value: valueOf(p.mint) })),
    hand_queue: queue(), balance_fresh: balOk(), orders: lc.db.prepare("SELECT id, mint, side, by, state, sig, t, done_t, sol_in, sol_out, fee_sol, why FROM orders ORDER BY id DESC LIMIT 20").all(), day_loss: +lc.dayLoss(valueOf).toFixed(4), stats, wallet: { address, ...bal }, result: result(), trades: trades() });
  /** the real result since live trading was first started: every confirmed order's SOL (back − in − fees), failed fees, and coins still held at their value now */
  /** THE LIVE LEDGER (owner 1 Dec 01:44 UK: "the moment we click live trading, everything becomes zero… whatever comes in the wallet"): one line
   *  per coin traded since live trading first started — SOL in, SOL back, fees, result (coins still held at their value now), each order's tx */
  function trades() { const st = lc._meta("first_start"); if (!st) return []; const by = new Map();
    for (const o of lc.db.prepare("SELECT * FROM orders WHERE t >= ? ORDER BY id").all(st.t)) { let r = by.get(o.mint); if (!r) by.set(o.mint, (r = { mint: o.mint, book: o.book, t: o.t, sol_in: 0, sol_out: 0, fees: 0, orders: [] }));
      if (o.state === "confirmed") { if (o.side === "buy") r.sol_in += o.sol_in || 0; else r.sol_out += o.sol_out || 0; } if (o.state === "confirmed" || o.state === "failed") r.fees += o.fee_sol || 0;
      r.orders.push({ side: o.side, by: o.by, state: o.state, sig: o.sig, t: o.t, sol: o.side === "buy" ? o.sol_in : o.sol_out, why: o.state === "failed" ? o.why : undefined }); }
    return [...by.values()].map((r) => { const inv = lc.inventory(r.mint), held = inv?.tok > 0, v = held ? valueOf(r.mint) : 0; const res = r.sol_out + (v ?? 0) - r.sol_in - r.fees;
      return { ...r, held, value: held ? v : null, result: +res.toFixed(6), pct: r.sol_in > 0 ? +((res / r.sol_in) * 100).toFixed(1) : null, paper: link.get(r.mint) ?? null }; }).sort((a, b) => b.t - a.t); }
  function result() { const st = lc._meta("first_start"); if (!st) return { sol: 0, trades: 0, since: null }; let sol = 0, trades = 0;
    for (const o of lc.db.prepare("SELECT * FROM orders WHERE t >= ? AND state IN ('confirmed','failed')").all(st.t)) { sol -= o.fee_sol || 0; if (o.state === "confirmed") { trades++; sol += o.side === "sell" ? o.sol_out || 0 : -(o.sol_in || 0); } }
    for (const p of lc.positions()) { const v = valueOf(p.mint); if (v != null) sol += v; }
    return { sol: +sol.toFixed(6), trades, since: st.t }; }
  return { onFill, onHand, tick, view, sell: async (mint, frac) => { const r = await lc.sell({ mint, frac, by: "hand" }); log(`[live] HAND SALE (live page) ${Math.round(frac * 100)}% ${mint.slice(0, 6)}: ${r.ok ? "confirmed" : r.state + " " + (r.why || "")}`); return r; }, start: (on) => (on && !lc._meta("first_start") && lc._meta("first_start", { t: Date.now() / 1000 }), lc.start(on, "page"), log(`[live] ${on ? "STARTED" : "STOPPED"} on the page`), { ok: true, started: !!on }), pause: (on) => { if (!on && bal.mismatch) return { ok: false, why: "the wallet still differs from the journal: " + bal.mismatch.join("; ") }; lc.pauseBuys(on, "page"); return { ok: true, paused: !!on }; }, /* P0-09: no resume over a wallet difference */ liquidate: async () => ({ ok: true, results: await lc.liquidateAll() }), lc, stop: () => clearInterval(timer) };
}
