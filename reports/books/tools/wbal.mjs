// READ-ONLY (6 Dec 2026): SOL balance + token accounts holding tokens, for wallets. Helius key from /root/older/.env — never printed.
import { readFileSync } from "node:fs";
let key = null; try { const m = readFileSync("/root/older/.env", "utf8").match(/^\s*HELIUS_API_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) key = m[1]; } catch {}
const RPC = process.env.RPC_HTTP || "https://mainnet.helius-rpc.com/?api-key=" + key;
const rpc = async (method, params) => { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }); return (await r.json()).result; };
for (const W of process.argv.slice(2).filter((x) => x.length > 30 && !/\//.test(x))) {
  const b = await rpc("getBalance", [W]); console.log(`${W}: ${(b.value / 1e9).toFixed(6)} SOL`);
  for (const p of ["TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"]) {
    const t = await rpc("getTokenAccountsByOwner", [W, { programId: p }, { encoding: "jsonParsed" }]); const v = t?.value || [];
    const held = v.filter((a) => Number(a.account.data.parsed.info.tokenAmount.amount) > 0);
    console.log(`  ${p.slice(0, 6)}: ${v.length} token accounts, ${held.length} holding tokens`); for (const a of held) console.log(`    ${a.account.data.parsed.info.mint} ${a.account.data.parsed.info.tokenAmount.uiAmountString}`);
  }
}
