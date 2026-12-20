// READ-ONLY RESEARCH (owner 20 Dec 01:33, "complete strategy review"): EXACT-CLOCK EXIT REPLAY.
// Every real trade is replayed second by second from its actual fill using only the trade prints recorded in path.jsonl
// (all swaps of 0.05 SOL+ from our fill to sale + 30 min, with slot/time/owner/side/SOL/price). A rule may sell EARLIER or LATER than the
// real sale. Decisions use only prints at or before the decision second; the simulated sale fills at the first print at least LAT seconds
// after the decision, at that print's price × (1 − haircut). If the rule would still hold when the recorded path ends, the trade is marked
// "beyond data" and valued at the last recorded print (counted and reported — never silently treated as a sale).
// Calibration: the same model applied to the REAL exit time is compared with the real wallet result (error median / p90 / p95).
// usage: node burst_xreplay.mjs <db> [since 20261216T1800 | all] [haircut %, default 2]
import { createReadStream, readFileSync } from "node:fs"; import { createInterface } from "node:readline";
const D = "/root/burst/data/", STAKE = 0.05, LAT = Number(process.argv[5] ?? 1.5), arg = process.argv[3] || "all", HC = Number(process.argv[4] ?? 2) / 100;
const since = arg === "all" ? 0 : Date.parse(arg.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)$/, "$1-$2-$3T$4:$5:00Z"));
const rdAll = (f) => { try { return readFileSync(D + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
const AM = new Map(); for (const x of rdAll("aftermath.jsonl")) AM.set(x.id, x); try { for (const x of JSON.parse(readFileSync(D + "aftermath-live.json", "utf8")).records || []) AM.set(x.id, x); } catch {}
const T = rdAll("trades.jsonl").filter((t) => !t.paper && (t.fillT || t.t) >= since && Number.isFinite(Number(t.pnl)) && Number(t.entry) > 0 && t.fillT).sort((a, b) => a.fillT - b.fillT);
const mints = new Set(T.map((t) => t.mint)), ours = new Set(T.flatMap((t) => [t.id, t.buySig, ...(t.sellSigs || []), ...(t.part?.sigs || [])].filter(Boolean)));
const P = new Map(); { const rl = createInterface({ input: createReadStream(D + "path.jsonl"), crlfDelay: Infinity }); for await (const l of rl) { const m = l.match(/"mint":"([^"]+)"/); if (!m || !mints.has(m[1])) continue; let r; try { r = JSON.parse(l); } catch { continue; } if (!(Number(r.price) > 0) || ours.has(r.sig)) continue; const k = r.mint; (P.get(k) || P.set(k, []).get(k)).push([Number(r.ev || r.t), Number(r.price), r.buy ? 1 : 0, Number(r.sol) || 0, r.owner || "", Number(r.slot) || 0, Number(r.idx) || 0, r.sig]); } }
let BAD = 0; const BADM = new Map(); for (const [k, a] of P) { a.sort((x, y) => x[5] - y[5] || x[6] - y[6] || x[0] - y[0]); for (let i = a.length - 1; i > 0; i--) if (a[i][7] === a[i - 1][7] && a[i][6] === a[i - 1][6]) a.splice(i, 1);
  // impossible prints: an ISOLATED print more than 3x away from the median of the 9 raw prints around it (4 before, 4 after) is dropped.
  // A real move persists, so the median moves with it; a lone spike does not. (A past-only filter latched below fast genuine pumps.)
  const ok = []; for (let j = 0; j < a.length; j++) { const w = a.slice(Math.max(0, j - 4), j + 5).map((q) => q[1]).sort((x, y) => x - y), m = w[w.length >> 1]; if (w.length >= 5 && (a[j][1] > 3 * m || a[j][1] < m / 3)) { BAD++; BADM.set(k, (BADM.get(k) || 0) + 1); continue; } ok.push(a[j]); } P.set(k, ok); }
const best = (t) => Math.max(Number(t.high) || 0, Number(AM.get(t.id || t.buySig)?.after?.confHigh) || 0) / Number(t.entry);
const ageB = (h) => h == null ? "?" : h < 2 ? "30m-2h" : h < 6 ? "2-6h" : h < 24 ? "6-24h" : h < 72 ? "1-3d" : h < 168 ? "3-7d" : h < 720 ? "7-30d" : h < 2160 ? "30-90d" : "90d+";
// ---------- per-trade prepared data ----------
const TR = T.map((t) => { const f = t.fillT, e = Number(t.entry), stake = Number(t.pct) ? Math.abs(Number(t.pnl) / (Number(t.pct) / 100)) : STAKE, rows = (P.get(t.mint) || []).filter((r) => r[0] >= f - 500 && r[0] <= (t.exitT || f) + 31 * 60e3); return { t, f, e, stake, rows, real: Number(t.pnl), best: best(t), ageH: t.created ? (f - t.created) / 3600e3 : null, exitT: t.exitT || f }; }).filter((x) => x.rows.length >= 2);
// fill price for a decision at second s (relative to fill): first print ≥ s+LAT; returns [ratio, relTimeSec] or null
const fillAt = (x, s) => { const tt = x.f + (s + LAT) * 1e3; for (const r of x.rows) if (r[0] >= tt) return [r[1] / x.e, (r[0] - x.f) / 1e3]; return null; };
const val = (ratio, frac = 1) => STAKE * frac * ratio * (1 - HC); // every replay at the standard 0.05 SOL; trades bought with another stake are rescaled
const realN = (x) => x.real * STAKE / (x.stake || STAKE);
// ---------- calibration: model at the real exit vs real wallet result ----------
let C = 0; { const errs = []; for (const x of TR) { const fa = fillAt(x, (x.exitT - x.f) / 1e3 - LAT); if (!fa) continue; errs.push(realN(x) - (val(fa[0]) - STAKE)); } errs.sort((a, b) => a - b); const q = (p) => errs[Math.min(errs.length - 1, Math.floor(p * errs.length))]; C = -q(0.5);
  console.log(`EXACT-CLOCK EXIT REPLAY · ${TR.length} real trades with recorded prints (of ${T.length}) since ${arg} · ${BAD} impossible prints dropped · stakes other than 0.05: ${TR.filter((x) => Math.abs(x.stake - STAKE) > 0.005).length} (rescaled to 0.05) · haircut ${(HC * 100).toFixed(0)}% · fill = first print ≥ ${LAT}s after the decision`);
  console.log(`CALIBRATION (model at the real exit time vs the real wallet result, ${errs.length} trades): median error ${q(0.5).toFixed(5)} SOL → fixed cost per trade set to ${C.toFixed(5)} · p10 ${q(0.1).toFixed(4)} · p90 ${q(0.9).toFixed(4)} · p95 ${q(0.95).toFixed(4)} · worst ${errs[0].toFixed(4)} / ${errs[errs.length - 1].toFixed(4)}`); }
// ---------- the rule engine ----------
// cfg: stop (fraction of entry, e.g. 0.6), trailAt (multiple), trail (fraction off high), part {at, frac}, wallet2 (live 10 wallets/10 SOL at 120 s),
// chk110 {at:120, grace:180 if net SOL>0}, vote {mode:'two'|'allneg', at:120}, sell3 (3 consecutive completed net-selling minutes), sol5 (net SOL < x at 300 s),
// dried {price:true|false} (from 120 s, rolling 180 s: <8 new buyers or <15 SOL of their buying), quiet (seconds without a print), share3 (min buying share in the 3rd minute after 2 selling minutes)
function run(x, c) {
  const R = x.rows, f = x.f; let hi = 1, armed = false, partDone = 0, i = 0, last = 1, lastT = 0; const seen = new Map(); const min = []; let decision = null, why = "";
  const endS = (R[R.length - 1][0] - f) / 1e3;
  for (let s = 0; s <= endS && !decision; s += 1) {
    const tt = f + s * 1e3;
    while (i < R.length && R[i][0] <= tt) { const r = R[i++]; if (r[0] < f) continue; last = r[1] / x.e; lastT = s; hi = Math.max(hi, last); const m = Math.floor((r[0] - f) / 60e3); min[m] = min[m] || { b: 0, s: 0, n: 0 }; min[m][r[2] ? "b" : "s"] += r[3]; min[m].n++;
      const o = seen.get(r[4]) || { first: r[2] ? "buy" : "sell", firstT: s, b: 0, s: 0 }; o[r[2] ? "b" : "s"] += r[3]; seen.set(r[4], o); }
    const sell = (w) => { decision = s; why = w; };
    if (c.stop && last <= c.stop) { sell("stop"); break; }
    if (c.trailAt && hi >= c.trailAt) armed = true;
    if (armed && last <= hi * (1 - c.trail)) { sell("trail"); break; }
    if (c.part && !partDone && last >= c.part.at) partDone = s || 0.001;
    const cum = (a, b) => { let B = 0, S = 0; for (const [, o] of seen) { if (o.firstT >= a && o.firstT < b) {} } for (let k = 0; k < min.length; k++) if (k * 60 >= a && k * 60 < b && min[k]) { B += min[k].b; S += min[k].s; } return B - S; };
    const netSince = () => { let B = 0, S = 0; for (const m of min) if (m) { B += m.b; S += m.s; } return B - S; };
    if (s === 120) {
      if (c.wallet2) { let n = 0, sol = 0; for (const [, o] of seen) if (o.b > 0) { n++; sol += o.b; } if (n < 10 || sol < 10) { sell("2-min wallets"); break; } }
      if (c.vote) { let H = 0; for (const [, o] of seen) { if (o.first === "buy" && o.b > o.s) H++; else if (o.first === "sell") H--; } const S = netSince(), Pp = last > 1; const pos = (H > 0) + (S > 0) + Pp; const neg = (H < 0) + (S < 0) + (last < 1);
        if (c.vote === "two" && pos < 2) { sell("2-min vote <2 positive"); break; } if (c.vote === "allneg" && neg === 3) { sell("2-min all negative"); break; } }
      if (c.chk110 && last < 1.10) { if (!(c.chk110.grace && netSince() > 0)) { sell("1.10x at 120 s"); break; } }
    }
    if (c.chk110?.grace && s === 180 && last < 1.10 && !armed) { sell("1.10x at 180 s"); break; }
    if (c.sell3 && s % 60 === 0 && s >= 180) { const k = s / 60 - 1; const a = min[k], b = min[k - 1], d = min[k - 2]; const neg = (m) => m && m.n > 0 && m.s > m.b * (1 + (c.sell3.ex || 0)); if (neg(a) && neg(b) && neg(d)) { sell("3 selling minutes"); break; } }
    if (c.share3 && s % 60 === 0 && s >= 180) { const k = s / 60 - 1; const a = min[k], b = min[k - 1], d = min[k - 2]; const neg = (m) => m && m.n > 0 && m.s > m.b; if (neg(b) && neg(d) && a && a.n > 0 && a.b / (a.b + a.s) < c.share3) { sell("2 selling minutes + weak 3rd"); break; } }
    if (c.sol5 != null && s === 300 && netSince() < c.sol5) { sell(`net SOL < ${c.sol5} at 5 min`); break; }
    if (c.dried && s >= 120 && s % 5 === 0) { let n = 0, sol = 0; for (const [, o] of seen) if (o.first === "buy" && o.firstT > s - 180) { n++; sol += o.b; } const alive = n >= 8 && sol >= 15; if (!alive && (!c.dried.price || last < 1 || last <= hi * 0.8)) { sell("dried up"); break; } }
    if (c.quiet && s - lastT >= c.quiet && s > c.quiet) { sell("quiet"); break; }
    if (c.maxHold && s >= c.maxHold) { sell("time"); break; }
  }
  let ratio, beyond = false, fillS;
  if (decision == null) { beyond = true; ratio = R[R.length - 1][1] / x.e; fillS = endS; }
  else { const fa = fillAt(x, decision); if (fa) { ratio = fa[0]; fillS = fa[1]; } else { beyond = true; ratio = R[R.length - 1][1] / x.e; fillS = endS; } }
  let pnl; if (c.part && partDone) { const fp = fillAt(x, partDone); const pr = fp && fp[1] <= fillS ? fp[0] : ratio; pnl = val(pr, c.part.frac) + val(ratio, 1 - c.part.frac) - STAKE - C - 0.0005; } else pnl = val(ratio) - STAKE - C;
  return { pnl, why: decision == null ? "beyond data" : why, beyond, fillS, ratio };
}
// ---------- variants ----------
const CUR = { stop: 0.35, wallet2: true, dried: { price: true }, quiet: 180 };            // shared live exits (65% stop; 80% small-entry stop ignored here)
const V = {
  "MODEL of real exits": null,
  "LIVE A (1.10x@120, trail 35% from 3x)": { ...CUR, chk110: {}, trailAt: 3, trail: 0.35 },
  "LIVE B (trail 35% from 2x)": { ...CUR, trailAt: 2, trail: 0.35 },
  "LIVE C (25% at 2x, trail 35% from 3x)": { ...CUR, part: { at: 2, frac: 0.25 }, trailAt: 3, trail: 0.35 },
  "LIVE B, dried-up WITHOUT price condition": { ...CUR, dried: { price: false }, trailAt: 2, trail: 0.35 },
  "GPT A (two-of-three, 1.10x grace 180, 40% stop, 3 sell-min, +6@5m, trail 3x)": { stop: 0.6, wallet2: true, quiet: 180, vote: "two", chk110: { grace: true }, sell3: {}, sol5: 6, trailAt: 3, trail: 0.35 },
  "GPT A without +6": { stop: 0.6, wallet2: true, quiet: 180, vote: "two", chk110: { grace: true }, sell3: {}, trailAt: 3, trail: 0.35 },
  "GPT B (all-neg vote, 40% stop, 3 sell-min, +6@5m, trail 2x)": { stop: 0.6, wallet2: true, quiet: 180, vote: "allneg", sell3: {}, sol5: 6, trailAt: 2, trail: 0.35 },
  "GPT B without +6": { stop: 0.6, wallet2: true, quiet: 180, vote: "allneg", sell3: {}, trailAt: 2, trail: 0.35 },
  "GPT C (as B, 25% at 2x, trail 3x)": { stop: 0.6, wallet2: true, quiet: 180, vote: "allneg", sell3: {}, sol5: 6, part: { at: 2, frac: 0.25 }, trailAt: 3, trail: 0.35 },
  "GPT C without +6": { stop: 0.6, wallet2: true, quiet: 180, vote: "allneg", sell3: {}, part: { at: 2, frac: 0.25 }, trailAt: 3, trail: 0.35 },
  "GPT B + 55% third-minute share": { stop: 0.6, wallet2: true, quiet: 180, vote: "allneg", share3: 0.55, trailAt: 2, trail: 0.35 },
  "B: only 3 sell-min + 40% stop + trail 2x (no vote, no +6, no wallet check)": { stop: 0.6, quiet: 180, sell3: {}, trailAt: 2, trail: 0.35 },
  "SIMPLE: sell at 120 s always": { maxHold: 120 },
  "SIMPLE: 40% stop + trail 35% from 2x only": { stop: 0.6, trailAt: 2, trail: 0.35 },
  "SIMPLE: 50% stop + trail 50% from 2x only": { stop: 0.5, trailAt: 2, trail: 0.5 },
};
const res = {}; for (const [k, c] of Object.entries(V)) res[k] = TR.map((x) => { if (!c) { const fa = fillAt(x, (x.exitT - x.f) / 1e3 - LAT); return { pnl: fa ? val(fa[0]) - STAKE - C : realN(x), why: "real exit", beyond: !fa }; } return run(x, c); });
const f4 = (v) => (v >= 0 ? "+" : "") + v.toFixed(4), sum = (a) => a.reduce((s, v) => s + v, 0);
const byMint = (idx) => { const m = new Map(); idx.forEach((i) => m.set(TR[i].t.mint, (m.get(TR[i].t.mint) || 0) + 0)); return m; };
function stats(k, idx = TR.map((_, i) => i)) { const r = res[k], p = idx.map((i) => r[i].pnl), tot = sum(p), won = p.filter((v) => v > 0).length, gw = sum(p.filter((v) => v > 0)), gl = -sum(p.filter((v) => v < 0));
  const mm = new Map(); idx.forEach((i) => mm.set(TR[i].t.mint, (mm.get(TR[i].t.mint) || 0) + r[i].pnl)); const ms = [...mm.values()].sort((a, b) => b - a), wo = (n) => tot - sum(ms.slice(0, n));
  let run = 0, peak = 0, dd = 0; for (const i of idx.slice().sort((a, b) => TR[a].f - TR[b].f)) { run += r[i].pnl; peak = Math.max(peak, run); dd = Math.max(dd, peak - run); }
  const held = (m) => idx.filter((i) => TR[i].best >= m && r[i].ratio >= m).length; return { n: idx.length, tot, won, pf: gl ? gw / gl : Infinity, wo1: wo(1), wo3: wo(3), wo5: wo(5), dd, worst: Math.min(...p), beyond: idx.filter((i) => r[i].beyond).length, c2: held(2), c3: held(3), c5: held(5) }; }
const line = (k, s) => console.log(`  ${k.slice(0, 74).padEnd(74)} n ${String(s.n).padStart(3)} · net ${f4(s.tot)} · won ${String(s.won).padStart(3)} · PF ${s.pf.toFixed(2)} · w/o best 1/3/5 mints ${f4(s.wo1)} ${f4(s.wo3)} ${f4(s.wo5)} · max DD ${s.dd.toFixed(3)} · worst ${f4(s.worst)} · sold ≥2x/3x/5x ${s.c2}/${s.c3}/${s.c5} · beyond data ${s.beyond}`);
console.log(`real wallet result of these ${TR.length} trades: ${f4(sum(TR.map((x) => x.real)))} (rescaled to 0.05 SOL each: ${f4(sum(TR.map(realN)))}) · coins that reached ≥2x/3x/5x at any time: ${TR.filter((x) => x.best >= 2).length}/${TR.filter((x) => x.best >= 3).length}/${TR.filter((x) => x.best >= 5).length}`);
console.log("\n=== ALL TRADES (same purchases, each line a separate strategy — never add lines together) ===");
for (const k of Object.keys(V)) line(k, stats(k));
const halves = [TR.map((_, i) => i).filter((i) => TR[i].f < TR[Math.floor(TR.length / 2)].f), TR.map((_, i) => i).filter((i) => TR[i].f >= TR[Math.floor(TR.length / 2)].f)];
console.log(`\n=== CHRONOLOGICAL HALVES (split at ${new Date(TR[Math.floor(TR.length / 2)].f).toISOString().slice(0, 16)} UTC) ===`);
for (const k of Object.keys(V)) console.log(`  ${k.slice(0, 74).padEnd(74)} first half ${f4(stats(k, halves[0]).tot)} · second half ${f4(stats(k, halves[1]).tot)}`);
console.log("\n=== BY COIN AGE (net SOL; each column a separate strategy) ===");
const keys = ["MODEL of real exits", "LIVE A (1.10x@120, trail 35% from 3x)", "LIVE B (trail 35% from 2x)", "GPT A (two-of-three, 1.10x grace 180, 40% stop, 3 sell-min, +6@5m, trail 3x)", "GPT B (all-neg vote, 40% stop, 3 sell-min, +6@5m, trail 2x)", "GPT B without +6", "GPT C (as B, 25% at 2x, trail 3x)", "SIMPLE: sell at 120 s always"];
console.log("  age        n  " + ["real", "liveA", "liveB", "gptA", "gptB", "gptB-6", "gptC", "sell120"].map((s) => s.padStart(9)).join(""));
for (const b of ["30m-2h", "2-6h", "6-24h", "1-3d", "3-7d", "7-30d", "30-90d", "90d+", "?"]) { const idx = TR.map((_, i) => i).filter((i) => ageB(TR[i].ageH) === b); if (!idx.length) continue; console.log(`  ${b.padEnd(8)} ${String(idx.length).padStart(4)} ` + keys.map((k) => f4(stats(k, idx).tot).padStart(9)).join("")); }
for (const [lab, fn] of [["young <24h", (h) => h != null && h < 24], ["old ≥24h", (h) => h != null && h >= 24], ["<7d", (h) => h != null && h < 168], ["≥7d", (h) => h != null && h >= 168]]) { const idx = TR.map((_, i) => i).filter((i) => fn(TR[i].ageH)); console.log(`  ${lab.padEnd(10)} ${String(idx.length).padStart(4)}` + keys.map((k) => f4(stats(k, idx).tot).padStart(9)).join("")); }
console.log("\n=== WHY THE MAIN CANDIDATES SELL (count · net SOL) ===");
for (const k of ["GPT A (two-of-three, 1.10x grace 180, 40% stop, 3 sell-min, +6@5m, trail 3x)", "GPT B (all-neg vote, 40% stop, 3 sell-min, +6@5m, trail 2x)", "GPT B without +6", "LIVE B (trail 35% from 2x)"]) { const m = new Map(); res[k].forEach((r) => { const o = m.get(r.why) || [0, 0]; o[0]++; o[1] += r.pnl; m.set(r.why, o); }); console.log(`  ${k.slice(0, 40)}: ` + [...m].sort((a, b) => b[1][0] - a[1][0]).map(([w, [n, p]]) => `${w} ${n} (${f4(p)})`).join(" · ")); }
console.log("\n=== PAIRED: GPT B with vs without +6 SOL — trades that differ ===");
{ const a = res["GPT B (all-neg vote, 40% stop, 3 sell-min, +6@5m, trail 2x)"], b = res["GPT B without +6"]; const d = TR.map((x, i) => ({ s: x.t.sym || x.t.mint.slice(0, 6), d: b[i].pnl - a[i].pnl, best: x.best })).filter((v) => Math.abs(v.d) > 1e-6).sort((p, q) => q.d - p.d); const tot = sum(d.map((v) => v.d));
  console.log(`  ${d.length} trades differ · removing +6 changes total by ${f4(tot)} · better ${d.filter((v) => v.d > 0).length} · worse ${d.filter((v) => v.d < 0).length} · without the 3 biggest gains ${f4(tot - sum(d.slice(0, 3).map((v) => v.d)))}`);
  console.log("  biggest: " + d.slice(0, 6).map((v) => `${v.s} ${f4(v.d)} (coin best ${v.best.toFixed(1)}x)`).join(" · ") + " · worst: " + d.slice(-4).map((v) => `${v.s} ${f4(v.d)}`).join(" · ")); }
console.log("\nNOTES: prints are swaps of 0.05 SOL+ only; holder growth here is a PROXY (first action since our fill: buy = arrival, sell = existing holder) — the Helius phase replaces it with owner balances. 'beyond data' = still held when the recorded path ends (sale + 30 min), valued at the last print. The 80% small-entry stop of the live code is not modelled (65% used).");

console.log("\n=== DROPPED 'IMPOSSIBLE' PRINTS — top coins ===");
console.log("  " + [...BADM].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([m, n]) => `${(T.find((t) => t.mint === m) || {}).sym || m.slice(0, 6)} ${n} of ${n + (P.get(m) || []).length}`).join(" · "));
console.log("\n=== SALE SPEED (decision → sale landed, sellMs in trades.jsonl) ===");
{ const ms = TR.map((x) => Number(x.t.sellMs)).filter(Number.isFinite).sort((a, b) => a - b), q = (p) => ms[Math.min(ms.length - 1, Math.floor(p * ms.length))];
  console.log(`  ${ms.length} trades with sellMs · median ${q(0.5)} ms · p90 ${q(0.9)} · p95 ${q(0.95)} · p99 ${q(0.99)} · over 1.5 s: ${ms.filter((v) => v > 1500).length} · over 60 s: ${ms.filter((v) => v > 60000).length} · no sellMs: ${TR.length - ms.length}`);
  const slow = TR.map((x, i) => [x, i]).filter(([x]) => Number(x.t.sellMs) > 1500).sort((a, b) => b[0].t.sellMs - a[0].t.sellMs);
  const ks = ["LIVE A (1.10x@120, trail 35% from 3x)", "LIVE B (trail 35% from 2x)", "GPT A (two-of-three, 1.10x grace 180, 40% stop, 3 sell-min, +6@5m, trail 3x)", "GPT B (all-neg vote, 40% stop, 3 sell-min, +6@5m, trail 2x)", "GPT B without +6", "GPT C (as B, 25% at 2x, trail 3x)"];
  console.log("  DELAYED SALES (> 1.5 s): coin · delay · why · real · model at the DECISION (what a working seller gets) · model at the real sale · replays: liveA liveB gptA gptB gptB-6 gptC");
  for (const [x, i] of slow) { const decS = (x.exitT - x.f - x.t.sellMs) / 1e3, d = fillAt(x, decS), a = fillAt(x, (x.exitT - x.f) / 1e3 - LAT);
    console.log(`  ${(x.t.sym || x.t.mint.slice(0, 6)).padEnd(12)} ${(x.t.sellMs / 1e3).toFixed(0).padStart(6)} s · ${String(x.t.why || "?").slice(0, 34).padEnd(34)} · real ${f4(realN(x))} · at decision ${d ? f4(val(d[0]) - STAKE - C) : "  n/a  "} · at sale ${a ? f4(val(a[0]) - STAKE - C) : "  n/a  "} · ` + ks.map((k) => f4(res[k][i].pnl)).join(" ")); }
  const fast = TR.map((_, i) => i).filter((i) => !(Number(TR[i].t.sellMs) > 1500));
  console.log(`  ALL STRATEGIES WITHOUT THE ${slow.length} DELAYED TRADES (${fast.length} trades):`); for (const k of Object.keys(V)) console.log(`    ${k.slice(0, 74).padEnd(74)} ${f4(stats(k, fast).tot)} (with them ${f4(stats(k).tot)})`); }

// ChatGPT's exact 191 first purchases (kq1214v rows 8–200 without 197 and 199): mint6:signal.recv
var SET191 = "DWURJP:1797132730981 qXzvG2:1797138654828 GfU6Mj:1797139272178 GPzpoX:1797144969444 6mS2Dx:1797146692068 Da6BZF:1797146999784 28XczU:1797150312186 3G2vUk:1797151835810 S5v3Yn:1797153088186 79sQTK:1797154438289 AAFoA9:1797157853048 5By9EQ:1797159710700 6rSz9p:1797162011895 Fm7akP:1797164509367 561RrL:1797167015207 yvFuZg:1797168235322 DL5ArT:1797168511161 8WbV9j:1797170513148 FRHQhQ:1797173069617 BUvnNH:1797173739556 GiQrpR:1797174772093 DYxN4r:1797175065269 ymgGfu:1797177139953 Hmonn6:1797179695319 7VuwcS:1797181558041 8g7Bgs:1797181780779 ZnBcgw:1797181971631 7MFoHg:1797182583716 3yEaii:1797182608890 7T9p9V:1797183102372 FYkXYn:1797183179875 29D5jp:1797183380638 icufpy:1797183562442 CAGWr7:1797185304263 jE95Be:1797185572335 KnJQ51:1797185690958 AyUXzW:1797186746162 HoLJ3L:1797187821320 7vowJK:1797187898808 Dtf1Lu:1797192772724 Gbu7JA:1797197311547 4TyZGq:1797197652960 BvYKxP:1797197791254 8eQHAw:1797198438077 5yC9BM:1797198718237 9qZm53:1797199048027 BX2iYF:1797199626007 6SjiDj:1797199838107 yxHs5W:1797199879818 7fVpTd:1797201240704 GHwx87:1797201478851 ERNjro:1797201672242 AJR3xw:1797202030088 FqrCmA:1797202751554 Cka3CK:1797203114338 AUnXbQ:1797203874981 J4ZkcG:1797205036646 3jsLD5:1797205692600 uHMWNF:1797206074520 56TqEL:1797206577496 CBLx6C:1797206824863 3CJvRh:1797215035286 5XWYPE:1797215452782 BHnjTE:1797216270974 9r5Qhx:1797217092263 HRfv4u:1797217136483 6d9fD5:1797218725329 CLk7P9:1797218791806 3BH45o:1797219688373 4nTtT2:1797219748469 2q7Wap:1797220056638 7ecdqR:1797220264836 HPitGr:1797220652756 56hPj9:1797220724043 7qiaDN:1797220987100 7pkgiJ:1797220989613 f6nHoa:1797221122863 6mXN3Y:1797221270849 Lr1wCc:1797221351906 9vv3fT:1797221393119 4FAFen:1797222052750 4FTaWX:1797222678079 ANvsL4:1797222789084 6xk5fd:1797242546677 AH2pdH:1797243738926 HxKZ81:1797245010607 9Cdran:1797245129414 GuLh7X:1797245155837 7nNyXs:1797246247172 eEeceM:1797246466243 3Fob3y:1797246710502 EJT9es:1797248441488 BEgp77:1797249000314 BGUh8U:1797249224911 7jHGjf:1797249278968 Emmjee:1797250453249 5dAtf9:1797251212716 7xTMhn:1797252567867 GAuLs9:1797253522157 EnPH4e:1797254771996 5taXap:1797258228770 4btUt5:1797258289907 Cocrz7:1797258569154 HK3m2X:1797260606381 E25hS1:1797261216726 5w3wVd:1797261911464 FCdzPc:1797262285554 Evk3fB:1797262293276 A8ER2G:1797263146428 HsprHx:1797263279488 5U9Sif:1797264681973 6ufeVa:1797264748526 B5tQHd:1797265211069 AnAL9Q:1797265242896 ERvTps:1797266168297 2NzdRD:1797266748882 4XEtVr:1797267219421 4it4au:1797267635564 EKwF2H:1797269460831 FXnbVF:1797270543548 3Yq3uc:1797271034514 6PYSoy:1797272382982 9LDNTS:1797272916295 CPJEYr:1797273792584 r86FxN:1797275939689 7K52aY:1797276061305 3AxEZd:1797277389584 4nnAw6:1797277475188 FYtP5A:1797278077728 E8a3aP:1797278436283 3fKoNr:1797278812474 XkeTXo:1797280148859 7BkrR6:1797280799987 F9b1Wd:1797281230823 GvV7sF:1797281572549 FK7bc3:1797283257891 2yZPhL:1797283381667 9iGA5s:1797283385187 6BJPH8:1797283543151 MsGDyb:1797284307329 Qs37PW:1797287004614 GwyWFs:1797287891193 E4TqsL:1797287900746 Drmtou:1797287990707 52a6B3:1797287996673 ZEZr9G:1797288794153 HN8R9G:1797289082648 EMuNS9:1797289351654 wK197t:1797290087896 7MvjjJ:1797290288903 G2V4rJ:1797290385733 oQZM44:1797290874877 9ZYCjn:1797291123885 G58usa:1797291147578 39gH2h:1797292443857 7QjXUq:1797295164884 B8bkqf:1797296343706 829Aa7:1797297361320 HkLmW2:1797297507611 5o84Ya:1797298851492 FhREW7:1797298863124 AtKm7Q:1797300499477 7uqxWN:1797300851070 75H5mk:1797302123190 81imkN:1797303688603 GB2ege:1797305470674 EfzckH:1797307273698 5hTzgd:1797307395612 9yZ5Ru:1797308675802 Arm4NZ:1797310981508 r8RGDh:1797336146641 E1UNeb:1797337862251 4U1MyA:1797337868331 2MQKK2:1797338786807 GV9Yzo:1797339976073 7ABVJv:1797340392702 7ir6dq:1797340471897 F5tfzt:1797344193343 Fz5558:1797344946929 CHaHb1:1797345924152 EpFTb2:1797346017890 5Kjxg6:1797346444002 C6m1Az:1797346482453 3zR3LE:1797347045078 CF1Rn1:1797347310861 9rkfea:1797347479375 Hh3oTa:1797349133528 B3WDZn:1797349361653 4nudep:1797350386465 8bxnS2:1797351035648 tBCWSK:1797352037456";
