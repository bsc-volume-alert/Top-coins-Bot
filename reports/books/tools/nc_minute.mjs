// READ-ONLY (30 Nov 2026): how many brand-new coins the new-coin poll caught, by the minute they were created, around a given time —
// to see whether a missed coin fell in a gap of the poll (few coins caught that minute) or in a normal minute.
// usage: node nc_minute.mjs <database> <unix time> [minutes either side = 10]
import Database from "better-sqlite3";
const db = new Database(process.argv[2], { readonly: true, fileMustExist: true }), T = Number(process.argv[3]), W = Number(process.argv[4] || 10) * 60;
const rows = db.prepare("SELECT t, mint, book, j FROM nc_checks WHERE t BETWEEN ? AND ? AND book = 'NEW-5M'").all(T - W, T + W + 900);
const by = new Map(), lp = new Map();
for (const r of rows) { let j; try { j = JSON.parse(r.j); } catch { continue; } const c = j.age_s != null ? r.t - j.age_s : null; if (c == null || c < T - W || c > T + W) continue;
  const m = Math.floor(c / 60) * 60; if (!by.has(m)) by.set(m, new Set()); by.get(m).add(r.mint); const k = m + "|" + (j.lp || "none"); lp.set(k, (lp.get(k) || 0) + 1); }
const uk = (t) => new Date(t * 1000).toISOString().slice(11, 16);
console.log("minute created (UTC) | new coins the poll caught (measured at 5 min) | by launchpad");
for (const m of [...by.keys()].sort()) console.log(`${uk(m)} | ${by.get(m).size} | ${[...lp].filter(([k]) => k.startsWith(m + "|")).map(([k, n]) => k.split("|")[1] + " " + n).join(", ")}`);
