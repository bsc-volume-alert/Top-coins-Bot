// Read-only: print data/holdflow.jsonl (minute-by-minute new money around each of our buys) since a time, compact, no wallet addresses.
// usage: burst_holdflow.mjs DB 2026-12-17T13h23
import { readFileSync, existsSync } from "node:fs";
const F = "/root/burst/data/holdflow.jsonl", A = process.argv.find((x) => /^\d{4}-\d\d-\d\dT\d\dh\d\d$/.test(x)), FROM = Date.parse(A ? A.replace("h", ":") + ":00Z" : "2026-12-17T12:29:00Z");
if (!existsSync(F)) { console.log("no holdflow.jsonl yet"); process.exit(0); }
const by = new Map();
for (const l of readFileSync(F, "utf8").split("\n")) { if (!l) continue; let r; try { r = JSON.parse(l); } catch { continue; } if (r.fillT < FROM) continue; const k = r.mint + "|" + r.fillT; (by.get(k) || by.set(k, []).get(k)).push(r); }
const f = (v) => (v == null ? "-" : Math.round(v * 1000) / 1000);
console.log(`buys recorded since ${new Date(FROM).toISOString().slice(0, 16)} UTC: ${by.size}`);
console.log("each minute: min x hi lo | f7 wallets/SOL | fy (under 7d) | fu (age unknown) | ex holders buying SOL | uk SOL | sells wallets/SOL");
for (const [k, R] of [...by].sort((a, b) => a[1][0].fillT - b[1][0].fillT)) {
  R.sort((a, b) => a.min - b.min); const r0 = R[0];
  console.log(`\n# ${r0.mint.slice(0, 6)} fill ${new Date(r0.fillT).toISOString().slice(11, 19)} mcapSol ${f(r0.mcapSol)} rebuy ${!!r0.rebuy} sold ${r0.soldT ? new Date(r0.soldT).toISOString().slice(11, 19) : "-"}`);
  for (const r of R) console.log(`${r.phase[0]}${r.min} ${f(r.x)} ${f(r.hi)} ${f(r.lo)} | ${r.f7N}/${f(r.f7Sol)} | ${r.fyN}/${f(r.fySol)} | ${r.fuN}/${f(r.fuSol)} | ${f(r.exSol)} | ${f(r.ukSol)} | ${r.sellN}/${f(r.sellSol)}`);
}
