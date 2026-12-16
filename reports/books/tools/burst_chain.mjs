// READ-ONLY: on-chain check for one coin — our wallet's token balance and the status of given signatures. Uses the bot's own RPC URL from its .env; never prints it.
import { readFileSync } from "node:fs"; const env = (f) => { const o = {}; try { for (const l of readFileSync(f, "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/); if (m) o[m[1]] = m[2]; } } catch {} return o; };
const E = { ...env("/root/jd/.env"), ...env("/root/burst/.env") }, URL_ = E.BURST_RPC_URL || (E.HELIUS_API_KEY ? "https://mainnet.helius-rpc.com/?api-key=" + E.HELIUS_API_KEY : null), W = "4C5Wc31G4YZiP4TrfhS4kWB6etpVaq3WeqvRiNgN5oy2";
const mint = process.argv.find((x) => x.endsWith("pump") && x.length > 30), sigs = process.argv.filter((x) => x.length > 80);
const rpc = async (method, params) => (await (await fetch(URL_, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json()).result;
const b = await rpc("getTokenAccountsByOwner", [W, { mint }, { encoding: "jsonParsed", commitment: "confirmed" }]); console.log("token balance:", (b?.value || []).map((a) => a.account.data.parsed.info.tokenAmount.uiAmountString).join(", ") || "none");
if (sigs.length) { const s = await rpc("getSignatureStatuses", [sigs, { searchTransactionHistory: true }]); sigs.forEach((g, i) => console.log(g.slice(0, 10), JSON.stringify(s?.value?.[i]))); }
console.log("SOL balance:", ((await rpc("getBalance", [W]))?.value ?? 0) / 1e9);
