// READ-ONLY: the after-buy recorder (afterbuy.jsonl) joined to each trade's result — new-holder vs existing money at 1/2/3/5 min.
import { readFileSync, existsSync } from "node:fs"; const D = "/root/burst/data/";
const rd = (f) => existsSync(D + f) ? readFileSync(D + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean) : [];
const A = rd("afterbuy.jsonl"), T = rd("trades.jsonl").filter((t) => !t.paper && t.fillT >= Date.parse("2026-12-17T03:00:00Z"));
console.log(`afterbuy rows ${A.length} · trades since 03:00 ${T.length}`);
for (const t of T) { const rs = A.filter((a) => a.mint === t.mint && a.fillT === t.fillT).sort((a, b) => a.atS - b.atS);
  console.log(`${new Date(t.fillT).toISOString().slice(11, 16)} ${t.sym} $${(t.entry * 54 / 1e3).toFixed(0)}K best ${(t.high / t.entry).toFixed(2)}x ${t.pnl >= 0 ? "+" : ""}${t.pnl.toFixed(4)} ${t.why} || ` + rs.map((a) => `${a.atS}s: x${a.x} new ${a.newSol}/${a.newN}w top ${a.topSol}/${a.topN}w unk ${a.unkSol} sell ${a.sellSol} share ${a.newShare}%`).join(" | ")); }
