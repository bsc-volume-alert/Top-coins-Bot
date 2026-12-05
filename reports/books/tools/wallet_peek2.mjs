// READ-ONLY (5 Dec 2026): a busy wallet — sample its failed and successful transactions (payer, programs, signer?, log size), and scan back
// up to 20,000 signatures for successful ones. Helius key from /root/older/.env — never printed. usage: node wallet_peek2.mjs <database> <wallet>
import { readFileSync } from "node:fs";
let key = null; try { const m = readFileSync("/root/older/.env", "utf8").match(/^\s*HELIUS_API_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) key = m[1]; } catch {}
const RPC = process.env.RPC_HTTP || "https://mainnet.helius-rpc.com/?api-key=" + key;
const rpc = async (method, params) => { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }); return (await r.json()).result; };
const W = process.argv.slice(2).find((x) => x.length > 30 && !/\//.test(x));
let all = [], before; for (let p = 0; p < 20; p++) { const r = await rpc("getSignaturesForAddress", [W, { limit: 1000, ...(before ? { before } : {}) }]); if (!r?.length) break; all.push(...r); before = r[r.length - 1].signature; if (r.length < 1000) break; }
const ok = all.filter((x) => !x.err); console.log(`${W}: ${all.length} signatures over ${Math.round(all[0].blockTime - all[all.length - 1].blockTime)} s; successful ${ok.length}`);
const errs = {}; for (const x of all) if (x.err) { const k = JSON.stringify(x.err).slice(0, 60); errs[k] = (errs[k] || 0) + 1; } console.log("failure kinds:", JSON.stringify(Object.entries(errs).sort((a, b) => b[1] - a[1]).slice(0, 5)));
for (const x of [...all.filter((y) => y.err).slice(0, 3), ...ok.slice(0, 6)]) { const tx = await rpc("getTransaction", [x.signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }]); if (!tx) continue;
  const keys = tx.transaction.message.accountKeys, wi = keys.findIndex((k) => k.pubkey === W);
  console.log(x.err ? "FAILED" : "OK    ", new Date(tx.blockTime * 1000).toISOString().slice(11, 19), "payer", keys[0].pubkey === W ? "THE WALLET" : keys[0].pubkey, "| W signer", keys[wi]?.signer, "writable", keys[wi]?.writable, "| programs", [...new Set(tx.transaction.message.instructions.map((i) => i.programId))].join(" "), "| logs", JSON.stringify(tx.meta.logMessages || []).length, "bytes | W SOL", wi >= 0 ? (tx.meta.postBalances[wi] - tx.meta.preBalances[wi]) / 1e9 : null); }
