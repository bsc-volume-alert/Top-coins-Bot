// Read-only: the creator addresses that launched the most Flap coins in our data (last <hours> h), and for the top ones whether the address is a
// contract (a launch service / factory) or an ordinary wallet, plus its transaction count. usage: node creators.mjs [hours] [count]
import { DatabaseSync } from "node:sqlite"; import { DATA } from "./config.mjs"; import { rpc } from "./rpc.mjs";
const H = Number(process.argv[2]) || 48, N = Number(process.argv[3]) || 8, db = new DatabaseSync(DATA + "/bnb.db", { readOnly: true }), since = Math.floor(Date.now() / 1000) - H * 3600;
const rows = db.prepare("SELECT creator, COUNT(*) n FROM tokens WHERE created_ts>=? AND creator IS NOT NULL GROUP BY creator ORDER BY n DESC LIMIT ?").all(since, N), all = db.prepare("SELECT COUNT(*) n FROM tokens WHERE created_ts>=?").get(since).n;
console.log(`Flap coins created in the last ${H} h: ${all}`);
for (const r of rows) { let code = "?", nonce = "?"; try { code = (await rpc("eth_getCode", [r.creator, "latest"])).length > 2 ? "CONTRACT" : "wallet"; nonce = Number(BigInt(await rpc("eth_getTransactionCount", [r.creator, "latest"]))); } catch {}
  console.log(`${r.creator} · ${r.n} coins (${((100 * r.n) / all).toFixed(1)}%) · ${code} · ${nonce} transactions sent`); }
