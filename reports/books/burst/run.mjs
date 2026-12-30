// 13 Dec 2026: the feed is ALCHEMY's Yellowstone gRPC (Global endpoint, key locked to this server's IP), billed $75 per TB streamed with no cap of
// Alchemy's own on streaming — so this program caps itself: it estimates today's streamed bytes and, at BURST_DATA_CAP_USD (default $50, owner
// 13 Dec 02:29 UK "just do $50 a day") it blocks new buys and closes the feed until midnight UTC. If a coin is held at that moment the feed stays
// open until the coin is sold (the stop needs prices). Bytes: a sample of messages is re-encoded to measure their size; until 20 samples exist,
// 7,100 bytes a transaction message is assumed (ChatGPT's measured average for this feed). Alchemy's dashboard is the real figure.
// NEWS-BURST BOT — the running program: Yellowstone gRPC feed → decoder → engine → order sender. Real orders only while /root/burst/LIVE
// holds "on". Settings come from /root/burst/.env (never printed): BURST_GRPC_URL, BURST_GRPC_TOKEN, optional BURST_RPC_URL (otherwise the Helius
// key in /root/jd/.env is used for RPC), optional BURST_WALLET (default /root/burst-wallet/wallet.json — a 64-number key file, separate from Jack Duval's).
// One "processed" transactions subscription on both Pump programs (failed and vote transactions excluded) plus block updates.
// FRESHNESS (fresh.mjs): every trade's age is measured in blocks against the chain head, taken from the feed AND from an independent RPC asked
// once a second. Nothing adapts to a slow feed. Trades 2 s or more behind the head are excluded from signals and stops. With no
// independent head for 5 s, new buys are blocked. Only TRANSACTION messages count as the feed being alive — block updates and pings do not.
// On a drop it reconnects, asks for a replay from a few blocks before the last transaction seen, and blocks new buys until ten clean seconds
// have passed. Open positions keep their timer throughout (the exit clock is this process's own, not the feed's).
import { activate, settings, positionTag, verifyCarry } from "./release.mjs";
import { Missed } from "./missed.mjs";
import { Outcomes } from "./outcomes.mjs";
import { LiveBooks } from "./strategy.mjs";
import { holderChange } from "./evidence.mjs";
import { Hype } from "./hype.mjs"; import { Aftermath } from "./aftermath.mjs"; import { SigWatch } from "./sigwatch.mjs"; import { HourTop } from "./hourtop.mjs"; import { AfterBuy } from "./afterbuy.mjs"; import { WalletAge } from "./walletage.mjs"; import { HoldFlow } from "./holdflow.mjs";
import { readdirSync, readFileSync, appendFileSync, writeFileSync, mkdirSync, existsSync, statSync, renameSync } from "node:fs"; import http from "node:http"; import { render } from "./page.mjs"; import { XBook } from "./xbook.mjs"; import { Recorder } from "./record.mjs"; import { Burst, BCFG, LIVE_EXIT } from "./engine.mjs"; import { Trader, TCFG } from "./trader.mjs"; import { Pool, SUSPENDED } from "./pool.mjs"; import { fromGrpc, swaps, creations, CURVE, AMM } from "./decode.mjs"; import { loadWallet } from "./jdlive.mjs"; import { Fresh } from "./fresh.mjs"; import { Board } from "./board.mjs";
const DIR = process.env.BURST_DIR || "/root/burst", DATA = DIR + "/data"; mkdirSync(DATA, { recursive: true });
const env = (f) => { const o = {}; try { for (const l of readFileSync(f, "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/); if (m) o[m[1]] = m[2]; } } catch {} return o; }; const E = { ...env("/root/jd/.env"), ...env(DIR + "/.env") }; const F624_LIM = { top10: 0.14, bundle: 0.03 /* OWNER 20 Dec 16:16: "bundlers over 3 or 4%… no cap on the higher level" (was 5%) */, fees: 3, twitter: false /* 15 Dec 20:40 owner: "ditch the no Twitter link" rule — 63hc4n ran ~5x (42 signals refused only for no X link) */ }, F06_LIM = { top10: 0.14, bundle: 0.03, fees: 5, twitter: false }; const F24_LIM = { top10: 0.09, bundle: null, fees: null, twitter: false }; /* owner 14 Dec 10:05: coins 24 h+ old — top 10 must hold over 9%, every book */
const F624 = async sg => {
  const h = sg?.created ? (Date.now() - sg.created) / 3600e3 : null;
  if (h == null) return null;
  // Start measuring at the first signal, including prints during a GMGN timeout.
  // Only live attempts reaching this check can end up in the blocked list.
  const watch = missed.begin(sg);
  let missing = null;
  try {
    const why = await RECORD.check624(sg.mint, h < 6 ? F06_LIM : h < 24 ? F624_LIM : F24_LIM, notice => { missing = notice; });
    const lf = RECORD.lastFilter; if (lf?.mint === sg.mint) sg.gmgn = { top10: lf.top10, bundle: lf.bundle, fees: lf.fees, src: lf.src, t: lf.t, pass: lf.pass }; /* 18 Dec: GMGN reading saved with the trade (record only) */
    return why;
  } finally {
    if (missing) {
      sg.gmgnMissing = { ...missing, id:watch?.row.id };
      const x = recent.findLast(l => l.kind === "signal" && l.trigger === sg.trigger && l.recv === sg.recv);
      if (x) x.gmgnMissing = missing.reason;
    }
    missed.decision(watch,missing,Date.now());
  }
};
const RECORD = new Recorder({ dir: DATA, key: E.GMGN_API_KEY || env("/root/older/.env").GMGN_API_KEY || "" }).start();
const GRPC = E.BURST_GRPC_URL, TOKEN = E.BURST_GRPC_TOKEN, RPCURL = E.BURST_RPC_URL || (E.HELIUS_API_KEY ? "https://mainnet.helius-rpc.com/?api-key=" + E.HELIUS_API_KEY : null), WALLET = E.BURST_WALLET || "/root/burst-wallet/wallet.json";
const log = (s) => console.log(new Date().toISOString().slice(11, 23) + " " + s); if (!GRPC || !TOKEN) { log("missing BURST_GRPC_URL or BURST_GRPC_TOKEN in " + DIR + "/.env — nothing started"); process.exit(1); } if (!RPCURL) { log("no RPC address — nothing started"); process.exit(1); }
const rpc = async (method, params) => { try { const r = await fetch(RPCURL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(6000) }); if (!r.ok) return undefined; const j = await r.json(); return j.error ? undefined : j.result; } catch { return undefined; } };
const rec = (f, o) => { try { appendFileSync(DATA + "/" + f, JSON.stringify(o) + "\n"); } catch {} };
/* 16 Dec 18:00 OWNER — RECORD-ONLY: every buyable signal's wallets → buyers.jsonl, and its price for 6 h → sigpath.jsonl (sigwatch.mjs) */ const SW = new SigWatch({ dir: DATA }); setInterval(() => { try { SW.tick(); } catch {} }, 60e3);
// coin facts for the page (ticker, creation time → which age book) — looked up some seconds AFTER a signal, never in or beside the buy path
const xOf = (v) => { if (!v || typeof v !== "string") return null; const m = v.trim().match(/^(?:https?:\/\/)?(?:www\.)?(?:twitter|x)\.com\/(.+)$/i); return m ? "https://x.com/" + m[1] : /^@?[A-Za-z0-9_]{1,15}$/.test(v.trim()) ? "https://x.com/" + v.trim().replace(/^@/, "") : null; };
const meta = async (uri) => { if (!uri || !/^https?:\/\//.test(uri)) return null; try { const r = await fetch(uri, { signal: AbortSignal.timeout(5000) }); return await r.json(); } catch { return null; } };
const facts = new Map(), info = async (mint) => { if (facts.has(mint) && facts.get(mint).created) return facts.get(mint); const [first, asset] = await Promise.all([rpc("getTransactionsForAddress", [mint, { transactionDetails: "signatures", limit: 1, sortOrder: "asc" }]), rpc("getAsset", [mint])]); const j = await meta(asset?.content?.json_uri); const o = { created: first?.data?.[0]?.blockTime ? first.data[0].blockTime * 1000 : null, sym: asset?.content?.metadata?.symbol || asset?.token_info?.symbol || null, twitter: xOf(j?.twitter) || xOf(j?.extensions?.twitter) || xOf(asset?.content?.links?.twitter) || null }; if (o.created || o.sym) facts.set(mint, o); if (facts.size > 5000) facts.delete(facts.keys().next().value); return o; };
const recent = [], alerts = [], alert = (text) => { const a = { t: Date.now(), text }; alerts.push(a); if (alerts.length > 50) alerts.shift(); rec("alerts.jsonl", a); log("[ALERT] " + text); }; let lastPaused = null;
const noteSignal = (l) => { const x = { ...l, skipped: l.skipped || (l.kind === "signal-skipped" ? l.why : null) }; recent.push(x); if (recent.length > 200) recent.shift(); setTimeout(() => info(l.mint).then(i => { Object.assign(x, i); if (x.gmgnMissing) missed.label(l,i?.sym); }).catch(() => {}), 5000); };
// WHAT-IF DATA for the exit rule (owner 13 Dec 03:34: "trailing 35%… or sell at 2x or 3x… get a little bit of data"): for every closed position (real
// or paper) the coin's prints are followed for 30 more minutes; after.jsonl gets entry, our exit, the highest and lowest print during the hold and in
// the 30 min after, and the price at +5, +15 and +30 min — so any sell rule (2x, 3x, other stops) can be scored against the same coins.
const after = new Map(), held = new Map(), after6 = new Map(); /* 14 Dec 03:33 owner: "the highest is not accurate" (Win hit $35K) — the after-sale tracking lived only in memory and every update restart wiped it. It is now saved every 15 s and reloaded on start. */
try { const j = JSON.parse(readFileSync(DATA + "/after-live.json", "utf8")); for (const a of j.after || []) after.set(a.mint, a); for (const a of j.after6 || []) after6.set(a.mint, a); for (const [m, h] of j.held || []) held.set(m, h); } catch {}
setInterval(() => { try { writeFileSync(DATA + "/after-live.json.tmp", JSON.stringify({ t: Date.now(), after: [...after.values()], after6: [...after6.values()], held: [...held] })); renameSync(DATA + "/after-live.json.tmp", DATA + "/after-live.json"); } catch {} }, 15000); /* 14 Dec 02:36 owner: highest market cap for 6 hours after each sale → after6h.jsonl */
// PRICE PATHS (second review, 13 Dec 03:55): every qualifying print (≥0.05 SOL, not late, not ours) on an entered coin, in order, from the fill until
// 30 minutes after the fill AND 30 minutes after the sale, into data/path.jsonl — so 2x / 3x / other stops can be replayed trade by trade in order.
const paths = new Map();
/* 15 Dec 14:49 owner (+ ChatGPT review): per-BUY price measurement — held vs after-sale highs kept apart, confirmed (multi-trade) highs, checkpoints, drawdown, coverage. Measurement only: every call is wrapped and can never touch trading. */
const AM = new Aftermath({ file: DATA + "/aftermath-live.json", rec, usd: () => (typeof usd === "number" ? usd : null) }); const amTry = (f) => { try { f(); } catch (e) { if (!amTry.warned) { amTry.warned = true; log("[aftermath] recording error (trading unaffected): " + String(e?.message || e).slice(0, 120)); } } };
const venues = new Map(); /* 15 Dec: last venue (curve / amm) seen on the live feed per coin — tells the seller when a coin has moved to PumpSwap */
// SLOTS (13 Dec 2026, owner: "let's not have one [coin] at a time… as many coins as possible"): BURST_SLOTS engine+trader pairs (default 10)
// share the feed, the wallet and every limit; a signal goes to the first free slot. Still bounded by: 0.2 SOL kept in the wallet, 20 buys an hour,
// the real day-loss limit, the data limit.
// Restore every saved slot even if the configured slot count has fallen.
// Recovery-only slots cannot accept a new order.
const requested = Number(E.BURST_SLOTS || 10);
const validSlots = Number.isSafeInteger(requested) && requested >= 1 && requested <= 100;
const saved = readdirSync(DATA).filter(f => /^position-[1-9]\d*\.json$/.test(f))
  .filter(f => {
    try { return readFileSync(DATA + "/" + f, "utf8").trim() !== "null"; }
    catch { return true; } // Trader.init reports the unreadable file and blocks entries.
  }).map(f => Number(f.match(/\d+/)[0]));
const capacity = validSlots ? requested : 0;
const SLOTS = Math.max(1, capacity, ...saved);
const CAP_USD = Number(E.BURST_DATA_CAP_USD || 50);
const strategy = new LiveBooks({ mode: validSlots && Number.isFinite(CAP_USD) && CAP_USD > 0 ? (E.BURST_BOOKS ?? "all") : "off" });
let release = null, releases = [];
try {
  ({ release, releases } = activate(DIR, settings({ mode:strategy.mode, capacity, f624:F624_LIM, f06:F06_LIM, f24:F24_LIM, dataCap:CAP_USD })));
  strategy.release = release;
} catch {
  strategy.mode = "off";
  alert("Deployment journal unavailable or inconsistent. New entries blocked, exits remain active.");
}
const outcomes = new Outcomes({dir:DATA});
const missed = new Missed({dir:DATA, ruleId:release?.ruleId});
const observeFill = (p, restored = false) => {
  if (p?.fillT != null) missed.bought(p.mint,p.fillT);
  if (p?.signal?.book && p.fillT != null) outcomes.start({id:p.buySig, mint:p.mint, entry:p.entry,
    fillT:p.fillT, buySlot:p.buySlot, entryFromPrint:p.entryFromPrint, restored, fillSeenLate:p.fillSeenLate});
};
const engine = new Pool({ n: SLOTS, capacity, strategy, onLog: (l) => { rec("engine.jsonl", l); try { SW.signal(l); } catch {} if (l.kind === "closed" && l.mint) { if (!l.paper) amTry(() => AM.sold({ mint: l.mint, t: l.t || Date.now(), exitRef: l.exitRef ?? null, why: l.why ?? null })); const pp = paths.get(l.mint); if (pp) { pp.closedT = l.t || Date.now(); pp.until = Math.max(pp.fillT + 1800e3, pp.closedT + 7200e3); /* 15 Dec 23:18: record 2 h after each sale so other exits can be scored on fresh trades */ } const h = held.get(l.mint) || {}; held.delete(l.mint); after.set(l.mint, { mint: l.mint, paper: !!l.paper, closedT: l.t, entry: l.entry, exitRef: l.exitRef, why: l.why, holdMax: h.max ?? null, holdMin: h.min ?? null, max: null, min: null, at5: null, at15: null, at30: null, last: null }); } if (l.kind === "signal" || l.kind === "signal-skipped") { noteSignal(l); try { RECORD.signal(l); } catch {} } if (l.kind === "buy-failed") { const x = recent.findLast((r) => r.mint === l.mint); if (x) x.skipped = l.why; } if (l.kind !== "signal-skipped" || !/slots full|position open/.test(l.why || "")) log("[engine] " + l.kind + (l.why ? " · " + l.why : "") + (l.mint ? " · " + l.mint.slice(0, 6) : "") + (l.gapMs ? " · gap " + l.gapMs + " ms" : "")); } });
engine.xbook = new XBook(DATA + "/xbook.json"); /* 18 Dec EXIT BOOKS A/B/C — balanced allocation saved before each buy */
engine.suspended = SUSPENDED; engine.paperSlowMs = 2 * 3600e3; /* OWNER GO 20 Dec 18:55: slow book on PAPER for coins under 2 h; second paper track without the new-wallets gate; both only while not armed */ { const unarmed = () => { try { return !!trader && trader.armed() === false; } catch { return false; } }; engine.paperOnly = unarmed; for (const e of engine.engines) { e.paperOnly = unarmed; e.cfg.paperNoGate = true; } } engine.walletAge = (w) => { try { return WA.get(w); } catch { return undefined; } }; /* 1.9.0 */ /* 15 Dec 18:35 owner: Classic real buying suspended */ for (const e of engine.engines) Object.assign(e.cfg, LIVE_EXIT); /* 15 Dec 15:11 owner: −65% from our buy, 35% trailing once 2x — every book */
const fresh = new Fresh({ slotMs: 200 }), board = new Board({ mins: 30 }); /* 16 Dec 23:37 OWNER — RECORD-ONLY hourly top risers (hourtop.mjs) */ const WA = new WalletAge({ rpc: (m, p) => rpc(m, p), file: DATA + "/wallet_ages.json", rps: 4 }); setInterval(() => WA.save(), 300e3); const HF = new HoldFlow({ dir: DATA, age: (w) => { try { return WA.get(w); } catch { return undefined; } }, want: (w) => { try { WA.want(w); } catch {} } }); setInterval(() => { try { HF.watch(engine.positions()); HF.tick(); } catch {} }, 10e3); /* 1.9.0 wallet ages */ const AB = new AfterBuy({ dir: DATA, age: (w) => WA.get(w) }); setInterval(() => { try { for (const p of engine.positions()) if (p && !p.paper && p.entry != null) AB.watch(p); AB.tick(); } catch {} }, 5e3); const HT = new HourTop({ dir: DATA, ageOf: (m) => { try { return engine.ageOf(m); } catch { return undefined; } } });
/* 14 Dec 2026 20:39 owner: every coin we hold gets its X/Twitter watched (Stage 1: record and show only, no effect on buying or selling) */
const HYPE = new Hype({ dir: DATA, envKey: E.TWITTERAPI_KEY || "", cap: Number(E.BURST_X_CAP || 1e6), log, held: () => engine.positions().filter((p) => p && p.entry != null),
  getCoin: (mint) => { const v = RECORD.icache?.get(mint)?.v, f = facts.get(mint); if (!f) info(mint).catch(() => {}); return { sym: v?.symbol || f?.sym || null, twitter: String(v?.link?.twitter_username || "").trim() || f?.twitter || null }; } }).start();
// AGE FILTER (13 Dec 2026): coins whose creation this feed has seen, and when. Once the feed has run longer than the age limit, a coin whose creation
// was NOT seen is older than the limit. Before that, an unknown coin is looked up (getTransactionsForAddress, oldest first) as soon as buying builds
// on it, and is not bought until its age is known.
// REVISED 13 Dec 03:55 (second GPT-6.3 Astra review): an UNKNOWN age always blocks — feed uptime is never taken as proof of age. Ages come from a
// creation seen on the feed or a lookup (started at 3 different buyers, retried after 2, 5 and 15 s) and are saved to data/ages.json across restarts.
const born = new Map(), asked = new Set(), ages = new Map(); let feedSince = null;
try { for (const [m, t] of Object.entries(JSON.parse(readFileSync(DATA + "/ages.json", "utf8")))) ages.set(m, t); } catch {}
engine.ageOf = (m) => { if (born.has(m)) return born.get(m); if (ages.has(m)) return ages.get(m); const f = facts.get(m); if (f?.created) { ages.set(m, f.created); return f.created; } return undefined; };
async function lookAge(mint, k = 0) {
  // Do not wait for token artwork, social metadata or an asset lookup.
  const first = await rpc("getTransactionsForAddress", [mint, { transactionDetails: "signatures", limit: 1, sortOrder: "asc" }]);
  const created = first?.data?.[0]?.blockTime;
  if (Number.isSafeInteger(created) && created > 0) ages.set(mint, created * 1000);
  else if (k < 3) setTimeout(() => lookAge(mint, k + 1), [2000, 5000, 15000][k]);
  else setTimeout(() => asked.delete(mint), 60000);
}
setInterval(() => { const now = Date.now(); for (const [m, t] of born) { ages.set(m, t); if (t < now - BCFG.minAgeMs - 600e3) born.delete(m); } if (asked.size > 20000) asked.clear(); while (ages.size > 60000) ages.delete(ages.keys().next().value); try { writeFileSync(DATA + "/ages.json.tmp", JSON.stringify(Object.fromEntries(ages))); renameSync(DATA + "/ages.json.tmp", DATA + "/ages.json"); } catch {} }, 60000);
let trader = null; if (existsSync(WALLET)) { const wal = loadWallet(WALLET); engine.addTraders((e, k) => new Trader({ wallet: wal, rpc, engine: e, dir: DATA, flag: DIR + "/LIVE", log, cfg: { requireQuarantine: true, filter: F624, onFill: observeFill, paper: true, paperBooks: ["A", "B"], paperSellMs: 1500, paperHaircut: 0.02 /* OWNER GO 20 Dec 15:29: paper trading while not armed — every book signal, same GMGN filter, buy 0.5 s after the signal, sale 1.5 s after the decision at 2% under the last trade, −0.0016 SOL fees */, posFile: k ? `position-${k + 1}.json` : "position.json", primary: k === 0, multi: SLOTS > 1 } })); trader = engine; trader.info = info; trader.head = () => fresh.head(Date.now()); trader.venue = (m) => venues.get(m) || null; log("[burst] wallet " + trader.address + " · " + (await trader.init()) + " · balance " + (trader.bal ?? "unreadable") + " SOL · armed " + trader.armed()); } else { for (const e of engine.engines) e.onBuy = (p) => { rec("signals.jsonl", { ...p.sig, armed: false, why: "no wallet file" }); e.buyFailed("no wallet file"); }; log("[burst] no wallet file at the configured path — watching only"); }
for (const tr of trader?.traders || []) observeFill(tr.p, true);
{ let isoT = 0, isoV = false; engine.isolate = () => { const n = Date.now(); if (n - isoT > 2000) { isoT = n; isoV = existsSync(DIR + "/ISOLATE"); } return isoV; }; } /* 15 Dec 12:48 owner: stuck-coin isolation switch — OFF unless /root/burst/ISOLATE exists (tools/burst_isolate.mjs) */
// ---------- feed ----------
const { default: Client, CommitmentLevel } = await import("@triton-one/yellowstone-grpc");
// ---------- the daily data limit ----------
const USD_TB = 75, utcDay = (t = Date.now()) => new Date(t).toISOString().slice(0, 10); let SU = null; try { SU = (await import(new URL("./node_modules/@triton-one/yellowstone-grpc/dist/esm/grpc/geyser.js", import.meta.url).href)).SubscribeUpdate; } catch {}
const U = { day: utcDay(), tx: 0, other: 0, n: 0, sz: 0, fail: 0 }; try { const u0 = JSON.parse(readFileSync(DATA + "/usage.json", "utf8")); if (u0.day === U.day) Object.assign(U, u0); } catch {}
const usage = () => { const avg = U.n >= 20 ? U.sz / U.n : null, bytes = avg != null ? (U.tx + U.other) * avg : U.tx * 7100 + U.other * 60; return { day: U.day, bytes, usd: (bytes / 1e12) * USD_TB, cap: CAP_USD, measured: avg != null, avg }; };
let capped = null; const capGate = () => (capped === utcDay() ? "daily data limit reached ($" + CAP_USD + ") — feed closed until midnight UTC" : usage().usd >= CAP_USD ? "daily data limit reached ($" + CAP_USD + ") — no new buys" : null); const S = { msgs: 0, tx: 0, swaps: 0, amb: 0, curve: 0, amm: 0, late: 0, age: [], reconnects: 0, lastTxSlot: 0, lastMsg: 0, lastTx: 0, up: false, stalled: false }; let pingId = 0, stream = null, client = null, endStream = null;
const request = (fromSlot) => ({ accounts: {}, slots: { s: {} }, transactions: { pump: { vote: false, failed: false, accountInclude: [CURVE, AMM], accountExclude: [], accountRequired: [] } }, transactionsStatus: {}, blocks: {}, blocksMeta: {}, entry: {}, blockFooter: {}, accountsDataSlice: [], commitment: CommitmentLevel.PROCESSED, ...(fromSlot ? { fromSlot: String(fromSlot) } : {}) });
function onData(u) { const now = Date.now(); S.msgs++; S.lastMsg = now; if (U.day !== utcDay(now)) Object.assign(U, { day: utcDay(now), tx: 0, other: 0 }); u.transaction ? U.tx++ : U.other++; if (SU && (U.tx + U.other) % 50 === 0) { try { U.sz += SU.encode(u).finish().length; U.n++; } catch { U.fail++; } } if (u.slot) { fresh.feedSlot(Number(u.slot.slot)); return; } if (!u.transaction) return; const n = fromGrpc(u); if (!n) return; S.tx++; if (n.slot > S.lastTxSlot) S.lastTxSlot = n.slot; fresh.feedSlot(n.slot);
  for (const m of creations(n)) born.set(m, now);
  if (trader && n.signers[0] === trader.address) trader.observe(n);
  const age = fresh.age(n.slot, now);
  // Only fresh transaction traffic proves that the coin feed is alive.
  if (age == null || age < BCFG.lateMs) {
    if (age == null || (S.lastTx && now - S.lastTx >= BCFG.staleMs)) { outcomes.gap(now); missed.gap(); }
    engine.heartbeat(now, age != null);
    engine.gate = capGate() || (age == null ? "no independent clock (the RPC head is unreadable)" : null);
  }
  if (age == null) return;
  S.age.push(age);
  if (age >= BCFG.lateMs) { S.late++; return; }

  S.lastTx = now; S.stalled = false;
  const t = now - age, r = swaps(n);
  S.amb += r.ambiguous;
  let checkedFunding = false;
  for (const s of r.swaps) {
    // Never let the first signer in a multi-signer exchange trigger before the
    // offsetting leg of the very same atomic transaction has been seen.
    if (r.swaps.length > 1 && r.swaps.some(x => x !== s && x.mint === s.mint)) { S.amb++; continue; }
    const event = { ...s, t, index: n.index, change: holderChange(n, s) };
    if (s.venue && s.mint) { venues.set(s.mint, { venue: s.venue, t, slot: s.slot }); if (venues.size > 20000) venues.delete(venues.keys().next().value); } /* 15 Dec (ChatGPT 3rd review): recorded BEFORE the engine sees the trade (the trade that fires a stop is already known), with the trade's own time and slot */
    engine.swap(event, now, (x, accepted) => {
      S.swaps++;
      x.venue === "amm" ? S.amm++ : S.curve++;
      if (!checkedFunding) {
        strategy.wallets.observeFunding(u, n, now);
        checkedFunding = true;
      }
      board.add(x, now);
      try { HT.add(x, now); } catch {}
      const created = engine.ageOf(x.mint);
      if (x.buy && created === undefined && !asked.has(x.mint) && strategy.building(accepted.c, t)) {
        asked.add(x.mint);
        lookAge(x.mint);
      }
      // Include the triggering trade in the recorder, exactly once.
      try { RECORD.trade(x, t, created); } catch {}
      if (accepted.latest && x.sol >= BCFG.minSol) follow(x);
    });
  }
}

function follow(s) {
  outcomes.trade(s);
  missed.trade(s);
  try { SW.trade(s); } catch {}
  try { HF.self ??= engine.engines[0]?.cfg?.self ?? null; HF.trade(s); } catch {} /* 17 Dec 12:25 owner: record-only minute-by-minute new money, 5 min before → 30 min after sale (holdflow.mjs) */
  try { AB.self ??= engine.engines[0]?.cfg?.self ?? null; for (const p of engine.positions()) if (p.mint === s.mint && !p.paper) { AB.watch(p); if (s.buy && s.change === 1 && s.owner && p.entry != null) WA.want(s.owner); } AB.trade(s); } catch {} /* 17 Dec 03:07 owner: record-only after-buy new-holder vs existing (afterbuy.mjs) */
  const { mint, recv: now } = s, ep = engine.posOf(mint);
  const holding = ep?.entry != null && s.t >= ep.fillT && (ep.buySlot == null || s.slot > ep.buySlot);
  if (holding) {
    const id = trader?.traders?.find(tr => tr.p?.mint === mint)?.p?.buySig || mint + ":" + ep.opened;
    const rp = trader?.traders?.find(tr => tr.p?.mint === mint)?.p; if (rp?.buySig && !ep.paper) amTry(() => AM.open({ id: rp.buySig, mint, fillT: ep.fillT, entry: ep.entry, book: ep.sig?.book ?? null }));
    if (paths.get(mint)?.id !== id) paths.set(mint, {
      id, entry: ep.entry, fillT: ep.fillT, closedT: null, until: Infinity, book: ep.sig?.book
    });
    const h = held.get(mint) || {};
    h.max = Math.max(h.max ?? 0, s.price);
    h.min = Math.min(h.min ?? Infinity, s.price);
    held.set(mint, h);
  }
  amTry(() => AM.print(s));
  const path = paths.get(mint);
  if (path && (holding || (path.closedT && now <= path.until))) {
    rec("path.jsonl", { id: path.id, mint, book: path.book, t: now, ev: s.t, slot: s.slot,
      sig: s.sig, idx: s.idx, owner: s.owner, buy: s.buy, sol: s.sol, price: s.price, venue: s.venue });
  }
  const a6 = after6.get(mint); if (a6) a6.max = Math.max(a6.max ?? 0, s.price);
  const a = after.get(mint);
  if (a) {
    a.max = Math.max(a.max ?? 0, s.price);
    a.min = Math.min(a.min ?? Infinity, s.price);
    a.last = s.price;
    const dt = now - a.closedT;
    if (a.at5 == null && dt >= 300e3) a.at5 = s.price;
    if (a.at15 == null && dt >= 900e3) a.at15 = s.price;
  }
}
async function connect() { for (let attempt = 0; ; attempt++) { while (capped === utcDay()) await new Promise((r) => setTimeout(r, 30000)); try { client = new Client(GRPC, TOKEN, undefined); await client.connect(); const from = S.lastTxSlot && Date.now() - S.lastTx < 25000 ? S.lastTxSlot - 10 : null; stream = await client.subscribe(request(from)); S.up = true; if (!feedSince) feedSince = Date.now(); engine.recover(Date.now(), S.reconnects ? "reconnected" : "started"); log(`[feed] connected${from ? " · replay asked from block " + from : ""}`); attempt = 0;
      await new Promise((res) => { endStream = res; stream.on("data", (u) => { try { onData(u); } catch (e) { log("[feed] decode error: " + String(e.message).slice(0, 120)); } }); stream.on("error", (e) => { log("[feed] error: " + String(e.message || e).slice(0, 120)); res(); }); stream.on("end", res); stream.on("close", res); }); }
    catch (e) { log("[feed] connect failed: " + String(e.message || e).slice(0, 120)); } if (S.up && capped !== utcDay()) alert("the feed connection dropped — reconnecting; new buys blocked until ten clean seconds after it returns"); S.up = false; outcomes.gap(Date.now()); missed.gap(); strategy.reset(); engine.gate = "disconnected"; S.reconnects++; rec("feed.jsonl", { t: Date.now(), kind: "disconnect", lastTxSlot: S.lastTxSlot }); await new Promise((r) => setTimeout(r, Math.min(5000, 250 * 2 ** Math.min(attempt, 5)))); } }
connect(); setInterval(() => { if (stream && S.up) { try { stream.write({ ...request(), ping: { id: ++pingId } }); } catch {} } }, 10000);
// the independent clock, and the watchdog that speaks up WHILE trades are missing (not only when they come back)
setInterval(async () => { const s = await rpc("getSlot", [{ commitment: "processed" }]); if (typeof s === "number") fresh.rpcHead(s, Date.now()); }, 1000);
setInterval(() => { const now = Date.now();
  if (U.day !== utcDay(now)) Object.assign(U, { day: utcDay(now), tx: 0, other: 0 });
  const us = usage(); if (us.usd >= CAP_USD && capped !== utcDay(now) && !(trader?.p)) { capped = utcDay(now); alert(`daily data limit reached: about ${(us.bytes / 1e9).toFixed(0)} GB ≈ $${us.usd.toFixed(2)} today (limit $${CAP_USD}) — feed closed and no buys until midnight UTC`); try { stream?.cancel?.(); } catch {} try { stream?.destroy?.(); } catch {} try { stream?.end?.(); } catch {} try { client?.close?.(); } catch {} endStream?.(); } if (capped && capped !== utcDay(now)) { capped = null; log("[feed] new UTC day — the data limit resets, reconnecting"); }
  for (const t of trader?.traders || []) { const ep = t.p ? engine.posOf(t.p.mint) : null; if (ep && ((ep.high != null && ep.high !== t.p.high) || (ep.trailHigh != null && ep.trailHigh !== t.p.trailHigh))) { t.p.high = ep.high ?? t.p.high; t.p.trailHigh = ep.trailHigh ?? t.p.trailHigh; t.persist(); } /* 15 Dec: the trail high is saved too, so a restart after HOLD-off keeps the right stop */ }
  if (capped === utcDay(now)) return; if (S.up && S.lastTx && now - S.lastTx >= 5000 && !S.stalled) { S.stalled = true; alert(`connected, but no trades have arrived for ${((now - S.lastTx) / 1000).toFixed(0)} s — new buys are blocked`); } const p = trader?.paused || null; if (p && p !== lastPaused) alert("real trading PAUSED: " + p); lastPaused = p; }, 1000);
const feedOK = now => S.up && fresh.head(now) != null && !engine.engines[0].silent(now) && strategy.since != null;
setInterval(() => {
  const now = Date.now();
  engine.tick(now);
  if (!feedOK(now)) { outcomes.gap(now); missed.gap(); }
  outcomes.tick(now);
  missed.tick(now);
}, 200);
setInterval(() => trader?.settleFlat().catch(() => {}), 30000);
setInterval(() => amTry(() => AM.tick(Date.now(), feedOK(Date.now()))), 1000); setInterval(() => amTry(() => AM.save()), 15000);
setInterval(() => { const now = Date.now(); for (const [m, path] of paths) if (now > path.until) paths.delete(m); for (const [m, a] of after) if (now - a.closedT >= 1800e3) { a.at30 = a.last; rec("after.jsonl", a); after6.set(m, { mint: m, closedT: a.closedT, max: Math.max(a.max ?? 0, a.holdMax ?? 0) || null }); after.delete(m); } for (const [m, a] of after6) if (now - a.closedT >= 6 * 3600e3) { rec("after6h.jsonl", { ...a, t: now }); after6.delete(m); } }, 30000);
let lastRow = null; const q = (v, p) => (v.length ? v[Math.min(v.length - 1, Math.floor(v.length * p))] : null);
setInterval(() => { const now = Date.now(); const a = S.age.sort((x, y) => x - y), row = { t: now, up: S.up, msgs: S.msgs, tx: S.tx, swaps: S.swaps, curve: S.curve, amm: S.amm, ambiguous: S.amb, lagP50: q(a, 0.5), lagP95: q(a, 0.95), lagP99: q(a, 0.99), lagMax: a.at(-1) ?? null, over500: a.filter((x) => x > 500).length, late: S.late, feedBehind: fresh.feedBehind(now), independentClock: fresh.head(now) != null, reconnects: S.reconnects, lastTxSlot: S.lastTxSlot, coins: engine.m.size, signals: engine.st.signals, eligible: engine.st.eligible, dup: engine.st.dup, blocked: engine.st.blocked, trader: trader?.status() ?? null };
  row.data = usage(); row.books = strategy.mode; row.releaseId = release?.id; row.ruleId = release?.ruleId; row.commit = release?.sha; row.outcomeError = !!outcomes.error; row.record = RECORD.status(); lastRow = row; rec("feed.jsonl", row); try { writeFileSync(DATA + "/usage.json", JSON.stringify({ day: U.day, tx: U.tx, other: U.other, n: U.n, sz: U.sz })); } catch {} try { writeFileSync(DATA + "/status.json", JSON.stringify(row)); } catch {} Object.assign(S, { msgs: 0, tx: 0, swaps: 0, amb: 0, curve: 0, amm: 0, late: 0, age: [] }); }, 60000);
log(`[burst] started · real books ${strategy.mode} · ${BCFG.buyers} buyers / +${BCFG.netSol} SOL / +${BCFG.move * 100}% in 3/10/30/60/300 s · ${BCFG.holdMs ? "hold " + BCFG.holdMs / 1000 + " s · " : "no timed sale · "}${BCFG.trail ? "trailing " : ""}stop ${Math.round(BCFG.stop * 100)}% · data limit $${CAP_USD} a day · stake ${TCFG.stake} SOL · day-loss stop ${BCFG.dayLoss} SOL · ${BCFG.maxPerHour} buys an hour`);
// ---------- the page (same site key as the other pages; never printed). No key file → the page refuses everyone. ----------
let KEY = ""; try { KEY = readFileSync("/root/jd/.key", "utf8").trim(); } catch {} const PORT = Number(E.BURST_PORT || 8791); /* 8794 is taken by the Montra/ELYSIUM bot (found 13 Dec 2026); 8791 is free and open in the firewall */ let usd = null; const price = async () => { try { const r = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd", { signal: AbortSignal.timeout(6000) }); const j = await r.json(); if (j?.solana?.usd > 0) usd = j.solana.usd; } catch {} }; price(); setInterval(price, 300000);
let tCache = { m: 0, rows: [] }; const trades = () => { try { const m = statSync(DATA + "/trades.jsonl").mtimeMs; if (m !== tCache.m) tCache = { m, rows: readFileSync(DATA + "/trades.jsonl", "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean) }; } catch {} return tCache.rows; };
let top = [], hot = []; setInterval(() => { hot = board.top(Date.now(), 60, "vol5") /* owner 14 Dec 02:50: top 5 by 5-minute volume, always 5 rows (viewer filters <$5M, top10 >12%) */; top = board.top(Date.now(), 5).map((x) => ({ ...x, ...(facts.get(x.mint) || {}) })); for (const x of top) if (!facts.has(x.mint)) info(x.mint).catch(() => {}); }, 5000);
// money put into the bot wallet (owner's deposits), so the page can show the wallet against it. 13 Dec 2026 02:27 UK: 0.5 SOL from the Jack Duval wallet.
// the page shows trades from the CURRENT rules only (owner 13 Dec 03:46: "launch is a disaster… refresh the data"): the 30-minute age rule went live at
// 03:31:49 UTC. Earlier trades (launch coins, 02:44–02:55) stay in trades.jsonl and are summed in one line on the page.
const SHOW_FROM = Number(E.BURST_SHOW_FROM || Date.parse("2026-12-13T03:31:49Z"));
const PUT_IN = Number(E.BURST_PUT_IN || 2.233747); /* 0.5 SOL from the Jack Duval wallet (02:27) + 1.733747 SOL from the owner (03:30), 13 Dec 2026 */
const state = () => { const now = Date.now(), st = trader?.status() ?? { armed: false, paused: "no wallet file", bal: null, dayPnl: engine.dayPnl, open: null }; const all = trades(), old = all.filter((r) => r.t < SHOW_FROM); return { now, trades: all.filter((r) => r.t >= SHOW_FROM), archived: old.length ? { n: old.length, won: old.filter((r) => r.pnl > 0).length, net: old.reduce((a, r) => a + (r.pnl || 0), 0), from: old[0].t, to: old.at(-1).t } : null, showFrom: SHOW_FROM,
    release, releases, gmgn:missed.report(facts), ...outcomes.report(all, release?.ruleId),
    strategy: strategy.status(all.filter(r => r.signal?.ruleId === release?.ruleId && !r.paper)), slots: capacity, signals: recent, open: st.open, opens: st.opens || (st.open ? [st.open] : []), status: st, top, hot, hype: HYPE.all(), hypeSt: HYPE.status(), high6: Object.fromEntries([...after6].map(([m, v]) => [m, v.max]).concat([...after].map(([m, v]) => [m, Math.max(v.max ?? 0, v.holdMax ?? 0) || null]))), feed: { up: S.up, lastMsgAgo: S.lastTx ? now - S.lastTx : null, swapsMin: lastRow?.swaps ?? null, lagP95: lastRow?.lagP95 ?? null, over500: lastRow?.over500 ?? null, reconnects: S.reconnects, coins: engine.m.size, clock: fresh.head(now) != null, startingUp: now < engine.freshFrom }, usd, cfg: { f624: F624_LIM, f06: F06_LIM, slots: capacity,
      cooldownMs: BCFG.cooldownMs, minSol: BCFG.minSol, minBalance: TCFG.minSol,
      entryDeadlineMs: TCFG.entryDeadlineMs, buySlip: TCFG.buySlip, sellSlips: TCFG.sellSlips,
      retrySlips: TCFG.retrySlips, lateMs: BCFG.lateMs, staleMs: BCFG.staleMs, retrySellMs: BCFG.retrySellMs,
      stake: TCFG.stake, buyers: BCFG.buyers, netSol: BCFG.netSol, move: BCFG.move, windowS: BCFG.windowMs / 1000, holdS: BCFG.holdMs / 1000, stop: BCFG.stop, trail: BCFG.trail, minAgeMin: BCFG.minAgeMs / 60000, quietS: BCFG.quietMs / 1000, perCoinDay: BCFG.maxPerCoinDay, dayLoss: BCFG.dayLoss, maxPerHour: BCFG.maxPerHour }, alerts, wallet: trader?.address || "", data: { ...usage(), capped: capped === utcDay(now) }, putIn: PUT_IN }; };
// A local readiness record for a separately authorised switch. It contains
// no address, key, token identifier, wallet amount or signature.
let rendered = false, marker = null, checking = false, confirmedTag = null;
try { marker = JSON.parse(readFileSync(DIR + "/ACTIVATION.json","utf8")); } catch {}
async function confirmHolding() {
  if (!marker?.carriedTag || marker.sha !== release?.sha || checking || confirmedTag) return;
  const tr = trader?.traders.find(t => t.p?.buySig && positionTag(t.p) === marker.carriedTag);
  if (!tr) return;
  const p = tr.p;
  checking = true;
  try {
    if (await verifyCarry(p, marker, tr.address, rpc) && tr.p === p) confirmedTag = marker.carriedTag;
  } finally { checking = false; }
}
confirmHolding();
setInterval(confirmHolding, 5000);
setInterval(() => {
  const now = Date.now(), live = trader?.status();
  if (!rendered && KEY) {
    try {
      const html = render(state());
      rendered = html.includes('id="comparison"') && html.includes('id="gmgn-blocked"');
    } catch {}
  }
  const held = (trader?.traders || []).filter(tr => tr.p).map(tr => {
    const p = tr.p, ep = tr.engine.pos;
    const tag = p.buySig ? positionTag(p) : null;
    return { tag, entry:ep?.entry, high:ep?.high, fillT:ep?.fillT, state:p.state, legacy:!p.signal?.book,
      verified:!!tag && tag === confirmedTag && p.raw === marker?.carriedRaw && ep?.restored === true &&
        ep.mint === p.mint && ep.entry === p.entry && ep.fillT === p.fillT &&
        !ep.exiting && !ep.retryAt && !p.exitWhy && !p.sellSigs?.length && p.state === "open" };
  });
  const {rows:_, ...gmgn} = missed.report(null,0);
  const ready = { gmgn, held, t:now, pid:process.pid, commit:release?.sha, releaseId:release?.id, ruleId:release?.ruleId,
    mode:strategy.mode, rendered, armed:!!live?.armed, healthy:feedOK(now), clock:fresh.head(now) != null,
    active:engine.positions().length, paused:!live || !!live.paused, warm:now >= engine.freshFrom,
    walletRead:Number.isFinite(live?.bal), aboveReserve:live?.bal >= TCFG.minSol + TCFG.stake * (1 + TCFG.buySlip / 100) + 0.006,
    lossGateOpen:Number.isFinite(engine.dayPnl) && Math.round(engine.dayPnl * 1e9) > -Math.round(BCFG.dayLoss * 1e9),
    capOpen:!capGate(), stake:TCFG.stake, slots:capacity, observations:!outcomes.error,
    lagP95:lastRow?.lagP95 ?? null, reconnects:S.reconnects, monitored:strategy.rows };
  try {
    writeFileSync(DATA + "/readiness.json.tmp", JSON.stringify(ready));
    renameSync(DATA + "/readiness.json.tmp", DATA + "/readiness.json");
  } catch {}
}, 3000);
http.createServer((q, r) => { const u = new URL(q.url, "http://x"); if (u.pathname === "/health") { r.writeHead(200, { "content-type": "application/json" }); return r.end(JSON.stringify({ ok: !!release && feedOK(Date.now()) })); } if (!KEY) { r.writeHead(503); return r.end("no site key on the server — page closed"); } if (u.searchParams.get("k") !== KEY) { r.writeHead(403); return r.end("key needed"); } if (["/buy", "/sell", "/hold", "/stopmode"].includes(u.pathname)) { let CTRL = ""; try { CTRL = readFileSync("/root/jd/.ctrlkey", "utf8").trim(); } catch {} if (!CTRL || u.searchParams.get("c") !== CTRL) { /* 18 Dec (ChatGPT review 2): no control key on the server = trading controls OFF */ r.writeHead(403, { "content-type": "application/json" }); return r.end(JSON.stringify({ ok: false, why: "control key needed (view-only link)" })); } } /* 18 Dec (ChatGPT review): optional separate CONTROL key for trading actions; no file = unchanged */ try {
    if (u.pathname === "/buy") { /* 14 Dec 02:37 owner: Buy 0.1 / 0.5 / 1 SOL by hand — POST only, page key required */
      r.writeHead(q.method === "POST" ? 200 : 405, { "content-type": "application/json", "cache-control": "no-store" });
      if (q.method !== "POST") return r.end(JSON.stringify({ ok: false, why: "POST only" }));
      const mint = String(u.searchParams.get("mint") || ""), sol = Number(u.searchParams.get("sol"));
      if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(mint) || ![0.1, 0.5, 1].includes(sol)) return r.end(JSON.stringify({ ok: false, why: "bad coin or amount" }));
      if (!trader?.traders?.[0]?.armed?.()) return r.end(JSON.stringify({ ok: false, why: "bot is not armed" }));
      log(`[web] buy ${sol} SOL by hand · ${mint}`); return r.end(JSON.stringify(engine.manualBuy(mint, sol, Date.now())));
    }
    if (u.pathname === "/stopmode") { /* 15 Dec 15:16 owner: choose the stop for one held coin — 65 = 65% below our buy then 35% trailing once 2x (default) · 35 = 35% trailing from the high from now. POST only, page key required */
      r.writeHead(q.method === "POST" ? 200 : 405, { "content-type": "application/json", "cache-control": "no-store" });
      if (q.method !== "POST") return r.end(JSON.stringify({ ok: false, why: "POST only" }));
      const mint = String(u.searchParams.get("mint") || ""), mode = u.searchParams.get("mode") === "35" ? "35" : "65", e = engine.engines?.find((x) => x.pos?.mint === mint);
      if (!e || e.pos.entry == null) return r.end(JSON.stringify({ ok: false, why: "not held" }));
      if (e.pos.exiting || e.pos.retryAt) return r.end(JSON.stringify({ ok: false, why: "a sale is already decided and being retried" }));
      e.pos.stopMode = mode === "35" ? "35" : null; const tr = engine.traders?.[engine.engines.indexOf(e)]; if (tr?.p) { tr.p.stopMode = e.pos.stopMode; try { tr.persist(); } catch {} }
      log(`[web] stop for ${mint}: ${mode === "35" ? "35% trailing from the high" : "65% below buy, 35% trailing once 2x"}`); return r.end(JSON.stringify({ ok: true, why: mode === "35" ? "35% trailing stop from the high" : "65% below our buy, 35% trailing once 2x" }));
    }
    if (u.pathname === "/hold") { /* 14 Dec 17:06 owner: switch automatic selling off / on for one held coin — POST only, page key required */
      r.writeHead(q.method === "POST" ? 200 : 405, { "content-type": "application/json", "cache-control": "no-store" });
      if (q.method !== "POST") return r.end(JSON.stringify({ ok: false, why: "POST only" }));
      const mint = String(u.searchParams.get("mint") || ""), on = u.searchParams.get("on") === "1", e = engine.engines?.find((x) => x.pos?.mint === mint);
      if (!e || e.pos.entry == null) return r.end(JSON.stringify({ ok: false, why: "not held" }));
      if (e.pos.exiting || e.pos.retryAt) return r.end(JSON.stringify({ ok: false, why: "a sale is already decided and being retried — HOLD cannot stop it now" }));
      e.pos.hold = on; if (!on) { e.pos.trailHigh = e.pos.last ?? e.pos.entry; e.pos.postHold = 0; } /* 19 Dec (ChatGPT): released → Book C waits for 3 FRESH prints even if none came during HOLD */
      const tr = engine.traders?.[engine.engines.indexOf(e)]; if (tr?.p) { if (on) tr.p.holdGen = (tr.p.holdGen || 0) + 1; /* 19 Dec (ChatGPT review 5): pressing HOLD invalidates any 25% request in flight, even if released before it is sent */ tr.p.hold = on; tr.p.trailHigh = e.pos.trailHigh; try { tr.persist(); } catch {} }
      log(`[web] auto-sell ${on ? "OFF (hold)" : "back ON"} · ${mint}`); return r.end(JSON.stringify({ ok: true, why: on ? "auto-sell off — holding" : "auto-sell back on (trail restarts from now)" }));
    }
    if (u.pathname === "/sell") { /* 14 Dec 01:36 owner: instant sell (100%) of a held coin — POST only, page key required; uses the bot's normal sale path */
      r.writeHead(q.method === "POST" ? 200 : 405, { "content-type": "application/json", "cache-control": "no-store" });
      if (q.method !== "POST") return r.end(JSON.stringify({ ok: false, why: "POST only" }));
      const mint = String(u.searchParams.get("mint") || ""), e = engine.engines?.find((x) => x.pos?.mint === mint);
      if (!e) return r.end(JSON.stringify({ ok: false, why: "not held" }));
      if (e.pos.entry == null) return r.end(JSON.stringify({ ok: false, why: "buy not filled yet" }));
      if (e.pos.exiting) return r.end(JSON.stringify({ ok: false, why: "already selling" }));
      if (u.searchParams.get("pct") === "50") return r.end(JSON.stringify({ ok: false, why: "SELL 50% is switched off (15 Dec: owner does not need it; half sales are not safe yet)" })); if (false) { const tr = engine.traders?.[engine.engines.indexOf(e)]; if (!tr?.sellPart) return r.end(JSON.stringify({ ok: false, why: "no trader for this slot" }));
        log(`[web] sell 50% by hand · ${mint}`); return tr.sellPart(0.5).then((x) => r.end(JSON.stringify(x))).catch((x) => r.end(JSON.stringify({ ok: false, why: String(x?.message || x).slice(0, 120) }))); }
      log(`[web] sell by hand · ${mint}`); e.exit("sold by hand", e.pos.last ?? e.pos.entry, Date.now());
      return r.end(JSON.stringify({ ok: true, why: "sale sent" }));
    }
    if (u.pathname === "/gmgn-blocks.json") {
      r.writeHead(200, { "content-type":"application/json", "cache-control":"no-store",
        "content-disposition":'attachment; filename="gmgn-blocks.json"' });
      return r.end(JSON.stringify({ exportedAt:Date.now(), priceUnit:"lamports per token", timeUnit:"UTC milliseconds",
        windowSeconds:300, ruleId:release?.ruleId, ...missed.report(facts,Infinity) }));
    }
    const st = state(); if (u.pathname === "/api") { r.writeHead(200, { "content-type": "application/json" }); return r.end(JSON.stringify(st)); } r.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }); r.end(render(st)); } catch (e) { r.writeHead(500); r.end("page error"); } }).listen(PORT, () => log("[web] page on port " + PORT));
process.on("uncaughtException", (e) => log("[error] " + String(e?.message).slice(0, 200))); process.on("unhandledRejection", (e) => log("[error] " + String(e?.message || e).slice(0, 200)));
