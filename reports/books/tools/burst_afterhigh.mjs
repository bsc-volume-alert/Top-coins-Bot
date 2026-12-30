// READ-ONLY (16 Dec owner): per sold buy — buy, sale and highest CONFIRMED market cap within 6 h after the sale (aftermath records)
import { readFileSync } from "node:fs";
const j = JSON.parse(readFileSync("/root/burst/data/aftermath-live.json", "utf8")), sym = new Map(), pnl = new Map();
for (const l of readFileSync("/root/burst/data/trades.jsonl", "utf8").split("\n")) { try { const t = JSON.parse(l); if (t.mint && t.sym) sym.set(t.mint, t.sym); } catch {} }
const usd = 54.79, k = (v) => (v == null ? "-" : "$" + (v * usd / 1e3).toFixed(1) + "K"), hm = (t) => new Date(t).toISOString().slice(11, 16);
const rows = j.records.filter((r) => r.exitT).sort((a, b) => b.exitT - a.exitT);
for (const r of rows) { const a = r.after || {}, s = sym.get(r.mint) || r.mint.slice(0, 6), hi = a.confHigh;
  console.log([s, r.book, "bought " + hm(r.fillT), k(r.entry), "sold " + hm(r.exitT), k(r.exitRef), "high after " + k(hi), hi ? (hi / r.exitRef).toFixed(2) + "x sale" : "-", hi ? (hi / r.entry).toFixed(2) + "x buy" : "-", a.confHighT ? "at +" + ((a.confHighT - r.exitT) / 60e3).toFixed(0) + "m" : "", "watched " + ((Math.min(Date.now(), r.exitT + 6 * 36e5) - r.exitT) / 36e5).toFixed(1) + "h", (r.why || "").slice(0, 34)].join(" | ")); }
