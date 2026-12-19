// READ-ONLY (7 Dec 2026): the FLIP live trades in the wallet journal — orders, each position's exit record, the evidence saved before each buy. No keys touched.
import Database from "better-sqlite3";
const db = new Database("/root/live-wallet/live.db", { readonly: true, timeout: 5000 });
const from = Number(process.argv.slice(2).find((x) => /^\d+$/.test(x)) || 789);
const m = db.prepare("SELECT v FROM meta WHERE k='flip_live'").get(); console.log("armed:", m?.v);
console.log("positions:", JSON.stringify(db.prepare("SELECT mint, tok, cost, book FROM inv WHERE tok > 0").all()));
for (const o of db.prepare("SELECT id, mint, side, by, state, t, sub_t, done_t, sol_in, sol_spent, tok_out, sol_out, fee_paid, why FROM orders WHERE book LIKE 'FLIP:%' AND id >= ? ORDER BY id").all(from)) console.log(JSON.stringify(o));
for (const p of db.prepare("SELECT * FROM flip_pos ORDER BY t DESC LIMIT 12").all()) console.log("pos", JSON.stringify(p));
for (const e of db.prepare("SELECT k, v FROM meta WHERE k LIKE 'flip_ev:%'").all()) { const v = JSON.parse(e.v); if (v.order >= from) console.log("ev", e.k.slice(8, 14), JSON.stringify(v).slice(0, 700)); }
