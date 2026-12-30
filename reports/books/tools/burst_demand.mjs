// READ-ONLY: 1.9.0 demand decisions (engine.jsonl kind "demand") and trades since a time, side by side.
import { readFileSync } from "node:fs"; const D = "/root/burst/data/", FROM = Date.parse("2026-12-17T03:46:00Z");
const tail = (f, n) => { const s = readFileSync(D + f, "utf8"); return s.slice(Math.max(0, s.length - n)).split("\n").slice(1); };
const dem = tail("engine.jsonl", 60e6).filter((l) => l.includes('"kind":"demand"')).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((r) => r && r.t >= FROM);
const T = tail("trades.jsonl", 5e6).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((t) => t && !t.paper && (t.fillT || t.t) >= FROM);
console.log(`demand records ${dem.length} · trades ${T.length}`);
for (const t of T) { const d = dem.filter((x) => x.mint === t.mint && x.t >= t.fillT); console.log(`${new Date(t.fillT).toISOString().slice(11, 16)} ${t.sym} $${(t.entry * 54 / 1e3).toFixed(0)}K best ${(t.high / t.entry).toFixed(2)}x ${t.pnl >= 0 ? "+" : ""}${t.pnl.toFixed(4)} ${t.why} || ` + d.map((x) => `${x.at} ${x.mode} est ${x.estN}/${x.estSol} share ${x.share} cov ${x.cov} newcomers ${x.newcomers} buy ${x.buySol} sell ${x.sellSol}`).join(" | ")); }
