// READ-ONLY (4 Dec 2026): the live wallet's orders and CONFIRM cards for one coin (live.db beside the database, or anywhere under its folder).
// usage: node live_orders.mjs <database> <mint>   — prints no key.
import Database from "better-sqlite3"; import { dirname, join } from "node:path"; import { existsSync, readdirSync } from "node:fs";
const a = process.argv.slice(2), dbp = a.find((x) => /\//.test(x) || /\.db$/.test(x)), mint = a.find((x) => x !== dbp);
let p = existsSync("/root/live-wallet/live.db") ? "/root/live-wallet/live.db" : join(dirname(dbp), "live.db"); if (!existsSync(p)) { const d = dirname(dbp); for (const f of readdirSync(d, { recursive: true })) if (String(f).endsWith("live.db")) { p = join(d, String(f)); break; } }
console.log("live db:", p); const db = new Database(p, { readonly: true, fileMustExist: true });
const uk = (t) => (t == null ? "-" : new Date(t * 1000).toLocaleTimeString("en-GB", { timeZone: "Europe/London" }));
console.log("== ORDERS for", mint); for (const o of db.prepare("SELECT * FROM orders WHERE mint=? ORDER BY id").all(mint)) { const { sig, ...r } = o; console.log(JSON.stringify({ ...r, t_uk: uk(o.t), done_uk: uk(o.done_t), sig: sig ? sig.slice(0, 12) + "…" : null }).slice(0, 700)); }
console.log("== OPEN ORDERS (any coin)"); for (const o of db.prepare("SELECT id, mint, side, state, book, t, why FROM orders WHERE state IN ('planned','submitted','unknown') ORDER BY id").all()) console.log(JSON.stringify({ ...o, t_uk: uk(o.t) }));
console.log("== CARDS for", mint); for (const c of db.prepare("SELECT id, sym, book, t, mc, state, act_t, order_id FROM cards WHERE mint=? ORDER BY id").all(mint)) console.log(JSON.stringify({ ...c, t_uk: uk(c.t), act_uk: uk(c.act_t) }));
console.log("== LAST 6 CARDS"); for (const c of db.prepare("SELECT id, sym, mint, book, t, state, order_id FROM cards ORDER BY id DESC LIMIT 6").all()) console.log(JSON.stringify({ ...c, t_uk: uk(c.t) }));
try { const inv = db.prepare("SELECT * FROM inventory WHERE mint=?").get(mint); console.log("== INVENTORY", JSON.stringify(inv)); } catch (e) { console.log("inventory:", e.message); }
