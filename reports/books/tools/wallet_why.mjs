// READ-ONLY (6 Dec 2026, owner 04:20 UK: "what are the key features that make them buy a token… sniper, top wallets, insiders, fees, top 10…").
// WHAT THE WALLET COULD SEE WHEN IT BOUGHT. Its coins on one UK day vs a random sample of new coins it skipped (same day, from our universe).
// For each coin the first transactions are read in order (Helius getTransactionsForAddress, oldest first) and only those STRICTLY BEFORE the
// wallet's first buy are used (skipped coins: cut at the same age as a randomly paired bought coin). Measured from those trades:
//  dev buy (SOL, % supply) · bundle = other buyers in the creation slot · snipers = buyers within 2 slots of creation · buyers, buys, sells,
//  SOL in/out, net flow · top-10 buyers' share of supply · dev sold yet? · fees paid by traders (base + priority + tips) · fresh buyers
//  (first 10 buyers: fewer than 20 transactions ever and first one < 1 day before) · price move since launch · creator's past activity ·
//  Twitter/website (Jupiter). Then: bought vs skipped, bought vs skipped-but-active, and WITHIN its coins winners vs losers.
// Helius key from /root/older/.env — never printed. usage: node wallet_why.mjs <database> <wallet> <yyyy-mm-dd UK day> [skipped=300]
import { readFileSync } from "node:fs"; import Database from "better-sqlite3";
let key = null; try { const m = readFileSync("/root/older/.env", "utf8").match(/^\s*HELIUS_API_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) key = m[1]; } catch {}
const RPC = "https://mainnet.helius-rpc.com/?api-key=" + key, a = process.argv.slice(2), DBP = a[0], W = a.find((x) => x.length > 30 && !/\//.test(x)), DAYI = a.find((x) => /^\d{4}-\d\d-\d\d$/.test(x)) || "2026-12-05", NSK = Number(a.find((x) => /^\d+$/.test(x)) || 300);
const DAYB = DAYI.split("-").reverse().join("/"), ukDay = (t) => new Date(t * 1000).toLocaleDateString("en-GB", { timeZone: "Europe/London" });
const WSOL = "So11111111111111111111111111111111111111112", SKIP = new Set([WSOL, "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB"]);
let calls = 0; const rpc = async (method, params) => { for (let i = 0; i < 4; i++) { calls++; try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }); if (r.status === 429) { await new Promise((z) => setTimeout(z, 800)); continue; } const j = await r.json(); if (j.error) return null; return j.result; } catch {} } return null; };
async function pool(items, n, f) { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await f(items[k], k); } })); return out; }
const getTx = (s) => rpc("getTransaction", [s, { encoding: "jsonParsed", maxSupportedTransactionVersion: 1, commitment: "confirmed" }]);
const q = (v, f) => { const s = v.filter((x) => x != null && isFinite(x)).sort((p, r) => p - r); return s.length ? s[Math.floor(f * (s.length - 1))] : null; };
// 1) the wallet's buys that UK day (signatures newest first, read until the day starts)
const dayStart = Date.parse(DAYI + "T00:00:00Z") / 1000 - 3600 * 2, dayEnd = Date.parse(DAYI + "T00:00:00Z") / 1000 + 86400 + 3600 * 2;
let sigs = [], tok = null; for (let p = 0; p < 80; p++) { const r = await rpc("getTransactionsForAddress", [W, { transactionDetails: "signatures", limit: 100, sortOrder: "desc", filters: { status: "succeeded" }, ...(tok ? { paginationToken: tok } : {}) }]); const d = r?.data || []; sigs.push(...d.filter((x) => x.blockTime >= dayStart && x.blockTime <= dayEnd)); tok = r?.paginationToken; if (!tok || !d.length || d.at(-1).blockTime < dayStart) break; }
sigs = sigs.filter((x) => ukDay(x.blockTime) === DAYB);
const wtx = await pool(sigs, 12, (s) => getTx(s.signature)); const first = new Map(), res = new Map();
wtx.forEach((tx, i) => { if (!tx?.meta) return; const keys = tx.transaction.message.accountKeys.map((k) => k.pubkey), wi = keys.indexOf(W); const d = new Map();
  for (const b of tx.meta.preTokenBalances || []) if (b.owner === W) d.set(b.mint, (d.get(b.mint) || 0) - Number(b.uiTokenAmount.uiAmount || 0)); for (const b of tx.meta.postTokenBalances || []) if (b.owner === W) d.set(b.mint, (d.get(b.mint) || 0) + Number(b.uiTokenAmount.uiAmount || 0));
  let sol = wi >= 0 ? (tx.meta.postBalances[wi] - tx.meta.preBalances[wi]) / 1e9 : 0; if (d.has(WSOL)) sol += d.get(WSOL); const mv = [...d].filter(([m, v]) => !SKIP.has(m) && Math.abs(v) > 1e-9); if (mv.length !== 1) return; const [m, v] = mv[0];
  const r = res.get(m) || { in: 0, out: 0 }; if (v > 0 && sol < -0.0005) { r.in += -sol; const f = first.get(m); if (!f || tx.slot < f.slot) first.set(m, { slot: tx.slot, t: tx.blockTime, sol: -sol }); } else if (v < 0 && sol > 0.0005) r.out += sol; res.set(m, r); });
// 2) universe of that day's new coins (our records) — its coins and a random skipped sample
const db = new Database(DBP, { readonly: true }); const uni = new Map();
for (const r of db.prepare("SELECT t, mint, j FROM nc_checks WHERE book = 'NEW-5M' AND t BETWEEN ? AND ?").all(dayStart, dayEnd)) { if (uni.has(r.mint)) continue; let j; try { j = JSON.parse(r.j); } catch { continue; } if (j.age_s == null || ukDay(r.t - j.age_s) !== DAYB) continue; uni.set(r.mint, { created: r.t - j.age_s, j }); }
const bought = [...first.keys()].filter((m) => uni.has(m)), skippedAll = [...uni.keys()].filter((m) => !first.has(m)), skipped = skippedAll.sort(() => Math.random() - 0.5).slice(0, NSK);
console.log(`${W} · ${DAYB}: its coins with a first buy that day ${first.size}, in our universe ${bought.length} · universe ${uni.size} · skipped sample ${skipped.length}`);
const ages = bought.map((m) => first.get(m).t - uni.get(m).created).filter((x) => x >= 0);
// 3) per coin: its first transactions in order, features strictly before the cut
const fresh = new Map(); const isFresh = async (w, t0) => { if (fresh.has(w)) return fresh.get(w); const r = await rpc("getSignaturesForAddress", [w, { limit: 20 }]); const v = r ? r.length < 20 && (t0 - (r.at(-1)?.blockTime ?? t0)) < 86400 : null; fresh.set(w, v); return v; };
async function feat(mint, cutSlot, cutAge) {
  const r = await rpc("getTransactionsForAddress", [mint, { transactionDetails: "signatures", limit: 100, sortOrder: "asc", filters: { status: "succeeded" } }]); const s = r?.data || []; if (!s.length) return null;
  const t0 = s[0].blockTime, slot0 = s[0].slot; const before = s.filter((x) => (cutSlot != null ? x.slot < cutSlot : x.blockTime - t0 <= cutAge)).slice(0, 70); if (!before.length) return null;
  const txs = await pool(before, 8, (x) => getTx(x.signature)); const cre = txs[0]?.transaction?.message?.accountKeys?.[0]?.pubkey ?? null;
  const net = new Map(); let buys = 0, sells = 0, solIn = 0, solOut = 0, fees = 0, devBuyTok = 0, devBuySol = 0, devSold = false, bundleB = new Set(), snipeB = new Set(), buyers = new Set(), firstBuyers = [], pFirst = null, pLast = null;
  txs.forEach((tx, i) => { if (!tx?.meta) return; const keys = tx.transaction.message.accountKeys.map((k) => k.pubkey), p = keys[0]; fees += tx.meta.fee / 1e9;
    for (const ix of tx.transaction.message.instructions) if (ix.parsed?.type === "transfer" && ix.program === "system" && ix.parsed.info.source === p && ix.parsed.info.lamports < 0.05e9 && ix.parsed.info.lamports > 0) fees += ix.parsed.info.lamports / 1e9; // tips
    let dt = 0; for (const b of tx.meta.preTokenBalances || []) if (b.owner === p && b.mint === mint) dt -= Number(b.uiTokenAmount.uiAmount || 0); for (const b of tx.meta.postTokenBalances || []) if (b.owner === p && b.mint === mint) dt += Number(b.uiTokenAmount.uiAmount || 0);
    const sol = (tx.meta.postBalances[0] - tx.meta.preBalances[0]) / 1e9;
    if (dt > 0) { if (p === cre && i === 0) { devBuyTok = dt; devBuySol = -sol; } else { buys++; solIn += Math.max(0, -sol); buyers.add(p); if (firstBuyers.length < 10 && !firstBuyers.includes(p)) firstBuyers.push(p); if (tx.slot === slot0) bundleB.add(p); if (tx.slot - slot0 <= 2) snipeB.add(p); } const px = -sol / dt; if (px > 0) { if (pFirst == null) pFirst = px; pLast = px; } }
    else if (dt < 0) { sells++; solOut += Math.max(0, sol); if (p === cre) devSold = true; const px = sol / -dt; if (px > 0) pLast = px; }
    if (dt) net.set(p, (net.get(p) || 0) + dt); });
  const hold = [...net].filter(([w, v]) => v > 0 && w !== W).map(([, v]) => v).sort((x, y) => y - x);
  const fr = await pool(firstBuyers.filter((w) => w !== W), 5, (w) => isFresh(w, t0));
  let creAct = null; if (cre) { const cs = await rpc("getSignaturesForAddress", [cre, { limit: 1000 }]); creAct = cs ? cs.length : null; }
  return { mint, age: (cutSlot != null ? (before.at(-1).blockTime - t0) : cutAge), nTx: before.length, devBuySol, devPct: devBuyTok / 1e7, bundle: bundleB.size, snipers: snipeB.size, buyers: buyers.size, buys, sells, solIn, solOut, flow: solIn - solOut, top10: hold.slice(0, 10).reduce((x, y) => x + y, 0) / 1e7, devSold, fees, freshPct: fr.length ? (100 * fr.filter(Boolean).length) / fr.length : null, move: pFirst && pLast ? pLast / pFirst : null, creAct };
}
const B = (await pool(bought, 4, async (m) => { const f = await feat(m, first.get(m).slot, null); if (f) { const r = res.get(m); f.net = r.out - r.in; f.firstSol = first.get(m).sol; } return f; })).filter(Boolean);
const S = (await pool(skipped, 4, (m) => feat(m, null, ages.length ? ages[Math.floor(Math.random() * ages.length)] : 7))).filter(Boolean);
let meta = new Map(); try { const all = [...B, ...S].map((x) => x.mint); for (let i = 0; i < all.length; i += 50) { const r = await fetch("https://lite-api.jup.ag/tokens/v2/search?query=" + all.slice(i, i + 50).join(",")); for (const x of await r.json()) meta.set(x.id, x); } } catch {}
for (const x of [...B, ...S]) { const m = meta.get(x.mint) || {}; x.tw = m.twitter ? 1 : 0; x.web = m.website ? 1 : 0; }
const SA = S.filter((x) => x.buys >= 5);
const F = [["coin age at the cut (s)", "age"], ["transactions before", "nTx"], ["dev buy SOL", "devBuySol"], ["dev buy % supply", "devPct"], ["bundle buyers (creation slot)", "bundle"], ["snipers (≤2 slots)", "snipers"], ["distinct buyers", "buyers"], ["buys", "buys"], ["sells", "sells"], ["SOL bought", "solIn"], ["net SOL flow", "flow"], ["top-10 buyers % supply", "top10"], ["fees+tips paid SOL", "fees"], ["fresh buyers % (first 10)", "freshPct"], ["price vs first buy", "move"], ["creator's txs (cap 1000)", "creAct"]];
const f2 = (v) => (v == null ? "—" : Math.abs(v) >= 100 ? Math.round(v) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2)), row = (g, k) => `${f2(q(g.map((x) => x[k]), 0.25))} / ${f2(q(g.map((x) => x[k]), 0.5))} / ${f2(q(g.map((x) => x[k]), 0.75))}`;
console.log(`\nWHAT IT COULD SEE AT ITS BUY (25% / median / 75%) — its coins n=${B.length} | skipped sample n=${S.length} | skipped but ACTIVE (≥5 buys by then) n=${SA.length}`);
for (const [n, k] of F) console.log(`  ${n.padEnd(30)} | ${row(B, k).padEnd(22)} | ${row(S, k).padEnd(22)} | ${row(SA, k)}`);
const share = (g, f) => (g.length ? ((100 * g.filter(f).length) / g.length).toFixed(0) + "%" : "—");
for (const [n, f] of [["dev already sold", (x) => x.devSold], ["has Twitter link", (x) => x.tw], ["has website", (x) => x.web], ["any bundle buyer", (x) => x.bundle > 0], ["dev bought ≥ 1 SOL", (x) => x.devBuySol >= 1]]) console.log(`  ${n.padEnd(30)} | ${share(B, f).padEnd(22)} | ${share(S, f).padEnd(22)} | ${share(SA, f)}`);
const win = B.filter((x) => x.net > 0), lose = B.filter((x) => x.net <= 0);
console.log(`\nWITHIN ITS COINS — winners n=${win.length} (net ${win.reduce((s, x) => s + x.net, 0).toFixed(1)} SOL) vs losers n=${lose.length} (net ${lose.reduce((s, x) => s + x.net, 0).toFixed(1)} SOL), medians:`);
for (const [n, k] of F) console.log(`  ${n.padEnd(30)} | win ${f2(q(win.map((x) => x[k]), 0.5)).toString().padEnd(8)} | lose ${f2(q(lose.map((x) => x[k]), 0.5))}`);
console.log(`  first buy SOL                  | win ${f2(q(win.map((x) => x.firstSol), 0.5))} | lose ${f2(q(lose.map((x) => x.firstSol), 0.5))}`);
console.log(`\nrpc calls ${calls}`);
