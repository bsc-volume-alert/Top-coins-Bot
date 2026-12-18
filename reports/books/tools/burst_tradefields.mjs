// Read-only: flatten every NUMERIC / boolean field the bot logged for each first buy (signal, evidence, GMGN readings, entry state) into a
// CSV keyed by mint6 + sym, for research joins. Strings are dropped (no addresses). usage: burst_tradefields.mjs DB [keys]
import { readFileSync } from "node:fs";
const T = readFileSync("/root/burst/data/trades.jsonl", "utf8").split("\n").map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((t) => t && !t.paper && t.fillT);
const fb = new Map(); for (const t of T.sort((a, b) => a.fillT - b.fillT)) if (!fb.has(t.mint)) fb.set(t.mint, t);
const flat = (o, p = "", out = {}) => { if (o == null) return out; if (Array.isArray(o)) { if (o.length && o.length <= 6 && o.every((x) => typeof x === "number")) o.forEach((x, i) => (out[p + i] = x)); return out; }
  for (const [k, v] of Object.entries(o)) { const key = p ? p + "." + k : k; if (typeof v === "number" && Number.isFinite(v)) out[key] = v; else if (typeof v === "boolean") out[key] = v ? 1 : 0; else if (v && typeof v === "object" && key.split(".").length < 4) flat(v, key, out); } return out; };
const rows = [...fb.values()].map((t) => ({ mint6: t.mint.slice(0, 6), sym: (t.sym || "").replace(/[,\n]/g, " "), ...flat(t) }));
const cnt = new Map(); for (const r of rows) for (const k of Object.keys(r)) cnt.set(k, (cnt.get(k) || 0) + 1);
const cols = [...cnt].filter(([k, c]) => c >= rows.length * 0.3 && !/fillT|exitT|^t$|Time|\.t$|slot|ts$/i.test(k)).map(([k]) => k);
if (process.argv.includes("keys")) { console.log(`first buys ${rows.length} · fields present on ≥30% ${cols.length}`); console.log(cols.join(" ")); process.exit(0); }
console.log("CSV"); console.log(cols.join(",")); for (const r of rows) console.log(cols.map((c) => r[c] ?? "").join(","));
