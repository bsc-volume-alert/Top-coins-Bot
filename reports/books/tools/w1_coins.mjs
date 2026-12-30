// READ-ONLY (6 Dec 2026, ChatGPT brief §4 step 1–2): a wallet's FIRST BUY on every coin in a window, by exact chain order (slot, then the
// position inside the slot when Helius returns it), printed one line per coin: COIN <mint> <slot> <txIndex|-> <blockTime> <signature> <SOL>.
// Also tests whether getTransactionsForAddress can return FULL transactions (fewer calls) and says which path it used.
// usage: node w1_coins.mjs <database> <wallet> <from yyyy-mm-dd> <to yyyy-mm-dd (exclusive)>
import { readFileSync } from "node:fs";
let key = null; try { const m = readFileSync("/root/older/.env", "utf8").match(/^\s*HELIUS_API_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) key = m[1]; } catch {}
const RPC = "https://mainnet.helius-rpc.com/?api-key=" + key, a = process.argv.slice(2), W = a.find((x) => x.length > 30 && !/\//.test(x)), D = a.filter((x) => /^\d{4}-\d\d-\d\d$/.test(x));
const FROM = Date.parse(D[0] + "T00:00:00Z") / 1000, TO = Date.parse(D[1] + "T00:00:00Z") / 1000, WSOL = "So11111111111111111111111111111111111111112", SKIP = new Set([WSOL, "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB"]);
let calls = 0; const rpc = async (method, params, raw = false) => { for (let i = 0; i < 5; i++) { calls++; try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }); if (r.status === 429) { await new Promise((z) => setTimeout(z, 1000)); continue; } const j = await r.json(); if (j.error) return raw ? { error: j.error } : null; return j.result; } catch {} } return null; };
async function pool(items, n, f) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; await f(items[k], k); } })); }
// test: full transactions straight from getTransactionsForAddress
const probe = await rpc("getTransactionsForAddress", [W, { transactionDetails: "full", limit: 5, sortOrder: "desc", filters: { status: "succeeded" }, maxSupportedTransactionVersion: 1 }], true);
console.log("full-detail test:", probe?.error ? "error " + JSON.stringify(probe.error).slice(0, 160) : "ok, keys " + Object.keys(probe?.data?.[0] || {}).join(","));
let sigs = [], tok = null; for (let p = 0; p < 600; p++) { const r = await rpc("getTransactionsForAddress", [W, { transactionDetails: "signatures", limit: 100, sortOrder: "desc", filters: { status: "succeeded", blockTime: { gte: FROM, lt: TO } }, ...(tok ? { paginationToken: tok } : {}) }]); const d = r?.data || []; sigs.push(...d.filter((x) => x.blockTime >= FROM && x.blockTime < TO)); tok = r?.paginationToken; if (!tok || !d.length || d.at(-1).blockTime < FROM) break; }
console.log(`signature item keys: ${Object.keys(sigs[0] || {}).join(",")} · ${sigs.length} successful txs ${D[0]} → ${D[1]}`);
const first = new Map(); let ok = 0;
await pool(sigs.map((_, i) => i), 14, async (i) => { const s = sigs[i]; const tx = await rpc("getTransaction", [s.signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 1, commitment: "confirmed" }]); if (!tx?.meta) return; ok++;
  const keys = tx.transaction.message.accountKeys.map((k) => k.pubkey), wi = keys.indexOf(W); const d = new Map();
  for (const b of tx.meta.preTokenBalances || []) if (b.owner === W) d.set(b.mint, (d.get(b.mint) || 0) - Number(b.uiTokenAmount.uiAmount || 0)); for (const b of tx.meta.postTokenBalances || []) if (b.owner === W) d.set(b.mint, (d.get(b.mint) || 0) + Number(b.uiTokenAmount.uiAmount || 0));
  let sol = wi >= 0 ? (tx.meta.postBalances[wi] - tx.meta.preBalances[wi]) / 1e9 : 0; if (d.has(WSOL)) sol += d.get(WSOL); const mv = [...d].filter(([m, v]) => !SKIP.has(m) && Math.abs(v) > 1e-9); if (mv.length !== 1) return; const [m, v] = mv[0];
  if (!(v > 0 && sol < -0.0005)) return; const ix = s.transactionIndex ?? null, f = first.get(m);
  if (!f || tx.slot < f.slot || (tx.slot === f.slot && ix != null && f.ix != null && ix < f.ix)) first.set(m, { slot: tx.slot, ix, t: s.blockTime, sig: s.signature, sol: -sol }); });
console.log(`read ${ok} · coins with a buy ${first.size} · rpc calls ${calls}`);
for (const [m, f] of [...first].sort((x, y) => x[1].slot - y[1].slot)) console.log(`COIN ${m} ${f.slot} ${f.ix ?? "-"} ${f.t} ${f.sig} ${f.sol.toFixed(3)}`);
