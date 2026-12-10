// TOP-5 (owner 10 Dec 2026, 04:40–04:45 UK) — PAPER ONLY.
// Every 5 minutes: of all pump.fun coins launched in the last 5 minutes, the 5 with the highest market cap (on a bonding curve the market cap
// IS the SOL that has gone in — one ranking). Each gets an easy rug check from its own chain trades, then the story check (tweet, who posted,
// organisation, views, story). No market-cap band: "it might already be on 50k".
//   rug check (owner's figures, "ball park … keep it roughly open"):
//     creator has not sold · top 10 holders 15–40% of supply · at most 1,500 holders · bundle buys RECORDED, no limit yet
//     fees ≥ 1.5 SOL (fees = 1.25% × traded SOL, the books' own definition) — TOP-5 applies it, TOP-5-OPEN does not (so its effect is measured)
import { chainTrades, ledger } from "./chaincheck.mjs";

export const TOP = { every_s: 300, age_s: 300, n: 5, pages: 40, vSMax: 116, top10Min: 0.15, top10Max: 0.4, holdersMax: 1500, feesMin: 1.5, feeRate: 0.0125, storyWait_ms: 25000 };
export const TOP_BOOKS = ["TOP-5", "TOP-5-OPEN"];

/** what the chain says about one coin: holders, top 10, creator's selling, volume, fees, buys in the creation slot */
export function rugStats(ct) {
  const creator = ct.create?.user ?? null, L = ledger(ct.trades.map((x) => ({ w: x.user, buy: x.buy, sol: x.sol, tok: x.tok })), { creator });
  let vol = 0, devBought = 0, devSold = 0, bundle = 0; const slot0 = ct.create?.slot ?? null, wallets = new Set();
  for (const x of ct.trades) { vol += x.sol; wallets.add(x.user); if (x.user === creator) { if (x.buy) devBought += x.tok; else devSold += x.tok; } else if (x.buy && slot0 != null && x.slot === slot0) bundle++; }
  return { trades: ct.trades.length, wallets: wallets.size, holders: L.holders, top10: L.top10, vol: +vol.toFixed(3), fees: +(vol * TOP.feeRate).toFixed(4), devSoldPct: devBought > 0 ? +(devSold / devBought).toFixed(3) : devSold > 0 ? 1 : 0, bundleBuys: bundle };
}
/** the easy rug check: reasons it fails (empty = pass); the fee rule is returned apart */
export function rugCheck(s) {
  const why = []; if (s.devSoldPct > 0) why.push("creator has sold"); if (s.top10 < TOP.top10Min) why.push("top 10 holders under 15%"); if (s.top10 > TOP.top10Max) why.push("top 10 holders over 40%"); if (s.holders > TOP.holdersMax) why.push("more than 1,500 holders");
  return { why, feesOk: s.fees >= TOP.feesMin };
}

/** one round; flip = the Flip instance (its launch list, curve reader, story and paper books) */
export async function topRound(flip) {
  const t = flip.now(), u = Number(flip.solUsd?.()) || null, st = (flip.st.top5 ||= { rounds: 0, ranked: 0, picked: 0, rugPass: 0, noLink: 0, storyOk: 0, buys: 0, buysOpen: 0, partial: 0, errors: 0, calls: 0 }); st.rounds++;
  const L = [...flip.recent.values()].filter((x) => t - x.t <= TOP.age_s * 1000 && x.m?.bondingCurveKey && x.m.mint); const read = [], skip = { graduated: 0, otherCurve: 0 }; // 10 Dec 05:00 UK: the first rounds ranked coins whose curve is not the standard SOL one (readings of 240–640 "SOL" where a SOL curve ends at 115) — their trades cannot be read as SOL; they and graduated coins are counted, not ranked
  for (let k = 0; k < L.length; k += 100) { const B = L.slice(k, k + 100); const r = await flip.fetch(flip.rpcUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getMultipleAccounts", params: [B.map((x) => x.m.bondingCurveKey), { encoding: "base64" }] }) }); const j = await r.json(); st.calls++;
    B.forEach((x, i) => { const raw = j.result?.value?.[i]?.data?.[0], b = raw ? Buffer.from(raw, "base64") : null; if (!b || b.length < 49) return; const vT = Number(b.readBigUInt64LE(8)) / 1e6, vS = Number(b.readBigUInt64LE(16)) / 1e9; if (b[48] === 1) { skip.graduated++; return; } if (!(vT > 0 && vS > 0)) return; if (vS > TOP.vSMax || vS < 29.9) { skip.otherCurve++; return; } read.push({ ...x, vS, vT }); }); }
  st.ranked += read.length; const at = flip.now(), top = read.sort((a, b) => b.vS - a.vS).slice(0, TOP.n), row = { kind: "top5", v: 2, t, launches: L.length, read: read.length, skip, picks: [] };
  for (const x of top) { const m = x.m, mc = u ? Math.round((x.vS / x.vT) * 1e9 * u) : null, pk = { mint: m.mint, sym: m.symbol || "?", name: m.name || "", age_s: Math.round((at - x.t) / 1000), mc, sol_in: +(x.vS - 30).toFixed(2), rug: null, why: [], story: null, bought: [] }; row.picks.push(pk); st.picked++;
    try {
      const got = await topTxs(flip, x, st), ct = chainTrades(got.txs, { mint: m.mint }); if (got.truncated) { st.partial++; pk.rug = { ...rugStats(ct), partial: true }; pk.why.push("more than " + TOP.pages * 100 + " transactions in under 5 minutes — not fully read"); continue; } if (!ct.create) { pk.why.push("creation not found on chain"); continue; } if (!ct.complete) { pk.why.push("chain record not complete: " + ct.why); continue; }
      const last = ct.trades.at(-1); if (last && Math.abs(last.vS - x.vS) > Math.max(3, 0.25 * (x.vS - 30))) { pk.rug = { ...rugStats(ct), mismatch: +last.vS.toFixed(2) }; pk.why.push("trades read do not add up to the curve — not trusted"); continue; }
      const s = rugStats(ct), rc = rugCheck(s); pk.rug = { ...s, feesOk: rc.feesOk }; if (rc.why.length) { pk.why.push(...rc.why); continue; } st.rugPass++;
      let c = flip.coins.get(m.mint); const link = c?.tw?.link || (flip.story.has(m.mint) ? null : await flip.story.readMeta(m.uri || "").catch(() => null));
      if (!flip.story.has(m.mint) && !link) { st.noLink++; pk.why.push("no tweet link"); continue; }
      const q = await Promise.race([flip.story.judge({ mint: m.mint, sym: pk.sym, name: pk.name, t0: x.t, devSol: Number(m.solAmount) || 0, tw: { link } }), new Promise((res) => setTimeout(() => res(undefined), TOP.storyWait_ms))]);
      const card = flip.story.recs.get(m.mint); pk.story = q ? { ok: q.ok, how: q.how, why: q.why, grade: card?.ai?.grade ?? null, subject: card?.ai?.subject ?? null, author: card?.tweet?.author ?? null, followers: card?.tweet?.followers ?? null, org: card?.tweet?.org?.user ?? null, views: card?.counts?.top?.views ?? card?.counts?.[0]?.views ?? null } : null;
      if (q === undefined) { pk.why.push("story check not finished in 25 s"); continue; } if (!q) { pk.why.push("tweet not readable"); continue; } if (!q.ok) { pk.why.push("story: " + q.why); continue; } st.storyOk++;
      if (!c) { c = flip.newCoin(m, x.t); c.topOnly = true; c.ready = true; c.tw = link ? { link, t: at } : null; flip.coins.set(m.mint, c); } if (c.migrated || c.pxTrade != null) { pk.why.push("coin has left the curve"); continue; }
      const streaming = !c.topOnly && !c.sampled && flip.now() - c.t0 < 60000; // a coin still in the full stream is priced by it; any other is priced from its curve account every 15 s
      if (!streaming) { if (c.liveOrder != null && flip.live?.holds?.(m.mint)) { pk.why.push("held with real money — left alone"); continue; } if (!c.sampled) { flip.ledger?.unwatch(m.mint); flip.census?.unwatched?.(m.mint, flip.now()); } c.sampled = true; c.vS = x.vS; c.vT = x.vT; c.now = c.lastT = c.curveT = flip.now(); }
      const f = { mc, age_s: pk.age_s, holders: s.holders, top10: +(s.top10 * 100).toFixed(1), fees: s.fees, vol: s.vol, bundleBuys: s.bundleBuys, story: q.how };
      for (const b of TOP_BOOKS) { if (b === "TOP-5" && !rc.feesOk) continue; if (c.decided[b]) continue; c.decided[b] = flip.now(); flip.signal(c, b, f, true); pk.bought.push(b); if (b === "TOP-5") st.buys++; else st.buysOpen++; }
      if (!rc.feesOk) pk.why.push("fees under 1.5 SOL (bought by TOP-5-OPEN only)");
    } catch (e) { st.errors++; pk.why.push("error: " + String(e.message).slice(0, 60)); }
  }
  (flip.topRows ||= []).unshift(row); if (flip.topRows.length > 12) flip.topRows.pop(); try { flip.topWrite?.(row); } catch {} return row;
}
async function topTxs(flip, x, st) { const txs = [], seen = new Set(); let tok = null;
  for (let pg = 0; ; pg++) { if (pg >= TOP.pages) return { txs, truncated: true };
    const r = await flip.fetch(flip.rpcUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getTransactionsForAddress", params: [x.m.bondingCurveKey, { transactionDetails: "full", limit: 100, sortOrder: "asc", encoding: "json", maxSupportedTransactionVersion: 1, filters: { status: "succeeded", blockTime: { gte: Math.floor(x.t / 1000) - 20 } }, ...(tok ? { paginationToken: tok } : {}) }] }) });
    const j = await r.json(); st.calls++; if (j.error) throw new Error(j.error.message || "rpc error"); let fresh = 0; for (const d of j.result?.data || []) { const sg = d.transaction?.signatures?.[0] ?? d.signature; if (sg && seen.has(sg)) continue; if (sg) seen.add(sg); txs.push(d); fresh++; } tok = j.result?.paginationToken || null; if (!tok || !fresh) return { txs, truncated: false }; } }
