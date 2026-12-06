// LIVE WIRING (owner 30 Nov 2026 22:27 UK: "let's get it working and everything functional"). Joins the paper engine to the live
// controller WITHOUT changing how the paper engine decides anything. OFF unless the env file says LIVE=1.
//   BUY:  when the paper wallet's own buy of a coin is filled by a live book (HIT50-NOW) in a live mode (SLEEP) and it is not a
//         research buy → one real buy (controller.buy applies every limit and says why when it refuses).
//   SELL: every second, each real position looks at its paper wallet buy's WALLET ROW (policy "mode"): half sold at 2× → sell half;
//         the row sold (20% stop, rug guard, 24 h) → sell the rest. His hand-sell button on that paper buy → the same share for real.
//   The page shows real positions and orders; "pause buys" and "sell everything" are separate buttons.
import { LiveController } from "./controller.mjs";
import { randomBytes } from "node:crypto";
import { tgOn, tgSend, tgEdit, tgEsc } from "./tg.mjs";
import { COST } from "../book.mjs";
import { STAKE_SOL, BACK_BOOKS, CONFIRM_MODE } from "../spec.mjs";
// UNITS (ChatGPT re-check 1 Dec 2026): the paper engine prices pool-state buys in WHOLE tokens — the pool decoder divides raw amounts by 10^6
// (decoder.mjs applyEvent, baseDec 6) — while real orders count RAW units. One paper unit = 10^6 raw units; a coin whose real decimals are not 6
// gets no paper-derived value or price guard (null), rather than a wrong one.
const PAPER_UNIT = 1e6;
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
  const decOf = (mint) => lc.db.prepare("SELECT dec FROM orders WHERE mint=? AND side='buy' AND state='confirmed' ORDER BY id DESC LIMIT 1").get(mint)?.dec ?? null;
  const priceOf = (mint) => { const e = engine.entries.get(paperOf(mint)); if (!e || e.fill?.exec !== "reconstructed-pool-state") return null; const x = (e.versions || []).find((v) => (v.status === "open" || v.status === "selling" || v.status === "scaling") && !v.half && v.tok > 0 && v.lastX != null && !(v.got > 0)); return x ? (x.lastX * COST) / x.tok : null; }; // SOL per PAPER unit (whole token)
  const paperValue = (mint) => { const inv = lc.inventory(mint), px = priceOf(mint), d = decOf(mint); if (!inv || !(inv.tok > 0) || px == null || (d != null && d !== 6)) return null; return (inv.tok / PAPER_UNIT) * px; };
  const valueOf = (mint) => paperValue(mint) ?? cValue(mint); // a CONFIRM coin (no paper buy to follow) is valued from its own price since our buy // real RAW units → paper units → SOL
  let ready = lc.reconcile().then((r) => { log(`[live] ON — wallet journal reconciled: ${r.ready ? "ready" : "WAITING on " + r.unresolved.join(", ")}`); return r; });
  const balOk = () => bal.t != null && !bal.err && Date.now() / 1000 - bal.t < 300;
  // ChatGPT re-check: the cached balance + every journalled cash movement SINCE it was read (a recent balance can predate the last trades)
  const balNow = () => (balOk() ? bal.sol + cashSince(lc, bal.t, bal.slot) : null); // P0-09: a balance older than 5 minutes, or a failed read, is no balance
  async function onFill(e) { if (e.research || !e.fill || !e.families?.length) return; await ready; stats.signals++;
    // LIVE = PAPER (owner 1 Dec 08:26 UK: "keep the same dynamics for sleep, trench and surf for live and paper — identical"): with books "*"
    // every buy that carries the paper WALLET ROW (policy "mode": made by a book active in the current mode, not research) is bought for real;
    // its sales follow that same row (half at 2× / 20% or 30% trail / TRENCH rug guard). One real position per coin, as the paper wallet.
    const any = lc.L.books.includes("*"), book = any ? ((e.versions || []).some((v) => v.policy === "mode") ? e.families[0] : null) : e.families.find((f) => lc.L.books.includes(f)); if (!book) return;
    // THE PAPER WALLET'S BUY OF A COIN IS ITS FIRST (page walletOf: the coin's earliest non-research buy) or a BACK50/100 buy — owner 1 Dec 10:25 UK,
    // JBeB5M: NEW-5M's buy was sold, then NEW-10M / 15M / 20M bought the same coin on paper; those are not the wallet's, so not bought for real
    if (any && !(e.families || []).some((f) => BACK_BOOKS.includes(f))) { const earlier = [...engine.entries.values()].some((x) => x.mint === e.mint && x.id < e.id && !x.research && x.fill);
      const before = lc.db.prepare("SELECT id FROM orders WHERE mint=? AND side='buy' AND signal IS NOT NULL AND signal != ? AND state != 'failed'").get(e.mint, `paper ${e.id}`); // a buy that FAILED (never sent) is no earlier buy (4 Dec 11:00 UK: HUNVfz's stuck PASTE-BUY blocked NEW-10M's card)
      if (earlier || before) { stats.refused["not the paper wallet's buy (the coin's first buy came earlier)"] = (stats.refused["not the paper wallet's buy (the coin's first buy came earlier)"] || 0) + 1; return; } }
    // CONFIRM (owner 2 Dec 23:00 UK): the wallet does not buy by itself — the signal becomes a card for him to BUY or SKIP
    if (confirmOn()) { makeCard(e, book); return; }
    // P0-13: the real buy may not give much fewer tokens than the paper buy's price implies (15% at most): the price must not have run away
    // THE 85% FLOOR IS OFF unless limits.floor is true (owner 1 Dec 15:17 UK: "just buy it… we need to see the all-time high after 4 to 6 hours…
    // in case one runs" — it refused SI, AOC2028, MoonInu: all lost on paper, but it does not stop rugs). Jupiter's slippage cap (30%) and the signer stay.
    const min_tok = lc.L.floor === true && e.fill?.exec === "reconstructed-pool-state" && e.fill?.tok > 0 ? (e.fill.tok / STAKE_SOL) * lc.L.stake_sol * PAPER_UNIT * 0.85 : null; // paper whole tokens per SOL → RAW units for this stake, 15% worse allowed
    const r = await lc.buy({ mint: e.mint, book, mode: engine.mode, research: !!e.research, valueOf, signal: `paper ${e.id}`, min_tok, ...(rpc && address ? { walletSol: balNow() } : {}) }); /* signal: one real buy per paper buy, ever; walletSol: the reserve check (fails closed when the balance is stale) */
    if (r.ok) { stats.bought++; balance(); log(`[live] BUY ${e.mint.slice(0, 6)} ${book} (paper ${e.id}) confirmed`); }
    else { stats.refused[r.why] = (stats.refused[r.why] || 0) + 1; if (r.state) log(`[live] buy ${e.mint.slice(0, 6)} ${r.state}: ${r.why}`); }
    stats.last = { t: Date.now() / 1000, mint: e.mint, ok: r.ok, why: r.why ?? null }; }
  // ===== CONFIRM MODE (owner 2 Dec 2026 23:00–23:55 UK; spec CONFIRM_MODE) =====
  // cards: one per wallet buy signal while CONFIRM is on — pending → bought / skipped / expired (no answer in wait_s) / cleared (mode left) /
  //        buying (an order in flight). p0 = the coin's price when the card was made; after = what the coin did next (1 / 5 / 20 min, high, low).
  // cstop: the stop of each coin bought from a card — trail (null = none), half at 2× on/off, the price at our buy (p_buy) and the highest
  //        price since (peak, as a multiple of p_buy). Everything is in the wallet journal, so it survives a restart.
  const CM = CONFIRM_MODE;
  lc.db.exec("CREATE TABLE IF NOT EXISTS cards (id INTEGER PRIMARY KEY, paper INTEGER, mint TEXT, sym TEXT, book TEXT, t REAL, mc REAL, info TEXT, state TEXT, act_t REAL, order_id INTEGER, why TEXT, p0 REAL, after TEXT); CREATE TABLE IF NOT EXISTS cstop (mint TEXT PRIMARY KEY, card INTEGER, trail REAL, half INTEGER, p_buy REAL, peak REAL, t REAL, sol0 REAL, tok0 REAL)");
  for (const c of ["tg_msg INTEGER", "code TEXT", "tg_state TEXT", "p_act REAL"]) try { lc.db.exec("ALTER TABLE cards ADD COLUMN " + c); } catch {} try { lc.db.exec("ALTER TABLE cstop ADD COLUMN kind TEXT"); } catch {}
  // 2× BUYBACK (owner 3 Dec 18:15–18:17 UK: "anything that was sold on a 40% trailing stop loss, if the market cap has doubled… automatic buyback… watch
  // it for 60 minutes… at least we have the option to buy back"): a coin sold by its trail is watched for 60 minutes; if its price reaches 2× the price
  // it was sold at, a CARD (book 2X-BUYBACK, Telegram as usual) offers it again — the owner's tap buys 0.05 SOL with the usual 40% trail. Once per sale.
  // The card's own record (1 / 5 / 20-minute move, high, low) is the paper test whether or not he buys.
  lc.db.exec("CREATE TABLE IF NOT EXISTS bbwatch (mint TEXT, sold_t REAL, p_sold REAL, fired INTEGER DEFAULT 0, card INTEGER, PRIMARY KEY (mint, sold_t))");
  const BB = { x: 2, watch_s: 3600, book: "2X-BUYBACK" };
  const confirmOn = () => !!lc._meta("confirm");
  const px = new Map(); // mint → { p, t }: the latest price read (Jupiter's price API, every poll_ms)
  const nowS = () => Date.now() / 1000;
  const cs = (mint) => lc.db.prepare("SELECT * FROM cstop WHERE mint=?").get(mint) || null;
  const cardOf = (mint) => { const o = lc.db.prepare("SELECT signal FROM orders WHERE mint=? AND side='buy' AND state='confirmed' ORDER BY id DESC LIMIT 1").get(mint); const m = /^card (\d+)$/.exec(o?.signal || ""); return m ? lc.db.prepare("SELECT * FROM cards WHERE id=?").get(Number(m[1])) : null; };
  const paperAny = (mint) => paperOf(mint) ?? cardOf(mint)?.paper ?? (() => { const o = lc.db.prepare("SELECT signal FROM orders WHERE mint=? AND side='buy' AND state='confirmed' AND signal LIKE 'paper %' ORDER BY id DESC LIMIT 1").get(mint); const m = /paper (\d+)/.exec(o?.signal || ""); return m ? Number(m[1]) : lc.db.prepare("SELECT paper FROM cards WHERE mint=? AND paper IS NOT NULL ORDER BY id DESC LIMIT 1").get(mint)?.paper ?? null; })(); // the paper buy a coin came from (a BUY-BACK: the coin's latest card — owner 3 Dec 14:11 UK: "when I rebuy… all the information and market cap as per normal") (display only — a CONFIRM coin never follows a paper row)
  function cValue(mint) { const s = cs(mint), inv = lc.inventory(mint), q = px.get(mint); if (!s || !inv || !(inv.tok > 0) || !q || !(s.p_buy > 0) || !(s.tok0 > 0) || s.sol0 == null) return null; return s.sol0 * (inv.tok / s.tok0) * (q.p / s.p_buy); }
  let mkRowF = null; import("../page.mjs").then((m) => { mkRowF = m.mkRow; }).catch(() => {});
  function makeCard(e, book) { if (lc.db.prepare("SELECT id FROM cards WHERE paper=?").get(e.id)) return; if (lc.standby || lc.paused) { stats.refused["CONFIRM: no card while live is stopped or paused"] = (stats.refused["CONFIRM: no card while live is stopped or paused"] || 0) + 1; return; }
    const r = e.gate?.reading || {}, k = (() => { try { return mkRowF ? mkRowF(e) : null; } catch { return null; } })() || {};
    // SNIPERS (owner 3 Dec 13:08–13:19 UK): the token-info sniper figure lags on young coins (QuPad 60.3% at the signal vs GMGN's page 0.2%
    // two minutes later; cashcoin 9.95% while its sniper wallets held 0.00%). The card's figure is read LIVE from GMGN's holder list
    // (sniper-tagged wallets, sum of their share of supply — what the website box shows); the feed figure is kept as snipers_feed.
    const info = { holders: r.holders ?? k.holders ?? null, top10: r.top10 ?? null, bundlers: r.bundlers ?? null, snipers: null, snipers_feed: r.snipers ?? null, snipers_src: "pending", insiders: r.insiders ?? null, fresh: r.fresh_wallets ?? null, fees: r.fees_sol ?? null, sells_1h: r.sells_1h ?? null, vol: k.v5 ?? k.vol ?? null, vol_win: k.v5 != null ? "5m" : k.win ?? null, buys: k.buys ?? null, sells: k.sells ?? null, win: k.win ?? null, tweet: e.tweet?.best ? { user: e.tweet.best.user, followers: e.tweet.best.followers, how: e.tweet.best.how } : null };
    const sym = engine.coins?.get?.(e.mint)?.info?.symbol ?? e.sym ?? null, mc = e.signalMc ?? e.mc ?? null;
    const code = randomBytes(9).toString("hex"); /* the card's one-time code for its Telegram buttons */
    const id = lc.db.prepare("INSERT INTO cards (paper, mint, sym, book, t, mc, info, state, code) VALUES (?,?,?,?,?,?,?, 'pending', ?)").run(e.id, e.mint, sym, book, nowS(), mc, JSON.stringify(info), code).lastInsertRowid;
    log(`[live] CONFIRM card ${id}: ${sym || e.mint.slice(0, 6)} ${book} (paper ${e.id}) — waiting for BUY / SKIP`); pollPrices().catch(() => {});
    // TWITTER ON EVERY CARD (owner 4 Dec 20:21 UK, P=BQP: a NEW-5M-EASY card whose coin linked a 639K-follower tweet showed no Twitter line):
    // the coin's own link (kept on the coin by the new-coin looks) and a search of its contract address, read in parallel with the snipers (≤ 6 s).
    const okLink = (l) => !!l && /^https?:\/\/(www\.)?(x|twitter)\.com\//i.test(l);
    let twLink = engine.coins?.get?.(e.mint)?.info?.twitter ?? null; if (okLink(twLink)) info.tw_link = twLink; // the coin's own Twitter link, clickable on the card (owner 4 Dec 21:48 UK)
    // NAME AND LINK ALWAYS (owner 4 Dec 21:53 UK: "GQZcjf… I need the coin name as well. Try to find a name always"): a coin the bot knows only by its
    // address gets its ticker and Twitter link from Jupiter's token data before the card goes to Telegram.
    const metaP = sym && twLink ? Promise.resolve() : import("../jupiter.mjs").then((J) => J.tokens([e.mint])).then((a) => { const t = Array.isArray(a) ? a[0] : null; if (!t) return;
      if (!sym && t.symbol) lc.db.prepare("UPDATE cards SET sym=? WHERE id=? AND sym IS NULL").run(String(t.symbol).slice(0, 24), id); if (!twLink && t.twitter) { twLink = t.twitter; if (okLink(twLink)) info.tw_link = twLink; } }).catch(() => {});
    const twP = info.tweet ? Promise.resolve() : metaP.then(() => import("../tweet.mjs")).then(({ tweetCheck }) => tweetCheck(e.mint, twLink)).then((v) => { if (v?.ok && v.best) info.tweet = { user: v.best.user, followers: v.best.followers, how: v.best.how }; else info.tweet = { none: true, why: v?.ok ? "no Twitter account found" : "Twitter not read" }; /* owner 5 Dec 14:38 UK: every prompt says what Twitter has, even when nothing */ }).catch(() => { info.tweet = { none: true, why: "Twitter not read" }; });
    Promise.all([twP, liveSnipers(e.mint)]).then(([, v]) => { info.snipers = v; info.snipers_src = "holders"; info.snipers_t = nowS(); }, (x) => { info.snipers_src = "failed"; stats.snipers_errors = (stats.snipers_errors || 0) + 1; log(`[live] CONFIRM snipers ${e.mint.slice(0, 6)}: ${String(x.message || x).slice(0, 100)}`); })
      .finally(() => { lc.db.prepare("UPDATE cards SET info=? WHERE id=?").run(JSON.stringify(info), id);
        tgCard(id).catch((x) => { stats.tg_errors = (stats.tg_errors || 0) + 1; log(`[live] CONFIRM telegram: ${String(x.message || x).slice(0, 100)}`); }); }); }
  /** the share of supply held NOW by GMGN's sniper-tagged wallets (0–1), from its holder list. Throws on no answer within 4 s. */
  async function liveSnipers(mint) { const { gcall } = await import("../gmgn.mjs");
    const d = await Promise.race([gcall("/v1/market/token_top_holders", { chain: "sol", address: mint, tag: "sniper", limit: "100" }, { first: true, maxWaitMs: 1500 }), new Promise((_, no) => setTimeout(() => no(new Error("no answer in 4 s")), 4000))]);
    const L = Array.isArray(d) ? d : d?.list; if (!Array.isArray(L)) throw new Error("no holder list in the answer");
    return L.reduce((a, h) => a + (Number(h.amount_percentage) || 0), 0); }
  // TELEGRAM (owner 3 Dec 00:26 UK): the card with its readings and two buttons that open this bot's page with the card's one-time code
  const BASE = () => process.env.OLDER_PUBLIC_URL || `http://159.89.50.72:${process.env.OLDER_PORT || 8793}`;
  const K = (x) => (x == null ? "—" : x >= 1e6 ? "$" + (x / 1e6).toFixed(2) + "M" : "$" + (x / 1e3).toFixed(1) + "K"), P = (x) => (x == null ? "—" : (x * 100).toFixed(1) + "%"), N = (x) => (x == null ? "—" : Math.round(x).toLocaleString("en-GB"));
  function tgText(c, head) { const I = c.info ? JSON.parse(c.info) : {}, q = px.get(c.mint), x = c.p0 > 0 && q ? q.p / c.p0 : null;
    return `${head}\n<b>${tgEsc(c.sym || c.mint.slice(0, 6))}</b> · ${tgEsc(c.book)}\nMC ${K(c.mc)}${x != null ? ` → now ${K(c.mc * x)} (${x >= 1 ? "+" : ""}${Math.round((x - 1) * 100)}%)` : ""}\nholders ${N(I.holders)} · top 10 ${P(I.top10)} · bundlers ${P(I.bundlers)}\nsnipers ${P(I.snipers)} · insiders ${P(I.insiders)} · fresh ${P(I.fresh)} · fees ${I.fees != null ? (+I.fees).toFixed(1) + " SOL" : "—"}${I.vol != null ? `\nvol ${I.vol_win || ""} ${K(I.vol)}` : ""}${I.buys != null ? ` · buys/sells ${I.win || "1h"} ${N(I.buys)}/${N(I.sells)}` : I.sells_1h != null ? ` · sells 1 h ${N(I.sells_1h)}` : ""}${I.tweet ? (I.tweet.none ? `\n🐦 ${tgEsc(I.tweet.why || "no Twitter account found")}` : `\n🐦 @${tgEsc(I.tweet.user)} · ${N(I.tweet.followers)} followers · ${tgEsc(I.tweet.how)}`) : ""}${I.tw_link ? `\n<a href="${tgEsc(I.tw_link)}">🔗 coin's Twitter link</a>` : ""}\n<a href="https://axiom.trade/t/${c.mint}">Axiom</a> · <a href="https://fomo.family/tokens/solana/${c.mint}">FOMO</a>`; }
  const tgBtns = (c, ask) => [[{ text: ask != null ? `Price moved ${ask >= 0 ? "+" : ""}${Math.round(ask * 100)}% — STILL BUY?` : "✅ BUY 0.05", url: `${BASE()}/tg/card?id=${c.id}&c=${c.code}&act=buy${ask != null ? "&force=1" : ""}` }, { text: "⏭ SKIP", url: `${BASE()}/tg/card?id=${c.id}&c=${c.code}&act=skip` }]];
  async function tgCard(id) { if (!tgOn()) return; const c = lc.db.prepare("SELECT * FROM cards WHERE id=?").get(id); if (!c) return; const m = await tgSend(tgText(c, `✋ <b>CONFIRM</b> — 3 minutes to decide`), tgBtns(c)); if (m != null) lc.db.prepare("UPDATE cards SET tg_msg=?, tg_state='pending' WHERE id=?").run(m, id); }
  /** the Telegram message follows the card: bought / skipped / expired / cleared; "still buy?" when the price moved */
  async function tgSync() { if (!tgOn()) return; for (const c of lc.db.prepare("SELECT * FROM cards WHERE tg_msg IS NOT NULL AND state != COALESCE(tg_state,'') AND state != 'buying'").all()) {
      const head = { bought: `✅ <b>BOUGHT</b> — 0.05 SOL (${Math.round(CM.trail * 100)}% trail — change it on the page)`, skipped: "⏭ skipped", expired: "⌛ expired — not bought", cleared: "✖ CONFIRM switched off — not bought", pending: `✋ <b>CONFIRM</b>${c.why ? " — " + tgEsc(c.why) : ""}` }[c.state] || c.state;
      try { await tgEdit(c.tg_msg, tgText(c, head), c.state === "pending" ? tgBtns(c, c.why && /moved/.test(c.why) ? Number(/([+-]?\d+)%/.exec(c.why)?.[1]) / 100 : null) : null); lc.db.prepare("UPDATE cards SET tg_state=? WHERE id=?").run(c.state, c.id); } catch (x) { stats.tg_errors = (stats.tg_errors || 0) + 1; lc.db.prepare("UPDATE cards SET tg_state=? WHERE id=?").run(c.state, c.id); } } }
  /** a tap on a Telegram button: the card's one-time code must match */
  async function tgAct(id, code, act, force) { const c = lc.db.prepare("SELECT id, code FROM cards WHERE id=?").get(Number(id)); if (!c || !c.code || c.code !== String(code || "")) return { ok: false, why: "this link is not valid" }; const r = await cardAct(c.id, act, force);
    if (r.ask) { lc.db.prepare("UPDATE cards SET why=? WHERE id=?").run(`price moved ${r.move >= 0 ? "+" : ""}${Math.round(r.move * 100)}% — tap STILL BUY`, c.id); lc.db.prepare("UPDATE cards SET tg_state='ask' WHERE id=?").run(c.id); } tgSync().catch(() => {}); return r; }
  function boughtCard(c, oid) { const o = lc.db.prepare("SELECT * FROM orders WHERE id=?").get(oid); lc.db.prepare("UPDATE cards SET state='bought', order_id=?, why=NULL WHERE id=?").run(oid, c.id);
    const q = px.get(c.mint); lc.db.prepare("INSERT OR REPLACE INTO cstop (mint, card, trail, half, p_buy, peak, t, sol0, tok0, kind) VALUES (?,?,?,?,?,?,?,?,?, 'confirm')").run(c.mint, c.id, CM.trail, 0, q?.p ?? null, 1, nowS(), o?.sol_spent ?? o?.sol_in ?? null, o?.tok_out ?? null);
    log(`[live] CONFIRM BOUGHT ${c.sym || c.mint.slice(0, 6)} (card ${c.id}) — stop: ${CM.trail ? Math.round(CM.trail * 100) + "% trail" : "none (owner sets it)"}`); }
  /** his BUY / SKIP on a card. act "buy": a fresh quote now (every usual check); a move of ask_move or more since the card asks once (force=1 to buy) */
  async function cardAct(id, act, force = false) { const c = lc.db.prepare("SELECT * FROM cards WHERE id=?").get(Number(id)); if (!c) return { ok: false, why: "no such card" };
    if (c.state !== "pending") return { ok: false, why: `this card is already ${c.state}`, state: c.state };
    if (nowS() - c.t > CM.wait_s) { lc.db.prepare("UPDATE cards SET state='expired', act_t=? WHERE id=? AND state='pending'").run(c.t + CM.wait_s, c.id); return { ok: false, why: "expired (3 minutes passed)", state: "expired" }; }
    if (act === "skip") { lc.db.prepare("UPDATE cards SET state='skipped', act_t=?, p_act=? WHERE id=? AND state='pending'").run(nowS(), px.get(c.mint)?.p ?? null, c.id); return { ok: true, state: "skipped" }; }
    if (act !== "buy") return { ok: false, why: "BUY or SKIP?" };
    if (!confirmOn()) return { ok: false, why: "CONFIRM is not on" };
    const q = px.get(c.mint), move = c.p0 > 0 && q ? q.p / c.p0 - 1 : null;
    if (move != null && move >= CM.ask_move && !force) return { ok: false, ask: true, move: +move.toFixed(3) };
    if (lc.db.prepare("UPDATE cards SET state='buying', act_t=? WHERE id=? AND state='pending'").run(nowS(), c.id).changes !== 1) return { ok: false, why: "already being handled" };
    const r = await lc.buy({ mint: c.mint, book: c.book === BB.book ? lc.db.prepare("SELECT book FROM orders WHERE mint=? AND side='buy' ORDER BY id DESC LIMIT 1").get(c.mint)?.book || c.book : c.book /* a 2X-BUYBACK card buys under the book that first bought the coin */, mode: engine.mode, valueOf, signal: `card ${c.id}`, ...(rpc && address ? { walletSol: balNow() } : {}) });
    if (r.ok) { stats.bought++; boughtCard(c, r.id); balance(); return { ok: true, bought: true, state: "bought" }; }
    if (r.id != null && ["unknown", "submitted", "planned"].includes(r.state)) { lc.db.prepare("UPDATE cards SET order_id=?, why=? WHERE id=?").run(r.id, "order sent — waiting for the chain", c.id); return { ok: false, why: "sent — waiting for the chain", state: "buying" }; }
    lc.db.prepare("UPDATE cards SET state='pending', order_id=NULL, why=? WHERE id=? AND state='buying'").run(String(r.why || "refused").slice(0, 200), c.id); stats.refused[r.why] = (stats.refused[r.why] || 0) + 1;
    return { ok: false, why: r.why || "refused", state: "pending" }; }
  /** BUY-BACK (owner 3 Dec 00:21 UK): a coin already sold, bought again by his tap on its Sold row — 0.05 SOL now, at a fresh quote, any mode;
   *  it sells like a CONFIRM coin: no automatic stop since 3 Dec 14:10 UK (Trail 25 / 40 / 50 / off, Half at 2×, sell buttons, 24 h) */
  async function rebuy(mint, any = false) { if ((lc.inventory(mint)?.tok || 0) > 0) return { ok: false, why: "already held" }; if (!any && !lc.db.prepare("SELECT 1 FROM orders WHERE mint=? AND side='sell' AND state='confirmed' LIMIT 1").get(mint) && !lc.db.prepare("SELECT 1 FROM cards WHERE mint=? AND state IN ('skipped','expired','cleared') LIMIT 1").get(mint)) return { ok: false, why: "only a coin the wallet has sold, or a card you skipped, can be bought back here" };
    let p = null; try { p = lc.ex?.prices ? (await lc.ex.prices([mint]))[mint] ?? null : null; } catch {} if (p == null) return { ok: false, why: "no live price for this coin (probably dead) — not bought" }; px.set(mint, { p, t: nowS() });
    /* PASTE-BUY (owner 3 Dec 23:53 UK: "paste the contract in the search box and it will allow me to buy it… coins that I like… not in the thing"): any coin, his tap, 0.05 SOL, sold like a buy-back */
    const book = any ? "PASTE-BUY" : lc.db.prepare("SELECT book FROM orders WHERE mint=? AND side='buy' ORDER BY id DESC LIMIT 1").get(mint)?.book || "BUY-BACK";
    const r = await lc.buy({ mint, book, mode: engine.mode, valueOf, signal: `${any ? "paste" : "rebuy"} ${mint.slice(0, 10)} ${Date.now()}`, ...(rpc && address ? { walletSol: balNow() } : {}) });
    if (!r.ok) { if (r.why) stats.refused[r.why] = (stats.refused[r.why] || 0) + 1; return { ok: false, why: r.state && r.id != null && r.state !== "failed" ? "sent — waiting for the chain" : r.why || "refused" }; }
    const o = lc.db.prepare("SELECT * FROM orders WHERE id=?").get(r.id); lc.db.prepare("INSERT OR REPLACE INTO cstop (mint, card, trail, half, p_buy, peak, t, sol0, tok0, kind) VALUES (?,?,?,?,?,?,?,?,?, 'rebuy')").run(mint, null, CM.trail, 0, p, 1, nowS(), o?.sol_spent ?? o?.sol_in ?? null, o?.tok_out ?? null);
    stats.bought++; balance(); log(`[live] ${any ? "PASTE-BUY" : "BUY-BACK"} ${mint.slice(0, 6)} 0.05 SOL — stop: ${CM.trail ? Math.round(CM.trail * 100) + "% trail" : "none (owner sets it)"}`); return { ok: true, bought: true }; }
  /** ADD TO A HELD COIN (owner 5 Dec 18:49 UK: "a button… to buy 0.1 and then 0.2… on the coins that we already bought… double click it and it buys… wait
   *  till you confirm… you can't buy again for another 30 seconds… wait 10 seconds after buy is confirmed"). The controller enforces the waits;
   *  the stop record is blended in the same transaction as the fill (controller _apply). */
  async function addBuy(mint, sol) { if (!((lc.inventory(mint)?.tok || 0) > 0)) return { ok: false, why: "not held" }; sol = Number(sol); if (![0.1, 0.2].includes(sol)) return { ok: false, why: "add 0.1 or 0.2 SOL" };
    const book = lc.inventory(mint)?.book || "ADD";
    const r = await lc.buy({ mint, book, mode: engine.mode, valueOf, add: sol, signal: `add ${mint.slice(0, 10)} ${Date.now()}`, ...(rpc && address ? { walletSol: balNow() } : {}) });
    if (!r.ok) { if (r.why) stats.refused[r.why] = (stats.refused[r.why] || 0) + 1; return { ok: false, why: r.state && r.id != null && r.state !== "failed" ? "sent — waiting for the chain" : r.why || "refused" }; }
    stats.bought++; balance(); log(`[live] ADD ${mint.slice(0, 6)} +${sol} SOL (order ${r.id})`); return { ok: true, bought: true, sol }; }
  /** when the next add may be asked (for the page): seconds to wait, or 0 */
  function addWait(mint) { const la = lc.db.prepare("SELECT state, t, done_t FROM orders WHERE mint=? AND side='buy' AND by='add' ORDER BY id DESC LIMIT 1").get(mint); if (!la) return 0; if (["planned", "submitted", "unknown"].includes(la.state)) return -1; return Math.max(0, Math.ceil(Math.max(la.t + 30, (la.done_t ?? la.t) + 10) - nowS())); }
  /** a CONFIRM coin's stop: trail 0.25 / 0.40 / 0.50 or null (none); half at 2× on/off. Kept in the journal. */
  function setStop(mint, { trail, half } = {}) { const s = cs(mint); if (!s) return { ok: false, why: "not a CONFIRM coin" };
    if (trail !== undefined) { if (trail !== null && !CM.trails.includes(trail)) return { ok: false, why: "trail 25 / 40 / 50 / 60 / 70 or off" }; lc.db.prepare("UPDATE cstop SET trail=? WHERE mint=?").run(trail, mint); }
    if (half !== undefined) lc.db.prepare("UPDATE cstop SET half=? WHERE mint=?").run(half ? 1 : 0, mint);
    const n = cs(mint); log(`[live] CONFIRM stop ${mint.slice(0, 6)}: ${n.trail ? Math.round(n.trail * 100) + "% trail" : "no trail"}${n.half ? " + half at 2×" : ""}`); return { ok: true, trail: n.trail, half: !!n.half }; }
  function setConfirm(on) { if (on) { const was = confirmOn(); lc._meta("confirm", { t: nowS() }); if (!was && tgOn()) tgSend("✋ <b>CONFIRM is ON</b> — every buy signal will come here with BUY / SKIP buttons (3 minutes each). Nothing is bought without your tap.").catch((x) => log(`[live] CONFIRM telegram: ${String(x.message || x).slice(0, 100)}`)); } else { lc._meta("confirm", null); const n = lc.db.prepare("UPDATE cards SET state='cleared', act_t=? WHERE state='pending'").run(nowS()).changes; if (n) log(`[live] CONFIRM off — ${n} card(s) cleared without buying`); } return { ok: true, confirm: !!on }; }
  const halfDoneC = (mint, card) => !!lc.db.prepare("SELECT id FROM orders WHERE mint=? AND side='sell' AND by=? AND state NOT IN ('failed','expired')").get(mint, `confirm-half ${card}`);
  /** a CONFIRM coin's own sale: half at 2× (when on), the trail from the highest price since our buy (when set), the 24-hour limit */
  async function exitConfirm(mint) { const s = cs(mint), p = lc.inventory(mint); if (!s || !(p?.tok > 0) || lc.open(mint) || !lc.retryDue(mint) || queue().some((h) => h.mint === mint)) return;
    let by = null, frac = 0; const q = px.get(mint);
    if (nowS() - s.t > CM.max_hold_s) { by = `confirm-24h ${s.card ?? "rebuy"}`; frac = 1; }
    else if (q && s.p_buy > 0 && nowS() - q.t < 30) { const x = q.p / s.p_buy;
      if (s.half && x >= CM.half_x && !halfDoneC(mint, s.card ?? "rebuy")) { by = `confirm-half ${s.card ?? "rebuy"}`; frac = 0.5; }
      else if (s.trail && x <= (s.peak || 1) * (1 - s.trail)) { by = `confirm-trail ${s.card ?? "rebuy"}`; frac = 1; } }
    if (!by) return; const r = await lc.sell({ mint, frac, by });
    if (r.ok) { stats.sold++; balance(); log(`[live] CONFIRM SALE ${frac < 1 ? "half" : "all"} ${mint.slice(0, 6)} (${by.split(" ")[0]})`); if (frac === 1 && by.startsWith("confirm-trail") && q?.p > 0) { lc.db.prepare("INSERT OR IGNORE INTO bbwatch (mint, sold_t, p_sold) VALUES (?,?,?)").run(mint, nowS(), q.p); log(`[live] 2X-BUYBACK watching ${mint.slice(0, 6)} for 60 min (card at 2× the sale price)`); } } else if (!["unknown", "submitted", "planned"].includes(r.state)) { stats.errors++; log(`[live] CONFIRM sale ${mint.slice(0, 6)} ${r.state || "refused"}: ${r.why}`); } }
  /** every poll_ms: prices for the open cards, the cards still being followed (20 min), and the CONFIRM coins held; expiries; the record of what each card's coin did */
  // WATCHDOG (3 Dec 20:40 UK): the poll stopped for 40+ min (held 2FA / FORTNITE showed "no price yet", so their trail could not work, while
  // Jupiter answered at once). A poll still marked running after 30 s is taken as stuck: the flag is cleared, it is counted and logged, and the
  // price request itself is cut at 8 s whatever the executor does.
  let polling = false, pollT0 = 0;
  async function pollPrices() { { const t0 = nowS(); for (const c of lc.db.prepare("SELECT id, t, mint FROM cards WHERE state='pending' AND t < ?").all(t0 - CM.wait_s)) lc.db.prepare("UPDATE cards SET state='expired', act_t=?, p_act=? WHERE id=? AND state='pending'").run(c.t + CM.wait_s, px.get(c.mint)?.p ?? null, c.id); } /* expiries never wait for a running poll */
    if (polling && nowS() - pollT0 < 30) return; if (polling) { stats.poll_stuck = (stats.poll_stuck || 0) + 1; log(`[live] CONFIRM prices: the poll was stuck for ${Math.round(nowS() - pollT0)} s — restarted`); } polling = true; pollT0 = nowS(); try { const t = nowS();
      for (const c of lc.db.prepare("SELECT id, t, mint FROM cards WHERE state='pending' AND t < ?").all(t - CM.wait_s)) lc.db.prepare("UPDATE cards SET state='expired', act_t=?, p_act=? WHERE id=? AND state='pending'").run(c.t + CM.wait_s, px.get(c.mint)?.p ?? null, c.id);
      for (const c of lc.db.prepare("SELECT * FROM cards WHERE state='buying' AND order_id IS NOT NULL").all()) { const o = lc.db.prepare("SELECT state, why FROM orders WHERE id=?").get(c.order_id); if (o?.state === "confirmed") boughtCard(c, c.order_id); else if (o?.state === "failed" || o?.state === "expired") lc.db.prepare("UPDATE cards SET state=?, why=? WHERE id=?").run(t - c.t > CM.wait_s ? "expired" : "pending", `buy ${o.state}: ${String(o.why || "").slice(0, 120)}`, c.id); }
      const follow = lc.db.prepare("SELECT * FROM cards WHERE t > ?").all(t - CM.follow_s), held = lc.db.prepare("SELECT mint FROM cstop").all().map((r) => r.mint).filter((m) => lc.inventory(m)?.tok > 0);
      lc.db.prepare("UPDATE bbwatch SET fired=2 WHERE fired=0 AND sold_t < ?").run(t - BB.watch_s); const watch = lc.db.prepare("SELECT * FROM bbwatch WHERE fired=0").all();
      const mints = [...new Set([...follow.map((c) => c.mint), ...held, ...watch.map((w) => w.mint)])]; if (!mints.length || !lc.ex?.prices) return;
      let got = {}, tmo = null; try { got = await Promise.race([lc.ex.prices(mints), new Promise((_, no) => { tmo = setTimeout(() => no(new Error("no answer in 8 s")), 8000); tmo.unref?.(); })]); } catch (x) { stats.price_errors = (stats.price_errors || 0) + 1; return; } finally { clearTimeout(tmo); }
      stats.price_ok_t = Math.round(nowS());
      const t2 = nowS(); for (const [m, p] of Object.entries(got)) px.set(m, { p, t: t2 });
      for (const c of follow) { const q = px.get(c.mint); if (!q) continue; if (!(c.p0 > 0)) { lc.db.prepare("UPDATE cards SET p0=? WHERE id=?").run(q.p, c.id); continue; }
        const a = c.after ? JSON.parse(c.after) : {}, x = q.p / c.p0, age = t2 - c.t; let ch = false;
        if (age <= CM.follow_s - 60) { if (a.high == null || x > a.high) { a.high = +x.toFixed(4); ch = true; } if (a.low == null || x < a.low) { a.low = +x.toFixed(4); ch = true; } }
        for (const [k, s] of [["m1", 60], ["m5", 300], ["m20", 1200]]) if (a[k] == null && age >= s) { a[k] = +x.toFixed(4); ch = true; }
        if (ch) lc.db.prepare("UPDATE cards SET after=? WHERE id=?").run(JSON.stringify(a), c.id); }
      for (const m of held) { const s = cs(m), q = px.get(m); if (!s || !q) continue; if (!(s.p_buy > 0)) { lc.db.prepare("UPDATE cstop SET p_buy=?, peak=1 WHERE mint=?").run(q.p, m); continue; } const x = q.p / s.p_buy; if (x > (s.peak || 1)) lc.db.prepare("UPDATE cstop SET peak=? WHERE mint=?").run(x, m); }
      for (const w of watch) { const q = px.get(w.mint); if (!q || !(w.p_sold > 0) || q.p < BB.x * w.p_sold || (lc.inventory(w.mint)?.tok || 0) > 0) continue; buybackCard(w, q.p); }
      // 6-HOUR RECORD OF EVERY CARD ON OUR OWN PRICES (owner 3 Dec 20:58 UK: "the market cap should be there, the full data… how much I missed,
      // what price it was offered at, what's the price now"): every 10th poll (~30 s), each card of the last 6 hours gets now (× its card price),
      // the 6-hour high and when it came — independent of the paper copy, which may have closed.
      if ((pollN = (pollN + 1) % 10) === 0) { const old6 = lc.db.prepare("SELECT * FROM cards WHERE t > ? AND p0 > 0").all(t - 6 * 3600);
        for (let i = 0; i < old6.length; i += 50) { const ch = old6.slice(i, i + 50); let g6 = {}; try { g6 = await Promise.race([lc.ex.prices(ch.map((c) => c.mint)), new Promise((_, no) => setTimeout(() => no(new Error("t")), 8000).unref?.())]); } catch { stats.price_errors = (stats.price_errors || 0) + 1; continue; }
          const t3 = nowS(); for (const c of ch) { const p = g6[c.mint]; if (!(p > 0)) continue; px.set(c.mint, { p, t: t3 }); const a = c.after ? JSON.parse(c.after) : {}, x = p / c.p0;
            a.now = +x.toFixed(4); a.now_t = Math.round(t3); if (a.high6 == null || x > a.high6) { a.high6 = +x.toFixed(4); a.high6_s = Math.round(t3 - c.t); }
            lc.db.prepare("UPDATE cards SET after=? WHERE id=?").run(JSON.stringify(a), c.id); } } }
      tgSync().catch(() => {});
    } finally { polling = false; } }
  let pollN = 0;
  function buybackCard(w, p) { const prev = lc.db.prepare("SELECT * FROM cards WHERE mint=? AND paper IS NOT NULL ORDER BY id DESC LIMIT 1").get(w.mint);
    const mc = prev?.mc != null && prev?.p0 > 0 ? prev.mc * (p / prev.p0) : null, info = prev?.info ? JSON.parse(prev.info) : {}; info.buyback = { sold_t: w.sold_t, x_since_sale: +(p / w.p_sold).toFixed(3), readings_from: prev ? "its first card (not fresh)" : null };
    const id = lc.db.prepare("INSERT INTO cards (paper, mint, sym, book, t, mc, info, state, code, p0) VALUES (NULL,?,?,?,?,?,?, 'pending', ?, ?)").run(w.mint, prev?.sym ?? null, BB.book, nowS(), mc, JSON.stringify(info), randomBytes(9).toString("hex"), p).lastInsertRowid;
    lc.db.prepare("UPDATE bbwatch SET fired=1, card=? WHERE mint=? AND sold_t=?").run(id, w.mint, w.sold_t);
    log(`[live] CONFIRM card ${id}: ${prev?.sym || w.mint.slice(0, 6)} 2X-BUYBACK — back to ${(p / w.p_sold).toFixed(2)}× the sale price ${Math.round((nowS() - w.sold_t) / 60)} min after the trail sold it — waiting for BUY / SKIP`);
    tgCard(id).catch((x) => { stats.tg_errors = (stats.tg_errors || 0) + 1; log(`[live] CONFIRM telegram: ${String(x.message || x).slice(0, 100)}`); }); }
  const ptimer = setInterval(() => { pollPrices().catch((x) => { stats.errors++; log(`[live] CONFIRM prices: ${String(x.message || x).slice(0, 120)}`); }); }, CM.poll_ms); ptimer.unref?.();
  /** the CONFIRM section of the page: the cards (newest first), each held coin's stop, and the record — bought vs skipped vs expired */
  function confirmView() { const t = nowS(), cards = lc.db.prepare("SELECT * FROM cards ORDER BY id DESC LIMIT 60").all().map((c) => { const q = px.get(c.mint), a = c.after ? JSON.parse(c.after) : null, x = c.p0 > 0 && q ? q.p / c.p0 : null;
      return { id: c.id, paper: c.paper, mint: c.mint, sym: c.sym, book: c.book, t: c.t, mc: c.mc, mc_now: c.mc != null && x != null ? Math.round(c.mc * x) : null, move: x != null ? +(x - 1).toFixed(3) : null, info: c.info ? JSON.parse(c.info) : {}, state: c.state, left_s: c.state === "pending" ? Math.max(0, Math.round(c.t + CM.wait_s - t)) : null, act_s: c.act_t != null ? Math.round(c.act_t - c.t) : null, why: c.why, after: a, order_id: c.order_id, x_now: a?.now ?? null, mc_now: c.mc != null && a?.now != null ? Math.round(c.mc * a.now) : null, high6: a?.high6 != null ? Math.max(a.high6, a.high ?? 0) : a?.high ?? null, mc_high6: c.mc != null && (a?.high6 ?? a?.high) != null ? Math.round(c.mc * Math.max(a.high6 ?? 0, a.high ?? 0)) : null, high6_s: a?.high6_s ?? null, now_t: a?.now_t ?? null }; });
    const stops = lc.db.prepare("SELECT * FROM cstop").all().filter((s) => lc.inventory(s.mint)?.tok > 0).map((s) => { const q = px.get(s.mint); return { mint: s.mint, card: s.card, kind: s.kind || 'confirm', trail: s.trail, half: !!s.half, peak: s.peak, x: q && s.p_buy > 0 ? +(q.p / s.p_buy).toFixed(4) : null, price_age_s: q ? Math.round(t - q.t) : null,
      /* MARKET CAP FROM OUR OWN PRICES (owner 3 Dec 20:57 UK: FORTNITE showed $41K when it was ~$11K): Jupiter's USD price × the coin's supply
         (the paper buy's recorded supply, else a pump.fun coin's 1,000,000,000) — at our buy and now */
      ...(() => { const pe = engine.entries.get(paperAny(s.mint)), sup = pe?.evidence?.trigger?.supply > 0 ? pe.evidence.trigger.supply : 1e9; return { mc_buy: s.p_buy > 0 ? Math.round(s.p_buy * sup) : null, mc_now: q ? Math.round(q.p * sup) : null }; })() }; });
    const sum = {}; const tr = new Map(trades().map((r) => [r.mint, r]));
    for (const c of lc.db.prepare("SELECT * FROM cards WHERE state IN ('bought','skipped','expired')").all()) { const g = (sum[c.state] ||= { n: 0, decide_s: 0, decided: 0, m20: 0, m20n: 0, high: 0, highn: 0, rugs: 0, real_sol: 0, real_n: 0 }); g.n++;
      if (c.act_t != null && c.state !== "expired") { g.decide_s += c.act_t - c.t; g.decided++; } const a = c.after ? JSON.parse(c.after) : null;
      if (a?.m20 != null) { g.m20 += a.m20 - 1; g.m20n++; } if (a?.high != null) { g.high += a.high; g.highn++; } if (a?.low != null && a.low <= CM.rug_low) g.rugs++;
      if (c.state === "bought") { const r = tr.get(c.mint); if (r) { g.real_sol += r.result; g.real_n++; } } }
    for (const g of Object.values(sum)) { g.decide_s = g.decided ? Math.round(g.decide_s / g.decided) : null; g.m20 = g.m20n ? +(g.m20 / g.m20n).toFixed(3) : null; g.high = g.highn ? +(g.high / g.highn).toFixed(3) : null; g.real_sol = +g.real_sol.toFixed(4); }
    /* THE CARDS NOT BOUGHT, AS ROWS OF THE SOLD LIST (owner 3 Dec 00:34 UK: "include the skips… the same parameters… 6-hour tracking… the price we
       were offered… an option to buy back"): market cap offered (at the signal) → at his answer; the paper copy's high within 6 hours; what the coin did after */
    const skips = lc.db.prepare("SELECT * FROM cards WHERE state IN ('skipped','expired','cleared') ORDER BY id DESC LIMIT 150").all().map((c) => { const pe = engine.entries.get(c.paper), m6 = pe?.runner?.max6 ?? null, mx = pe?.runner?.maxX ?? null, a = c.after ? JSON.parse(c.after) : null, xa = c.p0 > 0 && c.p_act > 0 ? c.p_act / c.p0 : null;
      return { skip: true, state: c.state, card: c.id, mint: c.mint, sym: c.sym, book: c.book, t: c.t, done_t: c.act_t ?? c.t, act_s: c.act_t != null ? Math.round(c.act_t - c.t) : null, paper: c.paper, held: false, sol_in: 0, sol_out: 0, result: null, orders: [], reason: c.state, info: c.info ? JSON.parse(c.info) : {}, after: a,
        mc_buy: c.mc != null ? Math.round(c.mc) : null, mc_sold: c.mc != null && xa != null ? Math.round(c.mc * xa) : null, mc_pct: xa != null ? +((xa - 1) * 100).toFixed(1) : null,
        ath6: m6 != null ? { x: +m6.toFixed(3), mc: c.mc != null ? Math.round(c.mc * m6) : null, after_s: pe.runner.max6T ?? null } : mx != null ? { x: +mx.toFixed(3), mc: c.mc != null ? Math.round(c.mc * mx) : null, after_s: null, all: true } : null }; });
    return { on: confirmOn(), telegram: tgOn(), skips, wait_s: CM.wait_s, ask_move: CM.ask_move, trails: CM.trails, default_trail: CM.trail, rug_low: CM.rug_low, cards, stops, summary: sum }; }
  // HIS HAND SALES (ChatGPT re-check): every request is its OWN row in the journal (table hand) — from the paper button or the LIVE page, while
  // the buy is still unresolved or another order is open — and is sent as soon as it can; one row's update never touches another
  lc.db.exec("CREATE TABLE IF NOT EXISTS hand (id INTEGER PRIMARY KEY, mint TEXT, frac REAL, t REAL, state TEXT, order_id INTEGER, why TEXT)"); try { lc.db.exec("ALTER TABLE hand ADD COLUMN tries INTEGER"); } catch {} try { lc.db.exec("ALTER TABLE hand ADD COLUMN acked INTEGER"); } catch {} try { lc.db.exec("ALTER TABLE hand ADD COLUMN pos INTEGER"); } catch {}
  // A REQUEST'S LIFE (ChatGPT check of 47769df, findings 2 and 3): waiting → claimed by ONE order in the same journal transaction that creates
  // the order, before anything is signed or sent (state 'sent', order_id) → followed through THAT order: confirmed → 'done'; failed or
  // expired → 'waiting' again (the journal's failure wait applies), given up after HAND_TRIES orders; unknown → stays with its order.
  const HAND_TRIES = 8;
  const queue = () => lc.db.prepare("SELECT * FROM hand WHERE state IN ('waiting','sent') ORDER BY id").all();
  const waiting = () => lc.db.prepare("SELECT * FROM hand WHERE state='waiting' ORDER BY id").all();
  const pendingBuy = (mint, pid) => lc.db.prepare("SELECT id FROM orders WHERE mint=? AND side='buy' AND state IN ('planned','submitted','unknown') AND (? IS NULL OR signal=?)").get(mint, pid == null ? null : `paper ${pid}`, pid == null ? null : `paper ${pid}`);
  function followHand() { for (const h of lc.db.prepare("SELECT * FROM hand WHERE state='sent'").all()) { const o = h.order_id != null ? lc.db.prepare("SELECT state, why FROM orders WHERE id=?").get(h.order_id) : null;
      if (!o) { lc.db.prepare("UPDATE hand SET state='waiting', order_id=NULL WHERE id=? AND state='sent'").run(h.id); continue; } // (an old row with no order: asked again)
      if (o.state === "confirmed") lc.db.prepare("UPDATE hand SET state='done' WHERE id=? AND state='sent'").run(h.id);
      else if (o.state === "failed" || o.state === "expired") { if ((h.tries || 1) >= HAND_TRIES) lc.db.prepare("UPDATE hand SET state='dropped', why=? WHERE id=? AND state='sent'").run(`gave up after ${HAND_TRIES} tries: ${String(o.why || o.state).slice(0, 80)}`, h.id), log(`[live] HAND SALE ${h.mint.slice(0, 6)} given up after ${HAND_TRIES} tries`);
        else lc.db.prepare("UPDATE hand SET state='waiting', order_id=NULL, why=? WHERE id=? AND state='sent'").run(`order ${h.order_id} ${o.state}: ${String(o.why || "").slice(0, 80)} — tried again`, h.id); } } }
  async function handSale(mint, frac, from) { const id = lc.db.prepare("INSERT INTO hand (mint, frac, t, state, tries, pos) VALUES (?,?,?, 'waiting', 0, ?)").run(mint, frac, Date.now() / 1000, lastBuy(mint)).lastInsertRowid; // pos: the position the request is for (its latest buy order)
    log(`[live] HAND SALE ${Math.round(frac * 100)}% ${mint.slice(0, 6)} requested (${from})`); await runMint(mint, () => sendHand(lc.db.prepare("SELECT * FROM hand WHERE id=?").get(id))); /* on the coin's own slot: if the coin is busy it waits for the next second */ const h = lc.db.prepare("SELECT * FROM hand WHERE id=?").get(id);
    return { ok: h.state === "sent" || h.state === "done", done: h.state === "done", queued: h.state === "waiting", state: h.state, why: h.why ?? undefined }; }
  // A REQUEST BELONGS TO ITS POSITION (ChatGPT check of 5ec2826, finding 1: a queued half-sale of a position that was then sold out was carried
  // out on the NEXT position in the same coin). Each request keeps the id of the position's latest buy order; a later buy of the coin means
  // its position is gone — the request is closed, never carried over.
  function lastBuy(mint) { return lc.db.prepare("SELECT MAX(id) m FROM orders WHERE mint=? AND side='buy' AND state NOT IN ('failed','expired')").get(mint)?.m ?? null; }
  async function sendHand(h) { if (!h || h.state !== "waiting") return;
    if (h.pos != null && (lastBuy(h.mint) ?? 0) > h.pos) { lc.db.prepare("UPDATE hand SET state='dropped', why=? WHERE id=? AND state='waiting'").run("nothing held", h.id); log(`[live] hand sale ${h.mint.slice(0, 6)} closed: its position was sold out before it could be sent (a newer buy of the coin is not touched)`); return; }
    if (lc.open(h.mint) || !lc.retryDue(h.mint)) return;
    if (!(lc.inventory(h.mint)?.tok > 0)) { if (!pendingBuy(h.mint, null)) lc.db.prepare("UPDATE hand SET state='dropped', why=? WHERE id=? AND state='waiting'").run("nothing held", h.id); return; }
    const claim = (oid) => lc.db.prepare("UPDATE hand SET state='sent', order_id=?, tries=COALESCE(tries,0)+1 WHERE id=? AND state='waiting'").run(oid, h.id).changes === 1;
    const r = await lc.sell({ mint: h.mint, frac: h.frac, by: "hand", claim }); if (r.ok) { stats.sold++; balance(); } /* the wallet is read straight after a sale too (owner 2 Dec 13:41 UK) */
    if (r.id == null) lc.db.prepare("UPDATE hand SET why=? WHERE id=? AND state='waiting'").run(String(r.why || "").slice(0, 100), h.id); // refused before any order existed: still waiting
    followHand(); }
  async function onHand(id, frac) { const e = engine.entries.get(id); if (!e) return null; if (paperOf(e.mint) !== id && !pendingBuy(e.mint, id)) return null; return handSale(e.mint, frac, "paper button"); }
  // FAILED SALES WAIT before the next try (ChatGPT re-check): worked out from the JOURNAL (lc.retryDue) — so a failure found later, while resolving, counts too
  // THE HALF AT 2× IS SOLD ONCE PER POSITION (P0-02): its intent is the sale's own journal entry ("rule-half paper <id>"); any such sale not
  // failed/expired means the half has been dealt with — kept in the same journal as the inventory, so a timeout, a crash or a later re-buy of
  // the same coin (a new paper id) can never repeat or block it
  const halfDone = (mint, pid) => !!lc.db.prepare("SELECT id FROM orders WHERE mint=? AND side='sell' AND by=? AND state NOT IN ('failed','expired')").get(mint, `rule-half paper ${pid}`);
  // EACH COIN ON ITS OWN (ChatGPT check of 56ed5f1, finding 3: one coin's slow recovery held up every other coin's exit): every piece of work
  // for a coin — resolving its open order, his hand sale, the rule's sale — runs under that coin's own slot; a coin whose slot is busy is
  // skipped this second and tried the next; other coins go on at once. One open order per coin is still the controller's rule.
  const inflight = new Map();
  const runMint = (mint, fn) => { if (inflight.has(mint)) return inflight.get(mint); const p = (async () => { try { await fn(); } catch (x) { stats.errors++; log(`[live] ${mint.slice(0, 6)} error: ${String(x.message || x).slice(0, 160)}`); } finally { inflight.delete(mint); } })(); inflight.set(mint, p); return p; };
  async function exitOne(p) { if (lc.open(p.mint) || !lc.retryDue(p.mint) || queue().some((h) => h.mint === p.mint)) return; /* his waiting hand sale goes first */ const pid = paperOf(p.mint), e = engine.entries.get(pid); if (!e) return; const v = e.versions?.find((x) => x.policy === "mode");
    let frac = 0, by = null; if (!v || (!live(v) && v.status === "closed") || e.manual?.closed) { frac = 1; by = `rule-all paper ${pid}`; } else if (v.half && !halfDone(p.mint, pid)) { frac = 0.5; by = `rule-half paper ${pid}`; }
    if (!frac) return; const r = await lc.sell({ mint: p.mint, frac, by });
    if (r.ok) { stats.sold++; balance(); log(`[live] SALE ${frac < 1 ? "half" : "all"} ${p.mint.slice(0, 6)} (${v?.reason || "rule"})`); } else if (!["unknown", "submitted", "planned"].includes(r.state)) { stats.errors++; log(`[live] sale ${p.mint.slice(0, 6)} ${r.state || "refused"}: ${r.why}`); } }
  let lastFee = 0;
  async function coin(mint, flat) { // everything for one coin, in order: its open order resolved → his hand sales → the rule's sale (or sell-everything)
    for (const o of lc.unresolved().filter((x) => x.mint === mint)) await lc.resolve(o.id);
    followHand(); for (const h of waiting().filter((x) => x.mint === mint)) await sendHand(h);
    const p = lc.inventory(mint); if (!(p?.tok > 0) || lc.open(mint)) return;
    if (flat) { if (lc.retryDue(mint)) await lc.sell({ mint, frac: 1, by: "liquidate" }); } else if (cs(mint) && !paperOf(mint)) await exitConfirm(mint); else await exitOne(p); } // a CONFIRM coin sells on its own stop
  async function tick() { await ready; const flat = !!lc._meta("flat"), jobs = [];
    const mints = new Set([...lc.unresolved().map((o) => o.mint), ...waiting().map((h) => h.mint), ...lc.positions().map((p) => p.mint)]);
    for (const m of mints) if (!inflight.has(m)) jobs.push(runMint(m, () => coin(m, flat))); // a busy coin is left for the next second; the others go on now
    if (Date.now() - lastFee > 30000 && lc.backfillFees) { lastFee = Date.now(); jobs.push(lc.backfillFees().catch(() => null)); } // fees not yet read from the chain (finding 4)
    await Promise.all(jobs); followHand();
    if (!lc.ready && !lc.unresolved().length) lc.ready = true; if (flat && !lc.positions().length && !lc.unresolved().length) lc._meta("flat", null); }
  // THE WALLET ITSELF (owner 30 Nov 2026 22:38 UK: no Solscan, no Termius): SOL balance and token accounts read from a public RPC every
  // 2 minutes and published with the rest — so every check can compare the journal with the real wallet. Read-only; no Helius.
  const bal = { sol: null, slot: null, token_accounts: null, t: null, err: null }; const rpcUrl = rpc || null;
  const call = async (method, params) => { const r = await fetch(rpcUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(10000) }); const j = await r.json(); if (j.error) throw new Error(j.error.message); return j.result; };
  async function balance() { if (!rpcUrl || !address) return; try { const b = await call("getBalance", [address, { commitment: "confirmed" }]); let n = 0; /* its slot says which trades the figure already includes (ChatGPT check of 47769df, finding 6) */
      const held = {}; for (const prog of TOKEN_PROGRAMS) { const t = await call("getTokenAccountsByOwner", [address, { programId: prog }, { encoding: "jsonParsed" }]); for (const a of t?.value || []) { const i = a.account?.data?.parsed?.info, amt = Number(i?.tokenAmount?.amount || 0); if (amt > 0 && i?.mint) { held[i.mint] = (held[i.mint] || 0) + amt; n++; } } }
      bal.sol = b?.value != null ? b.value / 1e9 : null; bal.slot = b?.context?.slot ?? null; bal.token_accounts = n; bal.t = Date.now() / 1000; bal.err = null;
      // THE WALLET AGAINST THE JOURNAL (ChatGPT review 30 Nov): every coin the journal holds (with no order open) must be in the wallet in that
      // amount, and the wallet must hold no coin the journal does not know. A difference pauses new buys and is shown; sales go on.
      // A COIN TRADED IN THE LAST 60 s IS NOT COMPARED (1 Dec 13:10 UK: a buy confirmed at 13:10:37 was read as "wallet 0" one second later — the
      // public reader had not caught up — and paused buying for nothing). A difference must also be seen on TWO reads in a row before it pauses;
      // a pause made by a difference is lifted by itself once the wallet and the journal agree again (his own pause is never lifted).
      const recent = (m) => { const o = lc.db.prepare("SELECT MAX(done_t) d FROM orders WHERE mint=?").get(m); return o?.d != null && Date.now() / 1000 - o.d < 60; };
      const diff = []; for (const p of lc.positions()) if (!lc.open(p.mint) && !recent(p.mint) && (held[p.mint] || 0) !== p.tok) diff.push(`${p.mint.slice(0, 6)}: wallet ${held[p.mint] || 0}, journal ${p.tok}`);
      // A TOKEN THE BOT NEVER TRADED IS NOT A DIFFERENCE (1 Dec 23:17 UK: 159 raw units of USDC — $0.0002 of dust sent to the wallet — paused
      // every buy for the night). Only coins with an order in the journal are compared; anything else is listed as "foreign" and left alone.
      const traded = (m) => !!lc.db.prepare("SELECT 1 FROM orders WHERE mint=? LIMIT 1").get(m); bal.foreign = Object.keys(held).filter((m) => !traded(m)).map((m) => `${m.slice(0, 6)} ${held[m]}`);
      for (const m of Object.keys(held)) if (traded(m) && !lc.inventory(m)?.tok && !lc.open(m) && !recent(m)) diff.push(`${m.slice(0, 6)}: in the wallet (${held[m]}), not in the journal`);
      const was = bal.pending; bal.pending = diff.length ? diff.join("; ") : null; const confirmed = diff.length && was === bal.pending;
      bal.mismatch = confirmed ? diff : null;
      if (confirmed && !lc.paused) { lc.pauseBuys(true, "wallet differs from the journal"); log(`[live] WALLET DIFFERS FROM THE JOURNAL (two reads) — new buys paused: ${diff.join("; ")}`); }
      if (!diff.length && lc._meta("paused")?.why === "wallet differs from the journal") { lc.pauseBuys(false); log("[live] wallet and journal agree again — buys resumed"); } } catch (x) { bal.err = String(x.message || x).slice(0, 100); } }
  if (rpcUrl && address) { balance(); const bt = setInterval(balance, 120000); bt.unref?.(); }
  const timer = setInterval(tick, 1000); timer.unref?.();
  const view = () => ({ on: true, started: lc.standby ? null : lc._meta("started") || { t: null }, ready: lc.ready, paused: lc._meta("paused"), limits: lc.L, positions: lc.positions().map((p) => ({ ...p, paper: paperAny(p.mint), value: valueOf(p.mint) })), confirm: confirmView(),
    hand_queue: queue(), alerts: alerts(), balance_fresh: balOk(), orders: lc.db.prepare("SELECT id, mint, side, by, state, sig, t, done_t, sol_in, sol_out, fee_sol, why FROM orders ORDER BY id DESC LIMIT 20").all(), day_loss: +lc.dayLoss(valueOf).toFixed(4), stats, wallet: { address, ...bal }, result: result(), trades: trades() });
  /** ALERTS ON THE LIVE PAGE until he presses "seen" (ChatGPT check of 56ed5f1, finding 6): a hand sale given up, a trade the signer refused,
   *  a failed trade whose fee is still being read from the chain */
  function alerts() { const a = [];
    for (const h of lc.db.prepare("SELECT * FROM hand WHERE state='dropped' AND why != 'nothing held' AND COALESCE(acked,0)=0 ORDER BY id DESC LIMIT 20").all()) a.push({ kind: "hand", id: h.id, mint: h.mint, t: h.t, why: `your ${Math.round(h.frac * 100)}% sale was given up: ${h.why}` });
    for (const o of lc.db.prepare("SELECT * FROM orders WHERE state='failed' AND why LIKE '%refused to sign%' AND COALESCE(acked,0)=0 ORDER BY id DESC LIMIT 20").all()) a.push({ kind: "order", id: o.id, mint: o.mint, t: o.t, why: `${o.side} not made — ${o.why}` });
    for (const o of lc.db.prepare("SELECT * FROM orders WHERE fee_pending=1 ORDER BY id DESC LIMIT 20").all()) a.push({ kind: "info", id: o.id, mint: o.mint, t: o.t, why: `${o.side} failed; its fee is still being read from the chain (counted as ${o.fee_sol} SOL until then)` });
    return a; }
  /** the real result since live trading was first started: every confirmed order's SOL (back − in − fees), failed fees, and coins still held at their value now */
  /** THE LIVE LEDGER (owner 1 Dec 01:44 UK: "the moment we click live trading, everything becomes zero… whatever comes in the wallet"): one line
   *  per coin traded since live trading first started — SOL in, SOL back, fees, result (coins still held at their value now), each order's tx */
  // P&L RESET (owner 3 Dec 13:46 UK: "reset the P&L since I've made the confirm button… start again"): the ledger, the result and the
  // time boxes count from pnl_since — set once to the first CONFIRM card's time (the CONFIRM era). first_start is kept untouched.
  // NO AUTOMATIC STOP (owner 3 Dec 14:10 UK): the 40% trail that the coins held at that moment were given by default is taken off, once.
  if (!lc._meta("cstop_default_off")) { const n = lc.db.prepare("UPDATE cstop SET trail=NULL WHERE trail=0.4").run().changes; lc._meta("cstop_default_off", { t: Date.now() / 1000, n }); if (n) log(`[live] CONFIRM: the default 40% trail taken off ${n} held coin(s) (owner: no stop loss)`); }
  if (!lc._meta("pnl_since")) { const c0 = lc.db.prepare("SELECT MIN(t) t FROM cards").get()?.t; lc._meta("pnl_since", { t: c0 ?? Date.now() / 1000, why: "CONFIRM era (owner 3 Dec 13:46 UK)" }); }
  const pnlStart = () => { const a = lc._meta("first_start"), b = lc._meta("pnl_since"); return a ? { t: Math.max(a.t, b?.t ?? 0) } : null; };
  function trades() { const st = pnlStart(); if (!st) return []; const by = new Map();
    for (const o of lc.db.prepare("SELECT * FROM orders WHERE t >= ? ORDER BY id").all(st.t)) { let r = by.get(o.mint); if (!r) by.set(o.mint, (r = { mint: o.mint, book: o.book, t: o.t, sol_in: 0, sol_out: 0, fees: 0, lost: 0, orders: [] }));
      if (o.state === "confirmed") { if (o.side === "buy") r.sol_in += o.sol_spent ?? (o.sol_in || 0); else r.sol_out += o.sol_out || 0; } if (o.state === "confirmed" || o.state === "failed") r.fees += (o.fee_sol || 0) + (o.fee_paid || 0); if (o.state === "confirmed" || o.state === "failed") r.lost += o.fee_sol || 0; // fee_sol: 0 when the chain was read (the fee is inside the figures), else the fee to take off; sol_spent: what really left the wallet (fee + deposit inside); fee_paid: shown, already inside the chain figures
      r.orders.push({ side: o.side, by: o.by, state: o.state, sig: o.sig, t: o.t, done_t: o.done_t ?? null, secs: o.state === "confirmed" && o.done_t != null ? +(o.done_t - o.t).toFixed(1) : null /* how long the trade took: order made → confirmed on chain (owner 1 Dec 08:31 UK) */, sol: o.side === "buy" ? o.sol_in : o.sol_out, why: o.state === "failed" ? o.why : undefined }); }
    return [...by.values()].map((r) => { const inv = lc.inventory(r.mint), held = inv?.tok > 0, v = held ? valueOf(r.mint) : 0; const res = r.sol_out + (v ?? 0) - r.sol_in - r.lost; // chain-read fees are inside sol_in / sol_out; the rest (lost) taken off once
      const pe = engine.entries.get(paperAny(r.mint)); /* the paper buy it follows (a CONFIRM coin: the paper buy of its card): name and market cap for the page (owner 1 Dec 07:32 UK: the live page in the paper page's format) */
      // MARKET CAP BOUGHT → SOLD (owner 1 Dec 14:06 UK): the paper buy's market cap, moved by the REAL price change — SOL per token at our sale(s)
      // against SOL per token at our buy(s), as the chain recorded them (fees and slippage included)
      const tb = lc.db.prepare("SELECT SUM(COALESCE(sol_spent, sol_in)) s, SUM(tok_out) k FROM orders WHERE mint=? AND side='buy' AND state='confirmed' AND t >= ?").get(r.mint, st.t), ts = lc.db.prepare("SELECT SUM(sol_out) s, SUM(tok_in) k FROM orders WHERE mint=? AND side='sell' AND state='confirmed' AND t >= ?").get(r.mint, st.t);
      const tr = pe?.evidence?.trigger, q = pe?.fill?.quote_sol, b = pe?.fill?.base, mcb = pe ? (tr?.sol_usd > 0 && q > 0 && b > 0 ? (q / b) * tr.sol_usd * (tr.supply ?? 1e9) : pe.signalMc ?? pe.mc ?? null) : null; // the paper buy's market cap, as the paper page works it out (page.mjs usdMc / signalMc)
      const pb = tb?.k > 0 ? tb.s / tb.k : null, ps = ts?.k > 0 && ts.s != null ? ts.s / ts.k : null, mc_pct = pb && ps ? +((ps / pb - 1) * 100).toFixed(1) : null;
      // THE MARKET CAP AT OUR REAL BUY (owner 3 Dec 15:52 UK, LMEOW: card at $176K, bought 84 s later near $250K — the page said "$176K"): the paper
      // buy's market cap × (SOL per token we really paid ÷ SOL per token the paper buy paid). Used only when the ratio is sane (0.2–20).
      const rr = pb && q > 0 && b > 0 ? pb / (q / b) : null, mcr = mcb != null && rr != null && rr > 0.2 && rr < 20 ? mcb * rr : null;
      return { ...r, held, value: held ? v : null, ath6: pe?.runner?.max6 != null ? { x: +pe.runner.max6.toFixed(3), mc: mcb != null ? Math.round(mcb * pe.runner.max6) : null, after_s: pe.runner.max6T ?? null } : pe?.runner?.maxX != null ? { x: +pe.runner.maxX.toFixed(3), mc: mcb != null ? Math.round(mcb * pe.runner.maxX) : null, after_s: null, all: true } : null /* the coin's highest market cap within 6 hours of the buy (owner 1 Dec 15:06 UK) */, mc_real: mcr != null ? Math.round(mcr) : null, mc_sold: (mcr ?? mcb) != null && mc_pct != null ? Math.round((mcr ?? mcb) * (1 + mc_pct / 100)) : null, mc_pct, result: +res.toFixed(6), pct: r.sol_in > 0 ? +((res / r.sol_in) * 100).toFixed(1) : null, paper: paperAny(r.mint), confirm: cardOf(r.mint)?.id ?? null, sym: engine.coins?.get?.(r.mint)?.info?.symbol ?? pe?.sym ?? lc._meta("sym:" + r.mint) ?? null /* the name, as the paper page shows it */, reason: r.orders.some((o) => o.by === "hand" && o.state === "confirmed") ? "you" : r.orders.some((o) => /^confirm-/.test(o.by || "") && o.state === "confirmed") ? ({ "confirm-trail": "trail", "confirm-half": "half at 2×", "confirm-24h": "24 hours" })[r.orders.filter((o) => /^confirm-/.test(o.by || "") && o.state === "confirmed").pop().by.split(" ")[0]] : cardOf(r.mint) && !r.orders.some((o) => o.side === "sell" && o.state === "confirmed") ? null : (pe?.versions?.find((v) => v.policy === "mode")?.reason ?? (r.orders.some((o) => o.by === "liquidate") ? "sell everything" : null)) /* who sold it: you, or the paper wallet row's reason (trail, scale, max-hold…) */, book: pe?.families?.[0] ?? r.book ?? null, mc_buy: mcb != null ? Math.round(mcb) : null, done_t: r.orders.reduce((m, o) => (o.side === "sell" && o.state === "confirmed" ? Math.max(m, o.t) : m), 0) || null }; }).sort((a, b) => b.t - a.t); }
  function result() { const st = pnlStart(); if (!st) return { sol: 0, trades: 0, since: null }; let sol = 0, trades = 0;
    for (const o of lc.db.prepare("SELECT * FROM orders WHERE t >= ? AND state IN ('confirmed','failed')").all(st.t)) { sol -= o.fee_sol || 0; if (o.state === "confirmed") { trades++; sol += o.side === "sell" ? o.sol_out || 0 : -(o.sol_spent ?? (o.sol_in || 0)); } } // fee_sol is 0 for chain-read orders (inside the figures) and the fee for the rest
    for (const p of lc.positions()) { const v = valueOf(p.mint); if (v != null) sol += v; }
    return { sol: +sol.toFixed(6), trades, since: st.t }; }
  return { lc, balNow, balanceNow: () => balance(), onFill, onHand, tick, view, setConfirm, confirmOn, cardAct, tgAct, rebuy, addBuy, addWait, pasteBuy: (m, sym) => { if (sym) try { lc._meta("sym:" + m, String(sym).slice(0, 24)); } catch {} return rebuy(m, true); }, coinCards: (m) => lc.db.prepare("SELECT id, sym, book, t, mc, state, act_t FROM cards WHERE mint=? ORDER BY id DESC LIMIT 20").all(m).map((c) => ({ ...c, mc: c.mc != null ? Math.round(c.mc) : null, held: (lc.inventory(m)?.tok || 0) > 0 })), /* the coin lookup on the LIVE page: this coin's CONFIRM cards (owner 4 Dec 00:02 UK) */ setStop, pollPrices, sell: (mint, frac) => handSale(mint, frac, "LIVE page"), /* the same per-row queue as the paper button */ start: (on) => (on && !lc._meta("first_start") && lc._meta("first_start", { t: Date.now() / 1000 }), lc.start(on, "page"), log(`[live] ${on ? "STARTED" : "STOPPED"} on the page`), { ok: true, started: !!on }), pause: (on) => { if (!on && bal.mismatch) return { ok: false, why: "the wallet still differs from the journal: " + bal.mismatch.join("; ") }; lc.pauseBuys(on, "page"); return { ok: true, paused: !!on }; }, /* P0-09: no resume over a wallet difference */ liquidate: async () => { lc._meta("flat", { t: Date.now() / 1000 }); lc.pauseBuys(true, "sell everything"); await tick(); return { ok: true }; }, ack: (kind, id) => { if (kind === "hand") lc.db.prepare("UPDATE hand SET acked=1 WHERE id=?").run(Number(id)); else if (kind === "order") lc.db.prepare("UPDATE orders SET acked=1 WHERE id=?").run(Number(id)); return { ok: true }; }, lc, stop: () => { clearInterval(timer); clearInterval(ptimer); } };
}

/** STARTUP (ChatGPT re-check 1 Dec 2026: a comment once swallowed this block's code and live trading could not start — so it lives here,
 *  and test/live-wire.test.mjs runs it). On unless LIVE=0; on when LIVE=1 or spec.on; needs the wallet file. Returns the live wiring or null. */
export async function bootLive({ engine, log = () => {}, env = {}, spec = {}, fetchImpl } = {}) {
  if (env.LIVE === "0" || !(env.LIVE === "1" || spec.on)) { log("[live] off (paper only) — spec LIVE.on (or LIVE=1 in the env file) turns real trading on"); return null; }
  if (!spec.rpc) { log("[live] NOT started: no chain reader (spec LIVE.rpc) — a trade is never counted without the chain's receipt"); return null; } // ChatGPT: no fallback to Jupiter's word alone
  try { const { loadWallet } = await import("./signer.mjs"), { JupiterExecutor } = await import("./jupexec.mjs"); const dir = env.LIVE_DIR || "/root/live-wallet";
    const w = loadWallet(dir + "/bot-wallet.json");
    const L = startLive({ engine, log, dir, rpc: spec.rpc || null, address: w.address, limits: spec.limits || {}, makeExecutor: () => new JupiterExecutor({ wallet: w, altRouters: !!spec.altRouters /* other routers when Jupiter's own has no route, simulation-checked (owner 5 Dec 18:36 UK) */, rpc: spec.rpc || null, readRpc: env.RPC_HTTP || null /* the paid reader (Helius) for pre-sign reads; never logged */, log, ...(fetchImpl ? { fetchImpl } : {}) }) });
    // STARTED OR NOT survives a restart (ChatGPT check of 47769df, point 7): GO LIVE / PAPER on the page is kept in the journal; spec.start only
    // when it is set (true = start, false = stop) — left unset, a deploy or restart never changes it
    if (spec.start === true && L.lc.standby) L.start(true); else if (spec.start === false && !L.lc.standby) L.start(false);
    L.pageStart = spec.page_start === true;
    log(`[live] LIVE TRADING READY — wallet ${w.address}; ${L.lc.L.books.join(", ")} in ${L.lc.L.modes.join("/")} only; ${L.lc.L.stake_sol} SOL a buy, ${L.lc.L.max_positions} position(s); ${L.lc.standby ? "STANDBY until Start" : "STARTED"}`); return L; }
  catch (x) { log(`[live] NOT started: ${String(x.message || x).slice(0, 160)}`); return null; } }

/** the wallet's SOL change NOT YET in a balance read at time t, chain slot `slot` (ChatGPT check of 47769df, finding 6: local clock times do not
 *  say which trades a balance includes). A trade with a chain slot counts only if it landed AFTER the balance's slot. A trade with no slot
 *  (no chain receipt) finished in the last 10 minutes is taken the cautious way: its SOL out counted as not yet in the balance, its SOL in
 *  as already in it — the balance can come out too LOW (a buy refused), never too high. */
export function cashSince(lc, t, slot = null) { let x = 0; for (const o of lc.db.prepare("SELECT * FROM orders WHERE done_t > ? AND state IN ('confirmed','failed')").all(t - 600)) {
  const out = o.state === "failed" ? o.fee_sol || 0 : o.side === "buy" ? o.sol_spent ?? (o.sol_in + (o.fee_sol || 0)) : (o.fee_sol || 0) - Math.min(0, o.sol_out || 0), inn = o.state === "confirmed" && o.side === "sell" ? Math.max(0, o.sol_out || 0) : 0;
  const after = o.slot != null && slot != null ? o.slot > slot : null;
  if (after === true) x += inn - out; else if (after === null) { if (o.slot == null && slot == null) { if (o.done_t > t) x += inn - out; continue; } /* no slots on either side (tests, mock): finished after the read */ x -= out; } } return x; }
