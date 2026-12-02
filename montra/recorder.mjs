// Montra recorder (owner 2 Dec 2026 16:07–16:12 UK: "create the website and go for the record"). READ-ONLY: never trades,
// holds no wallet key. Watches every Montra launch on Elysium through the public RPC; every coin that reaches $20K gets a
// snapshot of what was known AT THAT MOMENT (no hindsight): speed, holders, top 10, creator hold, snipers, same-block bundles,
// fresh wallets, insiders, linked ("phishing"-like) wallets, buys/sells/volume/fees; again at $50K; then the outcome (peak,
// $100K, rug). Website on port MONTRA_PORT (default 8794) behind the same WEB_KEY as the paper site. Data: /root/montra-data.
// Layout proven by jobs elt1534 / mts1545 / mts1550 (reports/books/ELYSIUM.md).
import http from "node:http";
import { readFileSync, writeFileSync, renameSync, mkdirSync, existsSync } from "node:fs";
const ENV = {}; try { for (const l of readFileSync("/root/older/.env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m) ENV[m[1]] = m[2].replace(/^["']|["']$/g, ""); } } catch {}
const KEY = process.env.MONTRA_KEY || ENV.WEB_KEY || "", PORT = Number(process.env.MONTRA_PORT || 8794), DIR = process.env.MONTRA_DIR || "/root/montra-data";
const RPC = process.env.ELYS_RPC || "https://rpc.elysium.kinetiq.xyz", EXP = process.env.ELYS_EXP || "https://elysium.kinetiq.xyz/api";
const PM = "0xe2e105d3f7209a9da11f83ccf3e7398a753823f1", HOOK = "0x6b1216a40b65c83e9c9e18a562c446697b8cf8ec";
const LAUNCHERS = ["0x38d3ef3a06d18fa3286fb5deafe611be725fcd15", "0xb3ff8ab07f055530aebbae8d73e03d12e6e49d94"];
const T_TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef", T_INIT = "0xdd466e674ea557f56295e2d0218a125ea4b4f0f6f3307b95f85e6110838d6438";
const T_SWAP = "0x40e9cecb9f5f1f1c5b9c97dec2917b7ee92e57ba5563708daca94dd84ad7112f", T_FEE = "0x15730ea868812d088dd2b9d6e2b8b49c155ac9c26e899e6041cd67fbfb9806b8";
const ZERO = "0x" + "0".repeat(40), ZERO_T = "0x" + "0".repeat(64), EXCL = new Set([PM, HOOK, ZERO, ...LAUNCHERS]);
const HOT = 5000, SNAPS = [20000, 50000], MARKS = [5000, 10000, 20000, 50000, 100000, 250000, 500000, 1000000], LOOKS = [1, 5, 10, 15, 20];
const COLD_KEEP_S = 6 * 3600, EV_KEEP_S = 2 * 3600, RUG$ = 4000;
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
    const j = await r.json(); if (Array.isArray(j.result)) return j.result; if (/no transactions/i.test(j.message || "")) return []; if (/rate/i.test(String(j.result) + j.message)) { stats.exp429++; await nap(2500 * (i + 1)); continue; } return null; } catch { await nap(1500); } } return null; }
// ---------- clock (block → unix time) ----------
const anc = []; async function anchor() { const b = num(await rpc("eth_blockNumber", [])); const h = await rpc("eth_getBlockByNumber", [hex(b), false]); anc.push([b, num(h.timestamp)]); while (anc.length > 400) anc.shift(); stats.head = b; return b; }
const bps = () => { if (anc.length < 2) return 0.1; const [b0, t0] = anc[0], [b1, t1] = anc.at(-1); return b1 > b0 ? (t1 - t0) / (b1 - b0) : 0.1; };
const ts = (b) => { const [bl, tl] = anc.at(-1); return tl - (bl - b) * bps(); };
// ---------- HYPE/USD ----------
async function hype() { if (process.env.HYPE_USD) { stats.hype = Number(process.env.HYPE_USD); stats.hypeT = now(); return; } try { const r = await fetch("https://api.hyperliquid.xyz/info", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "allMids" }), signal: AbortSignal.timeout(10000) }); const j = await r.json(); const p = Number(j.HYPE); if (p > 0) { stats.hype = p; stats.hypeT = now(); } } catch {} }
// ---------- state ----------
const pools = new Map(); // pool id → coin (all launches seen; cold ones kept small)
let rec = { coins: {}, hours: {} }; // saved: coins that reached $20K (no event lists) + launch counts per hour
try { rec = JSON.parse(readFileSync(`${DIR}/state.json`, "utf8")); log(`loaded ${Object.keys(rec.coins).length} recorded coins`); } catch {}
const RESUME_B = rec.stats?.lastBlock || 0; // blocks up to here were already counted before a restart
const hourKey = (t) => new Date(t * 1000).toISOString().slice(0, 13);
const bump = (t, k) => { const h = (rec.hours[hourKey(t)] ||= { launches: 0, hot: 0, c20: 0, c50: 0, c100: 0, rug20: 0 }); h[k]++; };
function save() { try { const tmp = `${DIR}/state.json.tmp`; rec.saved = now(); writeFileSync(tmp, JSON.stringify({ ...rec, stats })); renameSync(tmp, `${DIR}/state.json`); } catch (e) { log("save failed", e.message); } }
// ---------- coins ----------
function newCoin(l) { const w = words(l.data), b = num(l.blockNumber);
  return { id: l.topics[1], token: tA(l.topics[3]), block: b, t: ts(b), tx: l.transactionHash, mc0: mcH(w[3]), mc: mcH(w[3]), peak: 0, peakT: null, buys: 0, sells: 0, vol: 0, fee: 0, creatorBuyH: 0,
    cross: {}, hot: false, ev: null, filled: false, snap: {}, sym: null, creator: null }; }
const usd = (h) => (h == null || stats.hype == null ? null : h * stats.hype);
function onSwap(c, b, li, a0, mc, tx) { if (mc) c.mc = mc;
  if (tx === c.tx) { if (a0 < 0) c.creatorBuyH += -a0; } else { if (a0 < 0) c.buys++; else c.sells++; c.vol += Math.abs(a0);
    const m$ = usd(c.mc), t = ts(b); if (c.mc > c.peak) { c.peak = c.mc; c.peakT = t; }
    for (const th of MARKS) if (m$ >= th && c.cross[th] == null) { c.cross[th] = t; onCross(c, th, b); } }
  if (c.ev) c.ev.push([b, li, "s", a0, mc, tx]); }
function onCross(c, th, b) { const fresh = b > RESUME_B, B = (k) => fresh && bump(c.t, k); if (th === HOT && !c.hot) { c.hot = true; B("hot"); fills.push(c); }
  if (th === 20000) { B("c20"); c.snapWant20 = b; } if (th === 50000) { B("c50"); c.snapWant50 = b; } if (th === 100000) B("c100");
  const r = rec.coins[c.token]; if (r) r.cross = { ...c.cross }; }
// replay a hot coin's events up to block B → the state known at that moment
function replay(c, B) { const bal = new Map(), firstBuy = new Map(), perBlock = new Map(), fromCreator = new Set(); let mc = c.mc0, buys = 0, sells = 0, vol = 0, fee = 0;
  const snipeB = [1, 3, 10].map((s) => c.block + Math.round(s / bps())), groupEnd = c.block + Math.round(300 / bps());
  for (const e of c.ev) { if (e[0] > B) break;
    if (e[2] === "s") { if (e[4]) mc = e[4]; if (e[5] !== c.tx) { if (e[3] < 0) buys++; else sells++; vol += Math.abs(e[3]); } }
    else if (e[2] === "f") fee += e[3];
    else { const [b, , , f, to, v, tx] = e; bal.set(f, (bal.get(f) || 0) - v); bal.set(to, (bal.get(to) || 0) + v); if (c.creator && f === c.creator && !EXCL.has(to)) fromCreator.add(to);
      if (f === PM && !EXCL.has(to) && tx !== c.tx) { if (!firstBuy.has(to)) firstBuy.set(to, { b, tok: 0 });
        firstBuy.get(to).tok += v; if (b <= groupEnd) { if (!perBlock.has(b)) perBlock.set(b, new Set()); perBlock.get(b).add(to); } } } }
  const held = (a) => Math.max(0, bal.get(a) || 0) / 1e9, hs = [...bal.entries()].filter(([a, v]) => v > 1e-6 && !EXCL.has(a));
  const top = hs.sort((x, y) => y[1] - x[1]).slice(0, 10), groups = [...perBlock.values()].filter((s) => s.size >= 3), bundle = new Set(groups.flatMap((s) => [...s]));
  const snipers = snipeB.map((sb) => [...firstBuy.entries()].filter(([, x]) => x.b <= sb).map(([a]) => a));
  return { block: B, t: ts(B), mc$: usd(mc), holders: hs.length, top10: top.reduce((s, x) => s + x[1], 0) / 1e9, creatorHold: c.creator ? held(c.creator) : 0, buys, sells, buyers: firstBuy.size, vol$: usd(vol), fee$: usd(fee), feeRate: vol ? fee / vol : null,
    snipers: snipers.map((s) => s.length), sniperHold: snipers.map((s) => s.reduce((x, a) => x + held(a), 0)), bundleGroups: groups.length, bundleWallets: bundle.size, bundleHold: [...bundle].reduce((x, a) => x + held(a), 0),
    _early: [...firstBuy.entries()].sort((x, y) => x[1].b - y[1].b).slice(0, 40).map(([a, x]) => ({ a, b: x.b })), _top: hs.slice(0, 15).map(([a]) => a), _held: held, _fromCreator: fromCreator }; }
// wallet profiles (explorer): first activity, earliest incoming HYPE (normal or internal), sent-tx times
const prof = new Map(), fundCount = new Map(), codeC = new Map();
async function profile(a) { if (prof.has(a)) return prof.get(a);
  const n = await exp({ module: "account", action: "txlist", address: a, startblock: 0, endblock: 999999999, page: 1, offset: 25, sort: "asc" }), i = await exp({ module: "account", action: "txlistinternal", address: a, startblock: 0, endblock: 999999999, page: 1, offset: 25, sort: "asc" });
  const rows = [...(n || []), ...(i || [])].map((x) => ({ t: Number(x.timeStamp), from: low(x.from), to: low(x.to), v: Number(x.value) / 1e18, ok: x.isError !== "1" })).sort((x, y) => x.t - y.t);
  const p = { rows, known: n != null || i != null }; prof.set(a, p); if (prof.size > 20000) prof.delete(prof.keys().next().value); return p; }
const funderAt = (p, a, T) => p.rows.find((x) => x.to === a && x.v > 0 && x.ok && x.t <= T)?.from || null;
async function isHub(f) { if (!codeC.has(f)) { let c = false; try { c = (await rpc("eth_getCode", [f, "latest"])) !== "0x"; } catch {} codeC.set(f, c); } return codeC.get(f) || (fundCount.get(f) || 0) >= 25; }
async function classify(c, s) { const T = s.t, ws = [...new Set([c.creator, ...s._early.map((x) => x.a), ...s._top].filter(Boolean))];
  for (const a of ws) { const known = prof.has(a); const p = await profile(a); const f = funderAt(p, a, T); if (!known && f) fundCount.set(f, (fundCount.get(f) || 0) + 1); }
  const F = (a) => funderAt(prof.get(a), a, T), cf = c.creator ? F(c.creator) : null, cfHub = cf ? await isHub(cf) : true;
  const freshS = (a, secs) => { const r = prof.get(a)?.rows.filter((x) => x.t <= T); return r && r.length ? T - r[0].t < secs : false; };
  const fewTx = (a) => (prof.get(a)?.rows.filter((x) => x.from === a && x.t <= T).length ?? 99) <= 3;
  const ins = (a) => a !== c.creator && (s._fromCreator.has(a) || F(a) === c.creator || (!cfHub && (F(a) === cf || a === cf)));
  const pool = [...new Set([...s._early.map((x) => x.a), ...s._top])].filter((a) => a !== c.creator), groups = new Map();
  for (const a of pool) { const f = F(a); if (f && f !== c.creator && !(await isHub(f))) { if (!groups.has(f)) groups.set(f, []); groups.get(f).push(a); } }
  const linked = [...groups.values()].filter((g) => g.length >= 2), L = new Set(linked.flat()), H = s._held, sum = (arr) => arr.reduce((x, a) => x + H(a), 0);
  const e = s._early.map((x) => x.a), fresh24 = pool.filter((a) => freshS(a, 86400)), fresh1 = pool.filter((a) => freshS(a, 3600)), insiders = pool.filter(ins);
  const cp = prof.get(c.creator)?.rows.filter((x) => x.t <= T) || [];
  return { checked: pool.length, explorerOk: pool.filter((a) => prof.get(a)?.known).length, fresh1h: fresh1.length, fresh24h: fresh24.length, freshFewTx: pool.filter(fewTx).length, freshHold: sum(fresh24), freshEarlyPct: e.length ? e.filter((a) => freshS(a, 86400)).length / e.length : null,
    insiders: insiders.length, insiderHold: sum(insiders), linkedGroups: linked.length, linkedWallets: L.size, linkedHold: sum([...L]), biggestGroup: linked.reduce((m, g) => Math.max(m, g.length), 0),
    creatorAgeH: cp.length ? (T - cp[0].t) / 3600 : null, creatorTx: cp.filter((x) => x.from === c.creator).length, creatorFunder: cf, creatorFunderHub: cfHub }; }
function strip(s) { const o = {}; for (const [k, v] of Object.entries(s)) if (!k.startsWith("_")) o[k] = v; return o; }
function record(c) { const r = (rec.coins[c.token] ||= { token: c.token, launchT: c.t, firstSeen: now() }); Object.assign(r, { sym: c.sym, creator: c.creator, mc0$: usd(c.mc0), creatorBuyH: c.creatorBuyH, cross: { ...c.cross }, peak$: usd(c.peak), peakT: c.peakT, now$: usd(c.mc), buys: c.buys, sells: c.sells, vol$: usd(c.vol), fee$: usd(c.fee), feeRate: c.vol ? c.fee / c.vol : null, updated: now() });
  const p = r.peak$ || 0; if (p >= 20000 && !r.rugT && r.now$ != null && r.now$ < RUG$) { r.rugT = now(); bump(c.t, "rug20"); } return r; }
// ---------- history fill (run between polls, so no event is missed or doubled) and background snapshots ----------
const fills = [];
async function fill(c) { const to = stats.lastBlock;
  const [sw, fe, tr] = [await logsRange({ address: PM, topics: [T_SWAP, c.id] }, c.block, to), await logsRange({ address: HOOK, topics: [T_FEE, c.id] }, c.block, to), await logsRange({ address: c.token, topics: [T_TRANSFER] }, c.block, to, 20000)];
  const ev = []; for (const l of sw) { const w = words(l.data); ev.push([num(l.blockNumber), num(l.logIndex), "s", Number(sInt(w[0])) / 1e18, mcH(w[2]), l.transactionHash]); }
  for (const l of fe) { const w = words(l.data); ev.push([num(l.blockNumber), num(l.logIndex), "f", Number(BigInt("0x" + w[2])) / 1e18]); }
  for (const l of tr) ev.push([num(l.blockNumber), num(l.logIndex), "t", tA(l.topics[1]), tA(l.topics[2]), l.data.length > 2 ? Number(BigInt(l.data.slice(0, 66))) / 1e18 : 0, l.transactionHash]);
  ev.sort((x, y) => x[0] - y[0] || x[1] - y[1]); c.ev = ev; c.filledTo = to; c.filled = true;
  try { c.creator = low((await rpc("eth_getTransactionByHash", [c.tx])).from); } catch {}
  try { const r = await rpc("eth_call", [{ to: c.token, data: "0x95d89b41" }, "latest"]); const b = Buffer.from(r.slice(2), "hex"); c.sym = b.slice(64, 64 + Number(BigInt("0x" + b.slice(32, 64).toString("hex")))).toString("utf8").replace(/\0/g, "").slice(0, 24); } catch { c.sym = "?"; } }
async function work() { for (;;) { await nap(2000);
  for (const c of [...pools.values()]) for (const th of SNAPS) { const want = c[`snapWant${th / 1000}`]; if (!want || !c.filled || !c.ev || c.snap[th] || (c.snapTries?.[th] || 0) >= 3) continue;
    try { const s = replay(c, want); const w = await classify(c, s); c.snap[th] = { ...strip(s), wallets: w, sinceLaunchS: s.t - c.t };
      const r = record(c); r.snap = { ...(r.snap || {}), [th]: c.snap[th] }; save();
      log(`snapshot $${th / 1000}K ${c.sym}: holders ${s.holders} top10 ${(s.top10 * 100).toFixed(1)}% bundles ${s.bundleGroups} fresh24 ${w.fresh24h}/${w.checked} insiders ${w.insiders} linked ${w.linkedWallets}`); }
    catch (e) { (c.snapTries ||= {})[th] = (c.snapTries[th] || 0) + 1; log("snapshot failed", c.token, e.message); } } } }
// ---------- main loop ----------
async function poll() { const head = await anchor(); if (!stats.lastBlock) stats.lastBlock = head - Math.round(1800 / bps()); // start 30 min back
  const from = stats.lastBlock + 1, to = Math.min(head, from + 800); if (to < from) return;
  const inits = await logsRange({ address: PM, topics: [T_INIT] }, from, to, 1000);
  for (const l of inits) { const w = words(l.data); if ("0x" + w[2].slice(24) !== HOOK || l.topics[2] !== ZERO_T || pools.has(l.topics[1])) continue; const c = newCoin(l); const old = rec.coins[c.token]; if (old?.snap) c.snap = { ...old.snap }; pools.set(c.id, c); if (c.block > RESUME_B) bump(c.t, "launches"); }
  const sw = await logsRange({ address: PM, topics: [T_SWAP] }, from, to, 1000), fe = await logsRange({ address: HOOK, topics: [T_FEE] }, from, to, 1000);
  const hot = [...pools.values()].filter((c) => c.ev && c.filled), tr = hot.length ? await logsRange({ address: hot.map((c) => c.token), topics: [T_TRANSFER] }, from, to, 1000) : [];
  const evs = [];
  for (const l of sw) { const c = pools.get(l.topics[1]); if (c) { const w = words(l.data); evs.push([num(l.blockNumber), num(l.logIndex), () => onSwap(c, num(l.blockNumber), num(l.logIndex), Number(sInt(w[0])) / 1e18, mcH(w[2]), l.transactionHash)]); } }
  for (const l of fe) { const c = pools.get(l.topics[1]); if (c) { const v = Number(BigInt("0x" + words(l.data)[2])) / 1e18; evs.push([num(l.blockNumber), num(l.logIndex), () => { c.fee += v; if (c.ev) c.ev.push([num(l.blockNumber), num(l.logIndex), "f", v]); }]); } }
  const byTok = new Map(hot.map((c) => [c.token, c])); for (const l of tr) { const c = byTok.get(low(l.address)); if (c && num(l.blockNumber) > c.filledTo) evs.push([num(l.blockNumber), num(l.logIndex), () => c.ev.push([num(l.blockNumber), num(l.logIndex), "t", tA(l.topics[1]), tA(l.topics[2]), l.data.length > 2 ? Number(BigInt(l.data.slice(0, 66))) / 1e18 : 0, l.transactionHash])]); }
  evs.sort((x, y) => x[0] - y[0] || x[1] - y[1]); for (const e of evs) e[2]();
  for (const c of hot) if (c.filledTo < to) c.filledTo = to; // swaps of a coin filled mid-poll could double: fill() reads to lastBlock, live events above it only
  stats.lastBlock = to; stats.lagS = (head - to) * bps();
  // housekeeping: record ≥$20K coins, looks at 1-20 min, drop old event lists and stale cold coins
  const T = now();
  for (const c of pools.values()) { const age = T - c.t;
    if ((c.peak && usd(c.peak) >= 20000) || rec.coins[c.token]) { const r = record(c); if (c.filled && !r.looks && age > LOOKS.at(-1) * 60 + 30) { r.looks = LOOKS.map((m) => { const s = replay(c, c.block + Math.round((m * 60) / bps())); return { m, ...strip(s) }; }); } }
    if (c.ev && age > EV_KEEP_S && (!c.snapWant20 || c.snap[20000]) && (!c.snapWant50 || c.snap[50000])) c.ev = null;
    if (!c.hot && age > COLD_KEEP_S) pools.delete(c.id); if (c.hot && age > 24 * 3600) pools.delete(c.id); } }
async function loop() { await hype(); setInterval(hype, 60000); work(); setInterval(save, 30000);
  for (;;) { try { await poll(); } catch (e) { log("poll error", e.message); await nap(3000); }
    while (fills.length) { const c = fills.shift(); try { await fill(c); log(`hot ${c.sym} ${c.token} ${Math.round(usd(c.mc))}$`); } catch (e) { log("fill failed", c.token, e.message); c.hot = false; delete c.cross[HOT]; } }
    await nap(stats.lagS > 30 ? 200 : 2500); } }
// ---------- website ----------
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const k$ = (x) => (x == null || !isFinite(x) ? "–" : x >= 1e6 ? "$" + (x / 1e6).toFixed(2) + "M" : x >= 1000 ? "$" + (x / 1000).toFixed(1) + "K" : "$" + Math.round(x));
const pc = (x) => (x == null || !isFinite(x) ? "–" : (x * 100).toFixed(1) + "%"), mins = (s) => (s == null ? "–" : s < 60 ? Math.round(s) + "s" : (s / 60).toFixed(1) + "m");
const uk = (t) => (t ? new Date(t * 1000).toLocaleString("en-GB", { timeZone: "Europe/London", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }) : "–");
const status = (r) => (r.cross?.[100000] ? "RUNNER" : r.rugT ? "RUGGED" : r.cross?.[50000] ? "$50K" : "$20K");
const athC = (x) => (x >= 100000 ? "a100" : x >= 50000 ? "a50" : "a20"), off = (r) => { const d = r.peak$ ? r.now$ / r.peak$ - 1 : null; return d == null || !isFinite(d) ? "" : `<br><small class="${d <= -0.5 ? "dn" : d >= -0.15 ? "up" : "mid"}">${d >= -0.005 ? "at ATH" : Math.round(d * 100) + "%"}</small>`; };
const med = (a) => { const v = a.filter((x) => x != null && isFinite(x)).sort((x, y) => x - y); return v.length ? v[Math.floor(v.length / 2)] : null; };
function page(q) { const all = Object.values(rec.coins).filter((r) => r.snap?.[20000] || (r.peak$ || 0) >= 20000).sort((a, b) => b.launchT - a.launchT);
  const f = q.get("f") || "all", list = all.filter((r) => f === "all" || (f === "runners" && r.cross?.[100000]) || (f === "50k" && r.cross?.[50000]) || (f === "rugged" && r.rugT) || (f === "farm" && (r.snap?.[20000]?.bundleGroups || 0) >= 10));
  const hrs = Object.entries(rec.hours).sort().slice(-48), tot = hrs.reduce((s, [, h]) => { for (const k in h) s[k] = (s[k] || 0) + h[k]; return s; }, {});
  const grp = [["Went to $100K+", (r) => r.cross?.[100000]], ["$50K–100K", (r) => r.cross?.[50000] && !r.cross?.[100000]], ["Rugged (back under $4K)", (r) => r.rugT && !r.cross?.[100000]], ["Other $20K", (r) => !r.cross?.[50000] && !r.rugT]];
  const S = (r) => r.snap?.[20000], W = (r) => S(r)?.wallets, best = all.reduce((m, r) => ((r.peak$ || 0) > (m?.peak$ || 0) ? r : m), null);
  const cols = [["coins", (g) => g.length], ["ATH", (g) => k$(med(g.map((r) => r.peak$)))], ["time to $20K", (g) => mins(med(g.map((r) => S(r)?.sinceLaunchS)))], ["holders", (g) => med(g.map((r) => S(r)?.holders)) ?? "–"], ["top 10", (g) => pc(med(g.map((r) => S(r)?.top10)))],
    ["bundle groups", (g) => med(g.map((r) => S(r)?.bundleGroups)) ?? "–"], ["bundle hold", (g) => pc(med(g.map((r) => S(r)?.bundleHold)))], ["snipers ≤3s", (g) => med(g.map((r) => S(r)?.snipers?.[1])) ?? "–"], ["fresh <24h", (g) => pc(med(g.map((r) => W(r) && W(r).fresh24h / Math.max(1, W(r).checked))))],
    ["fresh hold", (g) => pc(med(g.map((r) => W(r)?.freshHold)))], ["insider hold", (g) => pc(med(g.map((r) => W(r)?.insiderHold)))], ["linked hold", (g) => pc(med(g.map((r) => W(r)?.linkedHold)))], ["creator hold", (g) => pc(med(g.map((r) => S(r)?.creatorHold)))],
    ["buys/sells", (g) => { const b = med(g.map((r) => S(r)?.buys)), s = med(g.map((r) => S(r)?.sells)); return `${b ?? "–"}/${s ?? "–"}`; }], ["fee tier", (g) => pc(med(g.map((r) => S(r)?.feeRate)))]];
  const row = (r) => { const s = S(r) || {}, w = s.wallets || {}, st = status(r);
    return `<tr class="${st.toLowerCase().replace("$", "k")}"><td><b>${esc(r.sym || "?")}</b> <a class=ax href="https://axiom.trade/meme/${r.token}?chain=elysium" target=_blank>Axiom</a><br><a class=ca href="#" data-ca="${r.token}" onclick="return cp(this)">${r.token.slice(0, 6)}…${r.token.slice(-4)}</a> <a class=ex href="https://elysium.kinetiq.xyz/address/${r.token}" target=_blank title="explorer">↗</a></td><td>${uk(r.launchT)}</td><td><span class=st>${st}</span></td><td class="ath ${athC(r.peak$)}"><b>${k$(r.peak$)}</b><br><small>${mins(r.peakT ? r.peakT - r.launchT : null)}</small></td><td>${k$(r.now$)}${off(r)}</td>
    <td>${mins(s.sinceLaunchS)}</td><td>${s.holders ?? "–"}</td><td>${pc(s.top10)}</td><td>${s.bundleGroups ?? "–"} · ${pc(s.bundleHold)}</td><td>${(s.snipers || []).join("/") || "–"}</td><td>${w.checked ? `${w.fresh24h}/${w.checked} · ${pc(w.freshHold)}` : "…"}</td><td>${w.checked ? `${w.insiders} · ${pc(w.insiderHold)}` : "…"}</td>
    <td>${w.checked ? `${w.linkedWallets} · ${pc(w.linkedHold)}` : "…"}</td><td>${pc(s.creatorHold)}</td><td>${s.buys ?? "–"}/${s.sells ?? "–"}</td><td>${k$(s.vol$)} · ${pc(s.feeRate)}</td>
    <td>${r.cross?.[50000] ? mins(r.cross[50000] - r.launchT) : "–"}</td><td>${r.cross?.[100000] ? mins(r.cross[100000] - r.launchT) : "–"}</td></tr>`; };
  const lag = Math.round(stats.lagS), age = Math.round(now() - (rec.saved || stats.started));
  return `<!doctype html><html><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><meta http-equiv=refresh content=30><title>Montra recorder</title><style>
:root{--bg:#0b0d10;--fg:#e6e6e6;--mut:#8a93a0;--ln:#1d222a;--run:#16a34a;--rug:#dc2626;--k50:#2563eb;--k20:#b45309;--gold:#fbbf24}body{background:var(--bg);color:var(--fg);font:13px/1.4 ui-monospace,Menlo,monospace;margin:0;padding:12px 16px}
h1{font-size:19px;margin:0 0 4px;background:linear-gradient(90deg,#a78bfa,#38bdf8,#34d399);-webkit-background-clip:text;background-clip:text;color:transparent;display:inline-block}h3{color:#c4b5fd;margin:16px 0 0}.mut{color:var(--mut)}a{color:#7fb3ff}table{border-collapse:collapse;width:100%;margin:10px 0}th,td{border-bottom:1px solid var(--ln);padding:5px 6px;text-align:left;vertical-align:top;white-space:nowrap}th{color:var(--mut);font-weight:600;position:sticky;top:0;background:var(--bg)}
.wrap{overflow-x:auto}.st{padding:2px 7px;border-radius:5px;background:var(--k20);color:#fff;font-weight:700}tr.runner td:first-child{box-shadow:inset 3px 0 var(--run)}tr.rugged td:first-child{box-shadow:inset 3px 0 var(--rug)}tr.k50k td:first-child{box-shadow:inset 3px 0 var(--k50)}tr.k20k td:first-child{box-shadow:inset 3px 0 var(--k20)}tr.runner{background:rgba(22,163,74,.07)}tr.rugged{background:rgba(220,38,38,.06)}tr.rugged b{color:#fca5a5}tr.runner td:first-child b{color:#86efac}.ath b{font-size:14px}.a100 b{color:var(--gold)}.a50 b{color:#60a5fa}.a20 b{color:#e6e6e6}small{color:var(--mut)}small.dn{color:#f87171}small.up{color:#4ade80}small.mid{color:#fbbf24}.runner .st{background:var(--run)}.rugged .st{background:var(--rug)}.k50k .st{background:var(--k50)}.tabs a{margin-right:12px}.ca.ok{color:#4ade80;text-decoration:none}.ex{text-decoration:none;color:var(--mut)}.ax{background:#1d2a44;padding:0 5px;border-radius:4px;text-decoration:none;font-size:12px}.cards{display:flex;gap:10px;flex-wrap:wrap}.card{border:1px solid var(--ln);border-top:3px solid #6366f1;border-radius:8px;padding:8px 12px;background:#10141a}.card.c20{border-top-color:var(--k20)}.card.c50{border-top-color:var(--k50)}.card.c100{border-top-color:var(--run)}.card.crug{border-top-color:var(--rug)}.card.cath{border-top-color:var(--gold)}.card b{font-size:16px;display:block}</style></head><body>
<h1>Montra recorder — every coin that reaches $20K</h1><div class=mut>Elysium · read-only · snapshot = what was known at the moment the coin first hit $20K (wallet checks on the first 40 buyers + top 15 holders) · HYPE ${stats.hype ? "$" + stats.hype.toFixed(2) : "?"} · behind the chain ${lag}s · page refreshes every 30 s</div>
<div class=cards style="margin-top:10px"><div class=card><span class=mut>launches (48 h)</span><b>${tot.launches || 0}</b></div><div class="card c20"><span class=mut>reached $20K</span><b>${tot.c20 || 0} · ${pc((tot.c20 || 0) / Math.max(1, tot.launches || 0))}</b></div><div class="card c50"><span class=mut>reached $50K</span><b>${tot.c50 || 0}</b></div><div class="card c100"><span class=mut>reached $100K</span><b>${tot.c100 || 0}</b></div><div class="card crug"><span class=mut>$20K coins that rugged</span><b>${tot.rug20 || 0} · ${pc((tot.rug20 || 0) / Math.max(1, tot.c20 || 0))}</b></div><div class="card cath"><span class=mut>highest ATH</span><b>${best ? `${esc(best.sym || "?")} ${k$(best.peak$)}` : "–"}</b></div></div>
<h3>At the $20K moment — medians by what happened next</h3><div class=wrap><table><tr><th>group</th>${cols.map(([h]) => `<th>${h}</th>`).join("")}</tr>${grp.map(([n, fn]) => { const g = all.filter(fn); return `<tr><td>${n}</td>${cols.map(([, c]) => `<td>${g.length ? c(g) : "–"}</td>`).join("")}</tr>`; }).join("")}</table></div>
<div class=tabs>${[["all", "All"], ["runners", "$100K runners"], ["50k", "$50K+"], ["rugged", "Rugged"], ["farm", "Bundle farms (10+ groups)"]].map(([k, n]) => `<a href="?k=${encodeURIComponent(q.get("k"))}&f=${k}" style="${f === k ? "font-weight:700" : ""}">${n}</a>`).join("")}</div>
<div class=wrap><table><tr><th>coin</th><th>launched (UK)</th><th>status</th><th>ATH</th><th>now</th><th>to $20K</th><th>holders</th><th>top 10</th><th>bundles · hold</th><th>snipers 1/3/10s</th><th>fresh · hold</th><th>insiders · hold</th><th>linked · hold</th><th>creator</th><th>buys/sells</th><th>vol · fee</th><th>to $50K</th><th>to $100K</th></tr>
${list.map(row).join("") || `<tr><td colspan=18 class=mut>No coins yet — the recorder started ${uk(stats.started)} UK.</td></tr>`}</table></div>
<div class=mut>Fresh = wallet's first activity under 24 h before the $20K moment. Insider = funded by the creator (or the creator's own funder), or sent tokens by the creator. Linked = 2+ buyers funded by the same wallet (our version of "phishing"; Axiom's rule is unpublished). Bundles = blocks where 3+ wallets bought together in the first 5 min. Hold = % of supply those wallets held at that moment. Rugged = back under $4K after reaching $20K. Saved ${age}s ago.</div><script>function cp(a){var t=a.dataset.ca,ok=false;try{var e=document.createElement("textarea");e.value=t;e.setAttribute("readonly","");e.style.cssText="position:fixed;top:0;left:0;opacity:0";document.body.appendChild(e);e.focus();e.select();e.setSelectionRange(0,t.length);ok=document.execCommand("copy");document.body.removeChild(e)}catch(x){}if(!ok&&navigator.clipboard)navigator.clipboard.writeText(t).then(function(){fl(a,true)},function(){fl(a,false)});else fl(a,ok);return false}function fl(a,ok){var o=a.textContent;a.textContent=ok?"copied ✓":"press and hold to copy";a.classList.add(ok?"ok":"no");if(!ok){a.textContent=a.dataset.ca}setTimeout(function(){a.textContent=o;a.classList.remove("ok","no")},ok?1200:6000)}</script></body></html>`; }
http.createServer((req, res) => { const u = new URL(req.url, "http://x"); if (!KEY || u.searchParams.get("k") !== KEY) { res.writeHead(401, { "content-type": "text/plain" }); return res.end("key required"); }
  if (u.pathname === "/data.json") { res.writeHead(200, { "content-type": "application/json" }); return res.end(JSON.stringify({ ...rec, stats })); }
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); res.end(page(u.searchParams)); }).listen(PORT, () => log(`montra recorder site on :${PORT}${KEY ? "" : " — NO KEY SET, site refuses every request"}`));
loop();
