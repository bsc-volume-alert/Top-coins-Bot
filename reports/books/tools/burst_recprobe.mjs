// READ-ONLY: what the recorder keeps (record.jsonl kinds, fields, how far back before a buy it has each coin's trades).
import { readFileSync, statSync, readdirSync } from "node:fs"; const D = "/root/burst/data/"; console.log(readdirSync(D).map((f) => f + " " + Math.round(statSync(D + f).size / 1e6) + "MB").join(" · "));
const kinds = {}, ex = {}; let n = 0; for (const l of readFileSync(D + "record.jsonl", "utf8").split("\n")) { if (!l) continue; n++; let o; try { o = JSON.parse(l); } catch { continue; } kinds[o.kind] = (kinds[o.kind] || 0) + 1; ex[o.kind] ??= l.slice(0, 400); }
console.log("record.jsonl lines", n, JSON.stringify(kinds)); for (const [k, v] of Object.entries(ex)) console.log(k, v);
