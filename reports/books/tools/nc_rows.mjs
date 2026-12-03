// READ-ONLY (3 Dec 2026, owner 13:16 UK: "how did jobcat miss the 5-minute rule?"): every new-coin look (nc_checks) the bot recorded for
// one coin, in full, plus its notes. usage: node nc_rows.mjs <database> <mint>
import Database from "better-sqlite3";
const a = process.argv.slice(2), dbp = a.find((x) => /\//.test(x) || /\.db$/.test(x)) || process.env.DB, mint = a.find((x) => x !== dbp);
const db = new Database(dbp, { readonly: true, fileMustExist: true }), uk = (t) => new Date(t * 1000).toISOString().slice(11, 19);
const cols = db.prepare("PRAGMA table_info(nc_checks)").all().map((c) => c.name); console.log("nc_checks columns:", cols.join(","));
for (const r of db.prepare("SELECT * FROM nc_checks WHERE mint = ? ORDER BY t").all(mint)) { const { j, ...rest } = r; console.log(`\n${uk(r.t)} UTC`, JSON.stringify(rest), "\n ", String(j).slice(0, 1500)); }
for (const n of db.prepare("SELECT family, t, reason, detail FROM notes WHERE mint = ? ORDER BY t").all(mint)) console.log(`note ${uk(n.t)} ${n.family}: ${n.reason} ${String(n.detail || "").slice(0, 300)}`);
const c = db.prepare("SELECT * FROM coins WHERE mint = ?").get(mint); console.log("coin row:", JSON.stringify(c)?.slice(0, 400));
