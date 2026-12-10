// READ-ONLY (5 Dec 2026, owner 23:01 UK): did a wallet create the coins it buys? For each coin it bought in its newest successful
// transactions: the coin's FIRST transaction (oldest signature of the mint) → who paid and signed it. Also: wallets it sent tokens to.
// Helius key from /root/older/.env — never printed. usage: node wallet_creators.mjs <database> <wallet> [pages=6]
import { readFileSync } from "node:fs";
let key = null; try { const m = readFileSync("/root/older/.env", "utf8").match(/^\s*HELIUS_API_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) key = m[1]; } catch {}
const RPC = "https://mainnet.helius-rpc.com/?api-key=" + key, a = process.argv.slice(2), W = a.find((x) => x.length > 30 && !/\//.test(x)), PAGES = Number(a.find((x) => /^\d+$/.test(x)) || 6), WSOL = "So11111111111111111111111111111111111111112";
const rpc = async (method, params) => { for (let i = 0; i < 4; i++) { try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }); if (r.status === 429) { await new Promise((z) => setTimeout(z, 800)); continue; } const j = await r.json(); if (j.error) return null; return j.result; } catch {} } return null; };
const getTx = (s) => rpc("getTransaction", [s, { encoding: "jsonParsed", maxSupportedTransactionVersion: 1, commitment: "confirmed" }]);
async function pool(items, n, f) { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await f(items[k]); } })); return out; }
let sigs = [], tok = null; for (let p = 0; p < PAGES; p++) { const r = await rpc("getTransactionsForAddress", [W, { transactionDetails: "signatures", limit: 100, sortOrder: "desc", filters: { status: "succeeded" }, ...(tok ? { paginationToken: tok } : {}) }]); const d = r?.data || []; sigs.push(...d); tok = r?.paginationToken; if (!tok || d.length < 100) break; }
const txs = await pool(sigs, 10, (s) => getTx(s.signature)); const bought = new Map(), sentTo = new Map();
txs.forEach((tx, i) => { if (!tx?.meta) return; const keys = tx.transaction.message.accountKeys.map((k) => k.pubkey), wi = keys.indexOf(W); const ch = new Map();
  for (const b of tx.meta.preTokenBalances || []) ch.set(b.accountIndex, { owner: b.owner, mint: b.mint, d: -Number(b.uiTokenAmount.uiAmount || 0) }); for (const b of tx.meta.postTokenBalances || []) { const c = ch.get(b.accountIndex) || { owner: b.owner, mint: b.mint, d: 0 }; c.d += Number(b.uiTokenAmount.uiAmount || 0); ch.set(b.accountIndex, c); }
  const sol = wi >= 0 ? (tx.meta.postBalances[wi] - tx.meta.preBalances[wi]) / 1e9 : 0, mine = [...ch.values()].filter((c) => c.owner === W && c.mint !== WSOL);
  for (const c of mine) { if (c.d > 0 && sol < -0.001) { const b = bought.get(c.mint) || { t: sigs[i].blockTime, sol: 0 }; b.sol += -sol; b.t = Math.min(b.t, sigs[i].blockTime); bought.set(c.mint, b); }
    if (c.d < 0 && Math.abs(sol) < 0.01) for (const o of ch.values()) if (o.mint === c.mint && o.owner !== W && o.d > 0) sentTo.set(o.owner, (sentTo.get(o.owner) || 0) + 1); } });
console.log(`${W}: ${sigs.length} successful txs (${new Date(sigs.at(-1).blockTime * 1000).toISOString().slice(11, 16)}–${new Date(sigs[0].blockTime * 1000).toISOString().slice(11, 16)} UTC); coins bought ${bought.size}`);
const res = await pool([...bought], 6, async ([mint, b]) => { let before, oldest = null; for (let p = 0; p < 12; p++) { const r = await rpc("getSignaturesForAddress", [mint, { limit: 1000, ...(before ? { before } : {}) }]); if (!r?.length) break; oldest = r[r.length - 1]; before = oldest.signature; if (r.length < 1000) break; }
  if (!oldest) return { mint, b, creator: "?" }; const tx = await getTx(oldest.signature); const keys = tx?.transaction?.message?.accountKeys || []; const signers = keys.filter((k) => k.signer).map((k) => k.pubkey);
  return { mint, b, creator: keys[0]?.pubkey ?? "?", signers, created: oldest.blockTime, deep: before && oldest && !tx ? "?" : "" }; });
let own = 0; const byCreator = new Map();
for (const r of res) { const mineC = r.creator === W || r.signers?.includes(W); if (mineC) own++; byCreator.set(r.creator, (byCreator.get(r.creator) || 0) + 1);
  console.log(r.mint.slice(0, 8), "bought", new Date(r.b.t * 1000).toISOString().slice(11, 19), r.b.sol.toFixed(2), "SOL | created", r.created ? new Date(r.created * 1000).toISOString().slice(11, 19) : "?", r.created ? "(" + Math.round(r.b.t - r.created) + " s before its buy)" : "", "| creator", r.creator === W ? "THIS WALLET" : r.creator, mineC && r.creator !== W ? "(this wallet co-signed)" : ""); }
console.log(`\ncoins it CREATED itself: ${own} of ${res.length}`); console.log("creators of more than one of its coins:", JSON.stringify([...byCreator].filter(([, n]) => n > 1)));
console.log("wallets it sent tokens to (no SOL back):", JSON.stringify([...sentTo].sort((a, b) => b[1] - a[1]).slice(0, 12)));
const sent = new Set(sentTo.keys()); console.log("coins created by a wallet it sends tokens to:", res.filter((r) => sent.has(r.creator)).length);
