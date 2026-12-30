// READ-ONLY: show the fields of one aftermath record
import { readFileSync } from "node:fs"; const j = JSON.parse(readFileSync("/root/burst/data/aftermath-live.json", "utf8")); const r = j.records.at(-5); console.log(JSON.stringify(r, (k, v) => (Array.isArray(v) && v.length > 6 ? `[${v.length} items]` : v)).slice(0, 2500));
