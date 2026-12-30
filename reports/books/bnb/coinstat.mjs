// Read-only: Flap coins whose name/ticker contains <text> (created in the last N hours): launch time, highest and latest market cap.
// usage: node coinstat.mjs <text> [hours=6]
import { DatabaseSync } from "node:sqlite"; import { DATA } from "./config.mjs";
const q = String(process.argv[2] || "").toLowerCase(), H = Number(process.argv[3]) || 6, db = new DatabaseSync(DATA + "/bnb.db", { readOnly: true });
const uk = (t) => new Date(t).toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour12: false });
const rows = db.prepare("SELECT token, name, symbol, created_ts, graduated FROM tokens WHERE created_ts > ?").all(Math.floor(Date.now() / 1000) - H * 3600).filter((r) => (r.name + " " + r.symbol).toLowerCase().includes(q));
const st = db.prepare("SELECT MAX(price_usd) hi, COUNT(*) n, SUM(usd) vol, (SELECT price_usd FROM trades WHERE token=? AND price_usd>0 ORDER BY ts_ms DESC LIMIT 1) last FROM trades WHERE token=? AND price_usd>0");
const out = rows.map((r) => ({ ...r, ...st.get(r.token, r.token) })).sort((a, b) => (b.hi || 0) - (a.hi || 0));
console.log(`${out.length} coins matching "${q}" in the last ${H} h`);
for (const r of out.slice(0, 25)) console.log(`${(r.symbol || r.name).slice(0, 20)} · launched ${uk(r.created_ts * 1000)} · trades ${r.n} · volume $${Math.round(r.vol || 0)} · high mc $${Math.round((r.hi || 0) * 1e9 / 1000)}K · now $${Math.round((r.last || 0) * 1e9 / 1000)}K${r.graduated ? " · GRADUATED" : ""} · ${r.token}`);
