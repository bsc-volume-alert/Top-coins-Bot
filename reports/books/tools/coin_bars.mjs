// READ-ONLY (5 Dec 2026): one coin's minute bars from the bot's own pool feed — market cap (price × 1e9), volume and trades per minute —
// from its creation for N minutes, with its age at each minute.  usage: node coin_bars.mjs <database> <mint> [minutes=30]
import Database from "better-sqlite3";
const a = process.argv.slice(2), dbp = a.find((x) => /\//.test(x) || /\.db$/.test(x)), mint = a.find((x) => x !== dbp && x.length > 30), N = Number(a.find((x) => /^\d{1,3}$/.test(x)) || 30);
const db = new Database(dbp, { readonly: true, fileMustExist: true }), cols = db.prepare("PRAGMA table_info(bars)").all().map((c) => c.name); console.log("bars columns:", cols.join(","));
const c = db.prepare("SELECT create_ts, first_seen FROM coins WHERE mint=?").get(mint) || {}; const ct = c.create_ts > 1e12 ? c.create_ts / 1000 : c.create_ts;
const uk = (t) => new Date(t * 1000).toLocaleTimeString("en-GB", { timeZone: "Europe/London" });
const B = db.prepare("SELECT * FROM bars WHERE mint=? ORDER BY m").all(mint); const step = B[0]?.m > 1e8 ? 1 : 60; console.log("created", uk(ct), "bars", B.length);
for (const b of B) { const t = b.m * step; if (t < ct || t > ct + N * 60) continue; const r = { age_min: +((t - ct) / 60).toFixed(1), uk: uk(t), mc_close: Math.round(b.c * 1e9), mc_high: Math.round(b.h * 1e9) }; for (const k of cols) if (!["mint", "m", "o", "h", "l", "c"].includes(k)) r[k] = b[k]; console.log(JSON.stringify(r)); }
