// READ-ONLY (5 Dec 2026): a busy wallet's newest SUCCESSFUL transactions (Helius getTransactionsForAddress), one by one: payer, is the wallet a
// signer, programs, the wallet's SOL change, and every token balance change WITH its owner — to see how its trades are built. Key never printed.
// usage: node wallet_ok.mjs <database> <wallet>
import { readFileSync } from "node:fs";
let key = null; try { const m = readFileSync("/root/older/.env", "utf8").match(/^\s*HELIUS_API_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) key = m[1]; } catch {}
const RPC = "https://mainnet.helius-rpc.com/?api-key=" + key, W = process.argv.slice(2).find((x) => x.length > 30 && !/\//.test(x));
const rpc = async (method, params) => { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }); const j = await r.json(); if (j.error) console.log("rpc error", method, JSON.stringify(j.error).slice(0, 150)); return j.result; };
const r = await rpc("getTransactionsForAddress", [W, { transactionDetails: "signatures", limit: 15, sortOrder: "desc", filters: { status: "succeeded" } }]);
for (const x of r?.data || []) { const tx = await rpc("getTransaction", [x.signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" }]); if (!tx) { console.log(x.signature.slice(0, 10), "no tx"); continue; }
  const keys = tx.transaction.message.accountKeys, wi = keys.findIndex((k) => k.pubkey === W);
  const ch = new Map(); for (const b of tx.meta.preTokenBalances || []) ch.set(b.accountIndex, { owner: b.owner, mint: b.mint, pre: Number(b.uiTokenAmount.uiAmount || 0), post: 0 }); for (const b of tx.meta.postTokenBalances || []) { const c = ch.get(b.accountIndex) || { owner: b.owner, mint: b.mint, pre: 0 }; c.post = Number(b.uiTokenAmount.uiAmount || 0); ch.set(b.accountIndex, c); }
  const moves = [...ch.values()].filter((c) => Math.abs(c.post - c.pre) > 1e-9).map((c) => `${c.owner === W ? "W" : c.owner.slice(0, 5)}:${c.mint.slice(0, 5)}${c.post - c.pre > 0 ? "+" : ""}${(c.post - c.pre).toFixed(2)}`);
  const progs = [...new Set(tx.transaction.message.instructions.map((i) => i.programId.slice(0, 6)))].join("+");
  console.log(new Date(tx.blockTime * 1000).toISOString().slice(11, 19), "payer", keys[0].pubkey === W ? "W" : keys[0].pubkey.slice(0, 8), "Wsigner", keys[wi]?.signer, "Widx", wi, "| progs", progs, "| W SOL", wi >= 0 ? ((tx.meta.postBalances[wi] - tx.meta.preBalances[wi]) / 1e9).toFixed(4) : "-", "| tokens", moves.slice(0, 6).join(" ")); }
