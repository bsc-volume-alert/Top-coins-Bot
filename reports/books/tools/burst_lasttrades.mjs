// READ-ONLY: last trade rows as saved (time fields and coin) — to check the page's Latest trades box.
import { readFileSync } from "node:fs";
const L = readFileSync("/root/burst/data/trades.jsonl", "utf8").split("\n").filter(Boolean);
console.log("rows " + L.length);
for (const l of L.slice(-Number(process.argv[3] || 8))) { try { const t = JSON.parse(l); console.log([t.sym, "t " + new Date(t.t).toISOString().slice(11, 19), "exitT " + (t.exitT ? new Date(t.exitT).toISOString().slice(11, 19) : t.exitT), "settledT " + (t.settledT ? new Date(t.settledT).toISOString().slice(11, 19) : t.settledT), "pnl " + t.pnl, "paper " + !!t.paper].join(" · ")); } catch { console.log("bad line"); } }
