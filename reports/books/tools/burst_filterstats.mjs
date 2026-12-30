// READ-ONLY (13 Dec 2026): how the live GMGN filter has behaved — passes, skips by reason, GMGN failures, and the time from the burst to
// the filter's answer (filter record time minus the same coin's latest recorded burst). usage: node burst_filterstats.mjs <db>
import { readFileSync } from "node:fs"; const say = console.log;
const R = readFileSync("/root/burst/data/record.jsonl", "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
const F = R.filter((r) => r.kind === "filter"), S = R.filter((r) => r.kind === "stream"); say(`filter decisions: ${F.length} · passed ${F.filter((f) => f.pass).length}`);
const by = {}; for (const f of F) { const k = f.pass ? "PASS" : String(f.why).replace(/[0-9.]+/g, "N"); by[k] = (by[k] || 0) + 1; } say(JSON.stringify(by, null, 1));
const lat = []; for (const f of F) { const s = S.filter((x) => x.mint === f.mint && x.t <= f.t).at(-1); if (s && f.t - s.t < 10000) lat.push(f.t - s.t); } lat.sort((a, b) => a - b);
const q = (p) => lat.length ? lat[Math.min(lat.length - 1, Math.floor(p * lat.length))] : null; say(`burst → filter answer (ms) n=${lat.length} p50 ${q(0.5)} p90 ${q(0.9)} max ${lat.at(-1)}`);
for (const f of F.slice(-15)) say(new Date(f.t).toISOString().slice(11, 19), f.mint.slice(0, 6), f.pass ? "PASS" : f.why, JSON.stringify({ top10: f.top10, bundle: f.bundle, fees: f.fees }));
let T = []; try { T = readFileSync("/root/burst/data/trades.jsonl", "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).filter((t) => t.t >= Date.parse("2026-12-13T18:34:00Z")); } catch {}
say(`trades since the filter went live (18:34 UK): ${T.length}`); for (const t of T) say(new Date(t.t).toISOString().slice(11, 19), t.sym, t.signal?.book || "", (t.pct ?? 0).toFixed(1) + "%", (t.pnl ?? 0).toFixed(4), "age h", t.created ? ((t.t - t.created) / 3600e3).toFixed(1) : "?");
