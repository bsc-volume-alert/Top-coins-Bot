// DEMAND-60 ONLY (owner 8 Dec 2026 ~02:00 UK: "start fresh with this new strategy and go live"): every other book's DECISIONS are off; the
//   rules below are kept in the file for the record. Recording (census, labels, launch log, chain check) is unchanged.
//   DEMAND-60 = the EARLY-MIG frozen 60-s rule (reports/books/EARLYMIG_SPEC.md; EARLYRUNNER7D_BUILD_PROMPT.md §10): decided once at 60 s:
//   uncompleted curve; market cap $5,000 ≤ MC < $15,000 at 60 s (curve price × 1B × SOL/USD); creator bought in the creation tx; Twitter link
//   known by 60 s; the creator sold NOTHING before 20 s; ≥7 first-time non-creator buyers in [20,60) s; non-creator buy − sell SOL ≥0.35 in
//   [20,60) s. Exit A: sell all at 2× the entry, at 0.70× (stop), or 30 min after the fill. FLIP watches only coins whose creator bought ≥1 SOL,
//   so this is panel A of the build prompt (historically ≈0% on this panel — the live test measures real fills and costs).
// FLIP — the flipski-style books (owner 6 Dec 2026 14:35 UK; plan agreed with ChatGPT, reports/books/OLDER.md 6 Dec).
// PAPER REHEARSAL: six books decide within 20 s of a pump.fun launch; every decision is filled at +1 / +2 / +3.5 s against the
// coin's REAL curve state at that moment (PumpPortal trade stream), fees included; exits replayed on every real trade.
// Nothing here signs or sends anything. Live trading is a separate, explicit stage (owner's yes per stage).
//
// BOOKS (decide within 20 s of launch; each book its own first qualifying time and fill):
//   EARLY-FLOW  dev buy ≥1 SOL; Twitter link at decision; ≥5 non-creator buyers each net ≥0.05 SOL and holding; non-creator net
//               inflow ≥3 SOL; price ≤2× the post-dev-buy price; top10 ≤30%; dev sold ≤half
//   DEV-ONLY    dev ≥1 SOL + Twitter
//   OPEN        dev ≥1 SOL; Twitter; ≥5 holders; ≥1 SOL net inflow; top10 ≤60%
//   STRICT      dev ≥1 SOL and ≥3% of supply; Twitter; 5–30 holders; top10 ≤40%; ≥1 bundle or sniper; fees ≥0.01 SOL; ≥3 SOL inflow; price ≤2×
//   RED-FLAG    dev ≥1 SOL + Twitter + at most one of: top10 >40%; no bundle and no sniper; <5 holders; fees <0.01 SOL; dev buy <3%
//   COPY-FIRST  one buy on flipski's first buy of a coin (any dev size); sells flipski's sell FRACTIONS (primary), protected exit shown beside
// DEFINITIONS (estimates from the trade stream — labelled so on the page): holders = wallets with tokens from observed trades;
//   top10 = their 10 largest balances ÷ 1B supply (the curve excluded); bundle = a non-creator buy within 0.4 s of the launch;
//   sniper = a non-creator buy within 2 s; fees = 1.25% × traded SOL.
// EXITS: P = sell all when realised + executable value ≤0.8× cost; at +180 s sell all if no partial sale and ≤1.10× cost; half once
//   at 1.5×; trail the rest 30% from its high; close at 24 h. P0 = P without the 180 s rule. R2 = floor as P; at ~2× sell enough to
//   get the stake back after costs, trail the rest 30%. T70 = plain 70% trail. SRC (COPY only) = flipski's sell fractions.
//   A triggered sale is executed 2 s later at the curve then; while it is pending no other rule can send a second sale.
import { readFileSync, writeFileSync, existsSync, renameSync, appendFileSync } from "node:fs";
import { chainTrades, compare } from "./chaincheck.mjs";

import { TOP, TOP_BOOKS, topRound } from "./top5.mjs";
export const FLIPSKI = "CyaE1VxvBrahnPWkqm5VsdCvyS2QmNht2UFrKJHga54o";
export const F = {
  stake: 0.01, delays: [1, 2, 3.5], primaryDelay: 2, window_s: 20, devMin: 1, fee: 0.0125 + 0.005 /* pump.fun 1.25% + Jupiter 0.5% (<24 h tokens) */,
  txCost: 0.00006 /* base 5,000 + priority cap 50,000 lamports */, missMove: 1.3 /* fill refused if price ≥1.3× the decision price (slippage) */,
  exitDelay_s: 2, supply: 1e9, keepAll_s: 600, watchAfter_s: 1800,
  // PumpPortal PAID trade feed OFF (owner + ChatGPT, 6 Dec 20:25 UK): its data missed ~38% of trades; the 0.1 SOL wallet is kept for one timed
  // comparison with the Helius ledger. Free launch/migration events stay. Open paper positions are marked INTERRUPTED (not sold, not dropped).
  ppTrades: false,
  late: { watch_s: 1800, rise: 1.3 }, // the two late books: watched 30 min by 15 s curve readings, bought when the price is 1.3× its 21 s price
  streamHold_s: 600, // a PAPER position older than this leaves the full stream and is priced from its curve account every 15 s (7 Dec: a few long-held positions were most of the Helius bill — p95 17 MB, max 67 MB a coin); marked on the position; real-money positions never
  copyBook: false, // COPY-FIRST paper book off (owner 6 Dec 22:24 UK: copy trading is crowded) — flipski is recorded as a LABEL instead
  epoch: Date.UTC(2026, 11, 8, 2, 0, 0), // owner 8 Dec ~02:00 UK: start fresh with DEMAND-60 — results count from here (earlier rows: 6 Dec 22:25 UK epoch, all books, archived in OLDER.md / reports)
  d60: { at_s: 60, decideBy_s: 65, mcMin: 5000, mcMax: 15000, newBuyers: 7, netSol: 0.35, devSellFree_s: 20, tp: 2, stop: 0.7, hold_s: 1800 },
};
export const ALL_BOOKS = ["DEMAND-60", "EARLY-FLOW", "DEV-KEPT", "EF-AT-20", "QUIET-START", "DEV-OUT-RISE", "EF-ANYTIME", ...(F.copyBook ? ["COPY-FIRST"] : []), "DEV-ONLY", "OPEN", "STRICT", "RED-FLAG"];
export const STORY_BOOKS = ["STORY-VIEWS", "STORY-60", "STORY-NOW", "STORY-20K", "STORY-5M"]; // PAPER ONLY (owner 9 Dec 19:38 UK, step 1): story-qualified coins bought four ways — never sent to the live wallet
F.books = ["DEMAND-60", ...STORY_BOOKS, ...TOP_BOOKS]; // owner 8 Dec ~02:00 UK: DEMAND-60 the only book that DECIDES for the live wallet; 9 Dec: + the four story paper books
F.story = { watch_s: 600, mc20k: 20000, at5m_s: 300, viewsMin: 100, viewsMax: 10000 };
const ACTIVE = { has: (b) => F.books.includes(b) };
/** a standard pump.fun SOL curve: the feed says pool "pump" (when it says anything) and the reserves in the create message lie on the 30 SOL × 1.073B curve (constant product, ±3%) */
export const K_STD = 30 * 1.073e9;
export const stdCurve = (m) => { const vS = Number(m.vSolInBondingCurve), vT = Number(m.vTokensInBondingCurve); if (m.pool && m.pool !== "pump") return false; if (!(vS > 0 && vT > 0)) return false; return Math.abs((vS * vT) / K_STD - 1) <= 0.03 && vS >= 29.9; };
const POLS = { "COPY-FIRST": ["SRC", "P"], "DEMAND-60": ["A"], "STORY-60": ["A", "R2"], "STORY-NOW": ["A", "RUN"], "STORY-VIEWS": ["A"], "STORY-20K": ["A", "R2"], "STORY-5M": ["A", "R2"], "TOP-5": ["A"], "TOP-5-OPEN": ["A"], _: ["P", "P0", "R2", "T70"] };
export const polsOf = (b) => POLS[b] || POLS._;
const TW = /^https?:\/\/(www\.)?(x|twitter)\.com\/./i;

/** pump.fun constant product: tokens for SOL in (fees off the input) and SOL for tokens out (fees off the output) */
export const buyOut = (vS, vT, sol, fee = F.fee) => { const n = sol * (1 - fee); return (vT * n) / (vS + n); };
export const sellOut = (vS, vT, tok, fee = F.fee) => ((vS * tok) / (vT + tok)) * (1 - fee);

export function features(c) {
  let buyers = 0, inflow = 0, holders = 0; const bals = [];
  for (const [w, b] of c.bal) { if (b > 1e-6) { holders++; bals.push(b); } if (w === c.creator) continue; const s = c.sol.get(w) || 0; inflow += s; if (s >= 0.05 && b > 1e-6) buyers++; }
  bals.sort((a, b) => b - a); const top10 = bals.slice(0, 10).reduce((s, x) => s + x, 0) / F.supply;
  return { devSol: c.devSol, devPct: c.devTok / F.supply, tw: !!c.tw, buyers, inflow, holders, top10, px: c.vS0 > 0 && c.vT > 0 ? (c.vS / c.vT) / (c.vS0 / c.vT0) : null,
    devSold: c.devTok > 0 ? c.devSoldTok / c.devTok : 0, bundle: c.bundle, sniper: c.sniper, fees: c.vol * 0.0125, age_s: (c.now - c.t0) / 1000 };
}
export const RULES = {
  // EARLY-FLOW, the future live book (owner 6 Dec 15:30 UK): only 5–20 s after launch (flipski's best window: +236 SOL, 67% won) and
  // never a coin whose dev bought over 30% of supply (Clavicular: 69 SOL = 74.8%, relaunched and dumped 4 times in 20 min)
  "EARLY-FLOW": (f) => f.age_s >= 5 && f.devPct <= 0.3 && f.devSol >= 1 && f.tw && f.buyers >= 5 && f.inflow >= 3 && f.px != null && f.px <= 2 && f.top10 <= 0.3 && f.devSold <= 0.5,
  // PAPER TESTS from the first night on accurate data (owner's yes 7 Dec 07:44 UK; 662 coins: none of the 469 whose dev had sold 90%+ by 20 s
  // was 2× at 1 h; coins with 5+ buyers at 20 s were at a median 0.56× an hour later; the two biggest runners were quiet at 20 s):
  // DEV-KEPT  = EARLY-FLOW's rules looked at from 18 s, and the dev has sold at most 10% of its buy. EF-AT-20 = its control (dev sold ≤ half).
  "DEV-KEPT": (f) => f.age_s >= 18 && f.devSold <= 0.1 && f.devPct <= 0.3 && f.devSol >= 1 && f.tw && f.buyers >= 5 && f.inflow >= 3 && f.px != null && f.px <= 2 && f.top10 <= 0.3,
  "EF-AT-20": (f) => f.age_s >= 18 && f.devSold <= 0.5 && f.devPct <= 0.3 && f.devSol >= 1 && f.tw && f.buyers >= 5 && f.inflow >= 3 && f.px != null && f.px <= 2 && f.top10 <= 0.3,
  // QUIET-START and DEV-OUT-RISE are not decided here: lateWatch() picks the coin at 21 s and buys later, on a price rise (see there).
  // EF-ANYTIME (paper, for comparison): EARLY-FLOW as it was until 6 Dec 15:30 — any time in the first 20 s, any dev size
  "EF-ANYTIME": (f) => f.devSol >= 1 && f.tw && f.buyers >= 5 && f.inflow >= 3 && f.px != null && f.px <= 2 && f.top10 <= 0.3 && f.devSold <= 0.5,
  "DEV-ONLY": (f) => f.devSol >= 1 && f.tw,
  OPEN: (f) => f.devSol >= 1 && f.tw && f.holders >= 5 && f.inflow >= 1 && f.top10 <= 0.6,
  STRICT: (f) => f.devSol >= 1 && f.devPct >= 0.03 && f.tw && f.holders >= 5 && f.holders <= 30 && f.top10 <= 0.4 && (f.bundle || f.sniper) && f.fees >= 0.01 && f.inflow >= 3 && f.px != null && f.px <= 2,
  "RED-FLAG": (f) => f.devSol >= 1 && f.tw && [f.top10 > 0.4, !f.bundle && !f.sniper, f.holders < 5, f.fees < 0.01, f.devPct < 0.03].filter(Boolean).length <= 1,
};

export class Flip {
  constructor({ log = () => {}, file = null, apiKey = null, WebSocket = null, fetchImpl = globalThis.fetch, now = () => Date.now(), timers = true, rpcUrl = null, checkMax = 300, ledger = null, evalFile = null, labelFile = null, launchlog = null, solUsd = () => null, enrich = null, census = null, story = null } = {}) {
    Object.assign(this, { log, file, apiKey, WS: WebSocket, fetch: fetchImpl, now, timers, rpcUrl, checkMax, ledger, evalFile, labelFile, launchlog, solUsd, enrich, census, story }); this.val = []; this.valSt = { asked: 0, done: 0, failed: 0, bytes: 0 };
    this.coins = new Map(); this.recent = new Map(); this.pos = []; this.nid = 1; this.subs = new Set(); this.ws = null;
    this.st = { since: now(), creates: 0, dev1: 0, tradeMsgs: 0, flipMsgs: 0, migrations: 0, connects: 0, connected: false, lastMsg: null, errors: 0, lastErr: null, pp: null, tw_ok: 0, tw_fail: 0, signals: 0 };
    this.restore(); if (this.launchlog) this.st.launchlog = this.launchlog.st; // the launch log's counters (recording only)
  }
  // ---------- feed ----------
  start() {
    if (this.ledger) this.interrupt("restart — the trade stream is not continuous");
    if (!this.WS) { this.log("[flip] no WebSocket — not started"); return; }
    const url = "wss://pumpportal.fun/api/data" + (this.apiKey ? "?api-key=" + encodeURIComponent(this.apiKey) : "");
    const connect = () => { const ws = new this.WS(url); this.ws = ws; let up = false;
      ws.on("open", () => { up = true; this.st.connected = true; this.st.connects++; this.log("[flip] PumpPortal connected"); this.launchlog?.marker("connect");
        this.send({ method: "subscribeNewToken" }); this.send({ method: "subscribeMigration" }); if (this.apiKey && F.ppTrades) this.send({ method: "subscribeAccountTrade", keys: [FLIPSKI] });
        const keys = [...this.subs]; this.subs.clear(); if (F.ppTrades) { for (const k of keys) this.sub(k); } else if (keys.length) { this.send({ method: "unsubscribeTokenTrade", keys }); this.send({ method: "unsubscribeAccountTrade", keys: [FLIPSKI] }); this.interrupt("PumpPortal paid trade feed switched off"); } });
      ws.on("message", (d) => { try { this.onMsg(JSON.parse(d)); } catch (e) { this.st.errors++; this.st.lastErr = String(e.message).slice(0, 120); } });
      const down = (why) => { if (this.ws !== ws) return; this.ws = null; this.st.connected = false; this.launchlog?.marker("disconnect", why); this.log(`[flip] PumpPortal down (${why}) — reconnect in 5 s`); setTimeout(connect, up ? 5000 : 15000); };
      ws.on("close", () => down("closed")); ws.on("error", (e) => { this.st.lastErr = String(e.message).slice(0, 120); try { ws.close(); } catch {} down("error"); }); };
    connect();
    if (this.timers) { setInterval(() => { try { this.tick(); } catch (e) { this.st.errors++; this.st.lastErr = "tick " + e.message; } }, 1000).unref?.(); setInterval(() => this.save(), 30000).unref?.(); }
  }
  /** FLIPSKI ON HELIUS (6 Dec 16:05 UK): PumpPortal's wallet feed showed none of flipski's trades (its own FLASHX program; on-chain it traded at
   *  16:01) — so its successful transactions come from Helius's enhanced socket and are read with walletwatch's owner-based decoder. */
  startHelius(atlasUrl) {
    if (!atlasUrl || !this.WS) return; let backoff = 1000; const conn = () => { const ws = new this.WS(atlasUrl); this.hws = ws;
      ws.on("open", () => { backoff = 1000; this.st.helius = true; ws.send(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "transactionSubscribe", params: [{ accountInclude: [FLIPSKI], failed: false, vote: false }, { commitment: "confirmed", encoding: "jsonParsed", transactionDetails: "full", maxSupportedTransactionVersion: 1 }] })); });
      ws.on("message", async (b) => { let j; try { j = JSON.parse(b); } catch { return; } if (j.method !== "transactionNotification") return; const r = j.params?.result, tx = r?.transaction; if (!tx?.meta || tx.meta.err) return;
        this.st.heliusTx = (this.st.heliusTx || 0) + 1; if (!this.ww) this.ww = await import("../walletwatch.mjs");
        for (const x of this.ww.trades(tx, FLIPSKI)) { const post = (tx.meta.postTokenBalances || []).find((q) => q.owner === FLIPSKI && q.mint === x.mint);
          this.onMsg({ signature: r.signature, slot: r.slot ?? null, txType: x.side, mint: x.mint, traderPublicKey: FLIPSKI, tokenAmount: x.tokens, solAmount: x.sol, newTokenBalance: post ? Number(post.uiTokenAmount?.uiAmount ?? 0) : x.side === "sell" ? 0 : undefined, via: "helius" }); } });
      const again = () => { this.st.helius = false; setTimeout(conn, backoff); backoff = Math.min(backoff * 2, 30000); }; ws.on("close", again); ws.on("error", () => { try { ws.close(); } catch {} }); };
    conn();
  }
  /** paper positions that can no longer be replayed trade by trade: kept as INTERRUPTED (unresolved), never sold or dropped */
  interrupt(why, mint = null) { for (const p of this.pos) if ((!mint || p.mint === mint) && (p.state === "open" || p.state === "pending")) { p.state = "interrupted"; p.why = why; p.interruptT = this.now(); p.markAt = p.fillT ? +this.mark({ ...p, state: "open" }).toFixed(6) : null; } }
  send(o) { try { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); } catch {} }
  sub(mint) { if (this.subs.has(mint) || !this.apiKey || !F.ppTrades) return; this.subs.add(mint); this.send({ method: "subscribeTokenTrade", keys: [mint] }); }
  unsub(mint) { if (!this.subs.delete(mint)) return; this.send({ method: "unsubscribeTokenTrade", keys: [mint] }); }
  onMsg(m) {
    this.st.lastMsg = this.now();
    if (m.message || m.errors) { this.st.pp = String(m.message || JSON.stringify(m.errors)).slice(0, 160); return; }
    if (m.txType === "create") { try { this.launchlog?.launch(m); } catch {} return this.onCreate(m); } // LAUNCH LOG: every launch, before the 1-SOL filter (recording only)
    if (m.txType === "migrate" || (m.mint && m.pool && !m.txType && m.signature)) { try { this.launchlog?.migration(m); } catch {} this.st.migrations++; const c = this.coins.get(m.mint); if (c) c.migrated = this.now(); this.census?.migrated(m.mint, this.now(), "event"); try { this.live?.emergency(m.mint, "migrated — sold through Jupiter, the old curve is not used"); } catch {} return; }
    if (m.signature && m.mint && m.via !== "helius") { const c0 = this.coins.get(m.mint); if (c0 && this.now() - c0.t0 <= 60000) { if (!(c0.raw instanceof Set)) c0.raw = new Set(Array.isArray(c0.raw) ? c0.raw : []); c0.raw.add(m.signature); } } // RAW INGRESS: every signature PumpPortal sent for a watched coin, before any filtering (ChatGPT 17:49)
    if ((m.txType === "buy" || m.txType === "sell") && m.via !== "helius") this.st.ppRaw = (this.st.ppRaw || 0) + 1; // every trade message PumpPortal billed, duplicates included
    if (m.txType === "buy" || m.txType === "sell") { if (m.traderPublicKey === FLIPSKI) { const k = m.signature ? m.signature + m.mint : null; (this.flipSeen ||= new Set()); if (!k || !this.flipSeen.has(k)) { if (k) this.flipSeen.add(k); if (this.flipSeen.size > 5000) this.flipSeen.clear(); this.st.flipMsgs++; if (m.via === "helius") this.st.flipHelius = (this.st.flipHelius || 0) + 1; this.onFlip(m); } } if (this.coins.has(m.mint) && m.via !== "helius") { const k = m.signature ? m.signature + "|" + m.traderPublicKey + "|" + m.txType + "|" + m.tokenAmount : null; (this.tradeSeen ||= new Set());
        if (k && this.tradeSeen.has(k)) { this.st.dupes = (this.st.dupes || 0) + 1; return; } if (k) { this.tradeSeen.add(k); if (this.tradeSeen.size > 50000) this.tradeSeen.clear(); } this.st.tradeMsgs++; this.onTrade(m); } } // ChatGPT 6 Dec 16:19: a repeated message was counted twice; a Helius flipski trade (no reserves) wrongly marked the coin migrated
  }
  newCoin(m, t) { return { mint: m.mint, sym: m.symbol || "?", name: m.name || "", creator: m.traderPublicKey, t0: t, devSol: Number(m.solAmount) || 0, devTok: Number(m.initialBuy) || 0,
    pool: m.pool || null, std: stdCurve(m), // 10 Dec: the launch feed also carries coins of other launchpads / curve types the bot cannot price (205 of 450 STORY-NOW trades; 13 fake wins of 44–227×) — story and TOP books act on the standard pump.fun SOL curve only
    vS: Number(m.vSolInBondingCurve) || 30, vT: Number(m.vTokensInBondingCurve) || 1.073e9, vS0: Number(m.vSolInBondingCurve) || 30, vT0: Number(m.vTokensInBondingCurve) || 1.073e9,
    uri: m.uri || null, tw: null, bal: new Map(m.initialBuy > 0 ? [[m.traderPublicKey, Number(m.initialBuy)]] : []), sol: new Map(), devSoldTok: 0, vol: 0, bundle: false, sniper: false,
    decided: {}, trades: 0, migrated: null, now: t, lastT: t, flip: null, curve: m.bondingCurveKey || null, createSig: m.signature || null, pp: [], ready: !this.ledger }; }
  onCreate(m) {
    const t = this.now(); this.st.creates++; const dev = Number(m.solAmount) || 0;
    (this.byCreator ||= new Map()).set(m.traderPublicKey, (this.byCreator.get(m.traderPublicKey) || 0) + 1); if (this.byCreator.size > 50000) this.byCreator.delete(this.byCreator.keys().next().value);
    this.recent.set(m.mint, { m, t }); if (this.recent.size > 5000) for (const [k, v] of this.recent) { if (t - v.t > F.keepAll_s * 1000) this.recent.delete(k); else break; }
    if (dev < F.devMin) { if (this.story && this.ledger) { try { this.story.onLaunch(m, t, (link) => this.adopt(m, t, link)); } catch {} } return; } // STORY: a launch the books do not watch is still read for a tweet link (recording / paper only)
    this.st.dev1++; const c = this.newCoin(m, t); this.coins.set(m.mint, c); this.sub(m.mint); if (this.ledger) this.ledger.watch({ mint: c.mint, curve: c.curve, createSig: c.createSig, t0: t }); if (this.ledger) this.census?.launch(c); /* the launch census: recording only */ this.readTwitter(c); this.decide(c);
  }
  async readTwitter(c) { // the coin's metadata from several IPFS gateways at once — the first answer wins (ipfs.io alone timed out on 10 of 13, 6 Dec 15:05)
    if (!c.uri) return; const h = c.uri.match(/\/ipfs\/([^?#]+)/); const urls = h ? [c.uri, ...["https://dweb.link/ipfs/", "https://gateway.pinata.cloud/ipfs/", "https://cloudflare-ipfs.com/ipfs/", "https://4everland.io/ipfs/"].map((g) => g + h[1])] : [c.uri];
    const ac = new AbortController(), to = setTimeout(() => ac.abort(), 9000);
    urls.push("https://frontend-api-v3.pump.fun/coins/" + c.mint); // pump.fun's own copy of the metadata (twitter field) — another racer
    let readable = 0; const one = (u) => this.fetch(u, { signal: ac.signal }).then((r) => { if (!r.ok && r.ok !== undefined) throw new Error("HTTP " + r.status); return r.json(); }).then((j) => { readable++; const cands = [j?.twitter, j?.x, j?.extensions?.twitter, j?.website].filter((x) => typeof x === "string"); if (!cands.some((x) => TW.test(x.trim()))) throw new Error("no Twitter link here"); return { j, u }; }); // only a source WITH a link wins; "none" only when every source answered without one (ChatGPT 18:45)
    try { const { j, u } = await Promise.any(urls.map(one)); ac.abort(); clearTimeout(to);
      const cands = [j.twitter, j.x, j.extensions?.twitter, j.website].filter((x) => typeof x === "string"); const tw = cands.find((x) => TW.test(x.trim()));
      const g = (u.match(/^https?:\/\/([^/]+)/) || [])[1] || "?"; (this.st.tw_gw ||= {})[g] = (this.st.tw_gw[g] || 0) + 1; c.meta_ms = this.now() - c.t0;
      if (tw) { c.tw = { link: tw.trim(), t: this.now() }; this.census?.twitter(c.mint, "link", this.now()); this.st.tw_ok++; c.now = this.now(); this.decide(c); this.twCheck(c); try { this.story?.candidate(c); } catch {} } else { this.st.tw_none = (this.st.tw_none || 0) + 1; this.census?.twitter(c.mint, "none", this.now()); }
    } catch { clearTimeout(to); if (readable > 0) this.st.tw_none = (this.st.tw_none || 0) + 1; else this.st.tw_fail++; this.census?.twitter(c.mint, readable > 0 ? "none" : "unread", this.now()); }
  }
  /** WHO IS BEHIND THE LINK (owner 6 Dec 15:48 UK; his TwitterAPI.io key, src/tweet.mjs): the linked tweet's author and followers, whether it is
   *  an original, a quote, a repost or a reply and of whom (with their followers), or the profile / community linked. RECORDED ONLY — no book uses it yet. */
  async twCheck(c) {
    if (!this.tweet) { try { this.tweet = await import("../tweet.mjs"); } catch { this.tweet = false; } } if (!this.tweet || !this.tweet.tweetKeyOk()) return;
    const t0 = this.now(); let v = null; try { v = await this.tweet.tweetCheck(c.mint, c.tw.link, { search: false, replyInfo: false }); } catch {}
    if (!v?.ok) { this.st.twx_fail = (this.st.twx_fail || 0) + 1; return; } this.st.twx_ok = (this.st.twx_ok || 0) + 1;
    c.twx = { kind: v.kind, ms: this.now() - t0, at_s: +((this.now() - c.t0) / 1000).toFixed(1), best: v.best, accounts: v.accounts.slice(0, 4), tweet: v.tweet };
    for (const p of this.pos) if (p.mint === c.mint) p.twx = c.twx;
  }
  /** THE CHAIN CHECK v2 (src/flip/chaincheck.mjs; rebuilt 6 Dec 17:20 UK after ChatGPT's review): ~120 s after launch (indexing caught up),
   *  every transaction on the coin's curve from 15 s before to 25 s after our launch message, page by page while a cursor exists (8 pages
   *  at most — still more = TRUNCATED, left out); pump.fun's own TradeEvents compared one by one with PumpPortal's messages. Recording only. */
  async chainTxs(c) { // every transaction on the curve in the window, page by page while a cursor exists; 8+ pages → truncated
    const txs = []; let tok = null;
    for (let pg = 0; ; pg++) { if (pg >= 8) return { txs, truncated: true };
      const r = await this.fetch(this.rpcUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getTransactionsForAddress", params: [c.curve, { transactionDetails: "full", limit: 100, sortOrder: "asc", encoding: "json", maxSupportedTransactionVersion: 1, filters: { status: "succeeded", blockTime: { gte: Math.floor(c.t0 / 1000) - 15, lt: Math.floor(c.t0 / 1000) + 25 } }, ...(tok ? { paginationToken: tok } : {}) }] }) });
      const txt = await r.text(); this.valSt.bytes += txt.length; this.valSt.calls = (this.valSt.calls || 0) + 1; const j = JSON.parse(txt); if (j.error) throw new Error(j.error.message || "rpc error"); txs.push(...(j.result?.data || [])); tok = j.result?.paginationToken || null; if (!tok) return { txs, truncated: false }; } }
  async chainCheck(c) {
    this.valSt.asked++; let got;
    try { got = await this.chainTxs(c); } catch (e) { this.valSt.failed++; this.valSt.lastErr = String(e.message).slice(0, 120); return; }
    const txs = got.txs; if (got.truncated) { this.valSt.truncated = (this.valSt.truncated || 0) + 1; return; }
    try { const ct = chainTrades(txs, { mint: c.mint }); const range = { gte: Math.floor(c.t0 / 1000) - 15, lt: Math.floor(c.t0 / 1000) + 25 }; const r = compare(ct, c.pp || [], { creator: c.creator, devTokPP: c.devTok, rawSigs: c.raw || null, range });
      if (!r.complete) { this.valSt.incomplete = (this.valSt.incomplete || 0) + 1; (this.valSt.why ||= {})[r.why] = (this.valSt.why[r.why] || 0) + 1; return; }
      if (c.gap) { this.valSt.incomplete = (this.valSt.incomplete || 0) + 1; (this.valSt.why ||= {})["feed down during the watch"] = (this.valSt.why["feed down during the watch"] || 0) + 1; return; }
      const row = { mint: c.mint, sym: c.sym, t: c.t0, txs: txs.length, sigs: new Set(ct.trades.map((x) => x.sig)).size, fp: ct.trades.map((x) => x.sig + x.pos + (x.buy ? 1 : 0) + Math.round(x.tok * 1e6)).sort().join(","), stable: null, ...r }; c.valRow = row;
      this.val.push(row); if (this.val.length > 400) this.val.shift(); this.valSt.done++;
    } catch (e) { this.valSt.failed++; this.valSt.lastErr = "compare " + String(e.message).slice(0, 100); }
  }
  /** the same read again at +5 min (ChatGPT): does the chain's event set change once indexing has fully caught up? */
  async chainRecheck(c) { try { const got = await this.chainTxs(c); if (got.truncated) return; const ct = chainTrades(got.txs, { mint: c.mint }); if (!ct.complete) { c.valRow.stable = false; c.valRow.later = "incomplete"; return; } const fp = ct.trades.map((x) => x.sig + x.pos + (x.buy ? 1 : 0) + Math.round(x.tok * 1e6)).sort().join(","); c.valRow.stable = fp === c.valRow.fp; if (!c.valRow.stable) c.valRow.later = new Set(ct.trades.map((x) => x.sig)).size + " sigs"; } catch {} }
  valView() { const V = this.val, n = V.length; if (!n) return { ...this.valSt, n: 0 }; const sum = (f) => V.reduce((s, x) => s + f(x), 0);
    const dist = (k) => { const a = V.map((x) => Math.abs(x.diff?.[k] || 0)).sort((p, q) => p - q); return { median: a[Math.floor(a.length / 2)], p95: a[Math.min(a.length - 1, Math.floor(a.length * 0.95))], max: a[a.length - 1] }; };
    const ce = sum((x) => x.chain_events), seen = sum((x) => x.seen);
    return { ...this.valSt, n, chain_events: ce, seen, by20: ce ? +(sum((x) => x.by.s20) / ce).toFixed(4) : null, by40: ce ? +(sum((x) => x.by.s40) / ce).toFixed(4) : null, by60: ce ? +(sum((x) => x.by.s60) / ce).toFixed(4) : null, coverage: ce ? +(seen / ce).toFixed(4) : null, ambiguous: sum((x) => x.ambiguous), pp_unmatched: sum((x) => x.pp_unmatched),
      missed: ce - seen, missed_when: V.reduce((o, x) => { for (const [k, m] of Object.entries(x.missed_when || {})) o[k] = (o[k] || 0) + m; return o; }, {}), wrong_user: sum((x) => x.wrong_user), missed_raw: sum((x) => x.missed_raw || 0), rechecked: V.filter((x) => x.stable != null).length, changed_later: V.filter((x) => x.stable === false).length, missed_listed: sum((x) => (x.missed_sigs || []).length), dev_tok_mismatch: V.filter((x) => x.launch && x.launch.dev_tok_chain != null && Math.abs(x.launch.dev_tok_pp - x.launch.dev_tok_chain) > 1e-6).length, sol_gap: +sum((x) => x.sol_gap).toFixed(4),
      gaps: { buyers: dist("buyers"), inflow: dist("inflow"), holders: dist("holders"), top10: dist("top10") }, same_slot: V.filter((x) => x.facts.same_slot).length, early_2_slots: V.filter((x) => x.facts.early_2_slots).length, in_create_tx: V.filter((x) => x.facts.in_create_tx > 0).length,
      calls: this.valSt.calls || 0, mb: +(this.valSt.bytes / 1e6).toFixed(1), recent: V.slice(-25).reverse().map((x) => ({ ...x, fp: undefined })) }; }
  /** an event from the Helius ledger, in chain order; the dev's launch buy sets the coin's launch figures from the chain itself */
  onLedger(mint, ev) {
    const c = this.coins.get(mint); if (!c) return; this.st.ledgerEv = (this.st.ledgerEv || 0) + 1; try { this.census?.event(mint, ev, this.now()); } catch (e) { this.st.censusErr = String(e.message).slice(0, 80); }
    if (ev.inCreate && c.createSlot == null) c.createSlot = ev.slot;
    if (ev.inCreate && ev.buy && ev.user === c.creator && !c.devChecked) { c.devChecked = true; if (Math.abs(ev.tok - c.devTok) > 1e-6) this.st.devFix = (this.st.devFix || 0) + 1;
      c.bal.set(c.creator, (c.bal.get(c.creator) || 0) - c.devTok + ev.tok); c.devTok = ev.tok; c.devSol = ev.sol; c.vS0 = ev.vS; c.vT0 = ev.vT; if (!(c.trades > 0)) { c.vS = ev.vS; c.vT = ev.vT; } c.curveT = this.now(); return; }
    this.onTrade({ signature: ev.sig, txType: ev.buy ? "buy" : "sell", mint, traderPublicKey: ev.user, tokenAmount: ev.tok, solAmount: ev.sol, vSolInBondingCurve: ev.vS, vTokensInBondingCurve: ev.vT, slot: ev.slot, idx: ev.idx ?? null, via: "ledger" });
  }
  /** THE TWO LATE BOOKS (paper): at 21 s a coin with a Twitter link and a dev buy of 1 SOL–30% of supply becomes a candidate —
   *  QUIET-START: the dev has sold ≤10% and at most 1 other buyer so far; DEV-OUT-RISE: the dev has sold ≥90%. It leaves the stream and its
   *  curve is read every 15 s for 30 min; the first reading at ≥1.3× its 21 s price is the buy signal (filled at that reading's curve, fees
   *  in; exits on the 15 s readings — a SAMPLED path, marked ~15s). */
  lateWatch(c) { if (!ACTIVE.has("QUIET-START") && !ACTIVE.has("DEV-OUT-RISE")) return; if (!this.ledger || !c.curve || !c.tw || c.migrated) return; const f = features(c); if (!(f.devSol >= 1 && f.devPct <= 0.3)) return;
    const book = f.devSold <= 0.1 && f.buyers <= 1 ? "QUIET-START" : f.devSold >= 0.9 ? "DEV-OUT-RISE" : null; if (!book) return;
    c.watchBook = book; c.watchP = this.price(c); c.watchUntil = this.now() + F.late.watch_s * 1000; c.sampled = true; this.st.lateWatch = (this.st.lateWatch || 0) + 1; }
  /** paper positions past streamHold_s: their curve accounts read together every 15 s (a SAMPLED price path — a spike between two readings is not seen) */
  async sampleCurves() { const all = [...this.coins.values()].filter((c) => c.sampled && c.curve && !c.migrated); this.st.sampling = all.length;
    for (let k = 0; k < all.length; k += 100) { const L = all.slice(k, k + 100);
      try { const r = await this.fetch(this.rpcUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getMultipleAccounts", params: [L.map((c) => c.curve), { encoding: "base64" }] }) }); const j = await r.json();
        L.forEach((c, i) => { const raw = j.result?.value?.[i]?.data?.[0], b = raw ? Buffer.from(raw, "base64") : null; if (!b || b.length < 49) return; if (b[48] === 1) { c.migrated = this.now(); c.sampled = false; this.census?.migrated(c.mint, this.now(), "sampled"); this.interrupt("migrated while priced by 15 s readings", c.mint); return; }
          const vT = Number(b.readBigUInt64LE(8)) / 1e6, vS = Number(b.readBigUInt64LE(16)) / 1e9; if (!(vT > 0 && vS > 0)) return; if (Math.abs((vS * vT) / K_STD - 1) > 0.03) { this.st.badCurveRead = (this.st.badCurveRead || 0) + 1; return; } /* a reading off the standard curve is not a price (the 44–227× fake wins of 9–10 Dec) */ c.vT = vT; c.vS = vS; c.now = this.now(); c.lastT = c.now; c.curveT = c.now;
          if (c.watchBook && !c.watchHit && c.now <= c.watchUntil && this.price(c) >= F.late.rise * c.watchP) { c.watchHit = c.now; this.signal(c, c.watchBook, { late: true, rise: +(this.price(c) / c.watchP).toFixed(2), wait_s: Math.round((c.now - c.t0) / 1000), dev: +c.devSol.toFixed(2), devPct: +(c.devTok / F.supply * 100).toFixed(1) }); }
          this.manage(c); }); } catch (e) { this.st.lastErr = "curve readings: " + String(e.message).slice(0, 60); } } }
  onLedgerBreak(mint, why) { const c = this.coins.get(mint); if (c) c.ready = false; this.census?.gap(mint, why, this.now()); try { this.live?.emergency(mint, why); } catch {} this.st.ledgerBreaks = (this.st.ledgerBreaks || 0) + 1; this.interrupt(why, mint); }
  onLedgerReady(mint, info) { const c = this.coins.get(mint); if (!c) return; this.census?.ready(mint, this.now()); c.ready = true; c.readyInfo = info; c.now = this.now(); this.decide(c); }
  logEval(o) { if (!this.evalFile) return; try { appendFileSync(this.evalFile, JSON.stringify(o) + "\n"); } catch (e) { this.st.auditFail = (this.st.auditFail || 0) + 1; this.st.lastErr = "audit log: " + String(e.message).slice(0, 80); } }
  /** FLIPSKI AS A LABEL (owner 6 Dec 22:25 UK): for every coin the ledger watches, what was known at 5, 10 and 20 s (dev, buyers, inflow,
   *  holders, top 10, bundle/sniper from slots, volume, price, Twitter and who is behind it), and whether / when / how much flipski bought —
   *  so his coins can be compared with the ones he skipped. One row per coin, written at 21 s; a later flipski buy is added to the row. */
  snap(c) { const f = features(c); return { age_s: +f.age_s.toFixed(1), dev: +f.devSol.toFixed(3), devPct: +(f.devPct * 100).toFixed(2), buyers: f.buyers, inflow: +f.inflow.toFixed(3), holders: f.holders, top10: +(f.top10 * 100).toFixed(1),
    px: f.px != null ? +f.px.toFixed(3) : null, devSold: +(f.devSold * 100).toFixed(0), bundle: !!f.bundle, sniper: !!f.sniper, vol: +c.vol.toFixed(3), trades: c.trades, tw: !!c.tw }; }
  flipLabel(c, m) { const t = this.now(), age = +((t - c.t0) / 1000).toFixed(1); const row = this.labelBy?.get(c.mint);
    const at = c.ready && !c.viaFlip ? this.snap(c) : null; const fl = { det_t: t, sig: m.signature || null, slot: m.slot ?? null, age_s: age, at_is: "state when his trade was DETECTED — may already include his own buy", first_sol: +(Number(m.solAmount) || 0).toFixed(3), at };
    if (row) { if (!row.flip) { row.flip = fl; row.flip_late = true; } return; } c.flipAt = fl; }
  labelRow(c) { const twx = c.twx ? { kind: c.twx.kind, user: c.twx.tweet?.author || c.twx.best?.user || null, followers: c.twx.tweet?.author_followers ?? c.twx.best?.followers ?? null, type: c.twx.tweet?.type || (c.twx.best ? "profile" : c.twx.kind), of: c.twx.tweet?.of?.user || null } : null;
    const row = { mint: c.mint, sym: c.sym, name: c.name, creator: c.creator, t0: c.t0, tw: c.tw?.link || null, twx, s5: c.s5 || null, s10: c.s10 || null, s20: this.snap(c), p_ref_age_s: +((this.now() - c.t0) / 1000).toFixed(1), flip: c.flipAt || null }; // p_ref: the price the outcome multiples are measured against, taken now (≈21 s), with its real age
    (this.labels ||= []).push(row); if (this.labels.length > 5000) this.labels.shift(); (this.labelBy ||= new Map()).set(c.mint, row); if (this.labelBy.size > 5000) this.labelBy.delete(this.labelBy.keys().next().value);
    row.seen_before = (this.byCreator?.get(c.creator) || 1) - 1; // this creator's earlier launches seen by the bot since it started
    if (this.labelFile) { try { appendFileSync(this.labelFile, JSON.stringify(row) + "\n"); } catch {} }
    if (this.enrich) { const buyers = []; for (const x of c.pp || []) if (x.buy && x.trader !== c.creator && !buyers.includes(x.trader)) buyers.push(x.trader); this.enrich.enrich(row, buyers); this.enrich.track(row, c.curve, this.price(c)); } }
  onOutcome(mint, min, o) { for (const p of this.pos) if (p.mint === mint && p.entryPx && o.px != null) (p.out ||= {})["m" + min] = { mc: o.mc, x: +(o.px / p.entryPx).toFixed(3) }; }
  labelView() { const L = this.labels || [], F1 = L.filter((r) => r.flip), F0 = L.filter((r) => !r.flip); const med = (a) => { a = a.filter((x) => x != null && Number.isFinite(x)).sort((p, q) => p - q); return a.length ? a[Math.floor(a.length / 2)] : null; };
    const share = (a, f) => (a.length ? +(a.filter(f).length / a.length).toFixed(3) : null);
    const g = (a) => ({ n: a.length, dev: med(a.map((r) => r.s5?.dev)), devPct: med(a.map((r) => r.s5?.devPct)), buyers5: med(a.map((r) => r.s5?.buyers)), inflow5: med(a.map((r) => r.s5?.inflow)), holders5: med(a.map((r) => r.s5?.holders)), top10_5: med(a.map((r) => r.s5?.top10)),
      vol10: med(a.map((r) => r.s10?.vol)), px5: med(a.map((r) => r.s5?.px)), devSold20: med(a.map((r) => r.s20?.devSold)), bundle: share(a, (r) => r.s5?.bundle), sniper: share(a, (r) => r.s5?.sniper), tw: share(a, (r) => !!r.tw), followers: med(a.map((r) => r.twx?.followers)),
      tweetPost: share(a, (r) => r.twx?.type === "original"), tweetReply: share(a, (r) => r.twx?.type === "reply"), px20: med(a.map((r) => r.s20?.px)),
      devTx: med(a.map((r) => r.dev?.tx_n)), devAge: med(a.map((r) => r.dev?.age_h)), devNew: share(a.filter((r) => r.dev), (r) => r.dev.age_h != null && r.dev.age_h < 1), fundSol: med(a.map((r) => r.dev?.fund_sol)), devCreated: med(a.map((r) => r.dev?.created)), devMigrated: share(a.filter((r) => r.dev?.created != null), (r) => r.dev.migrated > 0), seenBefore: med(a.map((r) => r.seen_before)),
      freshEarly: med(a.map((r) => (r.early && r.early.n ? r.early.fresh / r.early.n : null))), x5: med(a.map((r) => r.out?.m5?.x)), x60: med(a.map((r) => r.out?.m60?.x)), mc60: med(a.map((r) => r.out?.m60?.mc)), run2x: share(a.filter((r) => r.out?.m60), (r) => r.out.m60.x >= 2), dead60: share(a.filter((r) => r.out?.m60), (r) => r.out.m60.x != null && r.out.m60.x < 0.5), n60: a.filter((r) => r.out?.m60).length });
    return { enrich: this.enrich ? this.enrich.st : null, flip: g(F1), rest: g(F0), flipAge: med(F1.map((r) => r.flip.age_s)), flipSol: med(F1.map((r) => r.flip.first_sol)), recentFlip: F1.slice(-15).reverse() }; }
  onTrade(m) {
    const c = this.coins.get(m.mint), t = this.now(); c.now = t; c.lastT = t; c.trades++;
    const w = m.traderPublicKey, tok = Number(m.tokenAmount) || 0, sol = Number(m.solAmount) || 0, buy = m.txType === "buy";
    if (m.newTokenBalance != null && Number.isFinite(Number(m.newTokenBalance))) c.bal.set(w, Number(m.newTokenBalance)); else c.bal.set(w, (c.bal.get(w) || 0) + (buy ? tok : -tok));
    c.sol.set(w, (c.sol.get(w) || 0) + (buy ? sol : -sol)); c.vol += sol;
    if (!buy && w === c.creator) c.devSoldTok += tok;
    { const age = (t - c.t0) / 1000; // DEMAND-60 counters (receipt time, as the decision itself)
      if (!buy && w === c.creator && age < F.d60.devSellFree_s) c.devSellsBy20 = (c.devSellsBy20 || 0) + tok;
      if (w !== c.creator) { if (!(c.seenB instanceof Set)) c.seenB = new Set(); if (buy && !c.seenB.has(w)) { c.seenB.add(w); if (age >= 20 && age < F.d60.at_s) c.nb2060 = (c.nb2060 || 0) + 1; }
        if (age >= 20 && age < F.d60.at_s) c.net2060 = (c.net2060 || 0) + (buy ? sol : -sol); } }
    if (buy && w !== c.creator) { if (m.slot != null && c.createSlot != null) { if (m.slot === c.createSlot) c.bundle = true; if (m.slot - c.createSlot <= 5) c.sniper = true; } else { const dt = t - c.t0; if (dt <= 400) c.bundle = true; if (dt <= 2000) c.sniper = true; } } // ledger: bundle = same slot as the creation, sniper = within 5 slots (~2 s)
    const vS = Number(m.vSolInBondingCurve), vT = Number(m.vTokensInBondingCurve);
    const old = m.slot != null && c.lastSlot != null && (m.slot < c.lastSlot || (m.slot === c.lastSlot && m.idx != null && c.lastIdx != null && m.idx < c.lastIdx)); // a notification that arrives out of chain order never moves the price back
    if (vS > 0 && vT > 0 && old) this.st.lateOrder = (this.st.lateOrder || 0) + 1; else if (vS > 0 && vT > 0) { c.vS = vS; c.vT = vT; c.pxTrade = null; c.curveT = t; if (m.slot != null) { c.lastSlot = m.slot; c.lastIdx = m.idx ?? null; } } else if (tok > 0 && sol > 0 && (c.migrated || (m.pool && m.pool !== "pump"))) { c.pxTrade = sol / tok; if (!c.migrated) c.migrated = t; c.pxApprox = true; } else this.st.noReserves = (this.st.noReserves || 0) + 1; // after migration: last trade's price
    if (t - c.t0 <= F.window_s * 1000) { this.decide(c); }
    if (this.live && c.liveOrder != null && !c.migrated && c.pxTrade == null) this.live.manage(c.mint, (tok) => this.valueOf(c, tok), this.price(c)).catch((e) => { this.st.lastErr = "live exit: " + String(e.message).slice(0, 80); });
    if (c.pp && m.signature && t - c.t0 <= 60000) c.pp.push({ sig: m.signature, trader: w, buy, sol, tok, at: t - c.t0 }); // the log the chain check compares (every message, with when it arrived)
    this.manage(c);
  }
  price(c) { return c.pxTrade != null ? c.pxTrade : c.vS / c.vT; }
  valueOf(c, tok) { return c.pxTrade != null ? c.pxTrade * tok * (1 - F.fee) : sellOut(c.vS, c.vT, tok); }
  costIn(c, sol) { return c.pxTrade != null ? (sol * (1 - F.fee)) / c.pxTrade : buyOut(c.vS, c.vT, sol); }
  // ---------- flipski ----------
  onFlip(m) {
    const t = this.now(), tok = Number(m.tokenAmount) || 0, buy = m.txType === "buy";
    let c = this.coins.get(m.mint);
    if (!c) { const r = this.recent.get(m.mint); c = this.newCoin(r ? r.m : { mint: m.mint, traderPublicKey: null, symbol: "?", solAmount: 0, initialBuy: 0 }, r ? r.t : t); c.unknownStart = !r; c.viaFlip = true; this.st.flipLowDev = (this.st.flipLowDev || 0) + 1; /* flipski bought a coin the books did not watch (dev under 1 SOL or older) */ this.coins.set(m.mint, c); this.sub(m.mint); if (this.ledger && r) this.ledger.watch({ mint: c.mint, curve: c.curve, createSig: c.createSig, t0: c.t0 }); if (r) this.readTwitter(c); }
    const vS = Number(m.vSolInBondingCurve), vT = Number(m.vTokensInBondingCurve); if (vS > 0 && vT > 0) { c.vS = vS; c.vT = vT; c.curveT = t; }
    const f = c.flip || (c.flip = { tok: 0, first: null, sells: 0 });
    const before = f.tok; const after = m.newTokenBalance != null && Number.isFinite(Number(m.newTokenBalance)) ? Number(m.newTokenBalance) : before + (buy ? tok : -tok); f.tok = Math.max(0, after); f.max = Math.max(f.max || 0, f.tok);
    if (buy && f.first == null) { f.first = t; const age = (t - c.t0) / 1000; this.flipLabel(c, m); if (F.copyBook) this.signal(c, "COPY-FIRST", { flip_age_s: +age.toFixed(1), dev: c.devSol, zero_delay: true }); }
    if (buy) { f.sol = (f.sol || 0) + (Number(m.solAmount) || 0); f.buys = (f.buys || 0) + 1; }
    if (!buy) { f.sells++; const prev = Math.max(before, f.tok + tok); const frac = prev > 0 ? Math.min(1, tok / prev) : 1; for (const p of this.pos) if (p.mint === c.mint && p.book === "COPY-FIRST" && p.pol === "SRC" && p.state === "open") this.trigger(p, f.tok <= 1e-6 ? 1 : frac, "flipski sold " + Math.round(frac * 100) + "%"); }
  }
  // ---------- decisions and fills ----------
  /** STORY: a coin whose creator bought under 1 SOL but whose metadata links to a tweet joins the watch — for the census and the story paper
   *  books ONLY (devSol stays under devMin, so no other book, no label row and no live decision ever sees it). */
  adopt(m, t, link) { if (this.coins.has(m.mint) || !this.ledger) return; const c = this.newCoin(m, t); c.storyOnly = true; c.tw = { link, t: this.now() }; this.coins.set(m.mint, c); this.st.storyAdopted = (this.st.storyAdopted || 0) + 1;
    this.ledger.watch({ mint: c.mint, curve: c.curve, createSig: c.createSig, t0: t }); this.census?.launch(c); this.census?.twitter(c.mint, "link", this.now()); try { this.story.candidate(c); } catch {} }
  storyOk(c) { const lc = this.ledger ? this.ledger.coins.get(c.mint) : null; return !!(c.ready && !c.migrated && c.pxTrade == null && (!this.ledger || (lc && lc.ready && !lc.broken))); }
  /** the story grade arrived: STORY-NOW (paper) buys a qualified coin at once when its chain record is complete and it is under 60 s old; a qualified coin is then followed 10 min for the $20K and 5-minute comparisons */
  storyGrade(mint) { const c = this.coins.get(mint); if (!c || c.viaFlip || c.topOnly || this.now() - c.t0 > 75000 /* a verdict that arrives minutes later (TOP-5 look) does not start the launch-time story books */) return; const t = this.now(), q = this.story.qualified(mint); if (!q?.ok) return;
    if (!c.std) { this.st.storyOtherCurve = (this.st.storyOtherCurve || 0) + 1; this.story.decision(mint, { book: "STORY-NOW", ok: false, age_s: +((t - c.t0) / 1000).toFixed(1), why: "not a standard pump.fun curve — cannot be priced" }); return; } c.storyWatch = c.t0 + F.story.watch_s * 1000;
    if (c.decided["STORY-NOW"]) return; // one STORY-NOW decision a coin (a second grading does not buy again)
    const E = this.story.entry?.(mint) || null, base = this.storyOk(c) && t - c.t0 <= 60000, room = base && this.story.basket(mint, false, "STORY-NOW"), ok = base && room; c.decided["STORY-NOW"] = t;
    this.story.decision(mint, { book: "STORY-NOW", ok, age_s: +((t - c.t0) / 1000).toFixed(1), why: ok ? null : !base ? (t - c.t0 > 60000 ? "graded after 60 s" : "chain record not complete") : "3 coins of this story already bought" });
    if (ok) { this.story.basket(mint, true, "STORY-NOW"); this.signal(c, "STORY-NOW", { story: q.how, E, ...slim(features(c)) }, true); }
    // STORY-VIEWS (paper, frozen 10 Dec 16:46 UK): the same buy, only when the linked tweet had 100 to 9,999 views at the launch reading; its own 3-a-story budget
    const v = E?.views, vOk = base && v != null && v >= F.story.viewsMin && v < F.story.viewsMax, vRoom = vOk && this.story.basket(mint, false, "STORY-VIEWS");
    this.story.decision(mint, { book: "STORY-VIEWS", ok: !!(vOk && vRoom), age_s: +((t - c.t0) / 1000).toFixed(1), why: vOk && vRoom ? null : !base ? "not buyable" : !vOk ? "tweet views at launch " + (v ?? "unknown") + " — outside 100–9,999" : "3 coins of this story already bought" });
    if (vOk && vRoom) { this.story.basket(mint, true, "STORY-VIEWS"); c.decided["STORY-VIEWS"] = t; this.signal(c, "STORY-VIEWS", { story: q.how, E, ...slim(features(c)) }, true); } }
  /** STORY-60 (paper): once, at 60 s — the frozen demand rule on a story-qualified coin (no creator-buy requirement), at most 3 coins a story */
  decideStory(c) { if (c.s60 || c.viaFlip || !c.std) return; const t = this.now(), age = (t - c.t0) / 1000; if (age < F.d60.at_s) return; c.s60 = t; const q = this.story.qualified(c.mint), why = [];
    const u = Number(this.solUsd?.()) || null, mc = u && c.vT > 0 && c.pxTrade == null ? (c.vS / c.vT) * F.supply * u : null, f0 = features(c), f = { mc: mc != null ? Math.round(mc) : null, nb2060: c.nb2060 || 0, net2060: +(c.net2060 || 0).toFixed(4), devSellsBy20: c.devSellsBy20 || 0, buyers: f0.buyers, holders: f0.holders, top10: +(f0.top10 * 100).toFixed(1), devSold: +(f0.devSold * 100).toFixed(0), inflow: +f0.inflow.toFixed(3) };
    if (age > F.d60.decideBy_s) why.push("past the decision time"); if (!this.storyOk(c)) why.push("chain record not complete"); if (!q) why.push("story not graded by 60 s"); else if (!q.ok) why.push("story: " + q.why);
    if (mc == null) why.push("no market cap"); else if (!(mc >= F.d60.mcMin && mc < F.d60.mcMax)) why.push("market cap outside $5–15K"); if (f.devSellsBy20 > 0) why.push("creator sold before 20 s"); if (f.nb2060 < F.d60.newBuyers) why.push("new buyers 20–60 s < 7"); if (f.net2060 < F.d60.netSol) why.push("net buying 20–60 s < 0.35 SOL");
    if (!why.length && !this.story.basket(c.mint)) why.push("already 3 coins bought on this story"); const ok = !why.length; this.story.decision(c.mint, { book: "STORY-60", ok, age_s: +age.toFixed(1), why: ok ? null : why, f });
    this.st.s60 = this.st.s60 || { looked: 0, passed: 0 }; this.st.s60.looked++; if (ok) { this.st.s60.passed++; this.story.basket(c.mint, true); c.decided["STORY-60"] = t; this.signal(c, "STORY-60", f, true); } }
  /** a story-qualified coin's two later comparisons (paper): the first reading at or above $20K within 10 min; and at 5 min */
  storyLate(c) { const t = this.now(); if (!c.storyWatch || !c.std || c.migrated || c.pxTrade != null) return; const u = Number(this.solUsd?.()) || null, mc = u && c.vT > 0 ? (c.vS / c.vT) * F.supply * u : null, age = +((t - c.t0) / 1000).toFixed(1);
    if (!c.decided["STORY-20K"] && mc != null && mc >= F.story.mc20k && t <= c.storyWatch && t - (c.curveT || 0) < 20000) { c.decided["STORY-20K"] = t; this.story.decision(c.mint, { book: "STORY-20K", ok: true, age_s: age, f: { mc: Math.round(mc) } }); this.signal(c, "STORY-20K", { mc: Math.round(mc), age_s: age }, true); }
    if (!c.decided["STORY-5M"] && t - c.t0 >= F.story.at5m_s * 1000) { c.decided["STORY-5M"] = t; const ok = mc != null && t - (c.curveT || 0) < 20000; this.story.decision(c.mint, { book: "STORY-5M", ok, age_s: age, why: ok ? null : "no fresh price at 5 min", f: { mc: mc != null ? Math.round(mc) : null } }); if (ok) this.signal(c, "STORY-5M", { mc: Math.round(mc), age_s: age }, true); } }
  decide(c) {
    if (c.devSol < F.devMin || !c.ready || c.migrated) return; if (this.ledger) { const lc = this.ledger.coins.get(c.mint); if (!lc || !lc.ready || lc.broken) return; } // fail closed (ChatGPT 22:42): the coin's own ledger must be present, ready and unbroken; never on a migrated coin's old curve
    const f = features(c); if (f.age_s > F.window_s) return; // ledger mode: decisions only once the chain record is complete (watermark)
    for (const b of Object.keys(RULES)) if (ACTIVE.has(b) && !c.decided[b] && RULES[b](f)) { c.decided[b] = this.now(); this.signal(c, b, f); }
  }
  /** DEMAND-60: one decision per coin, at the first tick at or after 60 s (never after decideBy_s — then it is logged not decidable) */
  decide60(c) { if (!ACTIVE.has("DEMAND-60") || c.d60 || c.viaFlip) return; const t = this.now(), age = (t - c.t0) / 1000; if (age < F.d60.at_s) return; c.d60 = { t, age_s: +age.toFixed(1) };
    const lc = this.ledger ? this.ledger.coins.get(c.mint) : null, why = [];
    if (age > F.d60.decideBy_s) why.push("past the decision time"); if (this.ledger && (!lc || !lc.ready || lc.broken)) why.push("chain ledger not complete"); if (!c.ready) why.push("not ready"); if (c.migrated) why.push("migrated");
    const u = Number(this.solUsd?.()) || null, mc = u && c.vT > 0 && c.pxTrade == null ? (c.vS / c.vT) * F.supply * u : null;
    const f = { ...features(c), mc, sol_usd: u, tw_ms: c.tw ? c.tw.t - c.t0 : null, devSellsBy20: c.devSellsBy20 || 0, nb2060: c.nb2060 || 0, net2060: +(c.net2060 || 0).toFixed(4) };
    if (!why.length) { if (mc == null) why.push("no SOL/USD"); else if (!(mc >= F.d60.mcMin && mc < F.d60.mcMax)) why.push("market cap outside $5–15K"); if (!(c.devSol > 0)) why.push("no creator buy");
      if (!c.tw || f.tw_ms > F.d60.at_s * 1000) why.push("no Twitter link by 60 s"); if (f.devSellsBy20 > 0) why.push("creator sold before 20 s"); if (f.nb2060 < F.d60.newBuyers) why.push("new buyers 20–60 s < 7"); if (f.net2060 < F.d60.netSol) why.push("net buying 20–60 s < 0.35 SOL"); }
    const ok = !why.length; this.logEval({ kind: ok ? "pass" : "d60_no", rule: "DEMAND-60", t, age_ms: t - c.t0, mint: c.mint, sym: c.sym, book: "DEMAND-60", why: ok ? null : why, f: { ...slim(f), mc: mc != null ? Math.round(mc) : null, sol_usd: u, tw_ms: f.tw_ms, devSellsBy20: f.devSellsBy20, nb2060: f.nb2060, net2060: f.net2060 } });
    this.st.d60 = this.st.d60 || { looked: 0, passed: 0, why: {} }; this.st.d60.looked++; if (ok) this.st.d60.passed++; else for (const w of why) this.st.d60.why[w] = (this.st.d60.why[w] || 0) + 1;
    if (ok) { c.decided["DEMAND-60"] = t; this.signal(c, "DEMAND-60", f, true); } }
  signal(c, book, f, noLog = false) {
    if (!noLog) this.logEval({ kind: "pass", rule: "flip-v2-ledger", t: this.now(), age_ms: this.now() - c.t0, mint: c.mint, sym: c.sym, book, source: this.ledger ? "helius-ledger" : "pumpportal", watermark: c.readyInfo || null, f });
    this.st.signals++; const t = this.now(), px = this.price(c);
    if (this.live && this.ledger && c.ready && !c.viaFlip && !c.sampled && !STORY_BOOKS.includes(book) && !TOP_BOOKS.includes(book) /* the story and TOP-5 books are PAPER ONLY */) this.live.onSignal({ mint: c.mint, book, sym: c.sym, minTok: Math.floor(buyOut(c.vS, c.vT, 0.01) * 1e6 * 0.7), /* at least 85% of the fee-adjusted tokens the curve gives now (≤ ~18% worse price); below it the buy is refused */ evidence: { age_ms: t - c.t0, watermark: c.readyInfo || null, f: slim(f), px } }).then((r) => { if (r.id != null) { c.liveOrder = r.id; this.st.liveBuys = (this.st.liveBuys || 0) + 1; } }).catch((e) => { this.st.lastErr = "live buy: " + String(e.message).slice(0, 80); });
    for (const d of F.delays) for (const pol of polsOf(book)) {
      const p = { id: this.nid++, book, delay: d, pol, mint: c.mint, sym: c.sym, sigT: t, sigPx: px, sigPx0: !c.viaFlip, age_s: +((t - c.t0) / 1000).toFixed(1), f: d === F.primaryDelay ? slim(f) : undefined,
        state: "pending", cost: F.stake + F.txCost, tok: 0, tok0: 0, got: 0, high: null, half: false, rec: false, pend: null, exits: [], twx: c.twx };
      this.pos.push(p); this.at(d * 1000, () => this.fill(p));
    }
    if (book === "COPY-FIRST") { // the zero-delay benchmark: bought at the curve right after flipski's own buy
      const z = { id: this.nid++, book, delay: 0, pol: "SRC", mint: c.mint, sym: c.sym, sigT: t, sigPx: px, sigPx0: !c.viaFlip, age_s: +((t - c.t0) / 1000).toFixed(1), state: "pending", cost: F.stake + F.txCost, tok: 0, tok0: 0, got: 0, high: null, half: false, rec: false, pend: null, exits: [], bench: true };
      this.pos.push(z); this.fill(z); } // zero delay: the first curve reading after flipski's buy
  }
  at(ms, fn) { if (this.timers) setTimeout(fn, ms); else (this.queue ||= []).push({ t: this.now() + ms, fn }); }
  runQueue() { if (!this.queue) return; const t = this.now(); const due = this.queue.filter((q) => q.t <= t); this.queue = this.queue.filter((q) => q.t > t); for (const q of due) q.fn(); }
  fill(p) {
    const c = this.coins.get(p.mint); if (!c || p.state !== "pending") return;
    const lc = this.ledger ? this.ledger.coins.get(p.mint) : null; // fail closed: in ledger mode the coin's own ledger must be present, ready and unbroken at the fill
    const down = c.sampled ? this.now() - (c.curveT || 0) > 40000 /* a late-book coin: its latest 15 s reading must be fresh */ : this.ledger ? (!lc || !lc.ready || lc.broken || (this.ledger.st && !this.ledger.st.up)) : (this.timers && (!this.st.connected || this.now() - (this.st.lastMsg || 0) > 5000));
    if (down || c.migrated) { p.state = "missed"; p.why = c.migrated ? "migrated before the fill — old curve not used" : "data feed not complete at the fill — not counted as a fill"; p.closeT = this.now(); this.st.feedMiss = (this.st.feedMiss || 0) + 1; return; }
    if (c.viaFlip && !(c.curveT >= p.sigT)) { if (this.now() - p.sigT < 8000) return this.at(500, () => this.fill(p)); p.state = "missed"; p.why = "no curve reading within 8 s of flipski's buy"; p.closeT = this.now(); return; }
    const px = p.sigPx0 ? this.price(c) : (p.sigPx = this.price(c));
    if (px >= p.sigPx * F.missMove) { p.state = "missed"; p.why = `price ${(px / p.sigPx).toFixed(2)}× the decision price by the fill`; p.closeT = this.now(); return; }
    p.tok = p.tok0 = this.costIn(c, F.stake); p.fillT = this.now(); p.entryPx = px; p.high = px; p.state = "open"; if (c.sampled) p.sampled = true; p.fillX = +(px / p.sigPx).toFixed(4);
    if (p.pol === "SRC" && c.flip && c.flip.max > 0 && c.flip.tok < c.flip.max) { const gone = 1 - c.flip.tok / c.flip.max; this.trigger(p, c.flip.tok <= 1e-6 ? 1 : gone, `flipski had sold ${Math.round(gone * 100)}% before our fill`); }
  }
  // ---------- exits ----------
  manage(c) { for (const p of this.pos) if (p.mint === c.mint && p.state === "open") this.check(p, c); }
  check(p, c) {
    if (p.pend) return; const t = this.now(), px = this.price(c); if (px > p.high) p.high = px;
    const V = this.valueOf(c, p.tok), held = (t - p.fillT) / 1000, x = px / p.entryPx;
    if (p.pol === "A") { if (held >= F.d60.hold_s) return this.trigger(p, 1, "30 min"); if (x >= F.d60.tp) return this.trigger(p, 1, "2×"); if (x <= F.d60.stop) return this.trigger(p, 1, "stop 0.70×"); return; } // DEMAND-60 exit A
    if (p.pol === "RUN") { // the runner exit on the same buys (ChatGPT 10 Dec): same 0.70× stop and 30 min; at 2× sell half once; the rest trails 30% below its high
      if (held >= F.d60.hold_s) return this.trigger(p, 1, "30 min"); if (!p.half) { if (x <= F.d60.stop) return this.trigger(p, 1, "stop 0.70×"); if (x >= F.d60.tp) return this.trigger(p, 0.5, "half at 2×", () => (p.half = true)); return; } if (px <= p.high * 0.7) this.trigger(p, 1, "30% trail"); return; }
    if (held >= 86400) return this.trigger(p, 1, "24 h");
    if (p.pol === "SRC") return;
    if (p.pol === "T70") { if (px <= p.high * 0.3) this.trigger(p, 1, "70% trail"); return; }
    if (p.got + V - F.txCost <= 0.8 * p.cost) return this.trigger(p, 1, "floor 0.8×"); // realised + what is left (after the next sale's cost) ≤ 0.8 × cost — also after a half sale (ChatGPT 18:45)
    if ((p.pol === "P" || p.pol === "R2") && !p.half && !p.rec && held >= 180 && p.got + V <= 1.1 * p.cost) return this.trigger(p, 1, "180 s, ≤1.10×");
    if (p.pol === "R2") { if (!p.rec && V >= 2 * p.cost) return this.trigger(p, Math.min(1, (p.cost + F.txCost) / V), "stake back at 2×", () => (p.rec = true)); if (p.rec && px <= p.high * 0.7) this.trigger(p, 1, "30% trail"); return; }
    if (!p.half && x >= 1.5) return this.trigger(p, 0.5, "half at 1.5×", () => (p.half = true));
    if (p.half && px <= p.high * 0.7) this.trigger(p, 1, "30% trail");
  }
  trigger(p, frac, why, after = null) {
    if (p.pend || p.state !== "open") return; p.pend = { frac, why, t: this.now() };
    const run = () => { const c = this.coins.get(p.mint); if (!c || p.state !== "open") { p.pend = null; return; }
      const sell = frac >= 1 ? p.tok : p.tok * frac, got = this.valueOf(c, sell) - F.txCost; p.tok -= sell; p.got += got; p.exits.push({ t: this.now(), frac: +frac.toFixed(3), why, sol: +got.toFixed(6) }); p.pend = null; if (after) after();
      if (p.tok <= p.tok0 * 1e-6 || frac >= 1) { p.tok = 0; p.state = "closed"; p.closeT = this.now(); p.res = p.got - p.cost; } };
    if (p.bench) run(); else this.at(F.exitDelay_s * 1000, run);
  }
  tick() {
    this.runQueue(); const t = this.now(); if (!this.st.clean2) this.st.clean2 = t; /* the four-book page counts buys from here: standard curves only, 3 a story, verdict saved at entry */ if (this.story && this.rpcUrl && this.ledger && this.st.connected && t - (this.lastTop || this.st.since) >= TOP.every_s * 1000 && !this.topBusy) { this.lastTop = t; this.topBusy = true; topRound(this).catch((e) => { this.st.lastErr = "top5: " + String(e.message).slice(0, 60); }).finally(() => { this.topBusy = false; }); } /* TOP-5 (paper): every 5 min */ if (this.story) { try { this.story.tick(); } catch (e) { this.st.storyErr = String(e.message).slice(0, 80); } } if (this.enrich) this.enrich.tick(); if (this.census) { try { this.census.tick(); } catch (e) { this.st.censusErr = String(e.message).slice(0, 80); } } if (this.rpcUrl && this.ledger && t - (this.lastSample || 0) >= 15000) { this.lastSample = t; this.sampleCurves(); } if (this.live) this.live.tick().catch((e) => { this.st.lastErr = "live tick: " + String(e.message).slice(0, 80); });
    for (const c of this.coins.values()) { c.now = t;
      if (c.devSol >= F.devMin && t - c.t0 <= F.window_s * 1000) this.decide(c);
      if (c.devSol >= F.devMin && !c.d60 && !c.viaFlip && t - c.t0 >= F.d60.at_s * 1000) this.decide60(c);
      if (this.story && this.story.has(c.mint)) { if (!c.s60 && !c.topOnly && t - c.t0 >= F.d60.at_s * 1000) this.decideStory(c); if (c.storyWatch) { this.storyLate(c); if (t > c.storyWatch) c.storyWatch = null; else if (this.ledger && !c.sampled && c.curve && t - c.t0 > 66000 && !this.pos.some((p) => p.mint === c.mint && (p.state === "pending" || p.pend))) { c.sampled = true; this.ledger.unwatch(c.mint); this.census?.unwatched(c.mint, t); } } else if (c.sampled && !c.watchBook && !this.pos.some((p) => p.mint === c.mint && (p.state === "open" || p.state === "pending"))) c.sampled = false; } /* STORY (paper): the 60 s decision; a qualified coin leaves the stream at 66 s and is read every 15 s for 10 min */
      if (c.ready && !c.viaFlip && c.devSol >= F.devMin) { const age = t - c.t0; if (c.s5 === undefined && age >= 5000) c.s5 = age <= 6500 ? this.snap(c) : false; if (c.s10 === undefined && age >= 10000) c.s10 = age <= 11500 ? this.snap(c) : false; /* a snapshot taken late is MISSING, never passed off as the 5 s / 10 s one (ChatGPT 23:14); each carries its actual age */ if (!c.labelled && age >= 21000) { c.labelled = true; this.labelRow(c); this.lateWatch(c); } }
      if (this.ledger && !c.ready && !c.nd && c.devSol >= F.devMin && !c.viaFlip && t - c.t0 > F.window_s * 1000) { c.nd = true; this.st.notDecidable = (this.st.notDecidable || 0) + 1; this.logEval({ kind: "not_decidable", t, mint: c.mint, sym: c.sym, why: this.ledger.coins.get(c.mint)?.why || "not ready by 20 s" }); }
      if (!this.st.connected && t - c.t0 <= 60000) c.gap = true; // PumpPortal was down during this coin's watch
      if (c.valRow && !c.rechecked && t - c.t0 > 300000) { c.rechecked = true; this.chainRecheck(c); }
      if (!c.checked && c.pp && c.curve && t - c.t0 > 120000 && this.rpcUrl && this.valSt.asked < this.checkMax) { c.checked = true; this.chainCheck(c); }
      const openP = this.pos.filter((p) => p.mint === c.mint && p.state === "open");
      if (openP.length) { if (this.ledger && !c.sampled && c.curve && !(c.liveOrder != null && this.live && this.live.holds(c.mint)) && openP.every((p) => !p.pend && t - p.fillT > F.streamHold_s * 1000)) { c.sampled = true; for (const p of openP) p.sampled = true; this.ledger.unwatch(c.mint); this.st.sampled = (this.st.sampled || 0) + 1; }
        if (c.liveOrder != null && this.live && !c.migrated && c.pxTrade == null) this.live.manage(c.mint, (tok) => this.valueOf(c, tok), this.price(c)).catch(() => {}); // the 180 s and 24 h rules on a quiet coin too (ChatGPT 7 Dec)
        this.manage(c); continue; }
      if (c.watchBook && c.sampled && (t > c.watchUntil || c.watchHit) && !this.pos.some((p) => p.mint === c.mint && p.state === "pending")) c.sampled = false; // the 30-minute watch is over (or it bought and was sold): no more readings
      const busy = this.pos.some((p) => p.mint === c.mint && (p.state === "pending" || p.pend)) || (c.flip && c.flip.tok > 0 && t - c.t0 < 600000) || (c.liveOrder != null && this.live && this.live.holds(c.mint)) /* a coin held with real money stays watched */ || !!(this.census && this.census.streaming(c.mint, t) && (t - c.t0 < 21000 || c.tw)) || !!(ACTIVE.has("DEMAND-60") && c.tw && !c.d60 && t - c.t0 < (F.d60.decideBy_s + 1) * 1000) || !!(this.story && this.story.has(c.mint) && (t - c.t0 < 66000 || c.storyWatch)); /* DEMAND-60: a linked coin stays in the stream until its 60 s decision */ /* the census keeps a coin WITH a Twitter link in the stream for 185 s (its 30/60/120/180 s readings); no trading rule reads it */ // flipski holding keeps a coin watched 10 min at most
      if (!busy && t - c.t0 > (this.rpcUrl && this.valSt.asked < this.checkMax ? 60000 : F.window_s * 1000 + 5000)) { /* a coin in the chain check stays subscribed 60 s: the same observation for every coin (ChatGPT 17:37) */ this.unsub(c.mint); if (this.ledger) this.ledger.unwatch(c.mint); this.census?.unwatched(c.mint, t); if (t - c.lastT > F.watchAfter_s * 1000 || t - c.t0 > 3600e3) this.coins.delete(c.mint); }
    }
  }
  // ---------- record ----------
  save() { if (!this.file) return; try { const keep = this.pos.filter((p) => p.state === "open" || p.state === "pending" || this.now() - (p.closeT || 0) < 7 * 86400e3);
    const coins = [...this.coins.values()].filter((c) => keep.some((p) => p.mint === c.mint && (p.state === "open" || p.state === "pending"))).map((c) => ({ ...c, bal: [...c.bal], sol: [...c.sol], raw: c.raw instanceof Set ? [...c.raw] : c.raw || null, valRow: undefined }));
    writeFileSync(this.file + ".tmp", JSON.stringify({ at: this.now(), nid: this.nid, st: this.st, pos: keep, coins })); renameSync(this.file + ".tmp", this.file); } catch (e) { this.st.lastErr = "save " + e.message; } }
  restore() { if (!this.file || !existsSync(this.file)) return; try { const j = JSON.parse(readFileSync(this.file, "utf8")); this.nid = j.nid || 1; Object.assign(this.st, { ...j.st, connected: false, since: j.st?.since ?? this.st.since });
    const RULE_T = Date.UTC(2026, 11, 6, 15, 30); for (const p of j.pos || []) if (p.book === "EARLY-FLOW" && p.sigT < RULE_T) p.book = "EF-ANYTIME"; // 5–20 s rule from 15:30 UK
    this.pos = (j.pos || []).filter((p) => p.sigT >= F.epoch).map((p) => // PumpPortal-era trades (before the accurate-data epoch) are not kept (owner 6 Dec 22:02)
 (p.state === "pending" ? { ...p, state: "void", why: "restart before the fill (not counted)" } : { ...p, pend: null }));
    for (const c of j.coins || []) { c.bal = new Map(c.bal); c.sol = new Map(c.sol); c.raw = Array.isArray(c.raw) ? new Set(c.raw) : null; c.checked = true; /* a restored coin is not chain-checked: its log is broken by the restart */ this.coins.set(c.mint, c); this.subs.add(c.mint); }
    this.log(`[flip] restored ${this.pos.length} positions (${this.pos.filter((p) => p.state === "open").length} open), ${this.coins.size} coins`); } catch (e) { this.log("[flip] restore failed: " + e.message); } }
  // ---------- page ----------
  view() {
    // ACCURATE-DATA EPOCH (owner 6 Dec 21:22 UK): the main results count only buys decided on the Helius chain ledger (live from 20:46:03 UK,
    // 100% of trades seen on the chain check); earlier buys (PumpPortal data, ~38% of trades missing) are shown apart as an archive.
    // owner 6 Dec 22:02 UK: start fresh — only buys decided on the Helius chain ledger exist (earlier PumpPortal-era trades dropped)
    const saved = this.pos; this.pos = this.pos.filter((p) => p.sigT >= F.epoch); try { return { ...this.view0(), epoch: F.epoch }; } finally { this.pos = saved; }
  }
  view0() {
    const t = this.now(), rows = [];
    for (const b of F.books) for (const pol of polsOf(b)) for (const d of F.delays) rows.push(sumOf(this.pos.filter((p) => p.book === b && p.pol === pol && p.delay === d && !p.bench), b, pol, d, (p) => this.mark(p)));
    const bench = sumOf(this.pos.filter((p) => p.bench), "COPY-FIRST", "SRC", 0, (p) => this.mark(p));
    const prim = F.books.map((b) => { const pol = polsOf(b)[0]; const L = this.pos.filter((p) => p.book === b && p.pol === pol && p.delay === F.primaryDelay); return { ...sumOf(L, b, pol, F.primaryDelay, (p) => this.mark(p)), one: oneAtATime(L, (p) => this.mark(p)) }; });
    const recent = this.pos.filter((p) => p.delay === F.primaryDelay && p.pol === polsOf(p.book)[0]).slice(-60).reverse().map((p) => ({ id: p.id, book: p.book, sym: p.sym, mint: p.mint, t: p.sigT, age_s: p.age_s, state: p.state, why: p.why, fillX: p.fillX, res: p.state === "closed" ? +p.res.toFixed(6) : p.state === "open" ? +this.mark(p).toFixed(6) : null, x: p.entryPx && this.coins.get(p.mint) ? +(this.price(this.coins.get(p.mint)) / p.entryPx).toFixed(3) : null, exits: p.exits, f: p.f, twx: p.twx || null, out: p.out || null, sampled: !!p.sampled }));
    const cost = (this.st.ppRaw ?? this.st.tradeMsgs) / 10000 * 0.01, flipCost = 0; // PumpPortal bills its messages; Helius flipski trades are not on its bill (ChatGPT 18:45)
    return { at: t, live: this.live ? this.live.view() : null, books4: this.books4(), follow: this.follow ? this.follow.view() : null, story: this.story ? this.story.view() : null, top5: { st: this.st.top5 || null, rounds: this.topRows || [] }, census: this.census ? this.census.view() : null, labels: this.labelView(), ledger: this.ledger ? this.ledger.view() : null, val: this.valView(), since: this.st.since, st: { ...this.st, subs: this.subs.size, coins: this.coins.size, positions: this.pos.length }, data_sol: +(cost + flipCost).toFixed(4), stake_filled: +(this.pos.filter((p) => p.fillT).length * F.stake).toFixed(3), prim, rows, bench, recent, F };
  }
  /** the four story books as the page shows them (owner 10 Dec 16:44–16:46 UK): exact rules in plain words, results by window, open and recent trades — primary 2 s fill, buys since the clean start only */
  books4() { const t = this.now(), from = this.st.clean2 || t, u = Number(this.solUsd?.()) || null, day = new Date(new Date(t).toLocaleString("en-US", { timeZone: "Europe/London" })), dayStart = t - (day.getHours() * 3600 + day.getMinutes() * 60 + day.getSeconds()) * 1000;
    const exitA = "Everything at 2×, or at 0.70× (stop), or after 30 minutes.";
    const story = ["The coin is on the standard pump.fun curve and its launch links to a tweet.", "Not skipped as unseen (skipped when the author has under 1,000 followers AND the tweet under 1,000 views AND it is not replying to or quoting an account with 10,000+ followers).", "The AI grades the story strong or plausible and the coin name matches the story.", "Decided within 60 seconds of launch (normally under 5 seconds).", "At most 3 coins per story."];
    const defs = [
      { n: 1, name: "STORY-NOW", book: "STORY-NOW", pol: "A", why: "The baseline: buy every qualified story coin at once.", rules: story, exit: exitA, short: "Every qualified story coin, bought at once" },
      { n: 2, name: "STORY-VIEWS", book: "STORY-VIEWS", pol: "A", why: "Test of the one group that made money on 9–10 Dec: the tweet already has some views.", rules: [...story, "Extra rule: the tweet had 100 to 9,999 views at the moment of launch."], exit: exitA, short: "Same, only tweets with 100–9,999 views" },
      { n: 3, name: "STORY-RUN", book: "STORY-NOW", pol: "RUN", why: "The same buys as Book 1 with a runner exit, to see whether big runners exist.", rules: story, exit: "Stop at 0.70× before any sale. At 2× sell half. The rest is sold when it falls 30% below its highest price, or after 30 minutes.", short: "Book 1 buys with the runner exit (half at 2×, rest trails)" },
      { n: 4, name: "TOP-5", book: "TOP-5-OPEN", pol: "A", why: "Every 5 minutes look at the strongest new coins instead of every launch.", rules: ["Every 5 minutes: of the coins launched in the last 5 minutes on the standard pump.fun curve, the 5 with the highest market cap. No market cap limit.", "Rug check: the creator has not sold; top 10 holders between 15% and 40%; at most 1,500 holders.", "Fees of 1.5 SOL+ and bundle buys are recorded, not used (fees cannot be read on most coins yet).", "Then the same story check: tweet link, AI grade strong or plausible, name matches."], exit: exitA, short: "Top 5 market caps every 5 minutes, rug check, then story" } ];
    const stat = (L, since) => { const W = L.filter((p) => p.sigT >= since), C = W.filter((p) => p.state === "closed"); return { n: C.length, won: C.filter((p) => p.res > 0).length, x2: C.filter((p) => (p.exits || []).some((e) => /2×/.test(e.why || ""))).length, net: +C.reduce((a, p) => a + p.res, 0).toFixed(5), staked: +C.reduce((a, p) => a + p.cost, 0).toFixed(4), open: W.filter((p) => p.state === "open").length, openNet: +W.filter((p) => p.state === "open").reduce((a, p) => a + this.mark(p), 0).toFixed(5), missed: W.filter((p) => p.state === "missed").length }; };
    const row = (p) => { const E = p.f?.E || null, c = this.coins.get(p.mint), ex = (p.exits || []).map((e) => e.why).join(" + "); return { t: p.sigT, sym: p.sym, mint: p.mint, state: p.state, age_s: p.age_s, mc: u && p.entryPx ? Math.round(p.entryPx * F.supply * u) : null, res: p.state === "closed" ? +p.res.toFixed(5) : p.state === "open" ? +this.mark(p).toFixed(5) : null, pct: p.state === "closed" ? +(p.res / p.cost).toFixed(3) : p.state === "open" ? +(this.mark(p) / p.cost).toFixed(3) : null, x: p.state === "open" && c && p.entryPx ? +(this.price(c) / p.entryPx).toFixed(2) : null, peak: p.high && p.entryPx ? +(p.high / p.entryPx).toFixed(2) : null, exit: ex || null, why: p.why || null, sampled: !!p.sampled, E, top: p.f && p.f.holders != null && p.f.top10 != null && !E ? { holders: p.f.holders, top10: p.f.top10, story: p.f.story } : null }; };
    return { since: from, books: defs.map((d) => { const L = this.pos.filter((p) => p.book === d.book && p.pol === d.pol && p.delay === F.primaryDelay && p.sigT >= from); return { n: d.n, name: d.name, why: d.why, rules: d.rules, short: d.short, exit: d.exit, h1: stat(L, t - 3600e3), h4: stat(L, t - 4 * 3600e3), h6: stat(L, t - 6 * 3600e3), h24: stat(L, t - 24 * 3600e3), today: stat(L, dayStart), all: stat(L, 0), open: L.filter((p) => p.state === "open").slice(-20).reverse().map(row), closed: L.filter((p) => p.state === "closed").slice(-40).reverse().map(row) }; }) }; }
  mark(p) { if (p.state === "closed") return p.res; if (p.state !== "open") return 0; const c = this.coins.get(p.mint); return c ? p.got + this.valueOf(c, p.tok) - F.txCost - p.cost : p.got - p.cost; }
}
const slim = (f) => f.devSol == null ? f : ({ dev: +f.devSol.toFixed(2), devPct: +(f.devPct * 100).toFixed(1), buyers: f.buyers, inflow: +f.inflow.toFixed(2), holders: f.holders, top10: +(f.top10 * 100).toFixed(1), px: f.px != null ? +f.px.toFixed(2) : null, devSold: +(f.devSold * 100).toFixed(0), bundle: f.bundle, sniper: f.sniper, fees: +f.fees.toFixed(3), age: +f.age_s.toFixed(1), tw: f.tw });
function sumOf(L, book, pol, delay, mark) {
  const filled = L.filter((p) => p.fillT && p.state !== "interrupted"), res = filled.map(mark), closed = filled.filter((p) => p.state === "closed");
  const net = res.reduce((s, x) => s + x, 0), cost = filled.length * (F.stake + F.txCost), rets = res.map((r) => r / (F.stake + F.txCost)).sort((a, b) => a - b);
  const top = [...res].sort((a, b) => b - a), best = top[0] ?? 0, wo3 = net - top.slice(0, 3).reduce((s, x) => s + x, 0);
  let eq = 0, peak = 0, dd = 0; for (const p of [...filled].sort((a, b) => (a.closeT || 9e15) - (b.closeT || 9e15))) { eq += mark(p); if (eq > peak) peak = eq; dd = Math.min(dd, eq - peak); }
  const half = Math.floor(filled.length / 2), h1 = filled.slice(0, half).map(mark).reduce((s, x) => s + x, 0), h2 = filled.slice(half).map(mark).reduce((s, x) => s + x, 0);
  return { book, pol, delay, signals: L.length, filled: filled.length, missed: L.filter((p) => p.state === "missed").length, open: L.filter((p) => p.state === "open").length, interrupted: L.filter((p) => p.state === "interrupted").length, closed: closed.length,
    net: +net.toFixed(5), roi: cost ? +(net / cost).toFixed(4) : null, mean: rets.length ? +(rets.reduce((s, x) => s + x, 0) / rets.length).toFixed(4) : null, median: rets.length ? +rets[Math.floor(rets.length / 2)].toFixed(4) : null,
    win: res.length ? +(res.filter((r) => r > 0).length / res.length).toFixed(3) : null, best: +best.toFixed(5), best_share: net > 0 ? +(best / net).toFixed(3) : null, without3: +wo3.toFixed(5), maxdd: +dd.toFixed(5), half1: +h1.toFixed(5), half2: +h2.toFixed(5) };
}
/** the live book's limit applied to a research book: one position at a time, the next signal taken only after the last closed */
function oneAtATime(L, mark) { let freeAt = 0, n = 0, net = 0; for (const p of [...L].filter((p) => p.fillT && p.state !== "interrupted").sort((a, b) => a.sigT - b.sigT)) { if (p.sigT < freeAt) continue; n++; net += mark(p); freeAt = p.state === "closed" ? p.closeT : 9e15; } return { trades: n, net: +net.toFixed(5) }; }
