// Read-only: do Binance / CZ / BNB-themed Flap coins do better? Graduation rate (curve finished) by name theme, last 7 days.
import { DatabaseSync } from "node:sqlite"; import { DATA } from "./config.mjs";
const db = new DatabaseSync(DATA + "/bnb.db", { readOnly: true });
const rows = db.prepare("SELECT token, name, symbol, graduated, tax_bps FROM tokens WHERE created_ts > 0").all();
const RX = { binance: /币安|binance|bnb|bsc|bianca|币安人生/i, cz: /\bcz\b|赵长鹏|changpeng|cz_binance|长鹏/i, heyi: /何一|yi ?he/i, sheep: /不打羊|羊/i };
const out = {}; const add = (k, r) => { const o = (out[k] ||= { n: 0, grad: 0, ex: [] }); o.n++; if (r.graduated) { o.grad++; if (o.ex.length < 8) o.ex.push(r.symbol || r.name); } };
for (const r of rows) { const s = (r.name || "") + " " + (r.symbol || ""); let any = false; for (const [k, rx] of Object.entries(RX)) if (rx.test(s)) { add(k, r); any = true; } add(any ? "ANY THEME" : "no theme", r); add("ALL", r); }
for (const [k, o] of Object.entries(out)) console.log(`${k.padEnd(10)} coins ${String(o.n).padStart(6)} · graduated ${String(o.grad).padStart(4)} = ${(100 * o.grad / o.n).toFixed(2)}% · e.g. ${o.ex.join(", ")}`);
// $100K+ market cap reached in our live price record (since 15 Dec 15:00 UK)
const hi = db.prepare("SELECT t.token, MAX(t.price_usd) p FROM trades t GROUP BY t.token HAVING MAX(t.price_usd)*1e9 >= 100000").all(); const names = new Map(rows.map((r) => [r.token, (r.name || "") + " " + (r.symbol || "")]));
let th = 0; for (const h of hi) if (Object.values(RX).some((rx) => rx.test(names.get(h.token) || ""))) th++;
console.log(`coins seen at $100K+ mc since 15 Dec 15:00: ${hi.length}, of which themed: ${th}`);
