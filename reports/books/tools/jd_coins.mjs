// READ-ONLY (9 Dec 2026, owner's go 18:50 UK — side-wallet pilot, step 1): every trade a wallet made in the last N days, grouped per coin:
// its FIRST buy (exact chain order: slot, index in slot), SOL in, tokens, the market cap it paid (price x total supply, in SOL and USD),
// later buys / sells and the result. One COIN line per coin for the next step.
// Helius getTransactionsForAddress with full transactions (100 a call). Key from /root/older/.env — never printed.
// usage: node jd_coins.mjs <database (unused)> <wallet> [days = 4]
import { readFileSync } from "node:fs";
let key = null; try { const m = readFileSync("/root/older/.env", "utf8").match(/^\s*HELIUS_API_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) key = m[1]; } catch {}
const RPC = "https://mainnet.helius-rpc.com/?api-key=" + key, a = process.argv.slice(2), W = a.find((x) => x.length > 30 && !/\//.test(x)), DAYS = Number(a.find((x) => /^\d+(\.\d+)?$/.test(x)) || 4);
const NOW = Math.floor(Date.now() / 1000), FROM = NOW - Math.round(DAYS * 86400), WSOL = "So11111111111111111111111111111111111111112";
const STABLE = new Set(["EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB"]);
let calls = 0, rows = 0; const rpc = async (method, params) => { for (let i = 0; i < 5; i++) { calls++; try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }); if (r.status === 429) { await new Promise((z) => setTimeout(z, 1000)); continue; } const j = await r.json(); if (j.error) { if (i === 4) console.log("rpc error", method, JSON.stringify(j.error).slice(0, 160)); continue; } return j.result; } catch {} } return null; };
async function pool(items, n, f) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; await f(items[k], k); } })); }
const UK = (t) => new Date(t * 1000).toLocaleString("en-GB", { timeZone: "Europe/London", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
const txs = []; let tok = null, pages = 0, more = false;
for (; pages < 80; pages++) { const r = await rpc("getTransactionsForAddress", [W, { transactionDetails: "full", limit: 100, sortOrder: "desc", filters: { status: "succeeded", blockTime: { gte: FROM } }, maxSupportedTransactionVersion: 1, encoding: "jsonParsed", ...(tok ? { paginationToken: tok } : {}) }]);
  const d = r?.data || []; rows += d.length; txs.push(...d); tok = r?.paginationToken; if (!tok || !d.length) break; if (pages === 79) more = true; }
console.log(`${W} — last ${DAYS} days (${UK(FROM)} → ${UK(NOW)} UK): ${txs.length} successful transactions, ${pages + 1} pages${more ? " — PAGE LIMIT REACHED, older part not read" : ""}`);
const coins = new Map(); let stableMoves = 0, multi = 0;
for (const tx of txs) { const m = tx.meta; if (!m || m.err) continue; const keys = (tx.transaction?.message?.accountKeys || []).map((k) => (typeof k === "string" ? k : k.pubkey)), wi = keys.indexOf(W), d = new Map();
  for (const b of m.preTokenBalances || []) if (b.owner === W) d.set(b.mint, (d.get(b.mint) || 0) - Number(b.uiTokenAmount.uiAmount || 0));
  for (const b of m.postTokenBalances || []) if (b.owner === W) d.set(b.mint, (d.get(b.mint) || 0) + Number(b.uiTokenAmount.uiAmount || 0));
  let sol = wi >= 0 ? (m.postBalances[wi] - m.preBalances[wi]) / 1e9 : 0; if (d.has(WSOL)) sol += d.get(WSOL);
  const st = [...d].filter(([k, v]) => STABLE.has(k) && Math.abs(v) > 1e-6); if (st.length) stableMoves++;
  const mv = [...d].filter(([k, v]) => k !== WSOL && !STABLE.has(k) && Math.abs(v) > 1e-9); if (!mv.length) continue; if (mv.length !== 1) { multi++; continue; }
  const [mint, v] = mv[0], sig = tx.transaction?.signatures?.[0], e = { slot: tx.slot, ix: tx.transactionIndex ?? null, t: tx.blockTime, sig, sol, tok: v, stable: st.length > 0 };
  if (v > 0 && sol < -0.0005) e.s = "B"; else if (v < 0 && sol > 0.0005) e.s = "S"; else e.s = v > 0 ? "in" : "out"; // in/out = transfer or a swap not paid in SOL
  (coins.get(mint) || coins.set(mint, []).get(mint)).push(e); }
const list = []; for (const [mint, ev] of coins) { ev.sort((x, y) => x.slot - y.slot || (x.ix ?? 0) - (y.ix ?? 0)); const buys = ev.filter((e) => e.s === "B"), sells = ev.filter((e) => e.s === "S"); list.push({ mint, ev, buys, sells, first: buys[0] || null }); }
let solUsd = null; try { const r = await fetch("https://lite-api.jup.ag/price/v3?ids=" + WSOL); const j = await r.json(); solUsd = Number(j?.[WSOL]?.usdPrice) || null; } catch {}
await pool(list, 8, async (c) => { const s = await rpc("getTokenSupply", [c.mint]); c.supply = s?.value?.uiAmount ?? null; const as = await rpc("getAsset", [c.mint]); c.sym = (as?.content?.metadata?.symbol || "").replace(/\s+/g, "_").slice(0, 14) || "?"; c.name = (as?.content?.metadata?.name || "").slice(0, 24); });
const f = (x, d = 2) => (x == null || !isFinite(x) ? "—" : x.toFixed(d)), K = (x) => (x == null || !isFinite(x) ? "—" : x >= 1e6 ? "$" + (x / 1e6).toFixed(2) + "M" : "$" + (x / 1e3).toFixed(1) + "K");
const withBuy = list.filter((c) => c.first).sort((x, y) => x.first.slot - y.first.slot);
console.log(`coins touched ${list.length} · with a SOL buy in the window ${withBuy.length} · txs with stablecoin moves ${stableMoves} · multi-token txs skipped ${multi} · SOL/USD now ${f(solUsd)} (market caps use TODAY's SOL price — approximate) · rpc calls ${calls} · full rows ${rows}`);
console.log("\nPER COIN (oldest first): first buy UK time | ticker | SOL in first buy | market cap at his first buy | buys / sells | SOL in → out | sold % | seconds first buy → first sell");
for (const c of withBuy) { const b = c.first, price = b.sol < 0 ? -b.sol / b.tok : null, mcSol = price != null && c.supply ? price * c.supply : null; c.mcUsd = mcSol != null && solUsd ? mcSol * solUsd : null; c.mcSol = mcSol;
  const inS = c.buys.reduce((s, e) => s - e.sol, 0), outS = c.sells.reduce((s, e) => s + e.sol, 0), inT = c.buys.reduce((s, e) => s + e.tok, 0), outT = c.sells.reduce((s, e) => s - e.tok, 0), fs = c.sells.find((e) => e.slot >= b.slot);
  console.log(`${UK(b.t)} | ${c.sym.padEnd(12)} | ${f(-b.sol, 3)} SOL | ${K(c.mcUsd)} (${f(mcSol, 0)} SOL) | ${c.buys.length} / ${c.sells.length} | ${f(inS)} → ${f(outS)} | ${inT > 0 ? Math.round((100 * outT) / inT) : "—"}% | ${fs ? fs.t - b.t : "—"} | ${c.mint}`); }
const mcs = withBuy.map((c) => c.mcUsd).filter((x) => x != null).sort((x, y) => x - y), q = (p) => (mcs.length ? mcs[Math.min(mcs.length - 1, Math.floor(p * mcs.length))] : null);
console.log(`\nENTRY MARKET CAP: median ${K(q(0.5))} · quarter points ${K(q(0.25))} / ${K(q(0.75))} · under $20K ${mcs.filter((x) => x < 2e4).length} · $20–40K ${mcs.filter((x) => x >= 2e4 && x < 4e4).length} · $40–60K ${mcs.filter((x) => x >= 4e4 && x < 6e4).length} · $60–100K ${mcs.filter((x) => x >= 6e4 && x < 1e5).length} · $100K+ ${mcs.filter((x) => x >= 1e5).length}`);
const sizes = withBuy.map((c) => -c.first.sol).sort((x, y) => x - y); console.log(`FIRST-BUY SIZE: median ${f(sizes[Math.floor(sizes.length / 2)], 3)} SOL · smallest ${f(sizes[0], 3)} · largest ${f(sizes.at(-1), 3)}`);
const byDay = new Map(); for (const c of withBuy) { const d = UK(c.first.t).slice(0, 6); byDay.set(d, (byDay.get(d) || 0) + 1); } console.log("COINS FIRST BOUGHT PER UK DAY: " + [...byDay].map(([d, n]) => `${d} ${n}`).join(" · "));
const other = list.filter((c) => !c.first); if (other.length) console.log(`coins with no SOL buy in the window (sold only / transfers / non-SOL swaps): ${other.length} — ` + other.slice(0, 12).map((c) => `${c.sym}:${c.ev.map((e) => e.s).join("")}`).join(" "));
console.log("\nCOIN lines: mint slot index time signature sol tokens supply mcUsd ticker");
for (const c of withBuy) console.log(`COIN ${c.mint} ${c.first.slot} ${c.first.ix ?? "-"} ${c.first.t} ${c.first.sig} ${f(-c.first.sol, 4)} ${c.first.tok} ${c.supply ?? "-"} ${c.mcUsd != null ? Math.round(c.mcUsd) : "-"} ${c.sym}`);
