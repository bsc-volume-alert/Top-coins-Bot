// READ-ONLY, NO PAID CALLS (owner 23 Dec 2026: price a collector-only pilot on paper). Measures the workload a collector would have had on the
// stored data: wallet activity, follower buys and the coin transactions needed to price them. usage: node burst_wcost.mjs <db>
import { readdirSync, statSync, readFileSync, existsSync, createReadStream } from "node:fs"; import { createInterface } from "node:readline";
const DIRS = ["/root/burst-holders-full/ev", "/root/burst-young/ev"], T0 = Date.parse("2026-12-17T00:00:00Z"), TS = Date.parse("2026-12-13T00:00:00Z"), MAXBUY = 20, DAY0 = Date.parse("2026-12-12T00:00:00Z"), ND = 12, STAKE = 0.05, HC = 0.02, FEE = 0.0014, HUB = 50;
const EX = { "5tzF": "Binance?", "9WzD": "Binance?", "2ojv": "Binance?", BmFd: "KuCoin?", is6M: "OKX?", "5VCw": "OKX?", AC5R: "Bybit?", H8sM: "Coinbase?", ASTy: "MEXC?", u6PJ: "Gate?", FWzn: "Kraken?" }; // from memory, NOT verified
const files = new Map(); for (const d of DIRS) if (existsSync(d)) for (const f of readdirSync(d)) { if (!f.endsWith(".jsonl")) continue; const m = f.slice(0, -6), sz = statSync(d + "/" + f).size; if (!files.has(m) || files.get(m).sz < sz) files.set(m, { p: d + "/" + f, sz }); }
const MINTS = [...files.keys()], f4 = (v) => (v >= 0 ? "+" : "") + v.toFixed(3), pc = (a, b) => (b ? Math.round(100 * a / b) + "%" : "–"), sum = (a) => a.reduce((s, v) => s + v, 0), med = (a) => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; }, sh = (o) => o.slice(0, 4), n1 = (v) => (Number.isFinite(v) ? (Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(Math.abs(v) < 1 ? 3 : 1)) : "?");
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const W = new Map(), wal = (o) => { let w = W.get(o); if (!w) W.set(o, w = { tn: 0, tp: 0, tw: 0, tb: 0, ft: Infinity, en: 0, ep: 0, ew: 0, days: new Uint16Array(ND), ss: 0, np: 0 }); return w; };
async function scan(mint, onPrint, onFirstBuy, onRow) { const wm = new Map(); let lastSellTrain = null, lastTrain = null, lastSell = null, last = null, tFirst = 0, sFirst = -1, pFirst = 0, nBuyers = 0;
  for await (const l of createInterface({ input: createReadStream(files.get(mint).p), crlfDelay: Infinity })) { if (!l) continue; let r; try { r = JSON.parse(l); } catch { continue; } const t = r.t; if (!(t > 0)) continue; if (!tFirst) { tFirst = t; sFirst = r.s; } if (onRow) onRow(t, r.ev.length);
    for (const [o, pre, post, sol, sg] of r.ev) { const dt = post - pre; let x = wm.get(o); if (!x) { if (!sg) continue; wm.set(o, x = { pre0: pre, bS: 0, sS: 0, bT: 0, sT: 0, tbS: 0, tsS: 0, tbT: 0, tsT: 0, fb: 0, xin: 0, d: null, bSlot: -1, same: 0, nb: 0, fbS: 0, fs: 0, ls: 0, rank: 0, age: 0, pm: 0, blk0: 0 }); }
      const swap = sg && sol != null && dt && (dt > 0) === (sol < 0) && Math.abs(sol) >= 0.005; if (!swap) { if (dt > 0) x.xin += dt; continue; } const a = Math.abs(sol), px = a / Math.abs(dt); if (!pFirst && a >= 0.05) pFirst = px;
      const di = Math.floor((t - DAY0) / 864e5); if (di >= 0 && di < ND) { (x.d ||= new Uint16Array(ND))[di]++; }
      if (dt > 0) x.bSlot = r.s; else if (x.bSlot === r.s) x.same = 1;
      if (dt > 0) { if (!x.fb) { x.fb = t; x.fbS = a; x.rank = ++nBuyers; x.age = t - tFirst; x.pm = pFirst ? px / pFirst : 0; x.blk0 = r.s === sFirst ? 1 : 0; if (onFirstBuy) onFirstBuy(o, t, x); } x.nb++; x.bS += a; x.bT += dt; if (t < T0) { x.tbS += a; x.tbT += dt; } } else { if (!x.fs) x.fs = t; x.ls = t; x.sS += a; x.sT += -dt; if (t < T0) { x.tsS += a; x.tsT += -dt; } if (a >= 0.05) { lastSell = px; if (t < T0) lastSellTrain = px; } }
      if (a >= 0.05) { last = px; if (t < T0) lastTrain = px; if (onPrint) onPrint(t / 1000, px, dt > 0 ? 1 : 0); } } }
  return { wm, lastSellTrain: lastSellTrain ?? lastTrain, lastSell: lastSell ?? last }; }
const bad = (x) => x.pre0 > 0 || x.xin > 0.05 * x.bT || x.bS > MAXBUY || x.fb < TS;
for (const mint of MINTS) { const { wm, lastSellTrain, lastSell } = await scan(mint, null, null);
  for (const [o, x] of wm) { if (!x.fb) continue; const w = wal(o); if (x.d) for (let i = 0; i < ND; i++) w.days[i] = Math.min(65535, w.days[i] + x.d[i]); w.np++; if (x.same) w.ss++; if (bad(x)) continue;
    if (x.fb < T0) { const pnl = x.tsS - x.tbS + Math.max(0, x.tbT - x.tsT) * (lastSellTrain || 0) * (1 - HC); w.tn++; w.tp += pnl; w.tb += x.tbS; if (pnl > 0) w.tw++; if (x.fb < w.ft) w.ft = x.fb; }
    else { const pnl = x.sS - x.bS + Math.max(0, x.bT - x.sT) * (lastSell || 0) * (1 - HC); w.en++; w.ep += pnl; if (pnl > 0) w.ew++; } } }
const maxDay = (w) => Math.max(...w.days), ELIG = [...W].filter(([, w]) => w.tn >= 3 && w.tb >= 0.3 && maxDay(w) < 50 && w.ss / w.np < 0.1).map(([o, w]) => ({ o, w })), R = rng(20261223);

// ---- workload measurement for the collector quote
const byWin = ELIG.filter((e) => e.w.tn >= 5).sort((a, b) => b.w.tw / b.w.tn - a.w.tw / a.w.tn || b.w.tp - a.w.tp), rnd = [...ELIG].sort(() => R() - 0.5);
const GR = { A: new Set(byWin.slice(0, 100).map((e) => e.o)), C: new Set(rnd.slice(0, 300).map((e) => e.o)) }, dOf = (t) => Math.floor((t - DAY0) / 864e5), WIN = { "30 min": 1800e3, "2 h": 7200e3, "6 h": 21600e3 };
const st = {}; for (const g of ["A", "C"]) st[g] = { ent: new Array(ND).fill(0), fol: new Array(ND).fill(0), coins: Array.from({ length: ND }, () => new Set()), rows: Object.fromEntries(Object.keys(WIN).map((k) => [k, new Array(ND).fill(0)])), per: [] };
const dayRows = new Array(ND).fill(0), dayMints = new Array(ND).fill(0), newMints = new Array(ND).fill(0), dayAcct = new Array(ND).fill(0); let nElig = 0;
const lb = (T, v) => { let lo = 0, hi = T.length; while (lo < hi) { const m = (lo + hi) >> 1; if (T[m] < v) lo = m + 1; else hi = m; } return lo; };
for (let mi = 0; mi < MINTS.length; mi++) { const T = [], fb = { A: [], C: [] }, seen = new Set(); let first = 0;
  await scan(MINTS[mi], null, (o, t, x) => { if (t < TS || x.pre0 !== 0) return; if (GR.A.has(o)) fb.A.push(t); if (GR.C.has(o)) fb.C.push(t); }, (t, n) => { T.push(t); if (!first) first = t; const d = dOf(t); if (d >= 0 && d < ND) { dayRows[d]++; dayAcct[d] += n; seen.add(d); } });
  for (const d of seen) dayMints[d]++; { const d = dOf(first); if (d >= 0 && d < ND) newMints[d]++; }
  for (const g of ["A", "C"]) { const es = fb[g].sort((a, b) => a - b), S = st[g]; let last = -Infinity; const fol = []; for (const t of es) { const d = dOf(t); if (d < 0 || d >= ND) continue; S.ent[d]++; S.coins[d].add(mi); if (t - last >= 1800e3) { last = t; fol.push(t); S.fol[d]++; } }
    for (const [k, w] of Object.entries(WIN)) { let end = -Infinity; for (const t of fol) { const a = Math.max(t, end), b = t + w; if (b > a) { const n = lb(T, b) - lb(T, a); S.rows[k][dOf(t)] += n; if (k === "6 h") S.per.push(lb(T, t + w) - lb(T, t)); } end = Math.max(end, b); } } } }
const days = [1, 2, 3, 4, 5, 6, 7, 8], dn = (d) => new Date(DAY0 + d * 864e5).toISOString().slice(5, 10), row = (a, sc = 1) => days.map((d) => Math.round(a[d] * sc)).join(" · "), stat = (a, sc = 1) => { const v = days.map((d) => a[d] * sc).sort((x, y) => x - y); return `mean ${Math.round(sum(v) / v.length)}, busiest ${Math.round(v[v.length - 1])}`; };
console.log(`WORKLOAD for the collector quote — measured on stored data, days ${days.map(dn).join(" ")} (UTC). Only our ${MINTS.length} stored coins: the wallets' activity elsewhere on Solana is NOT in here.`);
for (const [g, name, sc] of [["A", "TOP 100 by win rate", 1], ["C", "CONTROL (300 random eligible, shown per 100 wallets)", 1 / 3]]) { const S = st[g], sw = new Array(ND).fill(0); for (const o of GR[g]) { const w = W.get(o); for (let i = 0; i < ND; i++) sw[i] += w.days[i]; }
  console.log(`\n${name}`);
  console.log(`  wallet swaps per day (in our coins): ${row(sw, sc)} → ${stat(sw, sc)}`);
  console.log(`  new coin entries per day: ${row(S.ent, sc)} → ${stat(S.ent, sc)} · distinct coins per day: ${row(S.coins.map((s) => s.size), sc)}`);
  console.log(`  follower buys per day (one per coin per 30 min): ${row(S.fol, sc)} → ${stat(S.fol, sc)}`);
  for (const k of Object.keys(WIN)) console.log(`  coin transactions to read to price those trades, watching each coin for ${k} after the buy: ${row(S.rows[k], sc)} → ${stat(S.rows[k], sc)}`);
  const p = S.per.sort((a, b) => a - b); console.log(`  transactions in ONE coin in the 6 h after a followed buy: median ${p[p.length >> 1]} · 90th pct ${p[Math.floor(p.length * 0.9)]} · 99th pct ${p[Math.floor(p.length * 0.99)]} · max ${p[p.length - 1]} (${p.length} buys)`); }
console.log(`\nDISCOVERY UNIVERSE (what a daily rebuild would have to read, our coins only)`);
console.log(`  token transactions per day in all stored coins: ${row(dayRows)} → ${stat(dayRows)}`);
console.log(`  coins active per day: ${row(dayMints)} · coins first seen that day: ${row(newMints)}`);
console.log(`  wallets seen in total ${W.size} · with 3+ coins and 0.3+ SOL in 4 days ${[...W.values()].filter((w) => w.tn >= 3 && w.tb >= 0.3).length} · eligible ${ELIG.length} · funder already on file ${fuN}`);
console.log(`  stored coin files: ${MINTS.length}, total size ${(sum([...files.values()].map((f) => f.sz)) / 1e9).toFixed(2)} GB`);
