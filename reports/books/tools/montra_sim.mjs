// READ-ONLY: re-run entry and exit rules over the saved trade tracks (/root/montra-data/tracks/<token>.csv) of every coin that was
// eligible for the paper cards. Same pricing as the live cards: fill 1 s after the signal at the pool state of that moment, coin's own fee
// each way, 1 HYPE a buy. EXPLORATORY: many rules on few coins — a good line here is a lead to test forward, not a result.
// usage: node montra_sim.mjs DB [dir]
import { readFileSync, existsSync } from "node:fs";
const D = process.argv[3] && process.argv[3] !== "x" ? process.argv[3] : "/root/montra-data", DELAY = 1, s = JSON.parse(readFileSync(`${D}/state.json`, "utf8"));
const buyTok = (h, mcH, L, fee) => { const sp = Math.sqrt(1e9 / mcH), dx = h * (1 - fee); if (!(L > 0)) return dx * sp * sp; return L * (sp - (L * sp) / (L + dx * sp)); };
const sellHype = (tok, mcH, L, fee) => { const sp = Math.sqrt(1e9 / mcH), dy = tok * (1 - fee); if (!(L > 0)) return dy / (sp * sp); return L * (1 / sp - 1 / (sp + dy / L)); };
const base = (s.pos || []).filter((p) => p.card === "BUY20" && p.exit === "TRAIL40"), coins = [];
for (const b of base) { const fp = `${D}/tracks/${b.token}.csv`; if (!existsSync(fp)) continue; const r = s.coins[b.token] || {}; let liq = 0; const seen = new Set(), ev = [];
  for (const ln of readFileSync(fp, "utf8").split("\n")) { if (!ln) continue; const [bl, li, t, mc, a0, lq] = ln.split(","); const k = bl + "." + li; if (seen.has(k) || !(Number(mc) > 0)) continue; seen.add(k); ev.push([Number(bl), Number(li), Number(t), Number(mc), Number(a0), Number(lq) || 0]); }
  ev.sort((x, y) => x[0] - y[0] || x[1] - y[1]); for (const e of ev) { if (e[5] > 0) liq = e[5]; else e[5] = liq; }
  const t20 = r.cross?.[20000] ?? b.tDec, hype = b.hypeUsd || s.stats.hype; coins.push({ sym: b.sym, token: b.token, ev, t20, t50: r.cross?.[50000], hype, fee: b.fee || 0.03, rug: r.rugT, n: ev.length, last: ev.at(-1)?.[2] }); }
// index of the last event at or before time t (state as of t); -1 if none
const at = (c, t) => { let lo = 0, hi = c.ev.length - 1, a = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (c.ev[m][2] <= t) { a = m; lo = m + 1; } else hi = m - 1; } return a; };
// low from the crossing trade itself (track times are rounded to 0.1 s, so the crossing is found by price: first trade at/after t0 that is at the level)
// up to, not including, the decision moment — the same span the live engine uses.
const lowBetween = (c, t0, t1, lvl = 20000) => { let lo = Infinity, on = false; for (const e of c.ev) { if (!on && e[2] >= t0 - 0.06 && e[3] * c.hype >= lvl * 0.995) on = true; if (on && e[2] <= t1 - 0.05 && e[3] < lo) lo = e[3]; } return lo; };
// ---- entries: return decision time or null ----
const ENT = { "IMM20": (c) => c.t20 };
for (const N of [3, 5, 8, 10, 12, 15, 20, 30]) ENT[`HOLD20-${N}`] = (c) => (c.last >= c.t20 + N * 60 && lowBetween(c, c.t20, c.t20 + N * 60) * c.hype >= 16000 ? c.t20 + N * 60 : null);
for (const N of [10, 15]) ENT[`HOLD20-${N}@90`] = (c) => (c.last >= c.t20 + N * 60 && lowBetween(c, c.t20, c.t20 + N * 60) * c.hype >= 18000 ? c.t20 + N * 60 : null);
for (const N of [10]) ENT[`HOLD20-${N}@60`] = (c) => (c.last >= c.t20 + N * 60 && lowBetween(c, c.t20, c.t20 + N * 60) * c.hype >= 12000 ? c.t20 + N * 60 : null);
for (const N of [5, 10, 15]) ENT[`END20-${N}`] = (c) => { const i = at(c, c.t20 + N * 60); return c.last >= c.t20 + N * 60 && i >= 0 && c.ev[i][3] * c.hype >= 20000 ? c.t20 + N * 60 : null; }; // only the price at the end counts
for (const N of [5, 10]) ENT[`UP20-${N}`] = (c) => { const i = at(c, c.t20 + N * 60); return c.last >= c.t20 + N * 60 && i >= 0 && c.ev[i][3] * c.hype >= 26000 && lowBetween(c, c.t20, c.t20 + N * 60) * c.hype >= 16000 ? c.t20 + N * 60 : null; }; // held AND 30% above $20K at the end
for (const N of [3, 5, 10]) ENT[`HOLD50-${N}`] = (c) => (c.t50 != null && c.last >= c.t50 + N * 60 && lowBetween(c, c.t50, c.t50 + N * 60, 50000) * c.hype >= 40000 ? c.t50 + N * 60 : null);
ENT["IMM50"] = (c) => c.t50 ?? null;
ENT["NEWHIGH-10"] = (c) => { const t0 = c.t20 + 600; let hi = 0; for (const e of c.ev) { if (e[2] <= t0) { if (e[3] > hi) hi = e[3]; } else if (e[3] > hi * 1.0 && lowBetween(c, c.t20, t0) * c.hype >= 16000) return e[2]; } return null; }; // held 10 min, then first new all-time high
// ---- exits: simulate from entry index; return { out, t, why } ----
function run(c0, tDec, X, fee) { const c = fee != null ? { ...c0, fee } : c0; const i0 = at(c, tDec + DELAY); if (i0 < 0) return null; const e0 = c.ev[i0], tok = buyTok(1, e0[3], e0[5], c.fee), tIn = tDec + DELAY; var mcIn = e0[3]; let peak = e0[3], left = 1, got = 0, armed = !X.arm, half = false;
  var mcOut = 0; const sellAt = (t, frac) => { const j = at(c, t + DELAY), e = c.ev[Math.max(j, i0)]; const h = sellHype(tok * left * frac, e[3], e[5], c.fee); got += h; left *= 1 - frac; mcOut = e[3]; return e; };
  for (let i = i0 + 1; i < c.ev.length; i++) { const e = c.ev[i], t = e[2], mc = e[3];
    if (X.maxS && t > tIn + X.maxS) { sellAt(tIn + X.maxS - DELAY, 1); return { out: got, t: tIn + X.maxS, why: "time", mcIn, peak, mcOut }; }
    if (mc > peak) peak = mc; const v = sellHype(tok, mc, e[5], c.fee);
    if (X.half && !half && v >= X.half) { sellAt(t, 0.5); half = true; }
    if (X.tp && v >= X.tp) { sellAt(t, 1); return { out: got, t, why: "target", mcIn, peak, mcOut }; }
    if (X.arm && !armed && v >= X.arm) armed = true;
    if (X.sl && v <= 1 - X.sl) { sellAt(t, 1); return { out: got, t, why: "stop", mcIn, peak, mcOut }; }
    if (X.trail && armed && mc <= peak * (1 - X.trail)) { sellAt(t, 1); return { out: got, t, why: "trail", mcIn, peak, mcOut }; } }
  const e = c.ev.at(-1); got += sellHype(tok * left, e[3], e[5], c.fee); return { out: got, t: e[2], why: "end of data", mcIn, peak, mcOut }; }
const EX = { "trail40": { trail: 0.4 }, "trail50": { trail: 0.5 }, "trail60": { trail: 0.6 }, "trail70": { trail: 0.7 }, "trail40 after +50%": { trail: 0.4, arm: 1.5 }, "trail50 after +50%": { trail: 0.5, arm: 1.5 }, "trail50 after +100%": { trail: 0.5, arm: 2 }, "trail60 after +100%": { trail: 0.6, arm: 2 },
  "sl25 then trail40 after +50%": { sl: 0.25, trail: 0.4, arm: 1.5 }, "sl50 then trail50 after +100%": { sl: 0.5, trail: 0.5, arm: 2 },
  "target +30%": { tp: 1.3 }, "target +50%": { tp: 1.5 }, "target +100%": { tp: 2 }, "target +200%": { tp: 3 }, "target +400%": { tp: 5 }, "target +50% sl25": { tp: 1.5, sl: 0.25 }, "target +50% sl50": { tp: 1.5, sl: 0.5 }, "target +100% sl50": { tp: 2, sl: 0.5 }, "target +100% sl25": { tp: 2, sl: 0.25 },
  "half at +100%, rest trail50": { half: 2, trail: 0.5 }, "half at +50%, rest trail50": { half: 1.5, trail: 0.5 }, "half at +50%, rest trail60 sl50": { half: 1.5, trail: 0.6, sl: 0.5 }, "half at +100%, rest target +400%": { half: 2, tp: 5 },
  "sell after 10 min": { maxS: 600 }, "sell after 30 min": { maxS: 1800 }, "sell after 60 min": { maxS: 3600 }, "sell after 3 h": { maxS: 10800 }, "hold to end": {} };
// ---- re-buy mode (argument 4 = rebuy): the owner's idea — after a stop, buy back; and "survivors" — coins still alive an hour or more after $20K ----
if (process.argv[4] === "rebuy") { const pct = (x) => (x >= 0 ? "+" : "") + (x * 100).toFixed(0) + "%", line = (name, rs) => { const pn = rs.map((x) => x.v).sort((a, b) => a - b), n = pn.length; if (!n) return console.log(`  ${name.padEnd(46)} no buys`); const net = pn.reduce((a, b) => a + b, 0);
    console.log(`  ${name.padEnd(46)} coins ${String(n).padStart(2)}  buys ${String(rs.reduce((a, x) => a + x.k, 0)).padStart(3)}  net ${net.toFixed(2).padStart(6)}  per coin ${pct(net / n).padStart(5)}  in profit ${String(pn.filter((x) => x > 0).length).padStart(2)}  best ${pn[n - 1].toFixed(2)}  worst ${pn[0].toFixed(2)}  | ${rs.filter((x) => Math.abs(x.v) >= 0.5).map((x) => x.sym + " " + pct(x.v)).join(" ")}`); };
  // chain: first buy at tDec with exit X; after each stop, buy again when `when` says so (at most `max` re-buys); result = total over all buys of that coin
  const chain = (c, tDec, X, when, max) => { let r = run(c, tDec, X); if (!r) return null; let v = r.out - 1, k = 1, hi = r.peak, first = r.mcIn;
    while (k <= max && (r.why === "trail" || r.why === "stop")) { let tT = null; for (const e of c.ev) if (e[2] > r.t + DELAY && when(e[3], hi, first, r)) { tT = e[2]; break; } if (tT == null) break; r = run(c, tT, X); if (!r) break; v += r.out - 1; k++; if (r.peak > hi) hi = r.peak; } return { sym: c.sym, v, k }; };
  const WHEN = { "no re-buy": null, "re-buy at a new high": (mc, hi) => mc > hi, "re-buy when back above the first buy price": (mc, hi, first) => mc > first, "re-buy when 30% above the sale price": (mc, hi, first, r) => mc > (r.mcOut || 0) * 1.3 };
  for (const [en, X, xn] of [["HOLD20-10", { trail: 0.4, maxS: 86400 }, "40% trail"], ["HOLD20-10", { sl: 0.25, tp: 1.5, maxS: 1800 }, "quick +50/−25/30min"], ["HOLD20-10", { trail: 0.4, arm: 1.5, sl: 0.5, maxS: 21600 }, "−50% stop, 40% trail after +50%"], ["IMM20", { trail: 0.4, maxS: 86400 }, "40% trail"]]) { console.log(`\n== first buy ${en}, exit ${xn}`);
    for (const [wn, wf] of Object.entries(WHEN)) { const rs = []; for (const c of coins) { const t = ENT[en](c); if (t == null) continue; const r = wf ? chain(c, t, X, wf, 3) : chain(c, t, X, () => false, 0); if (r) rs.push(r); } line(wn + (wf ? " (max 3)" : ""), rs); } }
  console.log("\n== survivors: first buy N minutes after $20K if the coin is still at or above the floor then (no hold condition in between)");
  for (const N of [30, 60, 90, 120, 180, 240]) for (const fl of [16000, 20000, 30000]) { const ins = coins.map((c) => { const i = at(c, c.t20 + N * 60); return { c, t: c.last >= c.t20 + N * 60 + 60 && i >= 0 && c.ev[i][3] * c.hype >= fl ? c.t20 + N * 60 : null }; }).filter((x) => x.t != null); if (!ins.length) continue;
    for (const [xn, X] of [["sell at +50%, stop −50%, 6 h", { tp: 1.5, sl: 0.5, maxS: 21600 }], ["sell at +100%, stop −50%, 6 h", { tp: 2, sl: 0.5, maxS: 21600 }], ["40% trail, 24 h", { trail: 0.4, maxS: 86400 }]]) line(`${N} min, ≥$${fl / 1000}K · ${xn}`, ins.map((x) => { const r = run(x.c, x.t, X); return r ? { sym: x.c.sym, v: r.out - 1, k: 1 } : null; }).filter(Boolean)); }
  process.exit(0); }
// ---- reconcile mode: every LIVE paper position against the same rule replayed from the track (argument 4 = rec) ----
if (process.argv[4] === "rec") { const LIVE_E = { "BUY20": "IMM20", "HOLD20-5": "HOLD20-5", "HOLD20-10": "HOLD20-10", "HOLD20-20": "HOLD20-20", "HOLD50-5": "HOLD50-5" }, LIVE_X = { TRAIL40: { trail: 0.4, maxS: 86400 }, QUICK: { tp: 1.5, sl: 0.25, maxS: 1800 } }, why = { "trailing stop": "trail", target: "target", stop: "stop", "time limit": "time" };
  const byTok = Object.fromEntries(coins.map((c) => [c.token, c])); let n = 0, okIn = 0, okOut = 0, okWhy = 0; const bad = [], tot = {};
  for (const p of s.pos) { const c = byTok[p.token]; if (!c || p.state !== "closed") continue; n++; const tS = ENT[LIVE_E[p.card]](c), k = p.card + "." + p.exit, T = (tot[k] ||= { live: 0, sim: 0, n: 0 });
    if (tS == null) { bad.push(`${p.sym} ${k}: live bought, replay did not (live decision ${new Date(p.tDec * 1000).toISOString().slice(11, 19)})`); continue; }
    const r = run(c, tS, LIVE_X[p.exit], p.fee), dIn = r.mcIn / p.mcInH - 1, dOut = r.out - p.outH; T.live += p.outH - 1; T.sim += r.out - 1; T.n++;
    if (Math.abs(dIn) < 0.005) okIn++; if (Math.abs(dOut) < 0.02) okOut++; if (why[p.reason] === r.why) okWhy++;
    if (Math.abs(dIn) >= 0.005 || Math.abs(dOut) >= 0.02 || why[p.reason] !== r.why) bad.push(`${p.sym} ${k}: decision Δ${(tS - p.tDec).toFixed(1)}s · buy mc live ${p.mcInH.toFixed(1)} replay ${r.mcIn.toFixed(1)} · out live ${p.outH.toFixed(3)} (${p.reason}) replay ${r.out.toFixed(3)} (${r.why}) · sold live ${new Date(p.tOut * 1000).toISOString().slice(11, 19)} replay ${new Date(r.t * 1000).toISOString().slice(11, 19)}`); }
  for (const [cd, en] of Object.entries(LIVE_E)) for (const c of coins) { const tS = ENT[en](c); if (tS != null && !s.pos.some((p) => p.token === c.token && p.card === cd)) bad.push(`${c.sym} ${cd}: replay would buy (decision ${new Date(tS * 1000).toISOString().slice(11, 19)}), live did not — live verdict: ${JSON.stringify((s.pos.find((p) => p.token === c.token) || {}).state || "no position")}`); }
  console.log(`reconcile: ${n} closed live positions · same buy price (±0.5%) ${okIn} · same proceeds (±0.02 HYPE) ${okOut} · same exit reason ${okWhy}`);
  for (const [k, T] of Object.entries(tot)) console.log(`  ${k.padEnd(18)} n ${T.n}  live net ${T.live.toFixed(2)}  replay net ${T.sim.toFixed(2)}`); console.log(`differences (${bad.length}):`); for (const b of bad) console.log("  " + b); process.exit(0); }
console.log(`coins with a track: ${coins.length} of ${base.length} eligible · events ${coins.reduce((a, c) => a + c.n, 0)} · data to ${new Date(Math.max(...coins.map((c) => c.last)) * 1000).toISOString().slice(0, 16)}`);
const pct = (x) => (x >= 0 ? "+" : "") + (x * 100).toFixed(0) + "%", detail = {};
for (const [en, ef] of Object.entries(ENT)) { const ins = coins.map((c) => ({ c, t: ef(c) })).filter((x) => x.t != null); console.log(`\n== ${en}: ${ins.length} buys`); if (!ins.length) continue;
  const rows = []; for (const [xn, X] of Object.entries(EX)) { const rs = ins.map((x) => ({ sym: x.c.sym, r: run(x.c, x.t, X) })).filter((x) => x.r), pn = rs.map((x) => x.r.out - 1).sort((a, b) => a - b), net = pn.reduce((a, b) => a + b, 0), n = pn.length;
    rows.push({ xn, n, net, avg: net / n, med: pn[Math.floor(n / 2)], wins: pn.filter((x) => x > 0).length, ex1: net - pn[n - 1], ex2: n > 1 ? net - pn[n - 1] - pn[n - 2] : 0, worst: pn[0] }); detail[en + "|" + xn] = rs; }
  rows.sort((a, b) => b.ex1 - a.ex1); for (const r of rows) console.log(`  ${r.xn.padEnd(34)} net ${r.net.toFixed(2).padStart(6)}  avg ${pct(r.avg).padStart(5)}  median ${pct(r.med).padStart(5)}  wins ${String(r.wins).padStart(2)}/${r.n}  without best ${r.ex1.toFixed(2).padStart(6)}  without best 2 ${r.ex2.toFixed(2).padStart(6)}  worst ${pct(r.worst)}`); }
for (const k of ["HOLD20-10|trail40", "HOLD20-10|target +50%", "HOLD20-10|half at +50%, rest trail50", "HOLD20-10|trail50 after +100%", "IMM20|target +50%", "HOLD20-15|target +50%", "END20-10|target +50%", "HOLD50-5|target +50%"]) if (detail[k]) console.log(`\n-- ${k}: ` + detail[k].map((x) => `${x.sym} ${pct(x.r.out - 1)} ${x.r.why}`).join(" · "));
