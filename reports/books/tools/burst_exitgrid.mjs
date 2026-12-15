// READ-ONLY (owner 15 Dec 16:04: "judging on the data, what's the best… when is the best exit? use all the data"). Same replay as burst_exitsim
// (each real trade's own recorded trade path, engine logic: median of 5, 3 prints before a stop, quiet exit) over a GRID of exit rules, scored on
// all trades AND separately on the first and second half (by time) — a rule only counts as good if it wins in BOTH halves (not a lucky fit).
import { readFileSync } from "node:fs"; const D = "/root/burst/data/", from = Date.parse("2026-12-13T00:00:00Z");
const rd = (f) => readFileSync(D + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
const T = rd("trades.jsonl").filter((t) => !t.paper && t.t >= from && t.entry > 0 && t.fillT && (t.sellPrice ?? t.exit) > 0).sort((a, b) => a.t - b.t), P = new Map(); for (const x of rd("path.jsonl")) { if (!x.id) continue; (P.get(x.id) || P.set(x.id, []).get(x.id)).push(x); }
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const sim = (t, L, { stop, floor, arm, timeMs, quietMs, tp }) => { const px = []; let n = 0, high = t.entry, lastT = t.fillT, last = t.entry;
  for (const x of L) { if (x.t < t.fillT) continue; if (timeMs && x.t - t.fillT >= timeMs && high < t.entry * 2) return [last, 0]; if (x.t - lastT >= quietMs) return [last, 0]; lastT = x.t; px.push(x.price); if (px.length > 5) px.shift(); last = med(px); if (++n < 3) continue; high = Math.max(high, last);
    if (tp && last >= t.entry * tp) return [last, 0]; const on = floor == null || high >= t.entry * arm, ref = on ? high : t.entry, st = on ? stop : floor; if (last <= ref * (1 - st)) return [last, 0]; }
  return [last, 1]; };
const rows = T.map((t) => ({ t, L: (P.get(t.buySig || t.id) || []).sort((a, b) => a.t - b.t) })).filter((r) => r.L.length >= 3), half = Math.floor(rows.length / 2);
console.log(`trades replayed ${rows.length} (${new Date(rows[0].t.t).toISOString().slice(0, 16)} → ${new Date(rows.at(-1).t.t).toISOString().slice(0, 16)}) · real result ${rows.reduce((a, r) => a + r.t.pnl, 0).toFixed(3)} SOL`);
const res = [];
for (const stop of [0.25, 0.35, 0.5]) for (const floor of [null, 0.35, 0.5, 0.65]) for (const arm of floor == null ? [null] : [1.5, 2, 3]) for (const timeMs of [null, 120e3, 180e3, 300e3, 420e3, 600e3, 900e3, 1800e3]) for (const quietMs of [60e3]) for (const tp of [null]) {
  const c = { stop, floor, arm, timeMs, quietMs, tp }; let a = 0, h1 = 0, h2 = 0, w = 0, open = 0, big = 0;
  rows.forEach((r, i) => { const [p, o] = sim(r.t, r.L, c), v = r.t.pnl + 0.05 * (p - (r.t.sellPrice ?? r.t.exit)) / r.t.entry; a += v; if (i < half) h1 += v; else h2 += v; if (v > 0) w++; open += o; if (p >= r.t.entry * 2) big++; });
  res.push({ c, a, h1, h2, w, open, big }); }
const name = ({ stop, floor, arm, timeMs }) => `${floor == null ? `trail ${stop * 100}%` : `${floor * 100}% below buy → trail ${stop * 100}% once ${arm}x`}${timeMs ? ` · sell at ${timeMs / 60e3} min if never 2x` : ""}`;
const show = (r) => `${r.a.toFixed(3).padStart(7)} | 1st half ${r.h1.toFixed(3).padStart(7)} | 2nd half ${r.h2.toFixed(3).padStart(7)} | winners ${r.w} | sold 2x+ ${r.big} | open at end ${r.open} | ${name(r.c)}`;
console.log("\nTOP 15 by total:"); for (const r of [...res].sort((a, b) => b.a - a.a).slice(0, 15)) console.log(show(r));
console.log("\nTOP 10 by the WORSE of the two halves (consistency):"); for (const r of [...res].sort((a, b) => Math.min(b.h1, b.h2) - Math.min(a.h1, a.h2)).slice(0, 10)) console.log(show(r));
console.log("\nREFERENCE:"); for (const r of res.filter((r) => (r.c.floor == null && r.c.stop === 0.35 && r.c.timeMs == null) || (r.c.floor === 0.65 && r.c.stop === 0.35 && r.c.arm === 2 && [null, 300e3, 600e3, 1800e3].includes(r.c.timeMs)))) console.log(show(r));
console.log("\nTIME EXIT alone, on the LIVE rule (65% → 35% after 2x), by minutes:"); for (const r of res.filter((r) => r.c.floor === 0.65 && r.c.stop === 0.35 && r.c.arm === 2)) console.log(show(r));
