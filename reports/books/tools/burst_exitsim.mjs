// READ-ONLY (owner 15 Dec 15:02: "universal stop loss of 65% from my buy price… no trades for 120 s, not 60 s… would we get better results?").
// Replays every REAL trade's own recorded trade path (data/path.jsonl: every trade ≥0.05 SOL from our fill until 30 min after the fill AND 30 min
// after our sale) through the engine's exit logic (median of the last 5 prices, 3 prices before any stop, quiet exit = no qualifying trade for N s).
// Result per rule = our real result + 0.05 × (simulated exit − real exit) / entry — so fees and costs stay exactly as they really were.
// A trade still open when its recorded path ends is valued at the last price and counted as "still open" (we can't see further).
import { readFileSync } from "node:fs"; const D = "/root/burst/data/", from = Date.parse((process.argv.find((x) => /^\d{4}-\d\d-\d\d$/.test(x)) || "2026-12-14") + "T00:00:00Z");
const rd = (f) => readFileSync(D + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
const T = rd("trades.jsonl").filter((t) => !t.paper && t.t >= from && t.entry > 0 && t.fillT), P = new Map(); for (const x of rd("path.jsonl")) { if (!x.id) continue; (P.get(x.id) || P.set(x.id, []).get(x.id)).push(x); }
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const sim = (t, L, { stop, trail, quietMs }) => { const px = []; let n = 0, high = t.entry, lastT = t.fillT, last = t.entry;
  for (const x of L) { if (x.t < t.fillT) continue; if (x.t - lastT >= quietMs) return { p: last, why: "quiet", t: lastT + quietMs }; lastT = x.t; px.push(x.price); if (px.length > 5) px.shift(); last = med(px); if (++n < 3) continue; high = Math.max(high, last); const ref = trail ? high : t.entry; if (last <= ref * (1 - stop)) return { p: last, why: "stop", t: x.t }; }
  return { p: last, why: "open", t: L.at(-1)?.t }; };
const R = { now: { stop: 0.35, trail: true, quietMs: 60e3 }, now120: { stop: 0.35, trail: true, quietMs: 120e3 }, ask: { stop: 0.65, trail: false, quietMs: 120e3 }, trail65: { stop: 0.65, trail: true, quietMs: 120e3 }, trail50: { stop: 0.5, trail: true, quietMs: 120e3 } };
const NAME = { now: "TODAY'S RULE: trail 35% from the high, quiet 60 s (replayed)", now120: "trail 35% from the high, quiet 120 s", ask: "ASKED: stop −65% from the BUY price (no trailing), quiet 120 s", trail65: "trail 65% from the high, quiet 120 s", trail50: "trail 50% from the high, quiet 120 s" };
const out = {}; let used = 0, real = 0, skipped = 0; const rows = [];
for (const t of T) { const L = (P.get(t.buySig || t.id) || []).sort((a, b) => a.t - b.t || (a.slot - b.slot)); if (L.length < 3) { skipped++; continue; } used++; real += t.pnl; const sold = t.sellPrice ?? t.exit ?? null; if (!(sold > 0)) { skipped++; used--; real -= t.pnl; continue; }
  const row = { sym: t.sym || t.mint.slice(0, 6), real: t.pnl, rx: sold / t.entry };
  for (const [k, c] of Object.entries(R)) { const s = sim(t, L, c), v = t.pnl + 0.05 * (s.p - sold) / t.entry; const o = (out[k] ??= { pnl: 0, w: 0, open: 0, stop: 0, quiet: 0, big: 0, worst: 0 }); o.pnl += v; if (v > 0) o.w++; o[s.why]++; if (s.p / t.entry >= 2) o.big++; o.worst = Math.min(o.worst, v); row[k] = v; row[k + "x"] = s.p / t.entry; row[k + "w"] = s.why; }
  rows.push(row); }
console.log(`real trades since ${new Date(from).toISOString().slice(0, 10)}: ${T.length} · with a recorded path: ${used} (others skipped: ${skipped}) · their REAL result ${real.toFixed(4)} SOL`);
for (const [k, o] of Object.entries(out)) console.log(`\n${NAME[k]}\n  result ${o.pnl.toFixed(4)} SOL · winners ${o.w}/${used} · exits: stop ${o.stop}, quiet ${o.quiet}, still open when the path ends ${o.open} · sold at 2x+ of buy: ${o.big} · worst trade ${o.worst.toFixed(4)}`);
console.log("\nBIGGEST DIFFERENCES (asked rule vs real):"); for (const r of [...rows].sort((a, b) => Math.abs(b.ask - b.real) - Math.abs(a.ask - a.real)).slice(0, 14)) console.log(`  ${r.sym.slice(0, 12).padEnd(12)} real ${r.real.toFixed(4)} (${r.rx.toFixed(2)}x) · asked ${r.ask.toFixed(4)} (${r.askx.toFixed(2)}x, ${r.askw}) · trail65 ${r.trail65.toFixed(4)} (${r.trail65w}) · trail35/120s ${r.now120.toFixed(4)} (${r.now120w})`);
