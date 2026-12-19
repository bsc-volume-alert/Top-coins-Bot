// ARM THE FLIP LIVE LAYER for supervised buys (owner's yes needed each time). Writes ONE record into the live journal's settings:
//   node flip_arm.mjs DB <n> <book> [max_hold_s]     n = how many real 0.01 SOL buys may be taken (0 = off); book = whose next signal;
//   max_hold_s = sell everything this many seconds after the buy (a test's own limit). Prints the state; never touches keys.
import Database from "better-sqlite3";
const a = process.argv.slice(2).filter((x) => x !== "DB" && !/[\/]|\.db$/.test(x)), n = Number(a[0]), book = a[1] || null, hold = Number(a[2]) || null;
const db = new Database("/root/live-wallet/live.db", { timeout: 5000 }); const get = () => { const r = db.prepare("SELECT v FROM meta WHERE k='flip_live'").get(); return r ? JSON.parse(r.v) : null; };
console.log("before:", JSON.stringify(get()));
if (Number.isInteger(n) && n >= 0 && n <= 30 && (n === 0 || ["DEV-ONLY", "EARLY-FLOW", "DEMAND-60"].includes(book))) { db.prepare("INSERT OR REPLACE INTO meta VALUES ('flip_live', ?)").run(JSON.stringify(n === 0 ? { left: 0, t: Date.now() / 1000, why: "switched off by hand" } : { left: n, book, ...(hold ? { max_hold_s: hold } : {}), t: Date.now() / 1000 })); console.log("after:", JSON.stringify(get())); }
else console.log("nothing changed — usage: <n 0..30> <DEV-ONLY|EARLY-FLOW|DEMAND-60> [max_hold_s]");
console.log("positions:", JSON.stringify(db.prepare("SELECT mint, tok, cost, book FROM inv WHERE tok > 0").all()), "open orders:", db.prepare("SELECT COUNT(*) n FROM orders WHERE state IN ('planned','submitted','unknown')").get().n);
for (const o of db.prepare("SELECT id, mint, side, by, state, t, done_t, sol_in, sol_spent, tok_out, sol_out, fee_paid, why, sig FROM orders WHERE book LIKE 'FLIP:%' ORDER BY id DESC LIMIT 8").all()) console.log(JSON.stringify(o));
