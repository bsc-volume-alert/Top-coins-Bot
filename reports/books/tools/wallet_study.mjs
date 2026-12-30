// READ-ONLY (5 Dec 2026, owner 22:19 UK): what two wallets buy, and WHO BOUGHT JUST BEFORE THEM. For each wallet: its recent transactions →
// its buys and sells (coin, SOL, time, coin age at the buy, hold time, result). For each of its recent buys: the 30 transactions on that coin
// just before its buy → the wallets that bought there. Then: wallets that bought before them on several coins, coins both wallets bought,
// and the funding wallet of each (the first SOL sent to it, within its oldest 1000 signatures). Helius key from /root/older/.env — never printed.
// usage: node wallet_study.mjs <database> <wallet> [<wallet> …]
import { readFileSync } from "node:fs";
let key = null; try { const m = readFileSync("/root/older/.env", "utf8").match(/^\s*HELIUS_API_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) key = m[1]; } catch {}
const RPC = process.env.RPC_HTTP || (key ? "https://mainnet.helius-rpc.com/?api-key=" + key : null); if (!RPC) { console.log("no RPC"); process.exit(0); }
const PAGES = Number(process.argv.slice(2).find((x) => /^p\d+$/.test(x))?.slice(1) || 10), WS = process.argv.slice(2).filter((x) => x !== "DB" && !/\//.test(x) && x.length > 30), WSOL = "So11111111111111111111111111111111111111112";
let calls = 0; const rpc = async (method, params) => { for (let i = 0; i < 4; i++) { calls++; try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(15000) }); if (r.status === 429) { await new Promise((z) => setTimeout(z, 800 * (i + 1))); continue; } const j = await r.json(); if (j.error) throw new Error(j.error.message); return j.result; } catch (e) { if (i === 3) return null; await new Promise((z) => setTimeout(z, 500)); } } return null; };
const getTx = (s) => rpc("getTransaction", [s, { encoding: "jsonParsed", maxSupportedTransactionVersion: 1, commitment: "confirmed" }]);
async function pool(items, n, f) { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await f(items[k]); } })); return out; }
function deltas(tx, w) { const m = tx?.meta; if (!m || m.err) return null; const keys = (tx.transaction?.message?.accountKeys || []).map((k) => (typeof k === "string" ? k : k.pubkey)), wi = keys.indexOf(w);
  const tok = new Map(), add = (b, s) => { if (b.owner !== w) return; tok.set(b.mint, (tok.get(b.mint) || 0) + s * Number(b.uiTokenAmount?.uiAmount ?? 0)); };
  for (const b of m.preTokenBalances || []) add(b, -1); for (const b of m.postTokenBalances || []) add(b, 1);
  let sol = wi >= 0 ? ((m.postBalances[wi] ?? 0) - (m.preBalances[wi] ?? 0)) / 1e9 : 0; if (tok.has(WSOL)) { sol += tok.get(WSOL); tok.delete(WSOL); }
  return { sol, tok: [...tok].filter(([, v]) => Math.abs(v) > 0) }; }
const T = (t) => (t ? new Date(t * 1000).toISOString().slice(5, 16).replace("T", " ") : "—"), hm = (s) => (s == null ? "—" : s < 120 ? Math.round(s) + "s" : s < 7200 ? Math.round(s / 60) + "m" : (s / 3600).toFixed(1) + "h");
const study = {};
for (const W of WS) {
  // SUCCESSFUL transactions only (Helius getTransactionsForAddress, status filter) — a busy wallet's failed spam is skipped server-side (5 Dec 22:45)
  let sigs = [], txsAll = [], tok = null; for (let p = 0; p < PAGES; p++) { const r = await rpc("getTransactionsForAddress", [W, { transactionDetails: "signatures", limit: 100, sortOrder: "desc", filters: { status: "succeeded" }, ...(tok ? { paginationToken: tok } : {}) }]);
    const d = r?.data || []; for (const x of d) sigs.push({ signature: x.signature, blockTime: x.blockTime, err: null }); tok = r?.paginationToken; if (!tok || d.length < 100) break; }
  txsAll = await pool(sigs, 10, (x) => getTx(x.signature));
  const ok = sigs, recent = sigs; const txs = txsAll, trades = [];
  recent.forEach((s, i) => { const d = deltas(txs[i], W); if (!d) return; for (const [mint, v] of d.tok) { if (v > 0 && d.sol < -0.0005) trades.push({ side: "buy", mint, sol: -d.sol, t: s.blockTime, sig: s.signature }); if (v < 0 && d.sol > 0.0005) trades.push({ side: "sell", mint, sol: d.sol, t: s.blockTime, sig: s.signature }); } });
  const per = new Map(); for (const x of trades) { const c = per.get(x.mint) || { mint: x.mint, buys: [], sells: [] }; c[x.side + "s"].push(x); per.set(x.mint, c); }
  const coins = [...per.values()].filter((c) => c.buys.length).sort((a, b) => Math.min(...b.buys.map((x) => x.t)) - Math.min(...a.buys.map((x) => x.t)));
  console.log(`\n=== WALLET ${W}\nsuccessful txs ${sigs.length} (span ${T(sigs[sigs.length - 1]?.blockTime)} → ${T(sigs[0]?.blockTime)} UTC) · read ${recent.length} · buys ${trades.filter((x) => x.side === "buy").length} · sells ${trades.filter((x) => x.side === "sell").length} · coins bought ${coins.length}`);
  // coin facts: symbol, MC now, creation time (oldest signature of the mint ≈ creation)
  let meta = new Map(); try { for (let i = 0; i < coins.length; i += 50) { const ids = coins.slice(i, i + 50).map((c) => c.mint).join(","); const r = await fetch("https://lite-api.jup.ag/tokens/v2/search?query=" + ids, { signal: AbortSignal.timeout(10000) }); for (const x of await r.json()) meta.set(x.id, x); } } catch {}
  const studied = coins.slice(0, 20), pre = new Map();
  for (const c of studied) { const b0 = c.buys.reduce((a, x) => (x.t < a.t ? x : a)); c.first = b0;
    const bef = await rpc("getSignaturesForAddress", [c.mint, { limit: 30, before: b0.sig }]) || []; c.nBefore = bef.length;
    let oldest = bef.length ? bef[bef.length - 1] : null; if (bef.length === 30) { let bb = bef[bef.length - 1].signature; for (let p = 0; p < 5; p++) { const r = await rpc("getSignaturesForAddress", [c.mint, { limit: 1000, before: bb }]); if (!r?.length) break; oldest = r[r.length - 1]; bb = oldest.signature; c.nBefore += r.length; if (r.length < 1000) break; } }
    c.created = oldest?.blockTime ?? b0.t; c.ageAtBuy = b0.t - c.created;
    const btx = await pool(bef.filter((s) => !s.err), 8, (s) => getTx(s.signature));
    c.buyersBefore = new Set(); btx.forEach((tx) => { if (!tx) return; const fp = tx.transaction?.message?.accountKeys?.[0]; const p = typeof fp === "string" ? fp : fp?.pubkey; if (!p || p === W) return; const d = deltas(tx, p); if (d && d.tok.some(([m, v]) => m === c.mint && v > 0)) c.buyersBefore.add(p); });
    for (const p of c.buyersBefore) pre.set(p, (pre.get(p) || 0) + 1); }
  let solUsd = 230; try { const r = await fetch("https://lite-api.jup.ag/price/v3?ids=So11111111111111111111111111111111111111112"); solUsd = (await r.json())["So11111111111111111111111111111111111111112"].usdPrice || solUsd; } catch {}
  for (const c of studied) { try { const oldest = await rpc("getSignaturesForAddress", [c.mint, { limit: 1, before: undefined }]); } catch {} }
  const allBuys = trades.filter((x) => x.side === "buy"), sizes = allBuys.map((x) => x.sol).sort((a, b) => a - b), q = (f) => sizes.length ? sizes[Math.floor(f * (sizes.length - 1))].toFixed(4) : "—";
  console.log(`buy sizes SOL: min ${q(0)} · 25% ${q(0.25)} · median ${q(0.5)} · 75% ${q(0.75)} · max ${q(1)} · most common ${(() => { const m = new Map(); for (const v of sizes) m.set(v.toFixed(4), (m.get(v.toFixed(4)) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => k + "×" + n).join(" "); })()}`);
  const mcb = []; for (const x of allBuys) { const tx = txs[recent.findIndex((s) => s.signature === x.sig)]; const d = tx ? deltas(tx, W) : null; const t = d?.tok.find(([m]) => m === x.mint); if (t && t[1] > 0) mcb.push((x.sol / t[1]) * 1e9 * solUsd); }
  mcb.sort((a, b) => a - b); const qm = (f) => mcb.length ? "$" + Math.round(mcb[Math.floor(f * (mcb.length - 1))] / 1000) + "K" : "—";
  console.log(`market cap at its buys (1bn supply, SOL $${solUsd.toFixed(0)}): 10% ${qm(0.1)} · 25% ${qm(0.25)} · median ${qm(0.5)} · 75% ${qm(0.75)} · 90% ${qm(0.9)}`);
  const ages = studied.filter((c) => c.ageAtBuy != null).map((c) => c.ageAtBuy).sort((a, b) => a - b); console.log("coin age at its first buy (studied coins):", ages.map(hm).join(" "));
  const sold = coins.filter((c) => c.sells.length), pnl = sold.map((c) => c.sells.reduce((a, x) => a + x.sol, 0) - c.buys.reduce((a, x) => a + x.sol, 0)), holds = sold.map((c) => Math.max(...c.sells.map((x) => x.t)) - Math.min(...c.buys.map((x) => x.t))).sort((a, b) => a - b);
  console.log(`coins bought ${coins.length} · fully/partly sold ${sold.length} · winners ${pnl.filter((v) => v > 0).length} · losers ${pnl.filter((v) => v <= 0).length} · net SOL on sold coins ${pnl.reduce((a, b) => a + b, 0).toFixed(3)} · hold median ${holds.length ? hm(holds[Math.floor(holds.length / 2)]) : "—"} · buys per coin median ${(() => { const b = coins.map((c) => c.buys.length).sort((a, b) => a - b); return b[Math.floor(b.length / 2)]; })()}`);
  console.log("coin | first buy (UTC) | coin age at buy | txs on coin before | SOL in | SOL out | result | held | MC now");
  for (const c of coins.slice(0, 30)) { const m = meta.get(c.mint) || {}, si = c.buys.reduce((a, x) => a + x.sol, 0), so = c.sells.reduce((a, x) => a + x.sol, 0), b0 = c.first || c.buys[0], lastSell = c.sells.length ? Math.max(...c.sells.map((x) => x.t)) : null;
    console.log(`${(m.symbol || c.mint.slice(0, 6)).slice(0, 12)} ${c.mint.slice(0, 6)} | ${T(b0.t)} | ${c.ageAtBuy != null ? hm(c.ageAtBuy) : "—"} | ${c.nBefore ?? "—"} | ${si.toFixed(3)} | ${so.toFixed(3)} | ${c.sells.length ? (so - si >= 0 ? "+" : "") + (so - si).toFixed(3) : "held/unsold"} | ${lastSell ? hm(lastSell - b0.t) : "—"} | ${m.mcap ? "$" + Math.round(m.mcap / 1000) + "K" : "?"} ${m.launchpad || ""}`); }
  const rep = [...pre].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]);
  console.log(`wallets that bought in the 30 txs before this wallet, on 2+ of its ${studied.length} studied coins: ${rep.length}`); for (const [p, n] of rep.slice(0, 25)) console.log("  ", p, n + " coins");
  // funding: oldest signatures → the first incoming SOL transfer
  const old = null; if (old) { const tx = await getTx(old.signature); const ins = (tx?.transaction?.message?.instructions || []).filter((x) => x.parsed?.type === "transfer" && x.parsed.info?.destination === W);
    console.log("oldest tx", T(old.blockTime), ins.length ? "funded by " + ins[0].parsed.info.source + " " + (ins[0].parsed.info.lamports / 1e9) + " SOL" : "(oldest tx is not a plain SOL transfer in: " + (tx?.transaction?.message?.instructions || []).map((x) => x.program || x.programId?.slice(0, 6)).join(",") + ")"); } else console.log("more than 3000 signatures: funding not reached");
  study[W] = { coins: new Set(coins.map((c) => c.mint)), pre };
}
if (WS.length === 2) { const [a, b] = WS.map((w) => study[w]); const both = [...a.coins].filter((m) => b.coins.has(m)); console.log(`\nCOINS BOTH BOUGHT: ${both.length}`, both.slice(0, 20).join(" "));
  const shared = [...a.pre.keys()].filter((p) => b.pre.has(p)); console.log(`wallets that bought before BOTH (on any studied coin): ${shared.length}`, shared.slice(0, 20).join(" "));
  console.log("is W2 among the wallets buying before W1:", a.pre.has(WS[1]), "· W1 before W2:", b.pre.has(WS[0])); }
console.log("\nrpc calls", calls);
