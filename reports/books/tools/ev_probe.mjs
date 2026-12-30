// READ-ONLY (6 Dec 2026): how pump.fun's TradeEvents appear in real transactions of a coin — Program data lines, which program logged them, inner-instruction events, decoded values.
import { readFileSync } from "node:fs";
let key = null; try { const m = readFileSync("/root/older/.env", "utf8").match(/^\s*HELIUS_API_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) key = m[1]; } catch {}
const RPC = "https://mainnet.helius-rpc.com/?api-key=" + key; const rpc = async (method, params) => (await (await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json()).result;
const { eventsOf } = await import("../src/flip/chaincheck.mjs");
for (const mint of process.argv.slice(2).filter((x) => x.length > 30)) {
  const sigs = (await rpc("getSignaturesForAddress", [mint, { limit: 1000 }])) || []; const ok = sigs.filter((s) => !s.err).reverse().slice(0, 6); console.log(`\n=== ${mint} sigs ${sigs.length}`);
  for (const s of ok) { const tx = await rpc("getTransaction", [s.signature, { encoding: "json", maxSupportedTransactionVersion: 0 }]); if (!tx) continue;
    const logs = tx.meta.logMessages || []; let stack = [], pd = [];
    for (const l of logs) { const inv = l.match(/^Program (\w+) invoke/); if (inv) stack.push(inv[1]); else if (/^Program \w+ (success|failed)/.test(l)) stack.pop(); else if (l.startsWith("Program data: ")) pd.push((stack.at(-1) || "?").slice(0, 6) + ":" + Buffer.from(l.slice(14), "base64").subarray(0, 8).toString("hex")); }
    const inner = (tx.meta.innerInstructions || []).reduce((n, g) => n + g.instructions.length, 0); const ev = eventsOf(tx);
    console.log(s.signature.slice(0, 10), "slot", tx.slot, "logs", logs.length, "truncated?", logs.some((l) => /truncated/i.test(l)), "| Program data:", pd.join(" "), "| inner ix", inner, "| decoded", JSON.stringify(ev.map((e) => ({ k: e.kind, sol: e.sol, tok: e.tok, buy: e.buy, user: (e.user || "").slice(0, 6) }))));
  } }
