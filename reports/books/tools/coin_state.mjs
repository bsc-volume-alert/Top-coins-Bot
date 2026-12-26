// READ-ONLY: one coin's buys as the database holds them — every row still open, its last price and when, any hand sale (28 Nov 2026).
// usage: node coin_state.mjs <database> <mint>. Opens the database read-only; changes nothing.
import Database from "better-sqlite3";
const db = new Database(process.argv[2], { readonly: true, fileMustExist: true }), now = Date.now() / 1000;
for (const r of db.prepare("SELECT id, done, json FROM entries WHERE mint = ? ORDER BY id").all(process.argv[3])) { const e = JSON.parse(r.json);
  const open = (e.versions || []).filter((v) => v.status !== "closed").map((v) => `${v.policy}${Math.round(v.stop * 100)} ${v.status} tok=${v.tok > 0 ? "yes" : "NO"} lastX=${v.lastX == null ? "NONE" : v.lastX.toFixed(2)} ${v.lastT ? Math.round(now - v.lastT) + "s ago" : "never priced"}`);
  const m = e.manual ? `hand: sold ${Math.round((1 - e.manual.tok / e.fill.tok) * 100)}%${e.manual.closed ? " (all, closed)" : ""}${e.manual.order ? " ORDER WAITING since " + Math.round(now - (e.manual.order.t || now)) + "s" : ""}` : "hand: none";
  console.log(`#${e.id} ${e.families.join("+")} ${e.status} done=${r.done} exec=${e.exec} filled ${e.fill ? Math.round((now - e.fill.t) / 60) + " min ago" : "-"} | ${m}\n   open rows: ${open.length ? open.join(" | ") : "none"}`); }
