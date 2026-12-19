// Read-only (17 Dec 19:50 owner): for every real trade since a time, who bought in the 5 minutes after our buy (afterbuy.jsonl, 300 s mark,
// or the latest mark recorded): first-time buyers (wallets/SOL, and by wallet age 3+/7+/30+ days), existing holders buying, unknown, sellers.
// No wallet addresses printed. usage: burst_ab5.mjs DB 2026-12-17T02h00
import { readFileSync } from "node:fs";
const D = "/root/burst/data/", A = process.argv.find((x) => /^\d{4}-\d\d-\d\dT\d\dh\d\d$/.test(x)), FROM = Date.parse(A ? A.replace("h", ":") + ":00Z" : "2026-12-17T02:00:00Z");
const rd = (f) => readFileSync(D + f, "utf8").split("\n").map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
const T = rd("trades.jsonl").filter((t) => !t.paper && Number.isFinite(t.pnl) && t.entry > 0 && t.fillT >= FROM);
const AB = new Map(); for (const r of rd("afterbuy.jsonl")) { if (r.fillT < FROM - 60e3) continue; const k = r.mint + "|" + r.fillT, o = AB.get(k); if (!o || r.atS > o.atS || (r.atS === o.atS && false)) AB.set(k, r); }
console.log(`trades since ${new Date(FROM).toISOString().slice(0, 16)} UTC: ${T.length}`);
console.log("sym | UK time | mcap $K | pnl | best x | sold x | why | mark s | price x at mark | FIRST-TIME wallets/SOL | of which 3d+ | 7d+ | 30d+ | ages known | HOLDERS buying wallets/SOL | unknown SOL | SELLERS wallets/SOL");
for (const t of T.sort((a, b) => a.fillT - b.fillT)) {
  const r = AB.get(t.mint + "|" + t.fillT); const best = t.high && t.entry ? (t.high / t.entry).toFixed(2) : "-", sold = t.exitPrice && t.entry ? (t.exitPrice / t.entry).toFixed(2) : "-";
  const b = [t.sym || t.mint.slice(0, 6), new Date(t.fillT).toISOString().slice(11, 16), Math.round(t.entry * 57 / 1000), t.pnl.toFixed(4), best, sold, (t.why || "").slice(0, 40)];
  console.log((r ? [...b, r.atS, r.x, `${r.newN}/${r.newSol}`, `${r.est3?.[0]}/${r.est3?.[1]}`, `${r.est7?.[0]}/${r.est7?.[1]}`, `${r.est30?.[0]}/${r.est30?.[1]}`, r.agesKnown, `${r.topN}/${r.topSol}`, r.unkSol, `${r.sellN}/${r.sellSol}`] : [...b, "no afterbuy record"]).join(" | "));
}
