// Montra recorder (owner 2 Dec 2026 16:07–16:12 UK: "create the website and go for the record"). READ-ONLY: never trades,
// holds no wallet key. Watches every Montra launch on Elysium through the public RPC; every coin that reaches $20K gets a
// snapshot of what was known AT THAT MOMENT (no hindsight): speed, holders, top 10, creator hold, snipers, same-block bundles,
// fresh wallets, insiders, linked ("phishing"-like) wallets, buys/sells/volume/fees; again at $50K; then the outcome (peak,
// $100K, rug). Website on port MONTRA_PORT (default 8794) behind the same WEB_KEY as the paper site. Data: /root/montra-data.
// 2 Dec 17:43 UK (owner: "improve this code as you see fit, deploy"): restart-safe (coin list + last block saved in pools.json),
// snapshot stops at the crossing transaction, real block timestamps, late crossings re-read, looks by chain time, outcome groups
// that do not overlap, thin coins (<$1K volume at $20K) left out, failed wallet lookups = unknown. See reports/books/ELYSIUM.md.
// Layout proven by jobs elt1534 / mts1545 / mts1550 (reports/books/ELYSIUM.md).
import http from "node:http";
import { readFileSync, writeFileSync, renameSync, mkdirSync, existsSync, appendFileSync } from "node:fs";
const ENV = {}; try { for (const l of readFileSync("/root/older/.env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m) ENV[m[1]] = m[2].replace(/^["']|["']$/g, ""); } } catch {}
const KEY = process.env.MONTRA_KEY || ENV.WEB_KEY || "", PORT = Number(process.env.MONTRA_PORT || 8794), DIR = process.env.MONTRA_DIR || "/root/montra-data";
const RPC = process.env.ELYS_RPC || "https://rpc.elysium.kinetiq.xyz", EXP = process.env.ELYS_EXP || "https://elysium.kinetiq.xyz/api";
const PM = "0xe2e105d3f7209a9da11f83ccf3e7398a753823f1", HOOK = "0x6b1216a40b65c83e9c9e18a562c446697b8cf8ec";
const LAUNCHERS = ["0x38d3ef3a06d18fa3286fb5deafe611be725fcd15", "0xb3ff8ab07f055530aebbae8d73e03d12e6e49d94"];
const T_TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef", T_INIT = "0xdd466e674ea557f56295e2d0218a125ea4b4f0f6f3307b95f85e6110838d6438";
const T_SWAP = "0x40e9cecb9f5f1f1c5b9c97dec2917b7ee92e57ba5563708daca94dd84ad7112f", T_FEE = "0x15730ea868812d088dd2b9d6e2b8b49c155ac9c26e899e6041cd67fbfb9806b8";
const ZERO = "0x" + "0".repeat(40), ZERO_T = "0x" + "0".repeat(64), EXCL = new Set([PM, HOOK, ZERO, ...LAUNCHERS]);
const HOT = 5000, SNAPS = [20000, 50000], MARKS = [5000, 10000, 20000, 50000, 100000, 250000, 500000, 1000000], LOOKS = [1, 5, 10, 15, 20];
const COLD_KEEP_S = 6 * 3600, EV_KEEP_S = 2 * 3600, RUG$ = 4000, HOT_KEEP_S = 24 * 3600, REC_KEEP_S = 7 * 86400, THIN$ = 1000;
const FIRST_BACK_S = Number(process.env.MONTRA_BACK_S || 4 * 3600); // first run of the restart-safe version: read this far back so coins frozen by earlier restarts are rebuilt
mkdirSync(DIR, { recursive: true });
const nap = (ms) => new Promise((r) => setTimeout(r, ms)), now = () => Date.now() / 1000;
const hex = (n) => "0x" + n.toString(16), num = (h) => parseInt(h, 16), tA = (t) => "0x" + t.slice(26).toLowerCase(), low = (a) => (a || "").toLowerCase();
const words = (d) => { const o = []; for (let i = 2; i < d.length; i += 64) o.push(d.slice(i, i + 64)); return o; };
const sInt = (w) => { const v = BigInt("0x" + w); return v >> 255n ? v - (1n << 256n) : v; };
const mcH = (w) => { const p = (Number(BigInt("0x" + w)) / 2 ** 96) ** 2; return p > 0 ? 1e9 / p : null; };
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
let rid = 0; const stats = { rpc: 0, rpcErr: 0, exp: 0, exp429: 0, started: now(), lastBlock: 0, head: 0, lagS: 0, hype: null, hypeT: 0 };
async function rpc(m, p) { stats.rpc++; for (let i = 0; i < 3; i++) { try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++rid, method: m, params: p }), signal: AbortSignal.timeout(20000) });
  const j = await r.json(); if (j.error) throw new Error(m + ": " + String(j.error.message).slice(0, 120)); return j.result; } catch (e) { stats.rpcErr++; if (i === 2) throw e; await nap(1000 * (i + 1)); } } }
async function logsRange(filter, from, to, step = 5000) { const out = []; let s = step; for (let b = from; b <= to; ) { const e = Math.min(to, b + s - 1);
  try { out.push(...(await rpc("eth_getLogs", [{ ...filter, fromBlock: hex(b), toBlock: hex(e) }]))); b = e + 1; if (s < step) s = Math.min(step, s * 2); } catch (er) { if (s > 20) { s = Math.floor(s / 4); continue; } throw er; } } return out; }
let lastExp = 0;
async function exp(q) { for (let i = 0; i < 5; i++) { const w = 280 - (Date.now() - lastExp); if (w > 0) await nap(w); lastExp = Date.now(); stats.exp++;
  try { const r = await fetch(`${EXP}?${new URLSearchParams(q)}`, { signal: AbortSignal.timeout(20000) }); if (r.status === 429) { stats.exp429++; await nap(2500 * (i + 1)); continue; }
    const j = await r.json(); if (Array.isArray(j.result)) return j.result; if (/no transactions/i.test(j.message || "")) return []; if (r.status >= 500 || /rate|busy|try again|too many|timeout/i.test(String(j.result) + j.message)) { stats.exp429++; await nap(1500 * (i + 1)); continue; } return null; } catch { await nap(1500); } } return null; } // the explorer often answers 502 "server too busy, try again": those are retried, not counted as an unknown wallet
// ---------- clock (block → unix time) ----------
const anc = [], btsC = new Map(); // anc = [block, unix seconds] of blocks whose real timestamp was read, sorted by block
function addAnc(b, t) { btsC.set(b, t); if (btsC.size > 20000) btsC.delete(btsC.keys().next().value); let i = anc.length; while (i > 0 && anc[i - 1][0] > b) i--;
  if ((i > 0 && b - anc[i - 1][0] < 300) || (i < anc.length && anc[i][0] - b < 300)) return; anc.splice(i, 0, [b, t]); while (anc.length > 6000) anc.shift(); }
async function blockTs(b) { if (btsC.has(b)) return btsC.get(b); const h = await rpc("eth_getBlockByNumber", [hex(b), false]); const t = num(h.timestamp); addAnc(b, t); return t; }
async function anchor() { const b = num(await rpc("eth_blockNumber", [])); await blockTs(b); stats.head = b; return b; }
const bps = () => { if (anc.length < 2) return 0.1; const [b0, t0] = anc[Math.max(0, anc.length - 21)], [b1, t1] = anc.at(-1); return b1 > b0 && t1 > t0 ? (t1 - t0) / (b1 - b0) : 0.1; };
// block → time: between the two nearest real timestamps (one average speed for everything made old times drift between readings)
function ts(b) { let lo = 0, hi = anc.length - 1; if (hi < 0) return now(); if (b >= anc[hi][0]) return anc[hi][1] + (b - anc[hi][0]) * bps(); if (b <= anc[0][0]) return anc[0][1] - (anc[0][0] - b) * bps();
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (anc[m][0] <= b) lo = m; else hi = m; } const [b0, t0] = anc[lo], [b1, t1] = anc[hi]; return t0 + ((b - b0) / (b1 - b0)) * (t1 - t0); }
// ---------- HYPE/USD ----------
async function hype() { if (process.env.HYPE_USD) { stats.hype = Number(process.env.HYPE_USD); stats.hypeT = now(); return; } try { const r = await fetch("https://api.hyperliquid.xyz/info", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "allMids" }), signal: AbortSignal.timeout(10000) }); const j = await r.json(); const p = Number(j.HYPE); if (p > 0) { stats.hype = p; stats.hypeT = now(); } } catch {} }
// ---------- state ----------
const pools = new Map(); // pool id → coin (all launches seen; cold ones kept small)
let rec = { coins: {}, hours: {} }; // saved: coins that reached $20K (no event lists) + launch counts per hour
try { rec = JSON.parse(readFileSync(`${DIR}/state.json`, "utf8")); log(`loaded ${Object.keys(rec.coins).length} recorded coins`); }
catch (e) { if (existsSync(`${DIR}/state.json`)) { try { renameSync(`${DIR}/state.json`, `${DIR}/state.bad.${Date.now()}.json`); } catch {} log("state.json unreadable — kept a copy, starting empty:", e.message); } }
if (!rec.coins) rec.coins = {}; if (!rec.hours) rec.hours = {};
const RESUME_B = rec.stats?.lastBlock || 0; // blocks up to here were already counted before a restart
const hourKey = (t) => new Date(t * 1000).toISOString().slice(0, 13);
const bump = (t, k) => { const h = (rec.hours[hourKey(t)] ||= { launches: 0, hot: 0, c20: 0, c50: 0, c100: 0, rug20: 0 }); h[k]++; };
// Restart-safe: the whole coin list (every launch still being followed, with its running totals) is saved next to the records,
// together with the last block read, so a restart carries on from that block instead of forgetting older coins.
const PF = ["id", "token", "block", "t", "tx", "mc0", "mc", "peak", "peakT", "peakUsd", "buys", "sells", "vol", "fee", "creatorBuyH", "cross", "hot", "sym", "creator", "snapWant20", "snapWant50", "tReal", "liq", "pt", "qn", "qs"];
function save() { try { rec.saved = now(); const tmp = `${DIR}/state.json.tmp`; writeFileSync(tmp, JSON.stringify({ ...rec, stats })); renameSync(tmp, `${DIR}/state.json`);
    if (stats.lastBlock) { const inv = []; for (const c of pools.values()) { const o = {}; for (const k of PF) if (c[k] != null) o[k] = c[k]; inv.push(o); }
      const t2 = `${DIR}/pools.json.tmp`; writeFileSync(t2, JSON.stringify({ lastBlock: stats.lastBlock, saved: rec.saved, pools: inv })); renameSync(t2, `${DIR}/pools.json`); } stats.saveErr = null; }
  catch (e) { stats.saveErr = e.message; log("save failed", e.message); } }
function restore() { let inv; try { inv = JSON.parse(readFileSync(`${DIR}/pools.json`, "utf8")); } catch { return false; } if (!inv?.lastBlock || !Array.isArray(inv.pools)) return false;
  for (const p of inv.pools) { if (!p.id || !p.token) continue; pools.set(p.id, { peak: 0, peakT: null, buys: 0, sells: 0, vol: 0, fee: 0, creatorBuyH: 0, cross: {}, hot: false, sym: null, creator: null, ...p, ev: null, filled: false, snap: { ...(rec.coins[p.token]?.snap || {}) } }); }
  stats.lastBlock = inv.lastBlock; return true; }
// after a restart: read the event list again only for coins that still need it (a snapshot waiting, or younger than 25 min for the minute looks)
function requeue() { const T = ts(stats.lastBlock); for (const c of pools.values()) if (c.hot && !c.filled && !fills.includes(c)) { if (SNAPS.some((th) => c[`snapWant${th / 1000}`] && !c.snap[th]) || T - c.t < 25 * 60) fills.push(c); else c.filled = true; } }
// ---------- coins ----------
function newCoin(l) { const w = words(l.data), b = num(l.blockNumber);
  return { id: l.topics[1], token: tA(l.topics[3]), block: b, t: ts(b), tx: l.transactionHash, mc0: mcH(w[3]), mc: mcH(w[3]), peak: 0, peakT: null, buys: 0, sells: 0, vol: 0, fee: 0, creatorBuyH: 0,
    cross: {}, hot: false, ev: null, filled: false, snap: {}, sym: null, creator: null }; }
const usd = (h) => (h == null || stats.hype == null ? null : h * stats.hype);
function onSwap(c, b, li, a0, mc, tx, a1, liq) { const tS = ts(b); paperAdvance(c, tS); // paper orders and decisions due before this trade are settled at the price before it
  if (a0 < 0 && a1 > 0 && c.liq && c.mc && tx !== c.tx) { const pred = buyTok(-a0, c.mc, c.liq, 0); if (pred > 0) { c.qn = (c.qn || 0) + 1; c.qs = (c.qs || 0) + a1 / pred; } } // check of the pool-quote formula: real tokens out ÷ predicted (should be ≈ 1 − fee)
  if (mc) c.mc = mc; if (liq > 0) c.liq = liq;
  if (tx === c.tx) { if (a0 < 0) c.creatorBuyH += -a0; } else { if (a0 < 0) c.buys++; else c.sells++; c.vol += Math.abs(a0);
    const m$ = usd(c.mc), t = ts(b); if (c.mc > c.peak) { c.peak = c.mc; c.peakT = t; c.peakUsd = m$; } // peakUsd: dollars at the HYPE price of that moment
    for (const th of MARKS) if (m$ >= th && c.cross[th] == null) { c.cross[th] = t; onCross(c, th, b, tx); } }
  if (c.ev) c.ev.push([b, li, "s", a0, mc, tx]);
  if (c.cross[20000] != null) { track(c, [b, li, tS.toFixed(1), mc, a0, liq || ""]); paperAfter(c, tS); } }
function onCross(c, th, b, tx) { const fresh = b > RESUME_B, B = (k) => fresh && bump(c.t, k); if (th === HOT && !c.hot) { c.hot = true; B("hot"); fills.push(c); }
  if (th === 20000) { B("c20"); c.snapWant20 = { b, tx }; if (c.ev) for (const e of c.ev) if (e[2] === "s") track(c, [e[0], e[1], ts(e[0]).toFixed(1), e[4], e[3], ""]); } if (th === 50000) { B("c50"); c.snapWant50 = { b, tx }; } if (th === 100000) B("c100"); // b, tx = the crossing transaction: the snapshot stops there
  const r = rec.coins[c.token]; if (r) r.cross = { ...c.cross }; }
// replay a hot coin's events up to block B → the state known at that moment. With tx (the crossing transaction) it stops after
// that transaction's last event, so later transactions of the same block are NOT in the snapshot.
function replay(c, B, tx) { const bal = new Map(), firstBuy = new Map(), perBlock = new Map(), fromCreator = new Set(); let mc = c.mc0, buys = 0, sells = 0, vol = 0, fee = 0;
  const snipeB = [1, 3, 10].map((s) => c.block + Math.round(s / bps())), groupEnd = c.block + Math.round(300 / bps());
  let cut = Infinity; if (tx) { cut = -1; for (const e of c.ev) { if (e[0] > B) break; if (e[0] === B && e.at(-1) === tx && e[1] > cut) cut = e[1]; } if (cut < 0) cut = Infinity; }
  for (const e of c.ev) { if (e[0] > B || (e[0] === B && e[1] > cut)) break;
    if (e[2] === "s") { if (e[4]) mc = e[4]; if (e[5] !== c.tx) { if (e[3] < 0) buys++; else sells++; vol += Math.abs(e[3]); } }
    else if (e[2] === "f") { if (e[4] !== c.tx) fee += e[3]; } // launch-transaction fees left out, like its volume
    else { const [b, , , f, to, v, tx] = e; bal.set(f, (bal.get(f) || 0) - v); bal.set(to, (bal.get(to) || 0) + v); if (c.creator && f === c.creator && !EXCL.has(to)) fromCreator.add(to);
      if (f === PM && !EXCL.has(to) && tx !== c.tx) { if (!firstBuy.has(to)) firstBuy.set(to, { b, tok: 0 });
        firstBuy.get(to).tok += v; if (b <= groupEnd) { if (!perBlock.has(b)) perBlock.set(b, new Set()); perBlock.get(b).add(to); } } } }
  const held = (a) => Math.max(0, bal.get(a) || 0) / 1e9, hs = [...bal.entries()].filter(([a, v]) => v > 1e-6 && !EXCL.has(a));
  const top = hs.sort((x, y) => y[1] - x[1]).slice(0, 10), groups = [...perBlock.values()].filter((s) => s.size >= 3), bundle = new Set(groups.flatMap((s) => [...s]));
  const snipers = snipeB.map((sb) => [...firstBuy.entries()].filter(([, x]) => x.b <= sb).map(([a]) => a));
  return { block: B, t: ts(B), cutAtTx: cut !== Infinity, mcH: mc, hype: stats.hype, mc$: usd(mc), holders: hs.length, top10: top.reduce((s, x) => s + x[1], 0) / 1e9, creatorHold: c.creator ? held(c.creator) : 0, buys, sells, buyers: firstBuy.size, vol$: usd(vol), fee$: usd(fee), feeRate: vol ? fee / vol : null,
    snipers: snipers.map((s) => s.length), sniperHold: snipers.map((s) => s.reduce((x, a) => x + held(a), 0)), bundleGroups: groups.length, bundleWallets: bundle.size, bundleHold: [...bundle].reduce((x, a) => x + held(a), 0),
    _early: [...firstBuy.entries()].sort((x, y) => x[1].b - y[1].b).slice(0, 40).map(([a, x]) => ({ a, b: x.b })), _top: hs.slice(0, 15).map(([a]) => a), _held: held, _fromCreator: fromCreator }; }
// wallet profiles (explorer): first activity, earliest incoming HYPE (normal or internal), sent-tx times
const prof = new Map(), fundCount = new Map(), codeC = new Map();
async function profile(a) { if (prof.has(a)) return prof.get(a);
  const n = await exp({ module: "account", action: "txlist", address: a, startblock: 0, endblock: 999999999, page: 1, offset: 25, sort: "asc" }), i = await exp({ module: "account", action: "txlistinternal", address: a, startblock: 0, endblock: 999999999, page: 1, offset: 25, sort: "asc" });
  const rows = [...(n || []), ...(i || [])].map((x) => ({ t: Number(x.timeStamp), from: low(x.from), to: low(x.to), v: Number(x.value) / 1e18, ok: x.isError !== "1" })).sort((x, y) => x.t - y.t);
  const p = { rows, known: n != null && i != null }; if (p.known) { prof.set(a, p); if (prof.size > 20000) prof.delete(prof.keys().next().value); } return p; } // failed lookups are not kept, so they are tried again
const funderAt = (p, a, T) => p?.rows.find((x) => x.to === a && x.v > 0 && x.ok && x.t <= T)?.from || null;
async function isHub(f) { if (!codeC.has(f)) { try { codeC.set(f, (await rpc("eth_getCode", [f, "latest"])) !== "0x"); } catch {} } return codeC.get(f) || (fundCount.get(f) || 0) >= 25; }
async function classify(c, s) { const T = s.t, ws = [...new Set([c.creator, ...s._early.map((x) => x.a), ...s._top].filter(Boolean))], P = new Map();
  for (const a of ws) { const seen = prof.has(a); const p = await profile(a); P.set(a, p); const f = funderAt(p, a, T); if (!seen && p.known && f) fundCount.set(f, (fundCount.get(f) || 0) + 1); }
  const ok = (a) => !!P.get(a)?.known, F = (a) => (ok(a) ? funderAt(P.get(a), a, T) : null), cf = c.creator ? F(c.creator) : null, cfHub = cf ? await isHub(cf) : true;
  const freshS = (a, secs) => { const r = P.get(a).rows.filter((x) => x.t <= T); return r.length ? T - r[0].t < secs : false; };
  const fewTx = (a) => P.get(a).rows.filter((x) => x.from === a && x.t <= T).length <= 3;
  const ins = (a) => a !== c.creator && (s._fromCreator.has(a) || (c.creator && F(a) === c.creator) || (!cfHub && cf && (F(a) === cf || a === cf)));
  const pool = [...new Set([...s._early.map((x) => x.a), ...s._top])].filter((a) => a !== c.creator), kp = pool.filter(ok), groups = new Map(); // kp = wallets whose history was read
  for (const a of kp) { const f = F(a); if (f && f !== c.creator && !(await isHub(f))) { if (!groups.has(f)) groups.set(f, []); groups.get(f).push(a); } }
  const linked = [...groups.values()].filter((g) => g.length >= 2), L = new Set(linked.flat()), H = s._held, sum = (arr) => arr.reduce((x, a) => x + H(a), 0);
  const e = s._early.map((x) => x.a).filter(ok), fresh24 = kp.filter((a) => freshS(a, 86400)), fresh1 = kp.filter((a) => freshS(a, 3600)), insiders = pool.filter(ins);
  const cp = ok(c.creator) ? P.get(c.creator).rows.filter((x) => x.t <= T) : [];
  return { checked: kp.length, sampled: pool.length, explorerOk: kp.length, fresh1h: fresh1.length, fresh24h: fresh24.length, freshFewTx: kp.filter(fewTx).length, freshHold: sum(fresh24), freshEarlyPct: e.length ? e.filter((a) => freshS(a, 86400)).length / e.length : null,
    insiders: insiders.length, insiderHold: sum(insiders), linkedGroups: linked.length, linkedWallets: L.size, linkedHold: sum([...L]), biggestGroup: linked.reduce((m, g) => Math.max(m, g.length), 0),
    creatorKnown: ok(c.creator), creatorAgeH: cp.length ? (T - cp[0].t) / 3600 : null, creatorTx: ok(c.creator) ? cp.filter((x) => x.from === c.creator).length : null, creatorFunder: cf, creatorFunderHub: cf ? cfHub : null }; }
function strip(s) { const o = {}; for (const [k, v] of Object.entries(s)) if (!k.startsWith("_")) o[k] = v; return o; }
function record(c) { const r = (rec.coins[c.token] ||= { token: c.token, launchT: c.t, firstSeen: now() }); Object.assign(r, { pool: c.id, sym: c.sym, creator: c.creator, mc0$: usd(c.mc0), creatorBuyH: c.creatorBuyH, cross: { ...c.cross }, peak$: c.peakUsd ?? usd(c.peak), peakH: c.peak, peakT: c.peakT, now$: usd(c.mc), nowH: c.mc, buys: c.buys, sells: c.sells, vol$: usd(c.vol), fee$: usd(c.fee), feeRate: c.vol ? c.fee / c.vol : null, updated: now() });
  const p = r.peak$ || 0; if (p >= 20000 && !r.rugT && r.now$ != null && r.now$ < RUG$) { r.rugT = ts(stats.lastBlock); bump(c.t, "rug20"); } if (c.tReal) r.launchT = c.t; delete r.trackEnd; return r; }
// ---------- paper cards (owner 2 Dec 19:06 UK: "20K holds … 5, 10, 20 minutes", "$50K holds", 40% trailing stop, paper only) ----------
// PAPER ONLY — nothing is bought. A coin is eligible only if it first crosses $20K after the cards started (no hindsight entries).
// HOLD cards: N minutes after the level was first crossed, buy if the price never traded below 80% of the level in between.
// Every buy and sell is filled FILL_DELAY_S after its trigger, at the pool price of that later moment (a stop is never filled at its
// trigger price), through the pool-quote formula with the coin's own fee. Stake and results are in HYPE.
const STAKE = Number(process.env.MONTRA_STAKE || 1), FILL_DELAY_S = Number(process.env.MONTRA_FILL_DELAY_S || 1), FLOOR = 0.8, AFTER_S = Number(process.env.MONTRA_AFTER_S || 6 * 3600); // AFTER_S: how long a sold coin is watched to see if the sale was well timed (owner 19:40 UK)
const CARDS = [{ id: "HOLD20-5", lvl: 20000, wait: 300, name: "$20K held 5 min" }, { id: "HOLD20-10", lvl: 20000, wait: 600, name: "$20K held 10 min" }, { id: "HOLD20-20", lvl: 20000, wait: 1200, name: "$20K held 20 min" },
  { id: "HOLD50-5", lvl: 50000, wait: 300, name: "$50K held 5 min" }, { id: "BUY20", lvl: 20000, wait: 0, name: "Buy at $20K (comparison only)" }];
const EXITS = [{ id: "TRAIL40", trail: 0.4, maxS: 24 * 3600, name: "40% trailing stop, 24 h limit", short: "40% trail · 24 h" }, { id: "QUICK", tp: 0.5, sl: 0.25, maxS: 1800, name: "+50% / −25% / 30 min", short: "+50 / −25 / 30 min" }];
if (!Array.isArray(rec.pos)) rec.pos = []; if (!rec.cardStats) rec.cardStats = {};
// pool quote (Uniswap v3/v4 maths inside one liquidity range): mcH = market cap in HYPE, L = pool liquidity, fee taken from what goes in
const buyTok = (h, mcH, L, fee) => { const sp = Math.sqrt(1e9 / mcH), dx = h * (1 - fee); if (!(L > 0)) return dx * sp * sp; return L * (sp - (L * sp) / (L + dx * sp)); };
const sellHype = (tok, mcH, L, fee) => { const sp = Math.sqrt(1e9 / mcH), dy = tok * (1 - fee); if (!(L > 0)) return dy / (sp * sp); return L * (1 / sp - 1 / (sp + dy / L)); };
const feeOf = (c) => Math.min(0.06, Math.max(0.01, c.vol > 0 ? c.fee / c.vol : 0.03));
const posOf = (c) => rec.pos.filter((p) => p.pool === c.id && p.state !== "closed");
function fillOrder(c, p, t) { if (p.order.side === "buy") { p.fee = feeOf(c); p.tokens = buyTok(p.hypeIn, c.mc, c.liq, p.fee); p.mcInH = c.mc; p.tIn = t; p.peakH = c.mc; p.hypeUsd = stats.hype; p.state = "open"; }
  else { p.outH = sellHype(p.tokens, c.mc, c.liq, p.fee); p.mcOutH = c.mc; p.tOut = t; p.reason = p.order.reason; p.state = "closed"; } delete p.order; }
// settle everything that was due up to chain time `upTo`, at the coin's CURRENT price (called before each trade of the coin and at the end of each poll)
function paperAdvance(c, upTo) { const t20 = c.cross?.[20000]; if (t20 == null) return; if (rec.cardsStart == null) rec.cardsStart = process.env.MONTRA_CARDS_FROM != null ? Number(process.env.MONTRA_CARDS_FROM) : upTo;
  const pt = (c.pt ||= { lo: {}, done: {} });
  for (const k of CARDS) { const tc = c.cross[k.lvl]; if (tc == null || pt.done[k.id] || upTo < tc + k.wait) continue; const st = (rec.cardStats[k.id] ||= { pass: 0, fail: 0, thin: 0 });
    if (t20 < rec.cardsStart) { pt.done[k.id] = "old"; continue; } // crossed $20K before the cards existed
    if (usd(c.vol) < THIN$) { pt.done[k.id] = "thin"; st.thin++; continue; }
    const lo = pt.lo[k.lvl] ?? c.mc, pass = k.wait === 0 || usd(lo) >= k.lvl * FLOOR; pt.done[k.id] = pass ? "buy" : "fail"; pass ? st.pass++ : st.fail++; if (!pass) continue;
    for (const x of EXITS) rec.pos.push({ id: `${k.id}.${x.id}.${c.token}`, card: k.id, exit: x.id, token: c.token, pool: c.id, sym: c.sym, tDec: tc + k.wait, launchT: c.t, hypeIn: STAKE, state: "pending", order: { side: "buy", due: tc + k.wait + FILL_DELAY_S }, late: stats.lagS > 30 || undefined }); }
  for (const p of posOf(c)) { const x = EXITS.find((e) => e.id === p.exit);
    if (p.state === "open" && !p.order && upTo >= p.tIn + x.maxS) p.order = { side: "sell", reason: "time limit", due: p.tIn + x.maxS };
    if (p.order && upTo >= p.order.due && c.mc) fillOrder(c, p, p.order.due);
    if (p.handDue && !p.hand && p.state !== "pending" && upTo >= p.handDue) p.hand = { t: p.handDue, outH: sellHype(p.tokens, c.mc, c.liq, p.fee), mcH: c.mc }; }
  for (const p of rec.pos) if (p.pool === c.id && p.state === "closed" && !p.aDone && p.mcOutH && upTo >= p.tOut + AFTER_S) { p.aEndH = c.mc; p.aDone = true; } } // price 6 h after the sale
// after a trade of the coin: remember the low since each level, and raise stop/target orders (filled FILL_DELAY_S later)
function paperAfter(c, t) { const pt = (c.pt ||= { lo: {}, done: {} }); for (const lvl of [20000, 50000]) if (c.cross[lvl] != null) pt.lo[lvl] = Math.min(pt.lo[lvl] ?? Infinity, c.mc);
  for (const p of rec.pos) if (p.pool === c.id && p.state === "closed" && !p.aDone && p.mcOutH && t > p.tOut && t <= p.tOut + AFTER_S && c.mc > (p.aHiH || 0)) { p.aHiH = c.mc; p.aHiT = t; } // highest price in the 6 h after the sale
  for (const p of posOf(c)) { if (p.state !== "open" || p.order) continue; const x = EXITS.find((e) => e.id === p.exit); if (c.mc > p.peakH) p.peakH = c.mc;
    if (x.trail && c.mc <= p.peakH * (1 - x.trail)) p.order = { side: "sell", reason: "trailing stop", due: t + FILL_DELAY_S };
    else if (x.tp || x.sl) { const v = sellHype(p.tokens, c.mc, c.liq, p.fee) / p.hypeIn; if (x.tp && v >= 1 + x.tp) p.order = { side: "sell", reason: "target", due: t + FILL_DELAY_S }; else if (x.sl && v <= 1 - x.sl) p.order = { side: "sell", reason: "stop", due: t + FILL_DELAY_S }; } } }
function paperTick(T) { for (const c of pools.values()) if (c.cross?.[20000] != null) paperAdvance(c, T);
  for (const p of rec.pos) if (p.state !== "closed" && !pools.has(p.pool)) { p.outH = p.state === "open" ? 0 : p.hypeIn; p.tOut = T; p.reason = "coin lost from tracking"; p.state = "closed"; delete p.order; } }
// every trade of a coin from launch (once it has crossed $20K) is appended to tracks/<token>.csv: block,logIndex,time,mcHYPE,amount0,liquidity — so any rule can be re-run later in exact order
const trackBuf = new Map(); function track(c, row) { if (!trackBuf.has(c.token)) trackBuf.set(c.token, []); trackBuf.get(c.token).push(row.join(",")); }
function flushTracks() { if (!trackBuf.size) return; try { mkdirSync(`${DIR}/tracks`, { recursive: true }); for (const [tok, rows] of trackBuf) appendFileSync(`${DIR}/tracks/${tok}.csv`, rows.join("\n") + "\n"); } catch (e) { stats.saveErr = "tracks: " + e.message; } trackBuf.clear(); }
// ---------- history fill (run between polls, so no event is missed or doubled) and background snapshots ----------
const fills = [];
async function fill(c) { const to = stats.lastBlock;
  const [sw, fe, tr] = [await logsRange({ address: PM, topics: [T_SWAP, c.id] }, c.block, to), await logsRange({ address: HOOK, topics: [T_FEE, c.id] }, c.block, to), await logsRange({ address: c.token, topics: [T_TRANSFER] }, c.block, to, 20000)];
  const ev = []; for (const l of sw) { const w = words(l.data); ev.push([num(l.blockNumber), num(l.logIndex), "s", Number(sInt(w[0])) / 1e18, mcH(w[2]), l.transactionHash]); }
  for (const l of fe) { const w = words(l.data); ev.push([num(l.blockNumber), num(l.logIndex), "f", Number(BigInt("0x" + w[2])) / 1e18, l.transactionHash]); }
  for (const l of tr) ev.push([num(l.blockNumber), num(l.logIndex), "t", tA(l.topics[1]), tA(l.topics[2]), l.data.length > 2 ? Number(BigInt(l.data.slice(0, 66))) / 1e18 : 0, l.transactionHash]);
  ev.sort((x, y) => x[0] - y[0] || x[1] - y[1]); c.ev = ev; c.filledTo = to; c.filled = true;
  if (!c.tReal) { try { c.t = await blockTs(c.block); c.tReal = true; } catch {} } // the launch block's own timestamp
  try { c.creator = low((await rpc("eth_getTransactionByHash", [c.tx])).from); } catch {}
  try { const r = await rpc("eth_call", [{ to: c.token, data: "0x95d89b41" }, "latest"]); const b = Buffer.from(r.slice(2), "hex"); c.sym = b.slice(64, 64 + Number(BigInt("0x" + b.slice(32, 64).toString("hex")))).toString("utf8").replace(/\0/g, "").slice(0, 24); } catch { c.sym = "?"; } }
async function work() { for (;;) { await nap(2000);
  for (const c of [...pools.values()]) for (const th of SNAPS) { const want = c[`snapWant${th / 1000}`]; if (!want || c.snap[th] || (c.snapTries?.[th] || 0) >= 3) continue;
    if (c.filled && !c.ev) { c.filled = false; if (!fills.includes(c)) fills.push(c); continue; } // event list was dropped (late crossing) → read it again first
    const wb = typeof want === "number" ? want : want.b, wtx = typeof want === "number" ? null : want.tx; if (!c.filled || !c.ev || !(c.filledTo >= wb)) continue;
    try { const s = replay(c, wb, wtx); const w = await classify(c, s); let since = s.t - c.t;
      try { const tB = await blockTs(wb), tL = await blockTs(c.block); since = tB - tL >= 20 ? tB - tL : (wb - c.block) * bps(); } catch {} // real block times (whole seconds); block count when under 20 s
      c.snap[th] = { ...strip(s), wallets: w, sinceLaunchS: Math.max(0, since), takenAt: now(), lateS: Math.max(0, now() - s.t) }; // lateS = how long after the moment the wallet checks were made
      const r = record(c); r.snap = { ...(r.snap || {}), [th]: c.snap[th] }; save();
      log(`snapshot $${th / 1000}K ${c.sym}: holders ${s.holders} top10 ${(s.top10 * 100).toFixed(1)}% bundles ${s.bundleGroups} fresh24 ${w.fresh24h}/${w.checked} insiders ${w.insiders} linked ${w.linkedWallets}`); }
    catch (e) { (c.snapTries ||= {})[th] = (c.snapTries[th] || 0) + 1; log("snapshot failed", c.token, e.message); } } } }
// ---------- main loop ----------
async function poll() { const head = await anchor();
  if (stats.lastBlock && (head - stats.lastBlock) * 0.1 > 86400) { log("saved position is over a day old — starting fresh"); pools.clear(); stats.lastBlock = 0; }
  if (!stats.lastBlock) { try { await blockTs(Math.max(1, head - 6000)); } catch {} const first = Math.min(...Object.values(rec.coins).map((r) => r.launchT || Infinity)); // no coin list yet but records exist → read back to the oldest recorded coin and rebuild them
    const back = existsSync(`${DIR}/pools.json`) || !isFinite(first) ? 1800 : Math.min(FIRST_BACK_S, Math.max(1800, now() - first + 300));
    stats.lastBlock = Math.max(1, head - Math.round(back / bps())); try { await blockTs(stats.lastBlock); } catch {} log(`starting ${Math.round(back / 60)} min back at block ${stats.lastBlock}`); }
  const from = stats.lastBlock + 1, to = Math.min(head, from + 800); if (to < from) return; if (head - to > 300) { try { await blockTs(to); } catch {} } // catching up: real timestamp for each stretch
  const inits = await logsRange({ address: PM, topics: [T_INIT] }, from, to, 1000);
  for (const l of inits) { const w = words(l.data); if ("0x" + w[2].slice(24) !== HOOK || l.topics[2] !== ZERO_T || pools.has(l.topics[1])) continue; const c = newCoin(l); const old = rec.coins[c.token]; if (old?.snap) c.snap = { ...old.snap }; pools.set(c.id, c); if (c.block > RESUME_B) bump(c.t, "launches"); }
  const sw = await logsRange({ address: PM, topics: [T_SWAP] }, from, to, 1000), fe = await logsRange({ address: HOOK, topics: [T_FEE] }, from, to, 1000);
  const hot = [...pools.values()].filter((c) => c.ev && c.filled), tr = hot.length ? await logsRange({ address: hot.map((c) => c.token), topics: [T_TRANSFER] }, from, to, 1000) : [];
  const evs = [];
  for (const l of sw) { const c = pools.get(l.topics[1]); if (c) { const w = words(l.data); evs.push([num(l.blockNumber), num(l.logIndex), () => onSwap(c, num(l.blockNumber), num(l.logIndex), Number(sInt(w[0])) / 1e18, mcH(w[2]), l.transactionHash, Number(sInt(w[1])) / 1e18, w[3] ? Number(BigInt("0x" + w[3])) / 1e18 : 0)]); } }
  for (const l of fe) { const c = pools.get(l.topics[1]); if (c) { const v = Number(BigInt("0x" + words(l.data)[2])) / 1e18; evs.push([num(l.blockNumber), num(l.logIndex), () => { if (l.transactionHash !== c.tx) c.fee += v; if (c.ev) c.ev.push([num(l.blockNumber), num(l.logIndex), "f", v, l.transactionHash]); }]); } }
  const byTok = new Map(hot.map((c) => [c.token, c])); for (const l of tr) { const c = byTok.get(low(l.address)); if (c && num(l.blockNumber) > c.filledTo) evs.push([num(l.blockNumber), num(l.logIndex), () => c.ev.push([num(l.blockNumber), num(l.logIndex), "t", tA(l.topics[1]), tA(l.topics[2]), l.data.length > 2 ? Number(BigInt(l.data.slice(0, 66))) / 1e18 : 0, l.transactionHash])]); }
  evs.sort((x, y) => x[0] - y[0] || x[1] - y[1]); for (const e of evs) e[2]();
  for (const c of hot) if (c.filledTo < to) c.filledTo = to; // swaps of a coin filled mid-poll could double: fill() reads to lastBlock, live events above it only
  stats.lastBlock = to; stats.lagS = (head - to) * bps(); paperTick(ts(to)); flushTracks();
  // housekeeping (by CHAIN time, so catching up after a start cannot write looks from a half-read history): record ≥$20K coins,
  // looks at 1-20 min, drop old event lists, stop following stale coins (never $5K: 6 h · $5K: 24 h · recorded $20K coins: 7 days)
  const T = ts(to);
  for (const c of pools.values()) { const age = T - c.t, r0 = rec.coins[c.token];
    if ((c.peak && usd(c.peak) >= 20000) || r0) { const r = record(c); if (c.filled && c.ev && (!r.looks || !r.looksOk) && age > LOOKS.at(-1) * 60 + 30) { r.looks = LOOKS.map((m) => { const s = replay(c, c.block + Math.round((m * 60) / bps())); return { m, ...strip(s) }; }); r.looksOk = true; } }
    if (c.ev && age > EV_KEEP_S && SNAPS.every((th) => !c[`snapWant${th / 1000}`] || c.snap[th])) c.ev = null;
    if (!c.hot && age > COLD_KEEP_S) pools.delete(c.id); else if (c.hot && age > (rec.coins[c.token] ? REC_KEEP_S : HOT_KEEP_S)) { if (rec.coins[c.token]) rec.coins[c.token].trackEnd = T; for (const p of rec.pos) if (p.pool === c.id && p.state !== "closed") { if (p.state === "open") { p.outH = sellHype(p.tokens, c.mc, c.liq, p.fee); p.mcOutH = c.mc; } else p.outH = p.hypeIn; p.tOut = T; p.reason = "tracking ended"; p.state = "closed"; delete p.order; } pools.delete(c.id); } } }
async function loop() { await hype(); setInterval(hype, 60000); let resumed = restore(); log(resumed ? `resumed at block ${stats.lastBlock} with ${pools.size} coins` : "no saved coin list");
  work().catch((e) => log("work loop stopped:", e.message)); setInterval(save, 30000);
  for (;;) { try { await poll(); if (resumed) { resumed = false; requeue(); } } catch (e) { log("poll error", e.message); await nap(3000); }
    while (fills.length) { const c = fills.shift(); try { await fill(c); log(`hot ${c.sym} ${c.token} ${Math.round(usd(c.mc))}$`); } catch (e) { log("fill failed", c.token, e.message); c.hot = false; c.filled = false; delete c.cross[HOT]; } }
    await nap(stats.lagS > 30 ? 200 : 2500); } }
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => { save(); process.exit(0); }); // pm2 restart: save the exact position first
process.on("unhandledRejection", (e) => log("unhandled:", e?.message || e));
// ---------- website ----------
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const k$ = (x) => (x == null || !isFinite(x) ? "–" : x >= 1e6 ? "$" + (x / 1e6).toFixed(2) + "M" : x >= 1000 ? "$" + (x / 1000).toFixed(1) + "K" : "$" + Math.round(x));
const pc = (x) => (x == null || !isFinite(x) ? "–" : (x * 100).toFixed(1) + "%"), mins = (s) => (s == null ? "–" : s < 60 ? Math.round(s) + "s" : (s / 60).toFixed(1) + "m");
const uk = (t) => (t ? new Date(t * 1000).toLocaleString("en-GB", { timeZone: "Europe/London", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }) : "–");
const status = (r) => (r.rugT ? "RUGGED" : r.cross?.[100000] ? "RUNNER" : r.cross?.[50000] ? "$50K" : "$20K"); // a collapse is shown even after $100K
const tier = (r) => (r.cross?.[100000] ? "$100K" : r.cross?.[50000] ? "$50K" : null), thin = (r) => (r.snap?.[20000]?.vol$ ?? Infinity) < THIN$; // thin = under $1K traded when it "reached" $20K
const athC = (x) => (x >= 100000 ? "a100" : x >= 50000 ? "a50" : "a20"), off = (r) => { const d = r.peak$ ? r.now$ / r.peak$ - 1 : null; return d == null || !isFinite(d) ? "" : `<br><small class="${d <= -0.5 ? "dn" : d >= -0.15 ? "up" : "mid"}">${d >= -0.005 ? "at ATH" : Math.round(d * 100) + "%"}</small>`; };
const med = (a) => { const v = a.filter((x) => x != null && isFinite(x)).sort((x, y) => x - y); return v.length ? v[Math.floor(v.length / 2)] : null; };
// Axiom link: Axiom (like DexTools) names an Elysium pair by its V4 POOL id, not by the token contract — the token-contract link opened Axiom with no chart
// (owner, 2 Dec). Format still unconfirmed by Axiom, so a tap also copies the contract: if the chart does not open, paste it into Axiom's search.
const ax = (pool, token) => (pool ? ` <a class=ax href="https://axiom.trade/meme/${pool}?chain=elysium" target=_blank data-ca="${token}" onclick="cpq(this)">Axiom</a>` : "");
const hy = (x) => (x == null || !isFinite(x) ? "–" : (x >= 0 ? "+" : "") + x.toFixed(2)), pct = (x) => (x == null || !isFinite(x) ? "–" : (x >= 0 ? "+" : "") + (x * 100).toFixed(0) + "%");
function posValue(p) { if (p.state === "closed") return p.outH; if (p.state === "pending") return p.hypeIn; const c = pools.get(p.pool); return c ? sellHype(p.tokens, c.mc, c.liq, p.fee) : 0; }
// after a sale: the highest price in the next 6 h and the price at 6 h, against the price sold at — was the sale well timed?
function after(p) { if (p.state !== "closed" || !p.mcOutH) return ""; const hi = Math.max(p.aHiH || 0, p.mcOutH), up = hi / p.mcOutH - 1;
  return `high ${k$(usd(hi))} <small class="${up >= 0.5 ? "mid" : up <= 0.1 ? "up" : ""}">${pct(up)}${p.aHiT ? " at " + uk(p.aHiT).slice(-5) : ""}</small> · ${p.aDone ? `at ${AFTER_S / 3600} h ${k$(usd(p.aEndH))} <small>${pct(p.aEndH / p.mcOutH - 1)}</small>` : `<small>watching until ${uk(p.tOut + AFTER_S).slice(-5)}</small>`}`; }
// Candidates for buying BY HAND (owner 3 Dec 18:41 UK: "get it to show us, and we can buy or not buy"). Shows every coin that is inside the
// 10-minute hold after $20K (never below $16K so far) and every coin that passed it in the last 60 minutes, with the figures from its $20K
// snapshot. Green chips = the three leads from the 3 Dec analysis, red chips = the warning signs. Leads from 47 coins — a guide, not a rule.
const CAND_KEEP_S = 3600;
function candHtml() { const T = ts(stats.lastBlock), wait = [], pass = []; let fresh = 0;
  for (const c of pools.values()) { const t20 = c.cross?.[20000]; if (t20 == null || !c.pt || T - t20 > 600 + CAND_KEEP_S) continue; const d = c.pt.done?.["HOLD20-10"];
    if (!d) { if (T - t20 <= 660 && usd(c.pt.lo?.[20000] ?? c.mc) >= 16000 && usd(c.mc) >= 16000) wait.push(c); } else if (d === "buy" && usd(c.mc) >= RUG$) pass.push(c); }
  wait.sort((a, b) => a.cross[20000] - b.cross[20000]); pass.sort((a, b) => b.cross[20000] - a.cross[20000]);
  const row = (c, passed) => { const t20 = c.cross[20000], r = rec.coins[c.token] || {}, sn = r.snap?.[20000], w = sn?.wallets, p = rec.pos.find((x) => x.token === c.token && x.card === "HOLD20-10" && x.exit === "TRAIL40"), was = p?.mcInH, ago = (T - t20 - 600) / 60;
    const sell = sn ? sn.sells / Math.max(1, sn.buys + sn.sells) : null, fr = w?.checked ? w.fresh24h / w.checked : null, t2 = sn?.sinceLaunchS, chips = [];
    if (t2 != null && t2 >= 120 && t2 < 480) chips.push(["sg", "$20K in 2–8 min"]); if (sell != null && sell < 0.3) chips.push(["sg", "few sells"]); if (fr != null && fr >= 0.3 && fr < 0.9) chips.push(["sg", "mixed wallets"]);
    if (t2 != null && t2 < 120) chips.push(["wr", "$20K under 2 min"]); if (fr != null && fr >= 0.9) chips.push(["wr", "90%+ fresh wallets"]); if (sn && sn.top10 < 0.2) chips.push(["wr", "top 10 under 20%"]); if (sell != null && sell >= 0.4) chips.push(["wr", "heavy selling"]);
    if (passed && ago < 5) fresh++;
    return `<tr class="${passed ? (ago < 5 ? "cnew" : "cok") : "cwait"}"><td><b>${esc(c.sym || "?")}</b> <a class=ca href="#" data-ca="${c.token}" onclick="return cp(this)">${c.token.slice(0, 6)}…</a>${ax(c.id, c.token)}</td>
<td>${passed ? `<span class="sp s-open">PASSED</span> ${uk(t20 + 600).slice(-5)} <small>${ago < 1 ? "just now" : Math.round(ago) + " min ago"}</small>` : `<span class="sp s-pending">holding</span> <small>${Math.max(0, (t20 + 600 - T) / 60).toFixed(1)} min to go</small>`}</td>
<td>${chips.map(([k, t]) => `<span class="cg ${k}">${t}</span>`).join(" ") || "<small>none</small>"}</td>
<td><b>${k$(usd(c.mc))}</b>${was ? ` <small class="${c.mc >= was ? "up" : "dn"}">${pct(c.mc / was - 1)} since pass at ${k$(usd(was))}</small>` : ""}</td><td>${k$(usd(c.peak))}</td><td>${mins(t2)}</td><td>${sn?.holders ?? "…"}</td><td>${sn ? pc(sn.top10) : "…"}</td><td>${sell != null ? pc(sell) : "…"}</td><td>${fr != null ? pc(fr) : "…"}</td><td>${sn?.bundleGroups ?? "…"}</td><td>${sn ? pc(sn.feeRate) : "…"}</td></tr>`; };
  const rows = pass.map((c) => row(c, true)).join("") + wait.map((c) => row(c, false)).join("");
  return { fresh, html: `<h3 class=ph>Candidates now <small>to buy by hand · passed = 10 minutes above $16K after first reaching $20K · shown for 60 minutes · nothing is bought for you</small></h3>
<div class="wrap cand"><table><tr><th>coin</th><th>10-minute hold</th><th>signals</th><th>price now</th><th>high so far</th><th>launch → $20K</th><th>holders</th><th>top 10</th><th>sells</th><th>fresh wallets</th><th>bundles</th><th>fee</th></tr>
${rows || `<tr><td colspan=12 class=mut>Nothing right now — a coin appears here the moment it crosses $20K and holds.</td></tr>`}</table></div>
<div class=mut>Holders, top 10, sells, fresh wallets, bundles and fee are as they were when the coin first hit $20K. <span class="cg sg">green</span> = went with runners in the first 47 coins (2.5x+ happened in 40–50% of such coins against 23% overall); <span class="cg wr">red</span> = went with fast rugs. Small sample — a guide only. Four in five of these coins still end under $4K within hours: have your exit decided before you buy.</div>` }; }
function cardsHtml(q) { const k = encodeURIComponent(q.get("k")), cls = (x) => (x > 0.0001 ? "up" : x < -0.0001 ? "dn" : "");
  const box = (cd) => { const st = rec.cardStats[cd.id] || { pass: 0, fail: 0, thin: 0 };
    const rows = EXITS.map((x) => { const ps = rec.pos.filter((p) => p.card === cd.id && p.exit === x.id && p.state !== "pending"), pn = ps.map((p) => posValue(p) - p.hypeIn), net = pn.reduce((a, b) => a + b, 0), best = pn.length ? Math.max(...pn) : 0;
      return `<tr><td><span class="xc x-${x.id}">${x.id === "TRAIL40" ? "runner" : "quick"}</span> ${x.short}</td><td>${ps.length}${ps.some((p) => p.state === "open") ? ` <small>(${ps.filter((p) => p.state === "open").length} open)</small>` : ""}</td><td>${pn.filter((v) => v > 0).length}</td><td class="net ${cls(net)}"><b>${hy(net)}</b></td><td>${ps.length ? pct(net / (ps.length * STAKE)) : "–"}</td><td class="${cls(net - best)}">${ps.length > 1 ? hy(net - best) : "–"}</td></tr>`; }).join("");
    const tot = rec.pos.filter((p) => p.card === cd.id && p.exit === "TRAIL40" && p.state !== "pending").reduce((a, p) => a + posValue(p) - p.hypeIn, 0);
    return `<div class="pc k-${cd.id}"><div class=pch><span class=pct>${cd.name}</span><span class=pid>${cd.id}</span><span class="pbig ${cls(tot)}">${hy(tot)} <small>HYPE</small></span></div><div class=mut>${cd.wait ? `buys ${cd.wait / 60} min after the coin first crossed $${cd.lvl / 1000}K, if it never traded below $${(cd.lvl * FLOOR) / 1000}K in between` : "buys every coin as it crosses $20K — only here to measure what the waiting adds"}</div><div class=pills><span class="pl ok">held ${st.pass}</span><span class="pl no">failed ${st.fail}</span><span class="pl th">thin ${st.thin}</span></div>
<table><tr><th>exit</th><th>buys</th><th>won</th><th>net HYPE</th><th>avg</th><th title="net without the best trade">ex-best</th></tr>${rows}</table></div>`; };
  const list = [...rec.pos].sort((a, b) => b.tDec - a.tDec).slice(0, 20).map((p) => { const v = posValue(p), c = pools.get(p.pool), r = v / p.hypeIn - 1, h = p.hand;
    return `<tr class="pr ${p.state === "closed" ? (r > 0 ? "win" : "loss") : p.state}"><td><b>${esc(p.sym || "?")}</b> <a class=ca href="#" data-ca="${p.token}" onclick="return cp(this)">${p.token.slice(0, 6)}…</a>${ax(p.pool, p.token)}</td><td><span class="chip k-${p.card}">${p.card}</span></td><td><span class="xc x-${p.exit}">${p.exit === "TRAIL40" ? "runner" : "quick"}</span></td><td>${uk(p.tDec)}</td><td>${p.mcInH ? k$(p.mcInH * (p.hypeUsd || stats.hype)) : "…"}</td><td>${p.state === "closed" ? k$(p.mcOutH * stats.hype) : c ? k$(usd(c.mc)) : "–"}</td><td>${p.peakH ? k$(usd(p.peakH)) : "–"}</td>
<td class="${cls(r)}"><b>${p.state === "pending" ? "…" : pct(r)}</b> <small>${p.state === "pending" ? "" : hy(v - p.hypeIn)}</small></td><td>${p.state === "closed" ? `<span class="sp s-closed">${esc(p.reason)}</span> <small>${uk(p.tOut)}</small>` : `<span class="sp s-${p.state}">${p.state}</span>`}</td>
<td>${after(p)}</td>
<td>${h ? `you sold ${pct(h.outH / p.hypeIn - 1)} <small>${uk(h.t)}</small>` : p.state === "open" && p.exit === "TRAIL40" ? (p.handDue ? "selling…" : `<a class=sell href="/sell?k=${k}&id=${encodeURIComponent(p.id)}">sell</a>`) : ""}</td></tr>`; }).join("");
  return `<h3 class=ph>Paper cards <small>${STAKE} HYPE a buy (≈ ${k$(STAKE * (stats.hype || 0))}) · paper only, nothing is really bought · since ${uk(rec.cardsStart)} UK</small></h3><div class=pcs>${CARDS.map(box).join("")}</div>
<div class=mut><span class="xc x-TRAIL40">runner</span>${EXITS[0].name} · <span class="xc x-QUICK">quick</span>${EXITS[1].name} · ex-best = net without the card's best trade · the big figure on each card is its runner result. Fills are taken ${FILL_DELAY_S} s after the signal at the pool price of that moment, with the coin's own fee (1–5%) each way; a stop is never filled at its trigger price. After a sale the coin is watched for ${AFTER_S / 3600} h: "high" is the best price it reached after we sold (amber = it went 50%+ higher, so the sale was early; green = it never got more than 10% higher). "sell" records what YOU would have got at that moment — the card's own rule keeps running beside it, so the card's figures stay untouched.</div>
<div class=mut style="margin-top:8px"><b>Last 20 paper trades</b> (the totals are on the cards)</div><div class=wrap><table><tr><th>coin</th><th>card</th><th>exit</th><th>decided (UK)</th><th>bought at</th><th>now / sold at</th><th>high since</th><th>result</th><th>state</th><th>${AFTER_S / 3600} h after the sale</th><th>your sell</th></tr>${list || `<tr><td colspan=11 class=mut>No paper buys yet — a coin has to cross $20K after ${uk(rec.cardsStart)} and hold.</td></tr>`}</table></div>`; }
function page(q) { const every = Object.values(rec.coins).filter((r) => r.snap?.[20000] || (r.peak$ || 0) >= 20000).sort((a, b) => b.launchT - a.launchT), all = every.filter((r) => !thin(r)), thins = every.filter(thin);
  const live = all.filter((r) => (r.now$ || 0) >= 20000 && !r.rugT && !r.trackEnd).sort((a, b) => (b.now$ || 0) - (a.now$ || 0)); // owner 3 Dec 19:20: "current market cap 20k and above … otherwise too many"
  const f = q.get("f") || "live", list = f === "live" ? live : f === "thin" ? thins : all.filter((r) => f === "all" || (f === "runners" && r.cross?.[100000]) || (f === "50k" && r.cross?.[50000]) || (f === "rugged" && r.rugT) || (f === "farm" && (r.snap?.[20000]?.bundleGroups || 0) >= 10));
  const hrs = Object.entries(rec.hours).sort().slice(-48), launches = hrs.reduce((s, [, h]) => s + (h.launches || 0), 0), rc = all.filter((r) => r.launchT > now() - 48 * 3600);
  const tot = { launches, c20: rc.length, c50: rc.filter((r) => r.cross?.[50000]).length, c100: rc.filter((r) => r.cross?.[100000]).length, rug20: rc.filter((r) => r.rugT).length }; // counted from the coins themselves, thin ones left out
  const grp = [["Reached $100K — still up", (r) => r.cross?.[100000] && !r.rugT], ["Reached $100K — then rugged", (r) => r.cross?.[100000] && r.rugT], ["Rugged before $100K", (r) => r.rugT && !r.cross?.[100000]], ["Still up, under $100K", (r) => !r.rugT && !r.cross?.[100000]]]; // every coin is in exactly one group
  const S = (r) => r.snap?.[20000], W = (r) => S(r)?.wallets, best = all.reduce((m, r) => ((r.peak$ || 0) > (m?.peak$ || 0) ? r : m), null);
  const cols = [["coins", (g) => g.length], ["ATH", (g) => k$(med(g.map((r) => r.peak$)))], ["time to $20K", (g) => mins(med(g.map((r) => S(r)?.sinceLaunchS)))], ["holders", (g) => med(g.map((r) => S(r)?.holders)) ?? "–"], ["top 10", (g) => pc(med(g.map((r) => S(r)?.top10)))],
    ["bundle groups", (g) => med(g.map((r) => S(r)?.bundleGroups)) ?? "–"], ["bundle hold", (g) => pc(med(g.map((r) => S(r)?.bundleHold)))], ["snipers ≤3s", (g) => med(g.map((r) => S(r)?.snipers?.[1])) ?? "–"], ["fresh <24h", (g) => pc(med(g.map((r) => W(r) && W(r).fresh24h / Math.max(1, W(r).checked))))],
    ["fresh hold", (g) => pc(med(g.map((r) => W(r)?.freshHold)))], ["insider hold", (g) => pc(med(g.map((r) => W(r)?.insiderHold)))], ["linked hold", (g) => pc(med(g.map((r) => W(r)?.linkedHold)))], ["creator hold", (g) => pc(med(g.map((r) => S(r)?.creatorHold)))],
    ["buys/sells", (g) => { const b = med(g.map((r) => S(r)?.buys)), s = med(g.map((r) => S(r)?.sells)); return `${b ?? "–"}/${s ?? "–"}`; }], ["fee rate", (g) => pc(med(g.map((r) => S(r)?.feeRate)))]];
  const row = (r) => { const s = S(r) || {}, w = s.wallets || {}, st = status(r);
    return `<tr class="${st.toLowerCase().replace("$", "k")}"><td><b>${esc(r.sym || "?")}</b>${ax(r.pool, r.token)}<br><a class=ca href="#" data-ca="${r.token}" onclick="return cp(this)">${r.token.slice(0, 6)}…${r.token.slice(-4)}</a> <a class=ex href="https://elysium.kinetiq.xyz/address/${r.token}" target=_blank title="explorer">↗</a></td><td>${uk(r.launchT)}</td><td><span class=st>${st}</span>${r.rugT && tier(r) ? `<br><small>after ${tier(r)}</small>` : ""}${r.trackEnd ? "<br><small>tracking ended</small>" : ""}</td><td class="ath ${athC(r.peak$)}"><b>${k$(r.peak$)}</b><br><small>${mins(r.peakT ? r.peakT - r.launchT : null)}</small></td><td>${k$(r.now$)}${off(r)}</td>
    <td>${mins(s.sinceLaunchS)}</td><td>${s.holders ?? "–"}</td><td>${pc(s.top10)}</td><td>${s.bundleGroups ?? "–"} · ${pc(s.bundleHold)}</td><td>${(s.snipers || []).join("/") || "–"}</td><td>${w.checked ? `${w.fresh24h}/${w.checked} · ${pc(w.freshHold)}` : "…"}</td><td>${w.checked ? `${w.insiders} · ${pc(w.insiderHold)}` : "…"}</td>
    <td>${w.checked ? `${w.linkedWallets} · ${pc(w.linkedHold)}` : "…"}</td><td>${pc(s.creatorHold)}</td><td>${s.buys ?? "–"}/${s.sells ?? "–"}</td><td>${k$(s.vol$)} · ${pc(s.feeRate)}</td>
    <td>${r.cross?.[50000] ? mins(r.cross[50000] - r.launchT) : "–"}</td><td>${r.cross?.[100000] ? mins(r.cross[100000] - r.launchT) : "–"}</td></tr>`; };
  const lag = Math.round(stats.lagS), age = Math.round(now() - (rec.saved || stats.started)), cand = candHtml();
  return `<!doctype html><html><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><meta http-equiv=refresh content=30><title>${cand.fresh ? `🔔 ${cand.fresh} new · ` : ""}Montra recorder</title><style>
:root{--bg:#0b0d10;--fg:#e6e6e6;--mut:#8a93a0;--ln:#1d222a;--run:#16a34a;--rug:#dc2626;--k50:#2563eb;--k20:#b45309;--gold:#fbbf24}body{background:var(--bg);color:var(--fg);font:13px/1.4 ui-monospace,Menlo,monospace;margin:0;padding:12px 16px}
h1{font-size:19px;margin:0 0 4px;background:linear-gradient(90deg,#a78bfa,#38bdf8,#34d399);-webkit-background-clip:text;background-clip:text;color:transparent;display:inline-block}h3{color:#c4b5fd;margin:16px 0 0}h3.ph{font-size:17px;margin-top:20px}h3.ph small{font-weight:400;font-size:12px;margin-left:8px}.mut{color:var(--mut)}a{color:#7fb3ff}table{border-collapse:collapse;width:100%;margin:10px 0}th,td{border-bottom:1px solid var(--ln);padding:5px 6px;text-align:left;vertical-align:top;white-space:nowrap}th{color:var(--mut);font-weight:600;position:sticky;top:0;background:var(--bg)}
.wrap{overflow-x:auto}.st{padding:2px 7px;border-radius:5px;background:var(--k20);color:#fff;font-weight:700}tr.runner td:first-child{box-shadow:inset 3px 0 var(--run)}tr.rugged td:first-child{box-shadow:inset 3px 0 var(--rug)}tr.k50k td:first-child{box-shadow:inset 3px 0 var(--k50)}tr.k20k td:first-child{box-shadow:inset 3px 0 var(--k20)}tr.runner{background:rgba(22,163,74,.07)}tr.rugged{background:rgba(220,38,38,.06)}tr.rugged b{color:#fca5a5}tr.runner td:first-child b{color:#86efac}.ath b{font-size:14px}.a100 b{color:var(--gold)}.a50 b{color:#60a5fa}.a20 b{color:#e6e6e6}small{color:var(--mut)}small.dn{color:#f87171}small.up{color:#4ade80}small.mid{color:#fbbf24}.runner .st{background:var(--run)}.rugged .st{background:var(--rug)}.k50k .st{background:var(--k50)}.tabs a{margin-right:12px}.cand table{border:1px solid #1e3a5f;border-radius:10px;border-collapse:separate;border-spacing:0;background:#0d1522}.cand th{background:#0d1522;position:static}.cand td{padding:7px 8px}tr.cnew{background:rgba(250,204,21,.13)}tr.cnew td:first-child{box-shadow:inset 4px 0 #facc15}tr.cok td:first-child{box-shadow:inset 4px 0 #2563eb}tr.cwait{opacity:.75}tr.cwait td:first-child{box-shadow:inset 4px 0 #475569}.cg{font-size:11px;padding:1px 8px;border-radius:99px;white-space:nowrap}.cg.sg{background:#052e16;border:1px solid #166534;color:#86efac}.cg.wr{background:#2a0f12;border:1px solid #7f1d1d;color:#fca5a5}.ca.ok{color:#4ade80;text-decoration:none}.ex{text-decoration:none;color:var(--mut)}.ax{background:#1d2a44;padding:0 5px;border-radius:4px;text-decoration:none;font-size:12px}.pcs{display:grid;grid-template-columns:repeat(auto-fit,minmax(520px,1fr));gap:12px;margin-top:10px}.pc{--a:#a78bfa;border:1px solid color-mix(in srgb,var(--a) 35%,#1d222a);border-radius:12px;padding:0 14px 10px;background:linear-gradient(180deg,color-mix(in srgb,var(--a) 13%,#0f1318) 0,#0f1318 70px);box-shadow:0 0 0 1px #0006,0 6px 18px #0005;overflow:hidden}.k-HOLD20-5{--a:#2dd4bf}.k-HOLD20-10{--a:#a78bfa}.k-HOLD20-20{--a:#60a5fa}.k-HOLD50-5{--a:#fbbf24}.k-BUY20{--a:#64748b}.pc.k-BUY20{opacity:.82}.pch{display:flex;align-items:center;gap:10px;padding:10px 0 4px;border-bottom:1px solid color-mix(in srgb,var(--a) 30%,transparent);margin-bottom:6px}.pct{font-size:15px;font-weight:700;color:var(--a)}.pid{font-size:11px;color:#0b0d10;background:var(--a);padding:1px 7px;border-radius:99px;font-weight:700}.pbig{margin-left:auto;font-size:18px;font-weight:700;color:var(--fg)}.pbig.up{color:#4ade80}.pbig.dn{color:#f87171}.pbig small{font-size:11px;font-weight:400}.pills{display:flex;gap:6px;margin:7px 0 2px}.pl{font-size:11px;padding:1px 8px;border-radius:99px;border:1px solid #334155;color:#cbd5e1}.pl.ok{border-color:#166534;background:#052e16;color:#86efac}.pl.no{border-color:#7f1d1d;background:#2a0f12;color:#fca5a5}.pl.th{border-color:#3f3f46;color:#a1a1aa}.pc table{margin:6px 0 0;width:100%}.pc td,.pc th{padding:4px 5px;font-size:12px;border-bottom-color:#ffffff0d}.pc th{background:transparent;position:static;font-size:11px;text-transform:uppercase;letter-spacing:.04em}.pc tr:last-child td{border-bottom:0}td.net b{font-size:15px}.xc{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;padding:1px 6px;border-radius:4px;margin-right:4px}.x-TRAIL40{background:#3b0764;color:#e9d5ff}.x-QUICK{background:#0c4a6e;color:#bae6fd}.chip{font-size:11px;font-weight:700;padding:1px 8px;border-radius:99px;color:#0b0d10;background:var(--a,#a78bfa)}.chip.k-BUY20{color:#e2e8f0}.sp{font-size:11px;padding:1px 8px;border-radius:99px;border:1px solid #334155}.s-open{border-color:#1d4ed8;background:#0b1e4a;color:#93c5fd}.s-pending{color:#a1a1aa}.s-closed{color:#cbd5e1}tr.pr.win{background:rgba(22,163,74,.08)}tr.pr.loss{background:rgba(220,38,38,.07)}tr.pr.open{background:rgba(37,99,235,.07)}tr.pr.win td:first-child{box-shadow:inset 3px 0 #16a34a}tr.pr.loss td:first-child{box-shadow:inset 3px 0 #dc2626}tr.pr.open td:first-child{box-shadow:inset 3px 0 #2563eb}td.up,td.up b{color:#4ade80}td.dn,td.dn b{color:#f87171}.sell{background:linear-gradient(180deg,#f97316,#c2410c);color:#fff;padding:2px 12px;border-radius:99px;text-decoration:none;font-weight:700}.cards{display:flex;gap:10px;flex-wrap:wrap}.card{border:1px solid var(--ln);border-top:3px solid #6366f1;border-radius:8px;padding:8px 12px;background:#10141a}.card.c20{border-top-color:var(--k20)}.card.c50{border-top-color:var(--k50)}.card.c100{border-top-color:var(--run)}.card.crug{border-top-color:var(--rug)}.card.cath{border-top-color:var(--gold)}.card b{font-size:16px;display:block}</style></head><body>
<h1>Montra recorder — every coin that reaches $20K</h1><div class=mut>Elysium · read-only · snapshot = what was known at the moment the coin first hit $20K (wallet checks on the first 40 buyers + top 15 holders) · HYPE ${stats.hype ? "$" + stats.hype.toFixed(2) : "?"} · behind the chain ${lag}s · page refreshes every 30 s</div>
<div class=cards style="margin-top:10px"><div class=card><span class=mut>launches (48 h)</span><b>${tot.launches || 0}</b></div><div class="card c20"><span class=mut>reached $20K</span><b>${tot.c20 || 0} · ${pc((tot.c20 || 0) / Math.max(1, tot.launches || 0))}</b></div><div class="card c50"><span class=mut>reached $50K</span><b>${tot.c50 || 0}</b></div><div class="card c100"><span class=mut>reached $100K</span><b>${tot.c100 || 0}</b></div><div class="card crug"><span class=mut>$20K coins that rugged</span><b>${tot.rug20 || 0} · ${pc((tot.rug20 || 0) / Math.max(1, tot.c20 || 0))}</b></div><div class="card cath"><span class=mut>highest ATH</span><b>${best ? `${esc(best.sym || "?")} ${k$(best.peak$)}` : "–"}</b></div></div>
${cand.html}<h3 class=ph>Coins <small>default view = only coins whose market cap is $20K or more right now · figures in the columns are from the moment each coin first hit $20K</small></h3>
<div class=tabs>${[["live", `At $20K+ now (${live.length})`], ["all", `All recorded (${all.length})`], ["runners", "$100K runners"], ["50k", "$50K+"], ["rugged", "Rugged"], ["farm", "Bundle farms (10+ groups)"], ["thin", `Thin — left out (${thins.length})`]].map(([k, n]) => `<a href="?k=${encodeURIComponent(q.get("k"))}&f=${k}" style="${f === k ? "font-weight:700" : ""}">${n}</a>`).join("")}</div>
<div class=wrap><table><tr><th>coin</th><th>launched (UK)</th><th>status</th><th>ATH</th><th>now</th><th>to $20K</th><th>holders</th><th>top 10</th><th>bundles · hold</th><th>snipers 1/3/10s</th><th>fresh · hold</th><th>insiders · hold</th><th>linked · hold</th><th>creator</th><th>buys/sells</th><th>vol · fee rate</th><th>to $50K</th><th>to $100K</th></tr>
${list.map(row).join("") || `<tr><td colspan=18 class=mut>${f === "live" ? "No coin is at $20K or more right now." : "No coins in this view."}</td></tr>`}</table></div>
${cardsHtml(q)}<h3>At the $20K moment — medians by what happened next</h3><div class=wrap><table><tr><th>group</th>${cols.map(([h]) => `<th>${h}</th>`).join("")}</tr>${grp.map(([n, fn]) => { const g = all.filter(fn); return `<tr><td>${n}</td>${cols.map(([, c]) => `<td>${g.length ? c(g) : "–"}</td>`).join("")}</tr>`; }).join("")}</table></div>
<div class=mut>Fresh = wallet's first activity under 24 h before the $20K moment. Insider = funded by the creator (or the creator's own funder), or sent tokens by the creator. Linked = 2+ buyers funded by the same wallet (our version of "phishing"; Axiom's rule is unpublished). Bundles = blocks where 3+ wallets bought together in the first 5 min. Hold = % of supply those wallets held at that moment. Rugged = back under $4K after reaching $20K (shown even if it reached $100K first). Thin = under $1K traded when it crossed $20K — left out of every count. The snapshot stops at the transaction that crossed $20K. Fee rate = fees ÷ volume, launch transaction left out. ATH in dollars at the HYPE price of that moment. A recorded coin is followed for 7 days. Saved ${age}s ago${stats.saveErr ? " — SAVE FAILING: " + esc(stats.saveErr) : ""}.</div><script>function cpq(a){try{var e=document.createElement("textarea");e.value=a.dataset.ca;e.setAttribute("readonly","");e.style.cssText="position:fixed;top:0;left:0;opacity:0";document.body.appendChild(e);e.focus();e.select();e.setSelectionRange(0,e.value.length);document.execCommand("copy");document.body.removeChild(e)}catch(x){}return true}function cp(a){var t=a.dataset.ca,ok=false;try{var e=document.createElement("textarea");e.value=t;e.setAttribute("readonly","");e.style.cssText="position:fixed;top:0;left:0;opacity:0";document.body.appendChild(e);e.focus();e.select();e.setSelectionRange(0,t.length);ok=document.execCommand("copy");document.body.removeChild(e)}catch(x){}if(!ok&&navigator.clipboard)navigator.clipboard.writeText(t).then(function(){fl(a,true)},function(){fl(a,false)});else fl(a,ok);return false}function fl(a,ok){var o=a.textContent;a.textContent=ok?"copied ✓":"press and hold to copy";a.classList.add(ok?"ok":"no");if(!ok){a.textContent=a.dataset.ca}setTimeout(function(){a.textContent=o;a.classList.remove("ok","no")},ok?1200:6000)}</script></body></html>`; }
http.createServer((req, res) => { const u = new URL(req.url, "http://x"); if (!KEY || u.searchParams.get("k") !== KEY) { res.writeHead(401, { "content-type": "text/plain" }); return res.end("key required"); }
  if (u.pathname === "/sell") { const p = rec.pos.find((x) => x.id === u.searchParams.get("id")); if (p && p.state === "open" && !p.hand && !p.handDue) p.handDue = ts(stats.lastBlock) + FILL_DELAY_S; res.writeHead(302, { location: `/?k=${encodeURIComponent(KEY)}`, "cache-control": "no-store" }); return res.end(); }
  if (u.pathname === "/data.json") { res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store", "referrer-policy": "no-referrer" }); return res.end(JSON.stringify({ ...rec, stats })); }
  res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer" }); res.end(page(u.searchParams)); }).listen(PORT, () => log(`montra recorder site on :${PORT}${KEY ? "" : " — NO KEY SET, site refuses every request"}`));
loop();
