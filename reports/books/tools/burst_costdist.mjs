// READ-ONLY: every buy refused by the cost check — what the simulation showed, and how many would pass the 0.065 limit
import { readFileSync } from "node:fs"; const FROM = Date.parse("2026-12-15T12:30:00Z"), v = [];
for (const l of readFileSync("/root/burst/data/orders.jsonl", "utf8").split("\n")) { if (!l.includes("wallet paying")) continue; try { const o = JSON.parse(l); if (o.t >= FROM) v.push(+o.why.match(/paying ([\d.]+)/)[1]); } catch {} }
v.sort((a, b) => a - b); const c = (x) => v.filter((y) => y <= x).length;
console.log(`cost refusals ${v.length} · ≤0.060: ${c(0.06)} · ≤0.065 (pass now): ${c(0.065)} · above 0.065: ${v.length - c(0.065)} · min ${v[0]} median ${v[v.length >> 1]} max ${v.at(-1)} · above 0.065: ${v.filter((y) => y > 0.065).join(", ")}`);
