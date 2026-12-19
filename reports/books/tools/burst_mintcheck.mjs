// READ-ONLY (owner asks "why didn't we pick this up?"): every line the burst bot wrote about one coin — feed trades, filter decisions, signals, trades.
import { readdirSync, readFileSync, statSync } from "node:fs"; const D = "/root/burst/data/", only = process.argv.filter((x) => /\.jsonl?$/.test(x) && !x.includes("/")), mint = process.argv.find((x) => x.length > 30 && /^[1-9A-HJ-NP-Za-km-z]+$/.test(x));
console.log("coin " + mint + (mint.endsWith("pump") ? " (pump.fun address)" : " (NOT a pump.fun address — other launchpad?)"));
for (const f of readdirSync(D)) { const p = D + f; try { if (!statSync(p).isFile() || statSync(p).size > 2.5e9) continue; } catch { continue; }
  let txt; try { txt = readFileSync(p, "utf8"); } catch { continue; } if (!txt.includes(mint) || (only.length && !only.includes(f))) { continue; }
  const L = txt.split("\n").filter((l) => l.includes(mint)), kinds = {}; for (const l of L) { const k = (l.match(/"kind":"([^"]+)"/) || [])[1] || (l.match(/"why":"([^"]{0,60})/) || [])[1] || "?"; kinds[k] = (kinds[k] || 0) + 1; }
  console.log(`\n${f}: ${L.length} lines · ${JSON.stringify(kinds).slice(0, 400)}`); for (const l of only.length ? L.slice(-12) : [...L.slice(0, 3), ...L.slice(-4)]) console.log("   " + l.slice(0, only.length ? 900 : 420)); }
console.log("\ndone");
