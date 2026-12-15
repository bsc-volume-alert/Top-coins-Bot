// READ-ONLY — REPLAY v2 (owner 15 Dec 17:54: "get the data accurate before we make the analysis… we just want the most profitable strategy").
// Fixes ChatGPT's review points: (1) sale price = the price we could actually GET — the raw trade price a measured delay after the sell decision,
// calibrated on our own real sales; (2) profit from the REAL coins bought, the REAL SOL spent and each trade's own measured fee factor;
// (3) one unbroken price history per coin (all recorded paths of the coin merged, so a re-buy no longer cuts the earlier buy's history);
// (4) a hypothetical hold that is still open when a later real buy of the same coin happened removes that later buy (it could not have happened);
// (5) every trade counted, incl. ones without a sale price; manual sales flagged. CALIBRATION FIRST: replaying the rule that was really live must
// reproduce the real results trade by trade.
// usage: node burst_replay2.mjs DB calib | compare | burst
import { readFileSync } from "node:fs"; const D = "/root/burst/data/", WALLET = "4C5Wc31G4YZiP4TrfhS4kWB6etpVaq3WeqvRiNgN5oy2", MODE = process.argv.find((x) => /^(calib|compare|burst)$/.test(x)) || "calib";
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
function out(t, L, td, why, X) { const raw = rawAt(L, td + X.delay) ?? t.entry, p = raw * X.c; return { t: td, p, why, pnl: X.k(t) * t.tokens * p / 1e9 - t.spent }; }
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
