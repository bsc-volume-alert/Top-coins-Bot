// READ-ONLY (5 Dec 2026): how fast real buys and sells are — tap → order made → sent → confirmed, last N hours (live.db). Prints no key.
// usage: node buy_speed.mjs <database> [hours = 48]
import Database from "better-sqlite3"; import { existsSync } from "node:fs";
const H = Number(process.argv.slice(2).find((x) => /^\d+$/.test(x)) || 48), p = "/root/live-wallet/live.db";
if (!existsSync(p)) { console.log("no live.db"); process.exit(0); }
const db = new Database(p, { readonly: true }), since = Date.now() / 1000 - H * 3600;
const q = (a) => { const s = a.filter((x) => x != null && x >= 0).sort((x, y) => x - y); if (!s.length) return "—"; const at = (f) => s[Math.min(s.length - 1, Math.floor(f * s.length))].toFixed(1); return `n ${s.length} · median ${at(0.5)} s · 75% ${at(0.75)} s · 90% ${at(0.9)} s · max ${s[s.length - 1].toFixed(1)} s`; };
for (const side of ["buy", "sell"]) {
  const o = db.prepare("SELECT * FROM orders WHERE side = ? AND t >= ?").all(side, since);
  console.log(`\n${side.toUpperCase()} orders ${o.length} · states ${JSON.stringify(o.reduce((a, r) => ((a[r.state] = (a[r.state] || 0) + 1), a), {}))}`);
  console.log(" made → sent      ", q(o.map((r) => (r.sub_t != null ? r.sub_t - r.t : null))));
  console.log(" sent → confirmed ", q(o.filter((r) => r.state === "confirmed").map((r) => (r.sub_t != null && r.done_t != null ? r.done_t - r.sub_t : null))));
  console.log(" made → confirmed ", q(o.filter((r) => r.state === "confirmed").map((r) => (r.done_t != null ? r.done_t - r.t : null))));
  const why = {}; for (const r of o) if (r.state === "failed") { const k = String(r.why || "?").slice(0, 70); why[k] = (why[k] || 0) + 1; } if (Object.keys(why).length) console.log(" failed because:", JSON.stringify(why));
}
const c = db.prepare("SELECT c.act_t, c.t, o.t ot FROM cards c JOIN orders o ON o.id = c.order_id WHERE c.state = 'bought' AND c.t >= ?").all(since);
console.log("\nCONFIRM tap → order made ", q(c.map((r) => (r.act_t != null ? r.ot - r.act_t : null))));
const last = db.prepare("SELECT side, by, state, t, sub_t, done_t, why FROM orders WHERE t >= ? ORDER BY t DESC LIMIT 12").all(since);
for (const r of last) console.log(new Date(r.t * 1000).toISOString().slice(11, 19), r.side, r.by, r.state, "send", r.sub_t ? (r.sub_t - r.t).toFixed(1) : "—", "conf", r.done_t ? (r.done_t - r.t).toFixed(1) : "—", (r.why || "").slice(0, 60));
