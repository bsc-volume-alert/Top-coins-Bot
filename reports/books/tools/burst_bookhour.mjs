// READ-ONLY: real trades closed since a UK/UTC time, split by book (signal.book) and by hour. usage: node burst_bookhour.mjs DB 2026-12-14T17:00
import { readFileSync } from "node:fs"; const from = Date.parse((process.argv.slice(2).find((x) => /^\d{4}-/.test(x)) || "2026-12-14T17h00").replace("h", ":") + "Z");
const T = readFileSync("/root/burst/data/trades.jsonl", "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((t) => t && !t.paper && Number.isFinite(Number(t.pnl)) && (t.exitT || t.t) >= from);
const g = (f) => { const m = new Map(); for (const t of T) { const k = f(t); const o = m.get(k) || { n: 0, won: 0, net: 0, list: [] }; o.n++; if (t.pnl > 0) o.won++; o.net += t.pnl; o.list.push(`${t.sym} ${t.pnl >= 0 ? "+" : ""}${t.pnl.toFixed(4)}`); m.set(k, o); } return m; };
console.log(`since ${new Date(from).toISOString()} · ${T.length} trades · net ${T.reduce((a, t) => a + t.pnl, 0).toFixed(4)}`);
for (const [k, o] of g((t) => t.signal?.book || (t.signal?.manual ? "hand" : "?"))) console.log(`BOOK ${k}: ${o.n} trades, ${o.won} won, net ${o.net.toFixed(4)} · ${o.list.join(", ")}`);
for (const [k, o] of g((t) => new Date(t.exitT || t.t).toISOString().slice(11, 13))) console.log(`HOUR ${k}:00 UTC: ${o.n} trades, ${o.won} won, net ${o.net.toFixed(4)}`);
