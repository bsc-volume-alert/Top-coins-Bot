// READ-ONLY — REPLAY v2 (owner 15 Dec 17:54: "get the data accurate before we make the analysis… we just want the most profitable strategy").
// Fixes ChatGPT's review points: (1) sale price = the price we could actually GET — the raw trade price a measured delay after the sell decision,
// calibrated on our own real sales; (2) profit from the REAL coins bought, the REAL SOL spent and each trade's own measured fee factor;
// (3) one unbroken price history per coin (all recorded paths of the coin merged, so a re-buy no longer cuts the earlier buy's history);
// (4) a hypothetical hold that is still open when a later real buy of the same coin happened removes that later buy (it could not have happened);
// (5) every trade counted, incl. ones without a sale price; manual sales flagged. CALIBRATION FIRST: replaying the rule that was really live must
// reproduce the real results trade by trade.
// usage: node burst_replay2.mjs DB calib | compare | burst
import { readFileSync } from "node:fs"; const D = "/root/burst/data/", WALLET = "4C5Wc31G4YZiP4TrfhS4kWB6etpVaq3WeqvRiNgN5oy2", MODE = process.argv.find((x) => /^(calib|compare|burst|books)$/.test(x)) || "calib";
const NEWRULE_T = Date.parse("2026-12-15T15:18:00Z"), FROM = Date.parse("2026-12-14T00:00:00Z");
const rd = (f) => readFileSync(D + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; }, q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
export const T = rd("trades.jsonl").filter((t) => !t.paper && t.t >= FROM && t.entry > 0 && t.fillT && t.tokens > 0 && t.spent > 0).sort((a, b) => a.t - b.t);
// merged per-coin path: every recorded trade on the coin, deduplicated, our own removed
const byMint = new Map(); { const seen = new Set(); for (const x of rd("path.jsonl")) { if (!x.mint || x.owner === WALLET) continue; const k = x.sig + ":" + (x.idx ?? 0) + ":" + x.mint; if (seen.has(k)) continue; seen.add(k); (byMint.get(x.mint) || byMint.set(x.mint, []).get(x.mint)).push(x); } for (const L of byMint.values()) L.sort((a, b) => a.t - b.t || a.slot - b.slot); }
const manual = (t) => /hand|manual|page|button|SELL/i.test(t.why || "");
const kOf = (t) => (t.sellPrice > 0 ? (t.spent + t.pnl) / (t.tokens * t.sellPrice / 1e9) : null), KMED = med(T.map(kOf).filter((k) => k > 0.5 && k < 1.2));
const ruleOf = (t) => { const ex = t.signal?.exit || {}; if ((t.exitT ?? t.t) >= NEWRULE_T) return { floor: 0.65, trail: 0.35, arm: 2, quiet: 60e3 }; return { floor: null, trail: ex.stop ?? 0.35, arm: 1, quiet: ex.quietMs ?? 60e3 }; };
// raw price a delay after a moment: the last recorded trade at or before t+d (what the market price really was when our sale landed)
const rawAt = (L, t) => { let p = null; for (const x of L) { if (x.t > t) break; p = x.price; } return p; };
const covEnd = (L) => L.at(-1)?.t ?? 0;
export function sim(t, R, X) { const L = byMint.get(t.mint) || [], px = []; let n = 0, high = t.entry, lastT = t.fillT, last = t.entry, dl = R.time ?? null, ck = false;
  for (const x of L) { if (x.t <= t.fillT || (t.buySlot && x.slot <= t.buySlot)) continue; const el = x.t - t.fillT;
    if (R.alive && !ck && R.time && el >= R.time) { ck = true; if (high < t.entry * 2 && R.alive(L, t)) dl = R.ext; }
    if (dl && el >= dl && high < t.entry * (R.tArm ?? 2)) return out(t, L, t.fillT + dl, "time", X);
    if (x.t - lastT >= R.quiet) return out(t, L, lastT + R.quiet, "quiet", X);
    lastT = x.t; px.push(x.price); if (px.length > 5) px.shift(); last = med(px); if (++n < 3) continue; high = Math.max(high, last);
    const on = R.floor == null || high >= t.entry * R.arm, ref = on ? high : t.entry, st = on ? R.trail : R.floor; if (last <= ref * (1 - st)) return out(t, L, x.t, on ? "trail" : "floor", X); }
  return { open: true, t: covEnd(L), p: last, why: "open", pnl: X.k(t) * t.tokens * last / 1e9 * X.openHaircut - t.spent }; }
function out(t, L, td, why, X) { const raw = (X.est ? X.est(L, td) : rawAt(L, td + X.delay)) ?? t.entry, p = raw * X.c; return { t: td, p, why, pnl: X.k(t) * t.tokens * p / 1e9 - t.spent }; }
export const X0 = { delay: 0, c: 1, k: (t) => kOf(t) ?? KMED, openHaircut: 1 };
if (MODE === "calib") {
  console.log(`real trades since 14 Dec: ${T.length} · real total ${T.reduce((a, t) => a + t.pnl, 0).toFixed(4)} SOL · median fee factor k ${KMED.toFixed(4)} (proceeds / (coins × sale price)) · manual sales ${T.filter(manual).length} · no sale price ${T.filter((t) => !(t.sellPrice > 0)).length}`);
  // 1) execution: actual sale price vs the raw price D ms after the decision, for each D
  const dec = T.filter((t) => t.sellPrice > 0 && t.exitDecidedMs != null && !manual(t)).map((t) => ({ t, td: t.fillT + t.exitDecidedMs, L: byMint.get(t.mint) || [] }));
  console.log(`\nEXECUTION — real sales with a decision time: ${dec.length} · decision→landed: sellMs p50 ${q(dec.map((x) => x.t.sellMs ?? 0), 0.5)} ms p90 ${q(dec.map((x) => x.t.sellMs ?? 0), 0.9)} · actual sale ÷ trigger (median price at decision): p10 ${q(dec.map((x) => x.t.sellPrice / x.t.exitRef), 0.1).toFixed(3)} p50 ${q(dec.map((x) => x.t.sellPrice / x.t.exitRef), 0.5).toFixed(3)} p90 ${q(dec.map((x) => x.t.sellPrice / x.t.exitRef), 0.9).toFixed(3)}`);
  for (const d of [0, 250, 500, 1000, 2000]) { const r = dec.map((x) => { const raw = rawAt(x.L, x.td + d); return raw ? x.t.sellPrice / raw : null; }).filter(Boolean), e = r.map((v) => Math.abs(Math.log(v))); console.log(`  actual ÷ raw price ${d} ms after decision: n ${r.length} · p10 ${q(r, 0.1).toFixed(3)} p50 ${q(r, 0.5).toFixed(3)} p90 ${q(r, 0.9).toFixed(3)} · median |error| ${(q(e, 0.5) * 100).toFixed(1)}%`); }
  const trig = dec.map((x) => Math.abs(Math.log(x.t.sellPrice / x.t.exitRef))); console.log(`  (old replay = sell at the trigger median: median |error| ${(q(trig, 0.5) * 100).toFixed(1)}%)`);
  // 2) replay the rule that was really live, per trade, against what really happened
  for (const [nm, X] of [["OLD replay (sell at trigger median, fixed 0.05 stake)", null], ["v2: raw price 500 ms after decision", { ...X0, delay: 500 }], ["v2: raw price 1000 ms after decision", { ...X0, delay: 1000 }]]) {
    let simT = 0, realT = 0, n = 0, same = 0, open = 0; const errs = [];
    for (const t of T) { if (manual(t)) continue; const R = ruleOf(t); let s; if (!X) { const z = sim(t, R, X0); s = { ...z, pnl: t.pnl + 0.05 * ((z.open ? z.p : rawAt(byMint.get(t.mint) || [], z.t) ?? z.p) - (t.sellPrice ?? t.entry)) / t.entry }; } else s = sim(t, R, X);
      if (s.open) open++; n++; simT += s.pnl; realT += t.pnl; errs.push(Math.abs(s.pnl - t.pnl)); const rd2 = t.exitDecidedMs != null ? t.fillT + t.exitDecidedMs : t.exitT; if (!s.open && Math.abs(s.t - rd2) < 3000) same++; }
    console.log(`\nCALIBRATION — ${nm}: trades ${n} · REAL ${realT.toFixed(4)} vs REPLAY ${simT.toFixed(4)} SOL · per-trade |error| median ${q(errs, 0.5).toFixed(4)} p90 ${q(errs, 0.9).toFixed(4)} · exit within 3 s of the real decision ${same}/${n} · open at path end ${open}`); }
}
if (MODE === "compare") {
  const X = { ...X0, delay: 250, c: 0.986 }; // calibrated on 218 real sales: actual sale ≈ 0.986 × the raw price 250 ms after the decision
  // calibration check with these settings
  { let r = 0, s = 0; for (const t of T) { if (manual(t)) continue; r += t.pnl; s += sim(t, ruleOf(t), X).pnl; } console.log(`calibration (non-manual trades): REAL ${r.toFixed(4)} · REPLAY of the rule that was live ${s.toFixed(4)} SOL`); }
  const rules = { "OLD: trail 35% from the buy": { floor: null, trail: 0.35, arm: 1, quiet: 60e3 }, "LIVE: 65% below buy → trail 35% once 2x": { floor: 0.65, trail: 0.35, arm: 2, quiet: 60e3 } };
  for (const floor of [0.35, 0.5, 0.65]) for (const trail of [0.25, 0.35]) for (const arm of [1.5, 2]) for (const time of [null, 180e3, 300e3, 600e3]) rules[`${floor * 100}% below buy → trail ${trail * 100}% once ${arm}x${time ? ` · sell at ${time / 60e3} min if never 2x` : ""}`] = { floor, trail, arm, time, quiet: 60e3 };
  for (const trail of [0.25, 0.35, 0.5]) for (const time of [null, 180e3, 300e3]) rules[`trail ${trail * 100}% from the buy${time ? ` · sell at ${time / 60e3} min if never 2x` : ""}`] = { floor: null, trail, arm: 1, time, quiet: 60e3 };
  const half = Math.floor(T.length / 2), res = [];
  for (const [nm, R] of Object.entries(rules)) { const held = new Map(), v = []; let open = 0, dropped = 0;
    T.forEach((t, i) => { const until = held.get(t.mint); if (until && t.t < until) { dropped++; v.push({ i, x: 0, m: t.mint }); return; } const s = sim(t, R, X); held.set(t.mint, s.open ? Infinity : s.t); if (s.open) open++; v.push({ i, x: s.pnl, m: t.mint }); });
    const tot = v.reduce((a, z) => a + z.x, 0), h1 = v.filter((z) => z.i < half).reduce((a, z) => a + z.x, 0), top = [...v].sort((a, b) => b.x - a.x), no2 = tot - top[0].x - top[1].x, w = v.filter((z) => z.x > 0).length;
    res.push({ nm, tot, h1, h2: tot - h1, no2, w, open, dropped, v }); }
  // paired bootstrap vs OLD: chance the rule beats the old rule, resampling trades
  const base = res[0].v.map((z) => z.x); let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (const r of res) { const d = r.v.map((z, i) => z.x - base[i]); let win = 0; const B = 1000, sums = []; for (let b = 0; b < B; b++) { let s = 0; for (let j = 0; j < d.length; j++) s += d[Math.floor(rnd() * d.length)]; sums.push(s); if (s > 0) win++; } r.pBeat = win / B; r.lo = q(sums, 0.05); }
  const line = (r) => `${r.tot.toFixed(3).padStart(7)} | halves ${r.h1.toFixed(3).padStart(6)} / ${r.h2.toFixed(3).padStart(6)} | w/o best 2 ${r.no2.toFixed(3).padStart(6)} | beats OLD in ${(r.pBeat * 100).toFixed(0).padStart(3)}% of resamples (5th pct ${r.lo.toFixed(3)}) | winners ${r.w} | open ${r.open} | blocked re-buys ${r.dropped} | ${r.nm}`;
  console.log(`\nreal trades ${T.length} (14 Dec → now) · real total ${T.reduce((a, t) => a + t.pnl, 0).toFixed(4)}\nREFERENCE:`); for (const r of res.slice(0, 2)) console.log(line(r));
  console.log("\nTOP 12 by total:"); for (const r of [...res].sort((a, b) => b.tot - a.tot).slice(0, 12)) console.log(line(r));
  console.log("\nTOP 12 by the worse half (consistency):"); for (const r of [...res].sort((a, b) => Math.min(b.h1, b.h2) - Math.min(a.h1, a.h2)).slice(0, 12)) console.log(line(r));
  console.log(`\n(${res.length} rules tested — expect the best of ${res.length} to look better than it really is; trust rules that are good in BOTH halves, without the best 2, and in most resamples)`);
}

if (MODE === "calib") {
  const next = (n, d = 0) => (L, td) => { const a = []; for (const x of L) { if (x.t >= td + d) { a.push(x.price); if (a.length >= n) break; } } return a.length ? med(a) : null; };
  const win = (w) => (L, td) => { const a = L.filter((x) => x.t >= td && x.t <= td + w).map((x) => x.price); return a.length ? med(a) : rawAt(L, td); };
  const ests = { "raw last trade at +250 ms": (L, td) => rawAt(L, td + 250), "median of next 3 trades after decision": next(3), "median of next 5 trades": next(5), "median of trades in next 1 s": win(1000), "median of trades in next 2 s": win(2000), "median of next 3 trades after +250 ms": next(3, 250) };
  const dec = T.filter((t) => t.sellPrice > 0 && t.exitDecidedMs != null && !manual(t));
  console.log("\nEXECUTION ESTIMATORS (fit c = median actual/estimate, then replay the real live rule):");
  for (const [nm, est] of Object.entries(ests)) { const r = dec.map((t) => { const e = est(byMint.get(t.mint) || [], t.fillT + t.exitDecidedMs); return e ? t.sellPrice / e : null; }).filter(Boolean), c = q(r, 0.5), X = { ...X0, est, c }; let real = 0, rep = 0; const errs = []; for (const t of T) { if (manual(t)) continue; const z = sim(t, ruleOf(t), X); real += t.pnl; rep += z.pnl; errs.push(z.pnl - t.pnl); }
    console.log(`  ${nm.padEnd(42)} c ${c.toFixed(3)} · price |error| p50 ${(q(r.map((v) => Math.abs(Math.log(v / c))), 0.5) * 100).toFixed(1)}% p90 ${(q(r.map((v) => Math.abs(Math.log(v / c))), 0.9) * 100).toFixed(1)}% · REAL ${real.toFixed(4)} vs REPLAY ${rep.toFixed(4)} · worst trades ${[...errs].sort((a, b) => Math.abs(b) - Math.abs(a)).slice(0, 3).map((x) => x.toFixed(3)).join(", ")}`); } }
if (MODE === "calib") { const X = { ...X0, delay: 250, c: 0.986 }; const rows = T.filter((t) => !manual(t)).map((t) => { const z = sim(t, ruleOf(t), X); return { t, z, e: z.pnl - t.pnl }; }).sort((a, b) => Math.abs(b.e) - Math.abs(a.e));
  console.log("\nBIGGEST REPLAY-vs-REAL GAPS:"); for (const { t, z, e } of rows.slice(0, 8)) console.log(`  ${(t.sym || t.mint.slice(0, 6)).padEnd(12)} err ${e.toFixed(4)} · real ${t.pnl.toFixed(4)} (${String(t.why).slice(0, 30)}, sold ${(t.sellPrice / t.entry).toFixed(2)}x, decided @${((t.exitDecidedMs ?? 0) / 60e3).toFixed(1)}m, tries ${t.tries}, held ${((t.heldMs ?? 0) / 60e3).toFixed(1)}m) · replay ${z.pnl.toFixed(4)} (${z.why} @${((z.t - t.fillT) / 60e3).toFixed(1)}m, ${(z.p / t.entry).toFixed(2)}x)`); }
if (MODE === "burst") { // SECOND BURSTS: signals the bot SKIPPED because the coin was recently sold (30-min cooldown) or already bought twice that day.
  const E = rd("engine.jsonl").filter((e) => e.kind === "signal-skipped" && e.t >= FROM), why = {}; for (const e of E) { const k = String(e.why || "").replace(/[0-9.]+/g, "#").slice(0, 50); why[k] = (why[k] || 0) + 1; }
  console.log("ALL SKIP REASONS since 14 Dec:"); for (const [k, n] of Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(`  ${n} × ${k}`);
  const X = { ...X0, delay: 250, c: 0.986 }, R = { floor: 0.5, trail: 0.25, arm: 1.5, time: 600e3, quiet: 60e3 }, sp = med(T.filter((t) => t.signal?.price > 0).map((t) => t.entry / t.signal.price)), stake = med(T.map((t) => t.spent)), tokPer = med(T.map((t) => t.tokens * t.entry / 1e9 / t.spent));
  console.log(`\nre-entry model: entry = signal price × ${sp.toFixed(3)} (median real entry/signal), ${stake.toFixed(4)} SOL spent, coins = spent × ${tokPer.toFixed(3)} / entry price; exit = best consistent rule (50% below buy → trail 25% once 1.5x → 10 min) with the calibrated sale price`);
  for (const pat of [/cooldown|recently|sold .* min/i, /already bought|times today/i]) { const S = E.filter((e) => pat.test(e.why || "")), seen = new Map(); let n = 0, tot = 0, w = 0, open = 0; const ex = [];
    for (const e of S) { if (seen.has(e.mint) && e.t < seen.get(e.mint)) continue; const entry = (e.price ?? e.signal?.price) * sp; if (!(entry > 0)) continue; const t = { mint: e.mint, entry, fillT: e.t + 500, t: e.t, buySlot: e.slot, tokens: stake * tokPer / entry * 1e9, spent: stake, sym: e.sym }; const z = sim(t, R, X); seen.set(e.mint, z.open ? Infinity : z.t); n++; tot += z.pnl; if (z.pnl > 0) w++; if (z.open) open++; ex.push([e.sym || e.mint.slice(0, 6), z.pnl]); }
    ex.sort((a, b) => b[1] - a[1]); console.log(`\nSKIPPED "${pat.source}": ${S.length} signals → ${n} re-buys simulated · result ${tot.toFixed(4)} SOL · winners ${w}/${n} · open ${open} · best ${ex.slice(0, 4).map((x) => x[0] + " " + x[1].toFixed(3)).join(", ")} · worst ${ex.slice(-3).map((x) => x[0] + " " + x[1].toFixed(3)).join(", ")}`); }
}
if (MODE === "books") { const X = { ...X0, delay: 250, c: 0.986 }, rules = { OLD: { floor: null, trail: 0.35, arm: 1, quiet: 60e3 }, LIVE: { floor: 0.65, trail: 0.35, arm: 2, quiet: 60e3 }, BEST: { floor: 0.65, trail: 0.25, arm: 1.5, time: 600e3, quiet: 60e3 } }, half = Math.floor(T.length / 2), B = {};
  T.forEach((t, i) => { const b = t.signal?.book || "?"; B[b] ??= { n: 0, real: 0, OLD: 0, LIVE: 0, BEST: 0, h1: 0, h2: 0, w: 0 }; const o = B[b]; o.n++; o.real += t.pnl; for (const [k, R] of Object.entries(rules)) { const z = sim(t, R, X).pnl; o[k] += z; if (k === "BEST") { i < half ? (o.h1 += z) : (o.h2 += z); if (z > 0) o.w++; } } });
  console.log("book | trades | REAL | OLD rule | LIVE rule | BEST rule (halves) | BEST winners"); for (const [b, o] of Object.entries(B).sort((a, c) => c[1].BEST - a[1].BEST)) console.log(`${b.padEnd(12)} | ${o.n} | ${o.real.toFixed(3)} | ${o.OLD.toFixed(3)} | ${o.LIVE.toFixed(3)} | ${o.BEST.toFixed(3)} (${o.h1.toFixed(3)} / ${o.h2.toFixed(3)}) | ${o.w}/${o.n}`);
  const ages = [[0, 2], [2, 6], [6, 24], [24, 24 * 7], [24 * 7, 1e9]]; console.log("\ncoin age at buy (h) | trades | BEST rule"); for (const [a, b] of ages) { const S = T.filter((t) => t.created && (t.t - t.created) / 3600e3 >= a && (t.t - t.created) / 3600e3 < b); console.log(`${a}–${b === 1e9 ? "∞" : b} h | ${S.length} | ${S.reduce((s, t) => s + sim(t, rules.BEST, X).pnl, 0).toFixed(3)}`); } }
