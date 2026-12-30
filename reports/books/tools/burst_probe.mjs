// READ-ONLY: shows the field layout of one recent real trade, one path row and the sell orders of that trade (no keys, no wallet secrets).
import { readFileSync } from "node:fs"; const D = "/root/burst/data/", rd = (f) => readFileSync(D + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
const T = rd("trades.jsonl").filter((t) => !t.paper); const t = T.at(-2); const { signal, ...rest } = t; console.log("TRADE", JSON.stringify(rest).slice(0, 2500)); console.log("SIGNAL keys", Object.keys(signal || {}).join(","));
const P = rd("path.jsonl"); console.log("PATH row", JSON.stringify(P.at(-1))); console.log("path rows", P.length);
for (const o of rd("orders.jsonl").filter((o) => o.mint === t.mint && o.t >= t.t - 5000).slice(0, 12)) console.log("ORDER", JSON.stringify(o).slice(0, 400));
console.log("ENGINE closed", JSON.stringify(rd("engine.jsonl").filter((e) => e.kind === "closed" && e.mint === t.mint).at(-1) || {}).slice(0, 500));
const stake = T.filter((x) => x.t > Date.parse("2026-12-13")).map((x) => Object.keys(x)); const all = new Set(stake.flat()); console.log("ALL trade keys", [...all].join(","));
