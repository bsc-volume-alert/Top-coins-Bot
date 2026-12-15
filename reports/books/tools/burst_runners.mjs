// READ-ONLY (owner 15 Dec 16:26: "would your data have missed any runners?"). For every real trade whose coin went 3x+ of our buy at any point in
// its recorded path (fill → 30 min after fill and 30 min after our real sale; median-of-5 price as the engine sees it), show: the highest it reached,
// when, what we REALLY sold at, and what each proposed rule would have sold at.
import { readFileSync } from "node:fs"; const D = "/root/burst/data/", from = Date.parse("2026-12-13T00:00:00Z");
const rd = (f) => readFileSync(D + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
const T = rd("trades.jsonl").filter((t) => !t.paper && t.t >= from && t.entry > 0 && t.fillT && (t.sellPrice ?? t.exit) > 0).sort((a, b) => a.t - b.t), P = new Map(); for (const x of rd("path.jsonl")) { if (!x.id) continue; (P.get(x.id) || P.set(x.id, []).get(x.id)).push(x); }
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const net = (t, L, at) => { let b = 0, s = 0; for (const x of L) if (x.t >= t.fillT + at - 60e3 && x.t < t.fillT + at) x.buy ? (b += x.sol) : (s += x.sol); return b - s; };
const sim = (t, L, R) => { const px = []; let n = 0, high = t.entry, lastT = t.fillT, last = t.entry, dl = R.time, ck = false;
  for (const x of L) { if (x.t < t.fillT) continue; const el = x.t - t.fillT; if (R.alive && !ck && el >= R.time) { ck = true; if (high < t.entry * 2 && net(t, L, R.time) >= 1) dl = R.ext; }
    if (dl && el >= dl && high < t.entry * 2) return { x: last / t.entry, at: el, why: "time" }; if (x.t - lastT >= 60e3) return { x: last / t.entry, at: el, why: "quiet" }; lastT = x.t; px.push(x.price); if (px.length > 5) px.shift(); last = med(px); if (++n < 3) continue; high = Math.max(high, last);
    const on = high >= t.entry * R.arm, ref = on ? high : t.entry, st = on ? R.trail : R.floor; if (last <= ref * (1 - st)) return { x: last / t.entry, at: el, why: on ? "trail" : "floor" }; }
  return { x: last / t.entry, at: null, why: "open at path end" }; };
const RULES = { live: { floor: 0.65, trail: 0.35, arm: 2, time: null }, plain3: { floor: 0.65, trail: 0.25, arm: 2, time: 180e3 }, alive10: { floor: 0.65, trail: 0.25, arm: 2, time: 180e3, alive: true, ext: 600e3 }, old35: { floor: 0.35, trail: 0.35, arm: 1, time: null } };
let n = 0; console.log("coin | bought (UTC) | highest in path (x of buy, min after buy) | REAL sale | old 35% trail | live now (65%→35% at 2x) | 3-min plain | 3-min + alive→10 min");
for (const t of T) { const L = (P.get(t.buySig || t.id) || []).sort((a, b) => a.t - b.t); if (L.length < 3) continue; const px = []; let hi = 0, hiT = 0; for (const x of L) { if (x.t < t.fillT) continue; px.push(x.price); if (px.length > 5) px.shift(); const m = med(px); if (px.length >= 3 && m > hi) { hi = m; hiT = x.t; } }
  if (hi < t.entry * 3) continue; n++; const f = (r) => `${r.x.toFixed(2)}x ${r.why}${r.at != null ? " @" + (r.at / 60e3).toFixed(1) + "m" : ""}`;
  console.log(`${(t.sym || t.mint.slice(0, 6)).slice(0, 12)} | ${new Date(t.t).toISOString().slice(5, 16)} | ${(hi / t.entry).toFixed(2)}x @${((hiT - t.fillT) / 60e3).toFixed(1)}m | ${((t.sellPrice ?? t.exit) / t.entry).toFixed(2)}x | ${f(sim(t, L, RULES.old35))} | ${f(sim(t, L, RULES.live))} | ${f(sim(t, L, RULES.plain3))} | ${f(sim(t, L, RULES.alive10))}`); }
console.log(`${n} runners (3x+ of our buy inside the recorded path) out of ${T.length} real trades`);
