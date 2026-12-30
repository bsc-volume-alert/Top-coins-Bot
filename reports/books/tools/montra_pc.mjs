// READ-ONLY: one GMGN ranking call for chain "elysium" (24h, by market cap); prints the raw price-change fields of the top 14 so their unit
// (percent or fraction) can be checked against price. Shared key read from the server settings, never printed. usage: node montra_pc.mjs DB
import { readFileSync } from "node:fs";
try { for (const l of readFileSync("/root/older/.env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && process.env[m[1]] == null) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ""); } } catch {}
const { gcall } = await import("../src/gmgn.mjs");
const d = await gcall("/v1/market/rank", { chain: "elysium", interval: "24h", order_by: "marketcap", direction: "desc", limit: "20" }), list = d?.rank || d?.list || d || [];
console.log("fields:", Object.keys(list[0] || {}).join(","));
for (const x of list.slice(0, 14)) console.log(String(x.symbol).padEnd(12), "mc", x.market_cap, "price", x.price, "| pc", x.price_change_percent, "1m", x.price_change_percent1m, "5m", x.price_change_percent5m, "1h", x.price_change_percent1h, "| ath mc", x.history_highest_market_cap);
