// READ-ONLY: two sample nc_checks rows per book (keys and values), to see what each look records. usage: node nc_sample.mjs <database> [book…]
import Database from "better-sqlite3";
const db = new Database(process.argv[2], { readonly: true }), books = process.argv.slice(3);
console.log(JSON.stringify(db.prepare("SELECT book, count(*) n FROM nc_checks WHERE t > strftime('%s','now') - 86400 GROUP BY book ORDER BY n DESC").all()));
for (const b of books.length ? books : ["NEW-5M"]) for (const r of db.prepare("SELECT * FROM nc_checks WHERE book = ? ORDER BY t DESC LIMIT 2").all(b)) console.log(b, JSON.stringify(r).slice(0, 3000));
console.log(JSON.stringify(db.prepare("SELECT name, sql FROM sqlite_master WHERE type='table'").all().map((x) => x.name)));
