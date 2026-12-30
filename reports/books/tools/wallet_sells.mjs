// READ-ONLY (5 Dec 2026, owner 23:46 UK): HOW a sniper wallet sells — per coin the full sequence of its buys and sells with the price of each
// relative to its first buy (from its own SOL/token amounts), the time of each, and the result; then winners vs losers and quick vs long holds
// compared on: test buy first?, scale-in (price at the big buy vs the test), time to first sell, multiple at first sell, number of sells,
// size of the first sell, how the coin's price moved between its buys. Successful transactions only (Helius getTransactionsForAddress).
// Key from /root/older/.env — never printed. usage: node wallet_sells.mjs <database> <wallet> [pages=10]
import { readFileSync } from "node:fs";
let key = null; try { const m = readFileSync("/root/older/.env", "utf8").match(/^\s*HELIUS_API_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) key = m[1]; } catch {}
const RPC = "https://mainnet.helius-rpc.com/?api-key=" + key, a = process.argv.slice(2), W = a.find((x) => x.length > 30 && !/\//.test(x)), PAGES = Number(a.find((x) => /^\d+$/.test(x)) || 10);
const WSOL = "So11111111111111111111111111111111111111112", SKIP = new Set([WSOL, "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB"]);
const rpc = async (method, params) => { for (let i = 0; i < 4; i++) { try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }); if (r.status === 429) { await new Promise((z) => setTimeout(z, 800)); continue; } const j = await r.json(); if (j.error) return null; return j.result; } catch {} } return null; };
async function pool(items, n, f) { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await f(items[k]); } })); return out; }
let sigs = [], tok = null; for (let p = 0; p < PAGES; p++) { const r = await rpc("getTransactionsForAddress", [W, { transactionDetails: "signatures", limit: 100, sortOrder: "desc", filters: { status: "succeeded" }, ...(tok ? { paginationToken: tok } : {}) }]); const d = r?.data || []; sigs.push(...d); tok = r?.paginationToken; if (!tok || d.length < 100) break; }
const txs = await pool(sigs, 10, (s) => rpc("getTransaction", [s.signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 1, commitment: "confirmed" }]));
const coins = new Map();
txs.forEach((tx, i) => { if (!tx?.meta) return; const keys = tx.transaction.message.accountKeys.map((k) => k.pubkey), wi = keys.indexOf(W); const d = new Map();
  for (const b of tx.meta.preTokenBalances || []) if (b.owner === W) d.set(b.mint, (d.get(b.mint) || 0) - Number(b.uiTokenAmount.uiAmount || 0)); for (const b of tx.meta.postTokenBalances || []) if (b.owner === W) d.set(b.mint, (d.get(b.mint) || 0) + Number(b.uiTokenAmount.uiAmount || 0));
  let sol = wi >= 0 ? (tx.meta.postBalances[wi] - tx.meta.preBalances[wi]) / 1e9 : 0; if (d.has(WSOL)) sol += d.get(WSOL);
  const moved = [...d].filter(([m, v]) => !SKIP.has(m) && Math.abs(v) > 1e-9); if (moved.length !== 1) return; const [m, v] = moved[0];
  if (v > 0 && sol < -0.0005) (coins.get(m) || coins.set(m, []).get(m)).push({ s: "B", t: tx.blockTime, sol: -sol, tok: v });
  else if (v < 0 && sol > 0.0005) (coins.get(m) || coins.set(m, []).get(m)).push({ s: "S", t: tx.blockTime, sol, tok: -v }); });
const T = (t) => new Date(t * 1000).toISOString().slice(5, 19).replace("T", " "), f = (x, d = 2) => (x == null || !isFinite(x) ? "—" : x.toFixed(d));
const rows = [];
for (const [m, ev] of coins) { ev.sort((a, b) => a.t - b.t); const buys = ev.filter((e) => e.s === "B"), sells = ev.filter((e) => e.s === "S"); if (!buys.length || ev[0].s !== "B") continue;
  const p0 = buys[0].sol / buys[0].tok, inS = buys.reduce((a, e) => a + e.sol, 0), inT = buys.reduce((a, e) => a + e.tok, 0), outS = sells.reduce((a, e) => a + e.sol, 0), outT = sells.reduce((a, e) => a + e.tok, 0);
  const big = buys.reduce((a, e) => (e.sol > a.sol ? e : a)), avgP = inS / inT, fs = sells[0];
  const r = { m, n: ev.length, nb: buys.length, ns: sells.length, inS, outS, pnl: outS - inS, x: outS / inS, sold: outT / inT, test: buys[0].sol < 0.5 * big.sol, scale: big.sol / big.tok / p0, t0: buys[0].t,
    tFirstSell: fs ? fs.t - buys[0].t : null, xFirstSell: fs ? fs.sol / fs.tok / avgP : null, firstSellPart: fs ? fs.tok / inT : null, hold: sells.length ? sells.at(-1).t - buys[0].t : null, tBig: big.t - buys[0].t,
    seq: ev.map((e) => `${e.s}${f(e.sol, 2)}@${f((e.sol / e.tok) / p0, 2)}x+${e.t - buys[0].t}s`).join(" ") };
  rows.push(r); }
rows.sort((a, b) => b.t0 - a.t0);
console.log(`${W}: ${sigs.length} successful txs ${T(sigs.at(-1).blockTime)} → ${T(sigs[0].blockTime)} UTC · coins with a buy first ${rows.length}`);
console.log("price = price paid / received per token ÷ its FIRST buy's price on that coin (1.00x = its entry); B = buy SOL, S = sell SOL, +Ns = seconds after its first buy");
for (const r of rows.slice(0, 60)) console.log(`${r.m.slice(0, 6)} ${T(r.t0)} | in ${f(r.inS)} out ${f(r.outS)} = ${r.pnl >= 0 ? "+" : ""}${f(r.pnl)} SOL (${f(r.x)}x) sold ${Math.round(r.sold * 100)}% | ${r.seq.slice(0, 300)}`);
const med = (a) => { const s = a.filter((v) => v != null && isFinite(v)).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; }, avg = (a) => { const s = a.filter((v) => v != null && isFinite(v)); return s.length ? s.reduce((x, y) => x + y, 0) / s.length : null; };
const grp = (name, g) => console.log(`${name.padEnd(28)} n ${String(g.length).padStart(3)} | net ${f(g.reduce((a, r) => a + r.pnl, 0), 1)} SOL | test buy first ${Math.round((100 * g.filter((r) => r.test).length) / (g.length || 1))}% | big buy at ${f(med(g.map((r) => r.scale)))}x of test (median) after ${med(g.map((r) => r.tBig))}s | first sell after ${med(g.map((r) => r.tFirstSell))}s at ${f(med(g.map((r) => r.xFirstSell)))}x, ${Math.round(100 * (med(g.map((r) => r.firstSellPart)) || 0))}% of tokens | sells per coin ${f(avg(g.map((r) => r.ns)), 1)} | hold ${med(g.map((r) => r.hold))}s | size in ${f(med(g.map((r) => r.inS)))} SOL`);
const done = rows.filter((r) => r.sold > 0.9);
console.log("\nGROUPS (coins ≥90% sold):"); grp("all", done); grp("winners (out > in)", done.filter((r) => r.pnl > 0)); grp("losers", done.filter((r) => r.pnl <= 0)); grp("big wins (≥2x)", done.filter((r) => r.x >= 2));
grp("held < 60 s", done.filter((r) => r.hold < 60)); grp("held 60 s – 5 min", done.filter((r) => r.hold >= 60 && r.hold < 300)); grp("held ≥ 5 min", done.filter((r) => r.hold >= 300));
grp("scaled in on a RISE (≥1.2x)", done.filter((r) => r.scale >= 1.2)); grp("big buy at/under test price", done.filter((r) => r.scale < 1.2));
grp("first sell at a loss (<1x)", done.filter((r) => r.xFirstSell < 1)); grp("first sell in profit (≥1x)", done.filter((r) => r.xFirstSell >= 1));
console.log("\nTOP 8 BY SOL:"); for (const r of [...rows].sort((a, b) => b.pnl - a.pnl).slice(0, 8)) console.log(`  ${r.m} +${f(r.pnl)} (${f(r.x)}x) hold ${r.hold}s | ${r.seq.slice(0, 260)}`);
console.log("WORST 5:"); for (const r of [...rows].sort((a, b) => a.pnl - b.pnl).slice(0, 5)) console.log(`  ${r.m} ${f(r.pnl)} (${f(r.x)}x) hold ${r.hold}s | ${r.seq.slice(0, 200)}`);
