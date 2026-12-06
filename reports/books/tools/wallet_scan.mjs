// READ-ONLY (5 Dec 2026): every successful transaction of a wallet over its newest N signatures (default 3000): which programs, who pays,
// and every change of the wallet's own SOL and token balances — to see whether it ever buys coins, and with what. Key never printed.
// usage: node wallet_scan.mjs <database> <wallet> [N]
import { readFileSync } from "node:fs";
let key = null; try { const m = readFileSync("/root/older/.env", "utf8").match(/^\s*HELIUS_API_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) key = m[1]; } catch {}
const RPC = process.env.RPC_HTTP || "https://mainnet.helius-rpc.com/?api-key=" + key;
const rpc = async (method, params) => { for (let i = 0; i < 3; i++) { try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }); if (r.status === 429) { await new Promise((z) => setTimeout(z, 1000)); continue; } return (await r.json()).result; } catch {} } return null; };
const a = process.argv.slice(2), W = a.find((x) => x.length > 30 && !/\//.test(x)), N = Number(a.find((x) => /^\d+$/.test(x)) || 3000);
let sigs = [], before; while (sigs.length < N) { const r = await rpc("getSignaturesForAddress", [W, { limit: 1000, ...(before ? { before } : {}) }]); if (!r?.length) break; sigs.push(...r); before = r[r.length - 1].signature; if (r.length < 1000) break; }
const ok = sigs.filter((s) => !s.err).slice(0, N); console.log(`${W}: ${sigs.length} signatures, ${ok.length} successful, ${new Date(sigs[sigs.length - 1].blockTime * 1000).toISOString().slice(0, 16)} → ${new Date(sigs[0].blockTime * 1000).toISOString().slice(0, 16)} UTC`);
const progs = new Map(), payers = new Map(), mints = new Map(), solIn = [], ev = []; let i = 0, signer = 0;
await Promise.all(Array.from({ length: 10 }, async () => { while (i < ok.length) { const s = ok[i++]; const tx = await rpc("getTransaction", [s.signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }]); if (!tx) continue;
  const keys = tx.transaction.message.accountKeys, wi = keys.findIndex((k) => k.pubkey === W); if (keys[wi]?.signer) signer++;
  const pr = [...new Set(tx.transaction.message.instructions.map((x) => x.programId))].filter((p) => !p.startsWith("ComputeBudget")).join("+"); progs.set(pr, (progs.get(pr) || 0) + 1);
  payers.set(keys[0].pubkey === W ? "THE WALLET" : keys[0].pubkey, (payers.get(keys[0].pubkey === W ? "THE WALLET" : keys[0].pubkey) || 0) + 1);
  const d = new Map(); for (const b of tx.meta.preTokenBalances || []) if (b.owner === W) d.set(b.mint, (d.get(b.mint) || 0) - Number(b.uiTokenAmount.uiAmount || 0)); for (const b of tx.meta.postTokenBalances || []) if (b.owner === W) d.set(b.mint, (d.get(b.mint) || 0) + Number(b.uiTokenAmount.uiAmount || 0));
  const sol = wi >= 0 ? (tx.meta.postBalances[wi] - tx.meta.preBalances[wi]) / 1e9 : 0;
  for (const [m, v] of d) if (Math.abs(v) > 1e-9) { const c = mints.get(m) || { up: 0, down: 0, n: 0 }; c.n++; if (v > 0) c.up += v; else c.down -= v; mints.set(m, c); }
  if (Math.abs(sol) > 0.01) ev.push({ t: tx.blockTime, sol, pr, payer: keys[0].pubkey.slice(0, 8), tok: [...d].filter(([, v]) => Math.abs(v) > 1e-9).map(([m, v]) => m.slice(0, 6) + (v > 0 ? "+" : "") + v.toFixed(2)).join(" ") }); } }));
console.log("wallet signed", signer, "of", ok.length);
console.log("payers:", JSON.stringify([...payers].sort((a, b) => b[1] - a[1]).slice(0, 6)));
console.log("program sets:", JSON.stringify([...progs].sort((a, b) => b[1] - a[1]).slice(0, 8)));
console.log("tokens the wallet's balance changed in (txs, total in, total out):"); for (const [m, c] of [...mints].sort((a, b) => b[1].n - a[1].n).slice(0, 25)) console.log("  ", m, c.n, c.up.toFixed(2), c.down.toFixed(2));
console.log("SOL moves over 0.01:", ev.length); for (const e of ev.sort((a, b) => b.t - a.t).slice(0, 25)) console.log("  ", new Date(e.t * 1000).toISOString().slice(5, 16), e.sol.toFixed(3), "payer", e.payer, e.pr.slice(0, 90), e.tok);
