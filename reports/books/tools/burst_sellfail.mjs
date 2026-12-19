// READ-ONLY: every sale that failed or paused today (orders.jsonl, all slots), the attempts before it with their exact errors, and how long
// buying stayed paused; plus (optional mint prefix) the full stream lines for one coin (to read its price/market cap at each alert).
// usage: node burst_sellfail.mjs DB [mintprefix]
import { readFileSync, readdirSync } from "node:fs"; const D = "/root/burst/data/", P = process.argv[3] || "", day0 = Date.parse(new Date().toISOString().slice(0, 10));
const rd = (f) => { try { return readFileSync(D + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
const uk = (t) => new Date(t).toISOString().slice(11, 19);
const O = rd("orders.jsonl").filter((o) => o.t >= day0), T = rd("trades.jsonl"), E = rd("engine.jsonl").filter((x) => x.t >= day0);
const fails = O.filter((o) => /SALE FAILED|could not be CONFIRMED|unreadable/.test(o.result || ""));
console.log(`orders today ${O.length} · sale-failed/paused events ${fails.length}`);
const sum = {}; for (const o of O.filter((o) => /^sell/.test(o.action))) { const k = (o.result || "") + (o.why ? " · " + String(o.why).slice(0, 90) : ""); const kk = k.replace(/[A-Za-z0-9]{40,}/g, "…"); sum[kk] = (sum[kk] || 0) + 1; }
console.log("ALL SELL ATTEMPT RESULTS TODAY:"); for (const [k, n] of Object.entries(sum).sort((a, b) => b[1] - a[1])) console.log(`  ${n} × ${k}`);
for (const f of fails) { const tr = T.find((t) => t.mint === f.mint && (t.settledT || t.exitT) >= f.t); const blocked = E.filter((x) => x.kind === "signal-skipped" && x.why === "wallet paused" && x.t >= f.t && x.t <= (tr?.settledT || f.t + 3600e3)).length;
  console.log(`\n== ${uk(f.t)} ${tr?.sym || f.mint.slice(0, 8)} · ${f.result} · tries ${f.tries} · resolved ${tr ? uk(tr.settledT || tr.exitT) + " (" + Math.round(((tr.settledT || tr.exitT) - f.t) / 1000) + " s later, " + (tr.why || "") + ", pnl " + Number(tr.pnl).toFixed(4) + ")" : "NOT YET"} · signals blocked meanwhile ${blocked}`);
  for (const o of O.filter((o) => o.mint === f.mint && o.t >= f.t - 300e3 && o.t <= f.t + 600e3)) console.log(`   ${uk(o.t)} ${o.action} slip ${o.slip ?? "-"} · ${o.result}${o.why ? " · " + String(o.why).slice(0, 140) : ""}`); }
if (P) { console.log(`\nSTREAM LINES for ${P}:`); for (const r of rd("record.jsonl").filter((r) => r.mint?.startsWith(P) && r.kind === "stream")) console.log(uk(r.t), JSON.stringify(r).replace(/"(evidence|classicStats)":\{[^}]*\}/g, "").slice(0, 700)); }
