// READ-ONLY (5 Dec 2026, owner: "with the coins that go 100k, see who was the original tweet, the followers — no extra APIs"):
// shows what the TWEET-20K book already stores per coin in nc_checks (no API call), and how many of the last H hours' $100K runners have it.
// usage: node tw_rows.mjs <database> [hours]
import Database from "better-sqlite3";
const a = process.argv.slice(2), dbp = a.find((x) => /\//.test(x) || /\.db$/.test(x)), H = Number(a.find((x) => /^\d+(\.\d+)?$/.test(x)) || 12);
const db = new Database(dbp, { readonly: true, fileMustExist: true }), since = Date.now() / 1000 - H * 3600;
console.log("books in nc_checks (last H h):", JSON.stringify(db.prepare("SELECT book, COUNT(*) n FROM nc_checks WHERE t >= ? GROUP BY book").all(since)));
const tw = db.prepare("SELECT t, mint, book, j FROM nc_checks WHERE t >= ? AND book LIKE '%TWEET%' ORDER BY t").all(since);
console.log("TWEET rows:", tw.length, "coins:", new Set(tw.map((r) => r.mint)).size);
const keys = {}; for (const r of tw) { try { const j = JSON.parse(r.j); for (const k of Object.keys(j)) keys[k] = (keys[k] || 0) + 1; for (const [k, v] of Object.entries(j)) if (v && typeof v === "object" && !Array.isArray(v)) for (const kk of Object.keys(v)) keys[k + "." + kk] = (keys[k + "." + kk] || 0) + 1; } catch {} }
console.log("TWEET json keys:", JSON.stringify(keys));
for (const r of tw.slice(-4)) console.log("sample", r.book, r.mint.slice(0, 6), String(r.j).slice(0, 900));
// any other column/table carrying twitter info
for (const { name } of db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all()) { const cols = db.prepare(`PRAGMA table_info(${name})`).all().map((c) => c.name).filter((c) => /tw|tweet|follow|social/i.test(c)); if (cols.length) console.log("table", name, "cols", cols.join(",")); }
const run = db.prepare("SELECT mint FROM nc_runners WHERE t >= ?").all(since).map((r) => r.mint), tm = new Set(tw.map((r) => r.mint));
console.log("runners in window:", run.length, "with a TWEET row:", run.filter((m) => tm.has(m)).length);
let link = 0, n = 0; for (const r of db.prepare("SELECT mint, j FROM nc_checks WHERE t >= ? AND book = 'NEW-5M'").iterate(since)) { n++; try { const j = JSON.parse(r.j); if (j.twitter || j.tw || j.socials?.twitter) link++; } catch {} }
console.log("NEW-5M rows with a twitter field:", link, "of", n);
