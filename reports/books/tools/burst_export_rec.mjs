// READ-ONLY (owner 16 Dec 19:37): copy the record-only wallet study files (public on-chain data: coin + buyer/holder addresses, SOL, ages, funders, prices) for outside review. No keys.
import { readFileSync } from "node:fs"; const D = "/root/burst/data/";
for (const f of ["wallets.jsonl", "sigpath.jsonl"]) { let t = ""; try { t = readFileSync(D + f, "utf8"); } catch {} const L = t.split("\n").filter(Boolean); console.log(`FILE_START ${f} ${L.length}`); for (const l of L.slice(-6000)) console.log(l); console.log("FILE_END"); }
