// Read-only: every orders.jsonl and engine.jsonl record for one coin (by the start of its contract address), raw. usage: node coinlog.mjs <0xprefix>
import { readFileSync } from "node:fs"; import { DATA } from "./config.mjs";
const pre = String(process.argv[2] || "").toLowerCase(); if (pre.length < 8) { console.log("give at least 8 characters of the address"); process.exit(0); }
for (const f of ["orders.jsonl", "engine.jsonl", "xlinks.jsonl"]) { let n = 0; try { for (const l of readFileSync(DATA + "/" + f, "utf8").split("\n")) if (l.toLowerCase().includes(pre) && n++ < 15) console.log(f + " " + l.slice(0, 400)); } catch {} }
