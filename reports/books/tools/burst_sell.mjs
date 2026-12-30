// 14 Dec 2026 02:16 owner approved: sell all of a held coin (BEAT) through the bot's own /sell (new version). Never prints the page key.
// usage: node burst_sell.mjs <db> <ticker> [50]
import { readFileSync } from "node:fs";
const sym = (process.argv[3] || "").toUpperCase(), half = process.argv[4] === "50", k = readFileSync("/root/jd/.key", "utf8").trim(), K = encodeURIComponent(k);
const api = async () => (await fetch("http://127.0.0.1:8791/api?k=" + K)).json(), opensOf = (s) => s.opens || (s.open ? [s.open] : []);
const st = await api(), o = opensOf(st).find((x) => String(x.sym || "").toUpperCase() === sym);
if (!o) { console.log("no open position for " + sym + " · open: " + opensOf(st).map((x) => x.sym).join(", ")); process.exit(0); }
const r = await fetch(`http://127.0.0.1:8791/sell?k=${K}&mint=${encodeURIComponent(o.mint)}${half ? "&pct=50" : ""}`, { method: "POST" });
console.log(`sell ${half ? 50 : 100}% ${sym} → HTTP ${r.status} ${(await r.text()).slice(0, 300)}`);
for (let i = 0; i < 24; i++) { await new Promise((z) => setTimeout(z, 5000)); const s2 = await api(); if (!opensOf(s2).some((x) => x.mint === o.mint)) { const t = (s2.trades || []).find((x) => x.mint === o.mint); console.log("SOLD · " + (t ? `${Number(t.pct).toFixed(1)}% · ${Number(t.pnl).toFixed(4)} SOL · ${t.why}` : "position closed")); process.exit(0); } }
console.log("still held after 2 min");
