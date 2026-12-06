// READ-ONLY (6 Dec 2026): flipski's successful transactions since a UTC time (default 14:56) — did it trade while FLIP saw nothing?
import { readFileSync } from "node:fs";
let key = null; try { const m = readFileSync("/root/older/.env", "utf8").match(/^\s*HELIUS_API_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) key = m[1]; } catch {}
const RPC = "https://mainnet.helius-rpc.com/?api-key=" + key, W = "CyaE1VxvBrahnPWkqm5VsdCvyS2QmNht2UFrKJHga54o";
const rpc = async (method, params) => (await (await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json()).result;
const since = Date.parse("2026-12-06T14:56:00Z") / 1000; const s = (await rpc("getSignaturesForAddress", [W, { limit: 1000 }])) || [];
const ok = s.filter((x) => !x.err && x.blockTime >= since), bad = s.filter((x) => x.err && x.blockTime >= since);
console.log(`since 14:56 UTC: ${ok.length} successful, ${bad.length} failed; newest ${s[0] ? new Date(s[0].blockTime * 1000).toISOString() : "none"}`);
for (const x of ok.slice(0, 5)) { const tx = await rpc("getTransaction", [x.signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 1 }]); const progs = [...new Set((tx?.transaction?.message?.instructions || []).map((i) => i.programId.slice(0, 6)))].join("+");
  const tb = (tx?.meta?.postTokenBalances || []).filter((b) => b.owner === W).map((b) => b.mint.slice(0, 6)); const logs = (tx?.meta?.logMessages || []).filter((l) => /Program data:|Instruction: (Buy|Sell)/.test(l)).length;
  console.log(new Date(x.blockTime * 1000).toISOString().slice(11, 19), progs, "mints", tb.join(","), "pump-ish logs", logs); }
