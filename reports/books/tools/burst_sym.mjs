// READ-ONLY: contract address(es) for a ticker we traded (owner names coins by ticker)
import { readFileSync } from "node:fs"; const s = process.argv.at(-1).toLowerCase();
for (const l of readFileSync("/root/burst/data/trades.jsonl", "utf8").split("\n")) { try { const t = JSON.parse(l); if ((t.sym || "").toLowerCase() === s) console.log(t.mint, t.sym, new Date(t.fillT).toISOString(), t.why, t.pnl); } catch {} }
