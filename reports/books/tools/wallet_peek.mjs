// READ-ONLY (5 Dec 2026): what a wallet's transactions are — for its newest successful ones: fee payer (is it the wallet?), programs called,
// the wallet's SOL change and token changes; plus how many of its newest 1000 failed. Helius key from /root/older/.env — never printed.
// usage: node wallet_peek.mjs <database> <wallet> [<wallet>…]
import { readFileSync } from "node:fs";
let key = null; try { const m = readFileSync("/root/older/.env", "utf8").match(/^\s*HELIUS_API_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) key = m[1]; } catch {}
const RPC = process.env.RPC_HTTP || "https://mainnet.helius-rpc.com/?api-key=" + key;
const rpc = async (method, params) => { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }); return (await r.json()).result; };
const P = { "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P": "pump.fun", "pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA": "PumpSwap", "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4": "Jupiter", "ComputeBudget111111111111111111111111111111": "CB", "11111111111111111111111111111111": "System", "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA": "Token", "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL": "ATA" };
for (const W of process.argv.slice(2).filter((x) => x.length > 30 && !/\//.test(x))) {
  const s = await rpc("getSignaturesForAddress", [W, { limit: 1000 }]) || []; const ok = s.filter((x) => !x.err);
  console.log(`\n=== ${W}: newest 1000 → ok ${ok.length}, failed ${s.length - ok.length}; time span ${s.length ? Math.round(s[0].blockTime - s[s.length - 1].blockTime) : 0} s`);
  const fp = new Map(), progs = new Map(); let n = 0;
  for (const x of ok.slice(0, 40)) { const tx = await rpc("getTransaction", [x.signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }]); if (!tx) continue; n++;
    const keys = tx.transaction.message.accountKeys.map((k) => k.pubkey), payer = keys[0], wi = keys.indexOf(W); fp.set(payer === W ? "THE WALLET" : payer.slice(0, 8), (fp.get(payer === W ? "THE WALLET" : payer.slice(0, 8)) || 0) + 1);
    const pr = [...new Set(tx.transaction.message.instructions.map((i) => P[i.programId] || i.programId.slice(0, 6)))].join("+"); progs.set(pr, (progs.get(pr) || 0) + 1);
    if (n <= 8) { const sol = wi >= 0 ? (tx.meta.postBalances[wi] - tx.meta.preBalances[wi]) / 1e9 : null; const tk = (tx.meta.postTokenBalances || []).filter((b) => b.owner === W).map((b) => b.mint.slice(0, 6) + ":" + b.uiTokenAmount.uiAmountString);
      console.log(new Date(tx.blockTime * 1000).toISOString().slice(11, 19), "payer", payer === W ? "THE WALLET" : payer.slice(0, 8), "| programs", pr, "| wallet SOL", sol, "| wallet tokens after", tk.join(" ") || "—", "| signer?", tx.transaction.message.accountKeys[wi]?.signer); } }
  console.log("fee payers:", JSON.stringify([...fp])); console.log("program sets:", JSON.stringify([...progs])); }
