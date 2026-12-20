// READ-ONLY RESEARCH (owner 20 Dec 01:33; v2 after ChatGPT's review 01:58): EXACT-CLOCK EXIT REPLAY.
// Every real trade is replayed second by second from its actual fill on the prints in path.jsonl (all swaps of 0.05 SOL+ from our fill to
// sale + 30 min), available at their RECEIPT time. A rule may sell earlier OR later than the real sale.
// Price used by rules = the live engine's: median of the last 5 raw prints; the high only counts from the 3rd print after the fill (engine.mjs).
// No look-ahead anywhere: no future print can change an earlier decision.
// Execution: a sale decided at second s gets the pool as it stood at s + LAT, i.e. the LAST raw print at or before s + LAT (no trade since =
// unchanged reserves), × (1 − haircut). The age of that print ("gap") is reported. A fixed per-trade cost C is calibrated ONCE at a 2% haircut,
// from the REAL decision time (exit − sellMs), fitted on the first chronological half and validated on the second, and then FROZEN for every
// other haircut. If a rule still holds when the recorded path ends, the trade is "beyond data", valued at the last print.
// usage: node burst_xreplay.mjs <db> [all | set191 | since 20261216T1800] [haircut % = 2] [latency s = 1.5]
import { createReadStream, readFileSync } from "node:fs"; import { createInterface } from "node:readline";
const D = "/root/burst/data/", STAKE = 0.05, arg = process.argv[3] || "all", HC = Number(process.argv[4] ?? 2) / 100, LAT = Number(process.argv[5] ?? 1.5), HC_CAL = 0.02;
const rdAll = (f) => { try { return readFileSync(D + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
const AM = new Map(); for (const x of rdAll("aftermath.jsonl")) AM.set(x.id, x); try { for (const x of JSON.parse(readFileSync(D + "aftermath-live.json", "utf8")).records || []) AM.set(x.id, x); } catch {}
let T = rdAll("trades.jsonl").filter((t) => !t.paper && Number.isFinite(Number(t.pnl)) && Number(t.entry) > 0 && t.fillT).sort((a, b) => a.fillT - b.fillT);
if (arg === "set191") { const want = SET191s().split(" ").map((p) => p.split(":")); const pick = [];
  for (const [m6, recv] of want) { const t = T.find((t) => t.mint.startsWith(m6) && String(t.signal?.recv) === recv); if (t) pick.push(t); } console.log(`SET191: matched ${pick.length} of ${want.length} (mint6 + signal.recv) · historical P&L ${pick.reduce((s, t) => s + Number(t.pnl), 0).toFixed(9)}`); T = pick; }
else if (arg !== "all") { const since = Date.parse(arg.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)$/, "$1-$2-$3T$4:$5:00Z")); T = T.filter((t) => t.fillT >= since); }
const mints = new Set(T.map((t) => t.mint)), ours = new Set(T.flatMap((t) => [t.id, t.buySig, ...(t.sellSigs || []), ...(t.part?.sigs || [])].filter(Boolean)));
const P = new Map(); { const rl = createInterface({ input: createReadStream(D + "path.jsonl"), crlfDelay: Infinity }); for await (const l of rl) { const m = l.match(/"mint":"([^"]+)"/); if (!m || !mints.has(m[1])) continue; let r; try { r = JSON.parse(l); } catch { continue; } if (!(Number(r.price) > 0) || ours.has(r.sig)) continue; (P.get(r.mint) || P.set(r.mint, []).get(r.mint)).push([Number(r.t || r.ev), Number(r.price), r.buy ? 1 : 0, Number(r.sol) || 0, r.owner || "", r.sig, Number(r.idx) || 0, r.venue || ""]); } }
for (const a of P.values()) { a.sort((x, y) => x[0] - y[0]); for (let i = a.length - 1; i > 0; i--) if (a[i][5] === a[i - 1][5] && a[i][6] === a[i - 1][6]) a.splice(i, 1); }
const best = (t) => Math.max(Number(t.high) || 0, Number(AM.get(t.id || t.buySig)?.after?.confHigh) || 0) / Number(t.entry);
const ageB = (h) => h == null ? "?" : h < 0.5 ? "<30m" : h < 2 ? "30m-2h" : h < 6 ? "2-6h" : h < 24 ? "6-24h" : h < 72 ? "1-3d" : h < 168 ? "3-7d" : h < 720 ? "7-30d" : h < 2160 ? "30-90d" : "90d+";
const firstOf = new Set(); { const seen = new Set(); for (const t of T) if (!seen.has(t.mint)) { seen.add(t.mint); firstOf.add(t); } }
const TR = T.map((t) => { const f = t.fillT, e = Number(t.entry), rows = (P.get(t.mint) || []).filter((r) => r[0] >= f && r[0] <= (t.exitT || f) + 31 * 60e3); const decT = (t.exitT || f) - (Number(t.sellMs) || 0);
  return { t, f, e, rows, real: Number(t.pnl), best: best(t), ageH: t.created ? (f - t.created) / 3600e3 : null, decS: (decT - f) / 1e3, stuck: Number(t.sellMs) > 1500, first: firstOf.has(t) }; }).filter((x) => x.rows.length >= 1);
// pool state at second s: last raw print at or before s (unchanged reserves since); before any print → our own entry
const at = (x, s) => { const tt = x.f + s * 1e3; let r = null; for (const q of x.rows) { if (q[0] > tt) break; r = q; } return r ? { ratio: r[1] / x.e, gap: (tt - r[0]) / 1e3 } : { ratio: 1, gap: s }; };
const value = (ratio, hc, frac = 1) => STAKE * frac * ratio * (1 - hc);
// ---------- calibration at the REAL decision (fit on first half, validate on second) ----------
let C = 0; { const errs = (xs, c) => xs.map((x) => x.real - (value(at(x, x.decS + LAT).ratio, HC_CAL) - STAKE - c)); const ok = TR.filter((x) => !x.stuck && Number.isFinite(x.decS)), half = Math.floor(ok.length / 2);
  const fit = errs(ok.slice(0, half), 0).sort((a, b) => a - b); C = -fit[fit.length >> 1];
  const rep = (lab, e) => { if (!e.length) return console.log(`  ${lab}: none`); const s = [...e].sort((a, b) => a - b), a = e.map(Math.abs).sort((p, q) => p - q), q = (v, p) => v[Math.min(v.length - 1, Math.floor(p * v.length))]; console.log(`  ${lab.padEnd(34)} n ${e.length} · signed bias (mean) ${(e.reduce((p, v) => p + v, 0) / e.length).toFixed(5)} · median ${q(s, 0.5).toFixed(5)} · |error| median ${q(a, 0.5).toFixed(5)} · p90 ${q(a, 0.9).toFixed(5)} · p95 ${q(a, 0.95).toFixed(5)} · worst ${a[a.length - 1].toFixed(4)}`); };
  console.log(`EXACT-CLOCK EXIT REPLAY v2 · ${TR.length} real trades with prints (of ${T.length}) · set ${arg} · haircut ${(HC * 100).toFixed(1)}% · latency ${LAT} s · price = median of 5 prints (live engine) · no look-ahead`);
  console.log(`CALIBRATION at the real DECISION time (exit − sellMs), haircut ${HC_CAL * 100}%: fixed cost per trade C = ${C.toFixed(6)} SOL (fitted on the first ${half}, FROZEN for all haircuts)`);
  rep("fit half (normal sales)", errs(ok.slice(0, half), C)); rep("VALIDATION half (normal sales)", errs(ok.slice(half), C)); rep("stuck sales (sellMs > 1.5 s)", errs(TR.filter((x) => x.stuck), C)); }
let HM = {}; try { HM = JSON.parse(readFileSync("/root/burst-holders-full/four_h120.json", "utf8")); } catch {} // genuine holder growth at 120 s (burst_four.mjs), first purchases only
const hOf = (x) => (x.first && HM[x.t.mint] ? HM[x.t.mint] : null);
// ---------- rule engine ----------
function run(x, c, capS = null) {
  const R = x.rows, f = x.f; let venue = "", i = 0, px = [], last = 1, n = 0, hi = 1, armed = false, partS = null, graced = false, lastPrintS = -1; const seen = new Map(), min = []; let dec = null, why = "";
  const endS = Math.ceil((R[R.length - 1][0] - f) / 1e3), med = (a) => { const s = [...a].sort((p, q) => p - q); return s[s.length >> 1]; };
  const net = () => { let B = 0, S = 0; for (const m of min) if (m) { B += m.b; S += m.s; } return B - S; };
  for (let s = 0; s <= endS && dec == null; s++) {
    const tt = f + s * 1e3;
    while (i < R.length && R[i][0] <= tt) { const r = R[i++]; venue = r[7]; px.push(r[1] / x.e); if (px.length > 5) px.shift(); last = med(px); n++; if (n >= 3) hi = Math.max(hi, last); lastPrintS = s;
      const m = Math.floor((r[0] - f) / 60e3); (min[m] ||= { b: 0, s: 0, n: 0 })[r[2] ? "b" : "s"] += r[3]; min[m].n++;
      const o = seen.get(r[4]) || { first: r[2] ? "buy" : "sell", firstS: s, b: 0, s: 0 }; o[r[2] ? "b" : "s"] += r[3]; seen.set(r[4], o); }
    const stop = typeof c.stop === "function" ? c.stop(x) : c.stop; const sell = (w) => { dec = s; why = w; };
    if (stop && n >= 1 && last <= stop) { sell("stop"); break; }
    if (c.trailAt && hi >= c.trailAt) armed = true;
    if (armed && last <= hi * (1 - c.trail)) { sell("trail"); break; }
    if (c.early && s === c.early.at) { const h = hOf(x), e = h && h["e" + c.early.at]; if (e && e.H <= (c.early.h ?? 0) && (!c.early.s || e.S <= 0) && (!c.early.p || last < c.early.p)) { sell(`early: no genuine holder growth at ${c.early.at} s`); break; } }
    if (s === 120) {
      if (c.wallet2) { let nb = 0, sol = 0; for (const [, o] of seen) if (o.b > 0 && o.firstS <= 120) { nb++; sol += o.b; } if (nb < 10 || sol < 10) { sell("2-min wallets"); break; } }
      if (c.vote) { let H = 0; for (const [, o] of seen) { if (o.first === "buy" && o.b > o.s) H++; else if (o.first === "sell") H--; } const S = net(); const pos = (H > 0) + (S > 0) + (last > 1), neg = (H < 0) + (S < 0) + (last < 1);
        if (c.vote === "two" && pos < 2) { sell("2-min vote <2 positive"); break; } if (c.vote === "allneg" && neg === 3) { sell("2-min all negative"); break; } }
      if (c.chk110 && last < 1.10) { if (c.chk110.grace && net() > 0) graced = true; else { sell("1.10x at 120 s"); break; } }
      if (c.hGate) { const h = hOf(x); if (h && h.H <= 0) { sell("genuine holder growth ≤ 0 at 120 s"); break; } }
      if (c.hKeep) { const h = hOf(x); if (!(h && h.H > 0)) { sell("sold at 120 s (no genuine holder growth)"); break; } }
      if (c.ext && last < c.ext) { sell(`below ${c.ext}x at 120 s`); break; }
    }
    if (graced && s === 180 && last < 1.10) { sell("1.10x at 180 s (grace)"); break; }
    if (c.sell3 && s % 60 === 0 && s >= 180) { const k = s / 60 - 1, neg = (m) => m && m.n > 0 && m.s > m.b; if (neg(min[k]) && neg(min[k - 1]) && neg(min[k - 2])) { sell("3 selling minutes"); break; } }
    if (c.sol5 != null && s === 300 && net() < c.sol5) { sell(`net SOL < ${c.sol5} at 5 min`); break; }
    if (c.dried && s >= 120 && s % 5 === 0) { let nb = 0, sol = 0; for (const [, o] of seen) if (o.first === "buy" && o.firstS > s - 180) { nb++; sol += o.b; } if ((nb < 8 || sol < 15) && (!c.dried.price || last < 1 || last <= hi * 0.8)) { sell("dried up"); break; } }
    if (c.quiet && lastPrintS >= 0 && s - lastPrintS >= c.quiet) { sell("quiet"); break; }
    if (c.maxHold && s >= c.maxHold) { sell("time"); break; }
    if (capS != null && s >= capS) { sell("real exit (cap)"); break; }
    if (c.part && partS == null && n >= 3 && venue === "amm" && last >= c.part.at) partS = s; /* live: 3 prints and PumpSwap only */ // checked only after every full exit of this second
  }
  const beyond = dec == null, ex = beyond ? { ratio: R[R.length - 1][1] / x.e, gap: 0 } : at(x, dec + LAT);
  let pnl = value(ex.ratio, HC) - STAKE - C; if (c.part && partS != null && (beyond || partS < dec)) { const pr = at(x, partS + LAT).ratio; pnl = value(pr, HC, c.part.frac) + value(ex.ratio, HC, 1 - c.part.frac) - STAKE - C - 0.0005; }
  return { pnl, why: beyond ? "beyond data" : why, beyond, ratio: ex.ratio, gap: ex.gap, decS: dec };
}
// ---------- strategies ----------
const smallStop = (x) => (x.e < 1800 ? 0.2 : 0.35);  // live: 80% below for entries under 1,800 SOL market cap, else 65%
const CUR = { stop: smallStop, wallet2: true, dried: { price: true }, quiet: 180 };
const GA = { stop: 0.6, wallet2: true, quiet: 180, vote: "two", chk110: { grace: true }, sell3: true, sol5: 6, trailAt: 3, trail: 0.35 };
const GB = { stop: 0.6, wallet2: true, quiet: 180, vote: "allneg", sell3: true, sol5: 6, trailAt: 2, trail: 0.35 };
const GC = { ...GB, part: { at: 2, frac: 0.25 }, trailAt: 3 };
const without = (o, ...k) => { const c = { ...o }; for (const q of k) delete c[q]; return c; };
const EXT = "FAST+EXT 1.10: sell at 120 s unless ≥1.10x, then 40% stop, 3 sell-min, +6, trail 35% from 2x";
const V = {
  "REAL wallet result (historical exits, incl. stuck sales)": "REAL",
  "MODEL: working seller at the real decision": "MODEL",
  "LIVE A (1.10x@120, trail 35% from 3x)": { ...CUR, chk110: {}, trailAt: 3, trail: 0.35 },
  "LIVE B (trail 35% from 2x)": { ...CUR, trailAt: 2, trail: 0.35 },
  "LIVE C (25% at 2x, trail 35% from 3x)": { ...CUR, part: { at: 2, frac: 0.25 }, trailAt: 3, trail: 0.35 },
  "GPT A": GA, "GPT A without +6": without(GA, "sol5"), "GPT A without the 3-signal vote": without(GA, "vote"), "GPT A without the 10-wallet gate": without(GA, "wallet2"),
  "GPT B": GB, "GPT B without +6": without(GB, "sol5"), "GPT B without the 3-signal vote": without(GB, "vote"), "GPT B without the 10-wallet gate": without(GB, "wallet2"),
  "GPT C": GC, "GPT C without +6": without(GC, "sol5"),
  "SIMPLE: sell at 120 s": { maxHold: 120 },
  "H-GATE: GPT B, but sell at 120 s when genuine holder growth ≤ 0": { ...GB, hGate: true },
  "H-KEEP: sell at 120 s unless genuine holder growth > 0, then 40% stop, 3 sell-min, +6, trail 35% from 2x": { hKeep: true, stop: 0.6, sell3: true, sol5: 6, trailAt: 2, trail: 0.35, quiet: 180 },
  "EARLY 15: GPT B + sell at 15 s if genuine H ≤ 0": { ...GB, early: { at: 15 } },
  "EARLY 30: GPT B + sell at 30 s if genuine H ≤ 0": { ...GB, early: { at: 30 } },
  "EARLY 45: GPT B + sell at 45 s if genuine H ≤ 0": { ...GB, early: { at: 45 } },
  "EARLY 60: GPT B + sell at 60 s if genuine H ≤ 0": { ...GB, early: { at: 60 } },
  "EARLY 90: GPT B + sell at 90 s if genuine H ≤ 0": { ...GB, early: { at: 90 } },
  "EARLY 30 HS: GPT B + sell at 30 s if H ≤ 0 and net SOL ≤ 0": { ...GB, early: { at: 30, s: true } },
  "EARLY 60 HS: GPT B + sell at 60 s if H ≤ 0 and net SOL ≤ 0": { ...GB, early: { at: 60, s: true } },
  "EARLY 60 HP: GPT B + sell at 60 s if H ≤ 0 and price below our buy": { ...GB, early: { at: 60, p: 1 } },
  "PRICE 60: GPT B + sell at 60 s if price below our buy (no holder data)": { ...GB, early: { at: 60, h: 1e9, p: 1 } },
  "H-KEEP wide: same but trail 50% from 2x, no 3-sell-min rule": { hKeep: true, stop: 0.6, sol5: 6, trailAt: 2, trail: 0.5, quiet: 180 },
  [EXT]: { ext: 1.10, stop: 0.6, sell3: true, sol5: 6, trailAt: 2, trail: 0.35, quiet: 180 },
  "FAST+EXT 1.20: same, keep only if ≥1.20x at 120 s": { ext: 1.20, stop: 0.6, sell3: true, sol5: 6, trailAt: 2, trail: 0.35, quiet: 180 },
};
const res = {}; for (const [k, c] of Object.entries(V)) res[k] = TR.map((x) => c === "REAL" ? { pnl: x.real, why: "real" } : c === "MODEL" ? (() => { const ex = at(x, x.decS + LAT); return { pnl: value(ex.ratio, HC) - STAKE - C, why: "model", ratio: ex.ratio, gap: ex.gap }; })() : run(x, c));
const f4 = (v) => (v >= 0 ? "+" : "") + v.toFixed(4), sum = (a) => a.reduce((s, v) => s + v, 0), ALL = TR.map((_, i) => i);
function stats(k, idx = ALL) { const r = res[k], p = idx.map((i) => r[i].pnl), tot = sum(p), won = p.filter((v) => v > 0).length, gw = sum(p.filter((v) => v > 0)), gl = -sum(p.filter((v) => v < 0));
  const mm = new Map(); idx.forEach((i) => mm.set(TR[i].t.mint, (mm.get(TR[i].t.mint) || 0) + r[i].pnl)); const ms = [...mm.values()].sort((a, b) => b - a), wo = (n) => tot - sum(ms.slice(0, n));
  let run = 0, peak = 0, dd = 0; for (const i of idx) { run += r[i].pnl; peak = Math.max(peak, run); dd = Math.max(dd, peak - run); }
  return { n: idx.length, tot, won, pf: gl ? gw / gl : 99, wo1: wo(1), wo3: wo(3), wo5: wo(5), dd, beyond: idx.filter((i) => r[i].beyond).length }; }
const line = (k, s) => console.log(`  ${k.slice(0, 66).padEnd(66)} n ${String(s.n).padStart(3)} · net ${f4(s.tot)} · won ${String(s.won).padStart(3)} · PF ${s.pf.toFixed(2)} · w/o best 1/3/5 mints ${f4(s.wo1)} ${f4(s.wo3)} ${f4(s.wo5)} · maxDD ${s.dd.toFixed(3)} · beyond ${s.beyond}`);
console.log(`\nSALE PRICE GAPS (age of the last print when the simulated sale lands): ` + ["GPT A", "GPT B", "SIMPLE: sell at 120 s"].map((k) => { const g = res[k].filter((r) => !r.beyond).map((r) => r.gap); return `${k}: >2 s ${g.filter((v) => v > 2).length} · >5 s ${g.filter((v) => v > 5).length} · >15 s ${g.filter((v) => v > 15).length} · >60 s ${g.filter((v) => v > 60).length} of ${g.length}`; }).join(" | "));
console.log("\n=== ALL TRADES (same purchases; each line a separate strategy — never add lines) ===");
for (const k of Object.keys(V)) line(k, stats(k));
const normal = ALL.filter((i) => !TR[i].stuck); console.log(`\n=== WITHOUT THE ${ALL.length - normal.length} STUCK SALES (sellMs > 1.5 s) ===`); for (const k of Object.keys(V)) line(k, stats(k, normal));
const mid = TR[Math.floor(TR.length / 2)].f; console.log(`\n=== CHRONOLOGICAL HALVES (split ${new Date(mid).toISOString().slice(0, 16)} UTC) · FIRST vs REPEAT buys of a coin ===`);
for (const k of Object.keys(V)) console.log(`  ${k.slice(0, 66).padEnd(66)} 1st half ${f4(stats(k, ALL.filter((i) => TR[i].f < mid)).tot)} · 2nd half ${f4(stats(k, ALL.filter((i) => TR[i].f >= mid)).tot)} · first buys ${f4(stats(k, ALL.filter((i) => TR[i].first)).tot)} · repeats ${f4(stats(k, ALL.filter((i) => !TR[i].first)).tot)}`);
console.log("\n=== BY DAY (UTC) ==="); { const days = [...new Set(TR.map((x) => new Date(x.f).toISOString().slice(5, 10)))]; console.log("  strategy".padEnd(68) + days.map((d) => d.padStart(9)).join("")); for (const k of Object.keys(V)) console.log(`  ${k.slice(0, 66).padEnd(66)}` + days.map((d) => f4(stats(k, ALL.filter((i) => new Date(TR[i].f).toISOString().slice(5, 10) === d)).tot).padStart(9)).join("")); }
console.log("\n=== BY COIN AGE (net SOL · each column a separate strategy; <30m shown separately) ===");
const K = ["REAL wallet result (historical exits, incl. stuck sales)", "MODEL: working seller at the real decision", "LIVE A (1.10x@120, trail 35% from 3x)", "LIVE B (trail 35% from 2x)", "GPT A", "GPT B", "GPT B without +6", "GPT C", "SIMPLE: sell at 120 s", EXT, "FAST+EXT 1.20: same, keep only if ≥1.20x at 120 s"], KL = ["real", "model", "liveA", "liveB", "gptA", "gptB", "gptB-6", "gptC", "sell120", "ext1.10", "ext1.20"];
console.log("  age          n " + KL.map((s) => s.padStart(9)).join("") + "   (w/o best 3 mints: gptB · sell120 · ext1.10)");
const ageRow = (lab, idx) => console.log(`  ${lab.padEnd(10)} ${String(idx.length).padStart(4)} ` + K.map((k) => f4(stats(k, idx).tot).padStart(9)).join("") + `   ${f4(stats("GPT B", idx).wo3)} ${f4(stats("SIMPLE: sell at 120 s", idx).wo3)} ${f4(stats(EXT, idx).wo3)}`);
for (const b of ["<30m", "30m-2h", "2-6h", "6-24h", "1-3d", "3-7d", "7-30d", "30-90d", "90d+", "?"]) { const idx = ALL.filter((i) => ageB(TR[i].ageH) === b); if (idx.length) ageRow(b, idx); }
for (const [lab, fn] of [["30m-24h", (h) => h >= 0.5 && h < 24], ["≥24h", (h) => h >= 24], ["30m-7d", (h) => h >= 0.5 && h < 168], ["≥7d", (h) => h >= 168]]) ageRow(lab, ALL.filter((i) => TR[i].ageH != null && fn(TR[i].ageH)));
const yng = (i) => TR[i].ageH >= 0.5 && TR[i].ageH < 24;
console.log("  30m-24h by half (1st / 2nd): " + ["GPT B", "SIMPLE: sell at 120 s", EXT].map((k) => `${k.slice(0, 22)} ${f4(stats(k, ALL.filter((i) => yng(i) && TR[i].f < mid)).tot)} / ${f4(stats(k, ALL.filter((i) => yng(i) && TR[i].f >= mid)).tot)}`).join(" · "));
console.log("\n=== WHY THE MAIN CANDIDATES SELL (count · net SOL) ===");
for (const k of ["GPT A", "GPT B", EXT]) { const m = new Map(); res[k].forEach((r) => { const o = m.get(r.why) || [0, 0]; o[0]++; o[1] += r.pnl; m.set(r.why, o); }); console.log(`  ${k.slice(0, 30)}: ` + [...m].sort((a, b) => b[1][0] - a[1][0]).map(([w, [n, p]]) => `${w} ${n} (${f4(p)})`).join(" · ")); }
const paired = (a, b, lab) => { const d = TR.map((x, i) => ({ s: x.t.sym || x.t.mint.slice(0, 6), d: res[b][i].pnl - res[a][i].pnl })).filter((v) => Math.abs(v.d) > 1e-9).sort((p, q) => q.d - p.d), tot = sum(d.map((v) => v.d));
  console.log(`  ${lab}: ${d.length} trades differ · change ${f4(tot)} · better ${d.filter((v) => v.d > 0).length} / worse ${d.filter((v) => v.d < 0).length} · without its 3 biggest gains ${f4(tot - sum(d.slice(0, 3).map((v) => v.d)))} · top: ` + d.slice(0, 4).map((v) => `${v.s} ${f4(v.d)}`).join(", ") + " · bottom: " + d.slice(-3).map((v) => `${v.s} ${f4(v.d)}`).join(", ")); };
console.log("\n=== PAIRED (identical purchases, one rule switched) ===");
paired("GPT B", "GPT B without +6", "B: remove +6 SOL"); paired("GPT A", "GPT A without +6", "A: remove +6 SOL"); paired("GPT A", "GPT A without the 3-signal vote", "A: remove 3-signal vote"); paired("GPT B", "GPT B without the 3-signal vote", "B: remove 3-signal vote");
paired("GPT A", "GPT A without the 10-wallet gate", "A: remove 10-wallet gate"); paired("GPT B", "GPT B without the 10-wallet gate", "B: remove 10-wallet gate"); paired("SIMPLE: sell at 120 s", EXT, "sell@120 → keep ≥1.10x runners");
if (arg === "set191") { console.log("\n=== RECONCILIATION WITH CHATGPT'S 191 (stages; each a separate total) ===");
  const stage = (lab, fn) => { const p = TR.map(fn); console.log(`  ${lab.padEnd(92)} ${f4(sum(p))}`); return p; };
  stage("0 real historical (stuck sales included)", (x) => x.real); stage("1 price/timing model, working seller at the real decision", (x, i) => res["MODEL: working seller at the real decision"][i].pnl);
  for (const [lab, c, key] of [["A", GA, "GPT A"], ["B", GB, "GPT B"], ["C", GC, "GPT C"], ["B without +6", without(GB, "sol5"), "GPT B without +6"]]) { const cap = TR.map((x) => run(x, c, Math.max(0, Math.floor(x.decS)))); const capStuck = TR.map((x, i) => x.stuck ? { pnl: x.real } : cap[i]);
    stage(`2 GPT ${lab}: real exit = LATEST possible, stuck sales keep their real result (ChatGPT's method)`, (x, i) => capStuck[i].pnl); stage(`3 GPT ${lab}: real exit = latest possible, working seller`, (x, i) => cap[i].pnl);
    const s4 = stage(`4 GPT ${lab}: may also sell LATER (this replay)`, (x, i) => res[key][i].pnl);
    const d = TR.map((x, i) => ({ s: x.t.sym || x.t.mint.slice(0, 6), d: s4[i] - capStuck[i].pnl })).sort((p, q) => Math.abs(q.d) - Math.abs(p.d)).slice(0, 10); console.log(`     10 largest stage 2→4 changes: ` + d.map((v) => `${v.s} ${f4(v.d)}`).join(", ")); } }
console.log("\nNOTES: prints = swaps of 0.05 SOL+; holder growth in the vote and dried-up rules is still a PROXY (first action since our fill) — owner balances come in the Helius phase. Book A's live 3-fresh-prints rule and Book C's PumpSwap-only partial are not modelled. Bad prints are handled only by the live median-of-5.");

// ChatGPT's exact 191 first purchases (kq1214v rows 8-200 without 197 and 199): mint6:signal.recv
function SET191s() { return "DWURJP:1797132730981 qXzvG2:1797138654828 GfU6Mj:1797139272178 GPzpoX:1797144969444 6mS2Dx:1797146692068 Da6BZF:1797146999784 28XczU:1797150312186 3G2vUk:1797151835810 S5v3Yn:1797153088186 79sQTK:1797154438289 AAFoA9:1797157853048 5By9EQ:1797159710700 6rSz9p:1797162011895 Fm7akP:1797164509367 561RrL:1797167015207 yvFuZg:1797168235322 DL5ArT:1797168511161 8WbV9j:1797170513148 FRHQhQ:1797173069617 BUvnNH:1797173739556 GiQrpR:1797174772093 DYxN4r:1797175065269 ymgGfu:1797177139953 Hmonn6:1797179695319 7VuwcS:1797181558041 8g7Bgs:1797181780779 ZnBcgw:1797181971631 7MFoHg:1797182583716 3yEaii:1797182608890 7T9p9V:1797183102372 FYkXYn:1797183179875 29D5jp:1797183380638 icufpy:1797183562442 CAGWr7:1797185304263 jE95Be:1797185572335 KnJQ51:1797185690958 AyUXzW:1797186746162 HoLJ3L:1797187821320 7vowJK:1797187898808 Dtf1Lu:1797192772724 Gbu7JA:1797197311547 4TyZGq:1797197652960 BvYKxP:1797197791254 8eQHAw:1797198438077 5yC9BM:1797198718237 9qZm53:1797199048027 BX2iYF:1797199626007 6SjiDj:1797199838107 yxHs5W:1797199879818 7fVpTd:1797201240704 GHwx87:1797201478851 ERNjro:1797201672242 AJR3xw:1797202030088 FqrCmA:1797202751554 Cka3CK:1797203114338 AUnXbQ:1797203874981 J4ZkcG:1797205036646 3jsLD5:1797205692600 uHMWNF:1797206074520 56TqEL:1797206577496 CBLx6C:1797206824863 3CJvRh:1797215035286 5XWYPE:1797215452782 BHnjTE:1797216270974 9r5Qhx:1797217092263 HRfv4u:1797217136483 6d9fD5:1797218725329 CLk7P9:1797218791806 3BH45o:1797219688373 4nTtT2:1797219748469 2q7Wap:1797220056638 7ecdqR:1797220264836 HPitGr:1797220652756 56hPj9:1797220724043 7qiaDN:1797220987100 7pkgiJ:1797220989613 f6nHoa:1797221122863 6mXN3Y:1797221270849 Lr1wCc:1797221351906 9vv3fT:1797221393119 4FAFen:1797222052750 4FTaWX:1797222678079 ANvsL4:1797222789084 6xk5fd:1797242546677 AH2pdH:1797243738926 HxKZ81:1797245010607 9Cdran:1797245129414 GuLh7X:1797245155837 7nNyXs:1797246247172 eEeceM:1797246466243 3Fob3y:1797246710502 EJT9es:1797248441488 BEgp77:1797249000314 BGUh8U:1797249224911 7jHGjf:1797249278968 Emmjee:1797250453249 5dAtf9:1797251212716 7xTMhn:1797252567867 GAuLs9:1797253522157 EnPH4e:1797254771996 5taXap:1797258228770 4btUt5:1797258289907 Cocrz7:1797258569154 HK3m2X:1797260606381 E25hS1:1797261216726 5w3wVd:1797261911464 FCdzPc:1797262285554 Evk3fB:1797262293276 A8ER2G:1797263146428 HsprHx:1797263279488 5U9Sif:1797264681973 6ufeVa:1797264748526 B5tQHd:1797265211069 AnAL9Q:1797265242896 ERvTps:1797266168297 2NzdRD:1797266748882 4XEtVr:1797267219421 4it4au:1797267635564 EKwF2H:1797269460831 FXnbVF:1797270543548 3Yq3uc:1797271034514 6PYSoy:1797272382982 9LDNTS:1797272916295 CPJEYr:1797273792584 r86FxN:1797275939689 7K52aY:1797276061305 3AxEZd:1797277389584 4nnAw6:1797277475188 FYtP5A:1797278077728 E8a3aP:1797278436283 3fKoNr:1797278812474 XkeTXo:1797280148859 7BkrR6:1797280799987 F9b1Wd:1797281230823 GvV7sF:1797281572549 FK7bc3:1797283257891 2yZPhL:1797283381667 9iGA5s:1797283385187 6BJPH8:1797283543151 MsGDyb:1797284307329 Qs37PW:1797287004614 GwyWFs:1797287891193 E4TqsL:1797287900746 Drmtou:1797287990707 52a6B3:1797287996673 ZEZr9G:1797288794153 HN8R9G:1797289082648 EMuNS9:1797289351654 wK197t:1797290087896 7MvjjJ:1797290288903 G2V4rJ:1797290385733 oQZM44:1797290874877 9ZYCjn:1797291123885 G58usa:1797291147578 39gH2h:1797292443857 7QjXUq:1797295164884 B8bkqf:1797296343706 829Aa7:1797297361320 HkLmW2:1797297507611 5o84Ya:1797298851492 FhREW7:1797298863124 AtKm7Q:1797300499477 7uqxWN:1797300851070 75H5mk:1797302123190 81imkN:1797303688603 GB2ege:1797305470674 EfzckH:1797307273698 5hTzgd:1797307395612 9yZ5Ru:1797308675802 Arm4NZ:1797310981508 r8RGDh:1797336146641 E1UNeb:1797337862251 4U1MyA:1797337868331 2MQKK2:1797338786807 GV9Yzo:1797339976073 7ABVJv:1797340392702 7ir6dq:1797340471897 F5tfzt:1797344193343 Fz5558:1797344946929 CHaHb1:1797345924152 EpFTb2:1797346017890 5Kjxg6:1797346444002 C6m1Az:1797346482453 3zR3LE:1797347045078 CF1Rn1:1797347310861 9rkfea:1797347479375 Hh3oTa:1797349133528 B3WDZn:1797349361653 4nudep:1797350386465 8bxnS2:1797351035648 tBCWSK:1797352037456"; }

// ---------- PART 2 (ChatGPT brief 02:07): five-minute net SOL threshold grid — run with a 6th argument "solgrid" ----------
if (process.argv[6] === "solgrid") {
  const THR = [null, 2, 4, 6, 8, 10, 12, 15, 20], books = [["A", GA], ["B", GB], ["C", GC]], mintsOf = [...new Set(TR.map((x) => x.t.mint))];
  const boot = (d) => { const by = new Map(); TR.forEach((x, i) => by.set(x.t.mint, (by.get(x.t.mint) || 0) + d[i])); const v = mintsOf.map((m) => by.get(m) || 0), out = []; let a32 = 0x9e3779b9; const rnd = () => { a32 |= 0; a32 = (a32 + 0x6d2b79f5) | 0; let t = Math.imul(a32 ^ (a32 >>> 15), 1 | a32); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; /* mulberry32 */
    for (let b = 0; b < 2000; b++) { let s = 0; for (let k = 0; k < v.length; k++) s += v[Math.floor(rnd() * v.length)]; out.push(s); } out.sort((p, q) => p - q); return [out[100], out[1899]]; }; /* 5th and 95th percentile of 2000 = 90% interval */
  const days = [...new Set(TR.map((x) => new Date(x.f).toISOString().slice(5, 10)))];
  console.log(`\n=== PART 2 · FIVE-MINUTE NET SOL GRID (net SOL since our fill at exactly 300 s; only positions still open; everything else identical) · haircut ${(HC * 100).toFixed(0)}% ===`);
  for (const [b, base] of books) { const R6 = TR.map((x) => run(x, { ...base, sol5: 6 }));
    console.log(`BOOK ${b}`);
    for (const th of THR) { const c = { ...base }; if (th == null) delete c.sol5; else c.sol5 = th; const R = th === 6 ? R6 : TR.map((x) => run(x, c)), p = R.map((r) => r.pnl), tot = sum(p), sp = [...p].sort((q, w) => q - w);
      const open5 = R.filter((r, i) => (r.decS == null || r.decS >= 300)).length, failing = R.filter((r) => /net SOL </.test(r.why)).length, changed = R.filter((r, i) => Math.abs(r.pnl - R6[i].pnl) > 1e-9).length;
      const gw = sum(p.filter((v) => v > 0)), gl = -sum(p.filter((v) => v < 0)); let run2 = 0, peak = 0, dd = 0; for (const v of p) { run2 += v; peak = Math.max(peak, run2); dd = Math.max(dd, peak - run2); }
      const mm = new Map(); TR.forEach((x, i) => mm.set(x.t.mint, (mm.get(x.t.mint) || 0) + p[i])); const ms = [...mm.values()].sort((q, w) => w - q), wo = (n) => tot - sum(ms.slice(0, n));
      const prem = (m) => TR.filter((x, i) => /net SOL </.test(R[i].why) && R[i].ratio < m && x.rows.filter((q) => q[0] > x.f + (R[i].decS + LAT) * 1e3 && q[1] / x.e >= m).length >= 3).length, /* reached m AFTER the simulated sale (3+ prints, within the recorded path) */ d = p.map((v, i) => v - R6[i].pnl), ci = th === 6 ? null : boot(d);
      const noStuck = sum(p.filter((_, i) => !TR[i].stuck)), h1 = sum(p.filter((_, i) => TR[i].f < mid)), h2 = sum(p.filter((_, i) => TR[i].f >= mid));
      console.log(`  ${(th == null ? "none" : "+" + th).padStart(5)} · open@5m ${open5} · fail ${String(failing).padStart(3)} · exits changed vs +6 ${String(changed).padStart(3)} · net ${f4(tot)} · mean ${f4(tot / p.length)} · median ${f4(sp[sp.length >> 1])} · PF ${(gl ? gw / gl : 99).toFixed(2)} · maxDD ${dd.toFixed(3)} · won ${p.filter((v) => v > 0).length} · loss>0.02 ${p.filter((v) => v < -0.02).length} >0.03 ${p.filter((v) => v < -0.03).length} · sold early by this rule 2x/3x/5x/10x ${prem(2)}/${prem(3)}/${prem(5)}/${prem(10)} · vs +6 ${th === 6 ? "  —   " : f4(sum(d))}${ci ? ` [90% CI by mint ${f4(ci[0])}, ${f4(ci[1])}]` : ""} · w/o best 1/3/5/10 ${f4(wo(1))} ${f4(wo(3))} ${f4(wo(5))} ${f4(wo(10))} · w/o stuck ${f4(noStuck)} · halves ${f4(h1)} / ${f4(h2)} · days ` + days.map((dy) => f4(sum(p.filter((_, i) => new Date(TR[i].f).toISOString().slice(5, 10) === dy)))).join(" "));
    } }
}

// ---------- AGE FOCUS (ChatGPT 02:35 item 6): how much of each promising age cell comes from single coins / single days ----------
{ console.log("\n=== AGE FOCUS: promising cells — by day, without best mints, biggest contributors ===");
  const cell = (lab, k, fn) => { const idx = ALL.filter((i) => TR[i].ageH != null && fn(TR[i].ageH)), st = stats(k, idx), days = [...new Set(idx.map((i) => new Date(TR[i].f).toISOString().slice(5, 10)))];
    const mm = new Map(); idx.forEach((i) => { const key = TR[i].t.sym || TR[i].t.mint.slice(0, 6); mm.set(key, (mm.get(key) || 0) + res[k][i].pnl); }); const top = [...mm].sort((a, b) => b[1] - a[1]);
    console.log(`  ${lab} · ${k.slice(0, 24)}: n ${st.n} · net ${f4(st.tot)} · won ${st.won} · w/o best 1/3/5 mints ${f4(st.wo1)} ${f4(st.wo3)} ${f4(st.wo5)} · by day ` + days.map((d) => `${d} ${f4(stats(k, idx.filter((i) => new Date(TR[i].f).toISOString().slice(5, 10) === d)).tot)}`).join(", ") + ` · top: ${top.slice(0, 4).map(([s2, v]) => `${s2} ${f4(v)}`).join(", ")} · worst: ${top.slice(-2).map(([s2, v]) => `${s2} ${f4(v)}`).join(", ")}`); };
  for (const k of ["GPT C", "GPT B", "SIMPLE: sell at 120 s"]) cell("30m-2h", k, (h) => h >= 0.5 && h < 2);
  for (const k of ["SIMPLE: sell at 120 s", "GPT B"]) cell("6-24h ", k, (h) => h >= 6 && h < 24);
  for (const k of ["GPT A", "GPT B", "GPT C", "SIMPLE: sell at 120 s"]) cell("90d+  ", k, (h) => h >= 2160); }

// ---------- GENUINE HOLDER GROWTH AS A REASON TO KEEP HOLDING (ChatGPT 03:12 item 6) — first purchases with Helius owner balances only ----------
{ const idx = ALL.filter((i) => hOf(TR[i])); if (idx.length) { console.log(`\n=== HOLDER-GROWTH SUBSET: ${idx.length} first purchases with genuine H at 120 s (H > 0: ${idx.filter((i) => hOf(TR[i]).H > 0).length}) — executable replay, same model ===`);
  const hmid = TR[idx[Math.floor(idx.length / 2)]].f;
  for (const k of ["REAL wallet result (historical exits, incl. stuck sales)", "SIMPLE: sell at 120 s", "GPT A", "GPT B", "GPT C", "H-GATE: GPT B, but sell at 120 s when genuine holder growth ≤ 0", "H-KEEP: sell at 120 s unless genuine holder growth > 0, then 40% stop, 3 sell-min, +6, trail 35% from 2x", "H-KEEP wide: same but trail 50% from 2x, no 3-sell-min rule", ...Object.keys(V).filter((q) => /^(EARLY|PRICE)/.test(q))]) { const st = stats(k, idx), r = res[k], cap = (m) => idx.filter((i) => TR[i].best >= m && r[i].ratio >= m).length;
    console.log(`  ${k.slice(0, 66).padEnd(66)} net ${f4(st.tot)} · sells by the new rule ${String(idx.filter((i) => /^early|holder growth/.test(r[i].why)).length).padStart(3)} (of them later ≥3x ${idx.filter((i) => /^early|holder growth/.test(r[i].why) && TR[i].best >= 3).length}, ≥5x ${idx.filter((i) => /^early|holder growth/.test(r[i].why) && TR[i].best >= 5).length}) · won ${String(st.won).padStart(3)} · PF ${st.pf.toFixed(2)} · w/o best 1/3/5 ${f4(st.wo1)} ${f4(st.wo3)} ${f4(st.wo5)} · maxDD ${st.dd.toFixed(3)} · halves ${f4(stats(k, idx.filter((i) => TR[i].f < hmid)).tot)} / ${f4(stats(k, idx.filter((i) => TR[i].f >= hmid)).tot)} · sold at ≥2x/3x/5x ${k.startsWith("REAL") ? "–" : `${cap(2)}/${cap(3)}/${cap(5)}`} · young 30m–24h ${f4(stats(k, idx.filter((i) => TR[i].ageH >= 0.5 && TR[i].ageH < 24)).tot)} · old ≥24h ${f4(stats(k, idx.filter((i) => TR[i].ageH >= 24)).tot)}`); }
  for (const [lab, fn] of [["H > 0 at 120 s", (i) => hOf(TR[i]).H > 0], ["H ≤ 0 at 120 s", (i) => hOf(TR[i]).H <= 0]]) { const g = idx.filter(fn); console.log(`  ${lab}: n ${g.length} · sell at 120 s ${f4(stats("SIMPLE: sell at 120 s", g).tot)} · GPT B ${f4(stats("GPT B", g).tot)} · GPT A ${f4(stats("GPT A", g).tot)} · coins that later reached ≥3x ${g.filter((i) => TR[i].best >= 3).length} · ≥5x ${g.filter((i) => TR[i].best >= 5).length}`); } } }
