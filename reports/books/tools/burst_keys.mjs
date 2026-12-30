// Read-only: field names (no values) of sample lines in the burst data files, for the research audit.
import { createReadStream } from "node:fs"; import { createInterface } from "node:readline";
for (const f of ["path", "engine", "signals", "buyers", "sigpath", "wallets", "record", "feed", "trades", "backfill3", "after6h", "collapses"]) {
  const keys = new Map(); let n = 0; const rl = createInterface({ input: createReadStream(`/root/burst/data/${f}.jsonl`), crlfDelay: Infinity });
  for await (const l of rl) { if (++n > 3000) break; if (n % 300) continue; try { const o = JSON.parse(l); const k = Object.entries(o).map(([a, v]) => a + ":" + (Array.isArray(v) ? `array[${v.length}]${v[0] && typeof v[0] === "object" ? "{" + Object.keys(v[0]).join(",") + "}" : ""}` : v && typeof v === "object" ? "{" + Object.keys(v).slice(0, 25).join(",") + "}" : typeof v)).join(" "); keys.set(k, (keys.get(k) || 0) + 1); } catch {} }
  console.log(`\n== ${f}`); for (const [k, c] of [...keys].sort((a, b) => b[1] - a[1]).slice(0, 3)) console.log(`(${c}) ${k.slice(0, 1500)}`); rl.close(); }
