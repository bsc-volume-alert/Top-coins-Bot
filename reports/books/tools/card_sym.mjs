// READ-ONLY (5 Dec 2026): CONFIRM cards by coin name (last 24 h) with their orders and failure reasons; live.db. Prints no key.
// usage: node card_sym.mjs <database> <name>
import Database from "better-sqlite3";
const sym = process.argv.slice(2).find((x) => x !== "DB" && !/\//.test(x)), db = new Database("/root/live-wallet/live.db", { readonly: true }), since = Date.now() / 1000 - 86400;
const T = (t) => (t ? new Date(t * 1000).toISOString().slice(11, 19) : "—");
for (const c of db.prepare("SELECT * FROM cards WHERE lower(sym) = lower(?) AND t >= ?").all(sym, since)) {
  console.log("CARD", c.id, c.mint, c.book, "t", T(c.t), "state", c.state, "act", T(c.act_t), "order", c.order_id, "why", c.why, "mc", c.mc);
  for (const o of db.prepare("SELECT id, side, by, state, t, sub_t, done_t, why, sol_in FROM orders WHERE mint = ? AND t >= ?").all(c.mint, since)) console.log("  ORDER", o.id, o.side, o.by, o.state, T(o.t), "sent", T(o.sub_t), "done", T(o.done_t), o.sol_in, String(o.why || "").slice(0, 300));
}
const f = db.prepare("SELECT why, count(*) n FROM orders WHERE state = 'failed' AND t >= ? GROUP BY why").all(Date.now() / 1000 - 7 * 86400);
console.log("FAILED ORDERS 7 d:", JSON.stringify(f));
