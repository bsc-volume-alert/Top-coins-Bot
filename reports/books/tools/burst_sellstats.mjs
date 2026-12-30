// Read-only: how often did a real sale go unanswered (timed out) and need a replacement?
import { readFileSync } from "node:fs";
const O = readFileSync("/root/burst/data/orders.jsonl", "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((o) => o && o.action === "sell");
const sub = O.filter((o) => o.result === "submitted"), to = O.filter((o) => /timed out/.test(o.result || "")), late = O.filter((o) => /found landed/.test(o.result || ""));
const T = readFileSync("/root/burst/data/trades.jsonl", "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((t) => t && !t.paper);
const multi = T.filter((t) => (t.tries || 1) > 1), since = Date.parse("2026-12-13T00:00:00Z");
console.log(`real trades ${T.length} · sale orders sent ${sub.length} · sales that timed out ${to.length} (${(100 * to.length / Math.max(1, sub.length)).toFixed(1)}%) · of those later found landed ${late.length} · trades needing 2+ sale tries ${multi.length}`);
const byRes = {}; for (const o of to) byRes[o.result] = (byRes[o.result] || 0) + 1; console.log(JSON.stringify(byRes));
