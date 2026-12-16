// READ-ONLY: run the bot's own receipt check on a slot's saved position and print the result (why settlement is stuck). RPC URL never printed.
import { readFileSync } from "node:fs"; import { receipts } from "../reports/books/burst/receipts.mjs";
const env = (f) => { const o = {}; try { for (const l of readFileSync(f, "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/); if (m) o[m[1]] = m[2]; } } catch {} return o; };
const E = { ...env("/root/jd/.env"), ...env("/root/burst/.env") }, URL_ = E.BURST_RPC_URL || "https://mainnet.helius-rpc.com/?api-key=" + E.HELIUS_API_KEY;
const rpc = async (method, params) => { const j = await (await fetch(URL_, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json(); if (j.error) throw new Error(method + ": " + JSON.stringify(j.error).slice(0, 120)); return j.result; };
const f = process.argv.find((x) => /^position.*\.json$/.test(x)) || "position-2.json", p = JSON.parse(readFileSync("/root/burst/data/" + f, "utf8"));
console.log("slot file", f, "state", p.state, "buySig", p.buySig?.slice(0, 10), "sellSigs", (p.sellSigs || []).map((s) => s.slice(0, 10)).join(","), "buySlot", p.buySlot);
const r = await receipts(p, "4C5Wc31G4YZiP4TrfhS4kWB6etpVaq3WeqvRiNgN5oy2", rpc); console.log("receipts:", JSON.stringify(r).slice(0, 600));
