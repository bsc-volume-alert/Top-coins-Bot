// READ-ONLY (6 Dec 2026, ChatGPT brief §4): WHO BUYS JUST BEFORE THE WALLET? For every coin in data/w1coins_*.txt (the wallet's FIRST buy:
// mint, slot, index in slot, time, signature — from job wc1150), read the coin's transactions oldest-first with full detail (Helius
// getTransactionsForAddress, successful only) up to the wallet's first buy, in exact chain order (slot, then index in slot). A BUYER = an owner
// whose balance of that coin goes UP while its own SOL (native + wrapped) goes DOWN in that transaction (decoded balances, not the fee payer).
// The creator (owner receiving tokens in the coin's first transaction) and the wallet itself are flagged and kept apart.
// Per coin: the last 1/3/5/6 DISTINCT buyers before the wallet's first buy, their lead in slots, same-transaction cases, whether they had
// already sold. Per candidate: counts in the first half (coins first bought before the split date) and second half; selection on the FIRST half,
// tested unchanged on the SECOND; breadth (how many of these coins it bought at all) and how often the wallet bought BEFORE it.
// Incomplete coins (the wallet's first buy not reached within the read limit) are counted and excluded. CSV rows printed for checking.
// usage: node w1_before.mjs <database> <coins file in data/> <split yyyy-mm-dd> [max pages per coin = 10]
import { readFileSync } from "node:fs"; import { fileURLToPath } from "node:url"; import { dirname, resolve } from "node:path";
let key = null; try { const m = readFileSync("/root/older/.env", "utf8").match(/^\s*HELIUS_API_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) key = m[1]; } catch {}
const RPC = "https://mainnet.helius-rpc.com/?api-key=" + key, a = process.argv.slice(2), W = "CyaE1VxvBrahnPWkqm5VsdCvyS2QmNht2UFrKJHga54o";
const file = resolve(dirname(fileURLToPath(import.meta.url)), "data", a.find((x) => /\.txt$/.test(x))), SPLIT = Date.parse(a.find((x) => /^\d{4}-\d\d-\d\d$/.test(x)) + "T00:00:00Z") / 1000, MAXP = Number(a.find((x) => /^\d+$/.test(x)) || 10);
const WSOL = "So11111111111111111111111111111111111111112";
let calls = 0; const rpc = async (method, params) => { for (let i = 0; i < 5; i++) { calls++; try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }); if (r.status === 429) { await new Promise((z) => setTimeout(z, 1000)); continue; } const j = await r.json(); if (j.error) return null; return j.result; } catch {} } return null; };
async function pool(items, n, f) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; await f(items[k], k); } })); }
const coins = readFileSync(file, "utf8").trim().split("\n").map((l) => { const [mint, slot, ix, t, sig] = l.split(" "); return { mint, slot: +slot, ix: ix === "-" ? null : +ix, t: +t, sig }; });
const before = (s1, i1, s2, i2) => s1 < s2 || (s1 === s2 && i1 != null && i2 != null && i1 < i2);
function trades(tx, mint) { const m = tx.meta, keys = (tx.transaction?.message?.accountKeys || []).map((k) => (typeof k === "string" ? k : k.pubkey)), out = new Map();
  const tok = new Map(), ws = new Map(); for (const b of m.preTokenBalances || []) { if (b.mint === mint) tok.set(b.owner, (tok.get(b.owner) || 0) - Number(b.uiTokenAmount.uiAmount || 0)); if (b.mint === WSOL) ws.set(b.owner, (ws.get(b.owner) || 0) - Number(b.uiTokenAmount.uiAmount || 0)); }
  for (const b of m.postTokenBalances || []) { if (b.mint === mint) tok.set(b.owner, (tok.get(b.owner) || 0) + Number(b.uiTokenAmount.uiAmount || 0)); if (b.mint === WSOL) ws.set(b.owner, (ws.get(b.owner) || 0) + Number(b.uiTokenAmount.uiAmount || 0)); }
  for (const [o, d] of tok) { if (Math.abs(d) < 1e-9) continue; const i = keys.indexOf(o), sol = (i >= 0 ? (m.postBalances[i] - m.preBalances[i]) / 1e9 : 0) + (ws.get(o) || 0); out.set(o, { d, sol }); } return out; }
const per = [], cand = new Map(), C = (w) => cand.get(w) || cand.set(w, { l1: [0, 0], l3: [0, 0], l5: [0, 0], l6: [0, 0], lead: [], sameTx: 0, soldFirst: 0, any: [0, 0], w1First: 0, creator: 0 }).get(w);
let incomplete = 0, noTx = 0;
await pool(coins, 6, async (c) => {
  let tok = null, txs = [], found = false; for (let p = 0; p < MAXP && !found; p++) { const r = await rpc("getTransactionsForAddress", [c.mint, { transactionDetails: "full", limit: 100, sortOrder: "asc", filters: { status: "succeeded" }, maxSupportedTransactionVersion: 1, encoding: "jsonParsed", ...(tok ? { paginationToken: tok } : {}) }]);
    const d = r?.data || []; for (const x of d) { const sig = x.transaction?.signatures?.[0]; if (sig === c.sig || (x.slot > c.slot)) { found = true; break; } txs.push({ slot: x.slot, ix: x.transactionIndex ?? null, sig, tx: x }); } tok = r?.paginationToken; if (!tok || !d.length) break; }
  if (!txs.length) { noTx++; return; } if (!found) { incomplete++; return; }
  const h = c.t < SPLIT ? 0 : 1; let creator = null; const firstT = trades(txs[0].tx, c.mint); for (const [o, x] of firstT) if (x.d > 0) { creator = o; break; }
  const buyers = [], soldBy = new Set(), seen = new Set(); // in chain order
  for (const e of txs) { if (!e.tx?.meta || e.tx.meta.err) continue; for (const [o, x] of trades(e.tx, c.mint)) { if (o === W) continue; if (x.d > 0 && x.sol < -0.0005) buyers.push({ o, slot: e.slot, ix: e.ix, sig: e.sig }); if (x.d < 0 && x.sol > 0.0005) soldBy.add(o); } }
  // distinct buyers, latest first
  const last = []; for (let i = buyers.length - 1; i >= 0 && last.length < 6; i--) { const b = buyers[i]; if (seen.has(b.o)) continue; seen.add(b.o); last.push(b); }
  per.push({ c, h, creator, last, nTx: txs.length });
  last.forEach((b, k) => { const x = C(b.o); if (k < 1) x.l1[h]++; if (k < 3) x.l3[h]++; if (k < 5) x.l5[h]++; x.l6[h]++; if (k < 5) { x.lead.push(c.slot - b.slot); if (b.slot === c.slot && b.ix === c.ix) x.sameTx++; if (soldBy.has(b.o)) x.soldFirst++; if (b.o === creator) x.creator++; } });
  for (const o of new Set(buyers.map((b) => b.o))) C(o).any[h]++;
});
// breadth after the wallet: for the top candidates, did they also buy AFTER the wallet on its coins (wallet first)? — from the same reads is not possible
// (we stop at the wallet's buy), so "w1First" is left 0 and reported as not measured.
const n = [0, 1].map((h) => per.filter((p) => p.h === h).length);
console.log(`coins ${coins.length} · complete ${per.length} (first half ${n[0]}, second half ${n[1]}; split ${new Date(SPLIT * 1000).toISOString().slice(0, 10)}) · wallet's first buy not reached within ${MAXP * 100} txs: ${incomplete} · no transactions: ${noTx} · rpc calls ${calls}`);
const med = (v) => { const s = [...v].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
const ranked = [...cand].filter(([, x]) => x.l5[0] >= 3).sort((p, q) => q[1].l5[0] - p[1].l5[0]).slice(0, 30);
console.log(`\nCANDIDATES CHOSEN ON THE FIRST HALF (in the last 5 distinct buyers before the wallet on ≥3 of ${n[0]} coins), then the SECOND half unchanged:`);
console.log("wallet | last-5 first half | last-5 second half | last-1 / last-3 / last-6 (both halves) | bought these coins at all (1st / 2nd half) | median lead slots | same tx | had already sold | creator on");
for (const [w, x] of ranked) console.log(`${w} | ${x.l5[0]}/${n[0]} (${(100 * x.l5[0] / n[0]).toFixed(1)}%) | ${x.l5[1]}/${n[1]} (${(100 * x.l5[1] / Math.max(1, n[1])).toFixed(1)}%) | ${x.l1[0] + x.l1[1]} / ${x.l3[0] + x.l3[1]} / ${x.l6[0] + x.l6[1]} | ${x.any[0]} / ${x.any[1]} | ${med(x.lead)} | ${x.sameTx} | ${x.soldFirst} | ${x.creator}`);
const top2 = [...cand].filter(([, x]) => x.l5[1] >= 3).sort((p, q) => q[1].l5[1] - p[1].l5[1]).slice(0, 10);
console.log("\n(for comparison) most frequent in the SECOND half:"); for (const [w, x] of top2) console.log(`${w} | second half ${x.l5[1]}/${n[1]} | first half ${x.l5[0]}/${n[0]}`);
const leadsAll = per.flatMap((p) => p.last.slice(0, 5).map((b) => p.c.slot - b.slot));
console.log(`\nLEAD of the last-5 buyers over the wallet (slots; 1 slot ≈ 0.4 s): 0 ${leadsAll.filter((x) => x === 0).length} · 1–2 ${leadsAll.filter((x) => x >= 1 && x <= 2).length} · 3–5 ${leadsAll.filter((x) => x >= 3 && x <= 5).length} · 6–25 ${leadsAll.filter((x) => x >= 6 && x <= 25).length} · 26+ ${leadsAll.filter((x) => x > 25).length}`);
console.log(`distinct buyers before the wallet per coin: median ${med(per.map((p) => p.last.length))} (capped at 6) · coins where the creator is among the last 5: ${per.filter((p) => p.last.slice(0, 5).some((b) => b.o === p.creator)).length}`);
console.log("\nCSV mint,half,wallet_slot,wallet_ix,wallet_sig,k,buyer,buyer_slot,buyer_ix,buyer_sig,is_creator");
for (const p of per) p.last.forEach((b, k) => console.log(`${p.c.mint},${p.h ? 2 : 1},${p.c.slot},${p.c.ix ?? ""},${p.c.sig},${k + 1},${b.o},${b.slot},${b.ix ?? ""},${b.sig},${b.o === p.creator ? 1 : 0}`));
