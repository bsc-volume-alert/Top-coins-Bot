// Read-only diagnostics on data/bnb.db: which quote tokens coins use, and how many trades are unpriced and why.
import { DatabaseSync } from "node:sqlite"; import { DATA, STABLES } from "./config.mjs"; import { quoteInfo, refreshBnb } from "./prices.mjs";
const db = new DatabaseSync(DATA + "/bnb.db", { readOnly: true });
await refreshBnb();
const q = db.prepare(`SELECT COALESCE(quote,'(none)') q, quote_known k, (created_n IS NOT NULL) seen, COUNT(*) c FROM tokens GROUP BY 1,2,3 ORDER BY c DESC LIMIT 20`).all();
console.log("tokens by quote / quote_known / seen-created:"); for (const r of q) { const i = r.q.startsWith("0x") ? await quoteInfo(r.q) : null; console.log(" ", r.q, "known", r.k, "seen", r.seen, "n", r.c, i ? `${i.sym} dec ${i.dec} usd ${i.usd?.toFixed?.(4)} trusted ${i.trusted}` : ""); }
const t = db.prepare(`SELECT tk.quote q, COUNT(*) c, SUM(tr.usd IS NULL) unpriced FROM trades tr LEFT JOIN tokens tk USING(token) GROUP BY 1 ORDER BY c DESC LIMIT 10`).all();
console.log("trades by coin quote:"); for (const r of t) console.log(" ", r.q, "trades", r.c, "unpriced", r.unpriced);
const s = db.prepare(`SELECT COUNT(*) c, MIN(created_n) lo, MAX(created_n) hi FROM tokens WHERE source='history' OR created_n IS NOT NULL`).get(); console.log("created known:", s);
console.log("stables:", Object.values(STABLES).join(","));
const tx = db.prepare(`SELECT tax_bps t, COUNT(*) c FROM tokens WHERE created_n IS NOT NULL GROUP BY 1 ORDER BY c DESC LIMIT 12`).all(); console.log("tax_bps of created coins:", tx.map((r) => `${r.t}:${r.c}`).join(" "));
const g = db.prepare(`SELECT COUNT(*) c, SUM(pool IS NOT NULL) withPool FROM tokens WHERE graduated=1`).get(); console.log("graduated:", g);
const qq = db.prepare(`SELECT quote q, COUNT(*) c FROM tokens WHERE quote_known=1 GROUP BY 1 ORDER BY c DESC LIMIT 8`).all(); console.log("quote addresses:", qq.map((r) => `${r.q}:${r.c}`).join(" "));
