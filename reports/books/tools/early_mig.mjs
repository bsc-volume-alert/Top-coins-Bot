// READ-ONLY (7 Dec 2026, owner: "early coin behaviour in the first 60–180 seconds → the coin migrating… holder count, fresh wallets, every piece
// of information… use Helius… go full out"). STEP 2 of EARLYMIG.md. No writes anywhere; Helius key read from /root/older/.env, never printed.
// Universe: pump.fun coins first measured by the old bot's looks 26 Nov 00:00 → 6 Dec 12:00 UK (nc_checks, lp = pump.fun).
//   migrated = a PumpSwap pool first seen for it (coins.first_seen, pump_origin set); the rest = not migrated (the feed ran until 13:19 UK 6 Dec).
// Sample: every coin gets a fixed pseudo-random rank from (seed, mint); the work list interleaves 1 migrated : 2 not migrated in rank order.
//   A job reads items [offset, offset+count) of that list, so successive jobs extend the same sample without overlap.
// Per coin (Helius getTransactionsForAddress on the mint, oldest first, successful only, full detail) every transaction from creation to 180 s
//   (or to the migration, whichever is first). Readings at 10/20/30/60/90/120/180 s, ONLY if the cut is before the migration:
//   market cap (SOL; × SOL price later), buys, sells, buyers, sellers, SOL in/out, largest buy, holders (curve excluded), top-10 / top-1 %,
//   dev % held, share of the dev's tokens sold, fees paid (base+priority), repeat buyers.
// Per coin once: dev launch buy (SOL, % supply), creation-slot bundle (wallets, %), snipers ≤2 slots (wallets, %),
//   the first 15 buyers (in order) — each wallet's FIRST-EVER transaction (age at its buy; fresh <1 h / <24 h) and its funder (the account whose
//   SOL fell in that first transaction); buyers sharing a funder; buyers funded by the creator or the creator's funder; creator wallet age + funder.
// Outcome: migrated, seconds to migration (pool first seen), 6-h peak market cap after migration (USD, from bars), reached $100K (nc_runners).
// Output lines: "C,…" one per coin, "K,…" one per coin × cut (headers printed first). Stops cleanly at MAXMIN minutes.
// usage: node early_mig.mjs <database> [seed=7] [offset=0] [count=300] [conc=4] [maxmin=13]
import Database from "better-sqlite3"; import { readFileSync } from "node:fs"; import { createHash } from "node:crypto";
let key = null; try { const m = readFileSync("/root/older/.env", "utf8").match(/^\s*HELIUS_API_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) key = m[1]; } catch {}
if (!key) { console.log("no Helius key found — stop"); process.exit(0); }
const RPC = "https://mainnet.helius-rpc.com/?api-key=" + key;
const A = process.argv.slice(2), DBP = A[0], [SEED, OFF, CNT, CONC, MAXMIN] = [A[1] ?? "7", +(A[2] ?? 0), +(A[3] ?? 300), +(A[4] ?? 4), +(A[5] ?? 13)];
const T0 = Date.now(), deadline = T0 + MAXMIN * 60000, WSOL = "So11111111111111111111111111111111111111112";
const db = new Database(DBP, { readonly: true, fileMustExist: true });
const sec = (t) => (t == null ? null : t > 1e12 ? t / 1000 : t);
const uk = (t) => new Date(t * 1000).toLocaleString("en-GB", { timeZone: "Europe/London", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" }).replace(",", "");
const FROM = Date.UTC(2026, 10, 26, 0, 0) / 1000, TO = Date.UTC(2026, 11, 6, 12, 0) / 1000; // UK = UTC in Nov/Dec
// ---- universe
const first = new Map();
for (const r of db.prepare("SELECT t, mint, j FROM nc_checks WHERE t >= ? AND t < ?").iterate(FROM, TO)) {
  if (first.has(r.mint)) continue; let lp = null; try { lp = JSON.parse(r.j).lp; } catch {} first.set(r.mint, lp === "pump.fun" ? r.t : null);
}
const mig = new Map(); for (const r of db.prepare("SELECT mint, create_ts, first_seen FROM coins WHERE pump_origin IS NOT NULL AND first_seen IS NOT NULL").iterate()) mig.set(r.mint, { ct: sec(r.create_ts), fs: sec(r.first_seen) });
const runners = new Map(); try { for (const r of db.prepare("SELECT mint, peak, t, created FROM nc_runners").iterate()) runners.set(r.mint, r); } catch {}
const rank = (m) => createHash("sha1").update(SEED + ":" + m).digest().readUInt32BE(0);
const M = [], N = []; for (const [m, t] of first) if (t != null) (mig.has(m) ? M : N).push(m);
M.sort((a, b) => rank(a) - rank(b)); N.sort((a, b) => rank(a) - rank(b));
const LIST = []; for (let i = 0, j = 0; i < M.length || j < N.length;) { if (i < M.length) LIST.push(M[i++]); for (let k = 0; k < 2 && j < N.length; k++) LIST.push(N[j++]); }
const WORK = LIST.slice(OFF, OFF + CNT);
console.log(`== EARLY-MIG chain read · universe pump.fun ${M.length + N.length} (migrated ${M.length}, not ${N.length}) · seed ${SEED} · items ${OFF}–${OFF + WORK.length - 1} of ${LIST.length} · conc ${CONC}`);
// ---- rpc
let calls = 0, r429 = 0, fails = 0;
const rpc = async (method, params) => { for (let i = 0; i < 6; i++) { calls++; try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  if (r.status === 429) { r429++; await new Promise((z) => setTimeout(z, 600 * (i + 1))); continue; } const j = await r.json(); if (j.error) { fails++; if (fails <= 4) console.log(`RPCERR,${method},${JSON.stringify(j.error).replace(/https?:\S+/g, "<url>").slice(0, 300)}`); return null; } return j.result; } catch { await new Promise((z) => setTimeout(z, 400)); } } fails++; return null; };
let taken = 0;
async function pool(items, n, f) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length && Date.now() < deadline) { const k = i++; taken = i; try { await f(items[k]); } catch (e) { console.log(`ERR,${items[k]},${String(e?.message || e).replace(/https?:\S+/g, "<url>").slice(0, 120)}`); } } })); }
const keysOf = (tx) => (tx.transaction?.message?.accountKeys || []).map((k) => (typeof k === "string" ? k : k.pubkey));
function moves(tx, mint) { const m = tx.meta, keys = keysOf(tx), tok = new Map(), ws = new Map(), out = new Map();
  for (const b of m.preTokenBalances || []) { const v = Number(b.uiTokenAmount.uiAmount || 0); if (b.mint === mint) tok.set(b.owner, (tok.get(b.owner) || 0) - v); if (b.mint === WSOL) ws.set(b.owner, (ws.get(b.owner) || 0) - v); }
  for (const b of m.postTokenBalances || []) { const v = Number(b.uiTokenAmount.uiAmount || 0); if (b.mint === mint) tok.set(b.owner, (tok.get(b.owner) || 0) + v); if (b.mint === WSOL) ws.set(b.owner, (ws.get(b.owner) || 0) + v); }
  for (const [o, d] of tok) { if (Math.abs(d) < 1e-6) continue; const i = keys.indexOf(o); out.set(o, { d, sol: (i >= 0 ? (m.postBalances[i] - m.preBalances[i]) / 1e9 : 0) + (ws.get(o) || 0) }); } return out; }
// first-ever transaction of a wallet: age + funder (account whose lamports fell most in it, not the wallet itself)
const walletCache = new Map();
async function walletFirst(w) { if (walletCache.has(w)) return walletCache.get(w);
  const r = await rpc("getTransactionsForAddress", [w, { transactionDetails: "full", limit: 1, sortOrder: "asc", encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }]);
  const x = r?.data?.[0]; let res = null;
  if (x) { const keys = keysOf(x), pre = x.meta?.preBalances || [], post = x.meta?.postBalances || []; let fund = null, best = 0; keys.forEach((k, i) => { const d = (pre[i] || 0) - (post[i] || 0); if (k !== w && d > best) { best = d; fund = k; } }); res = { t: x.blockTime, funder: fund }; }
  walletCache.set(w, res); return res; }
const CUTS = [10, 20, 30, 60, 90, 120, 180];
const barsQ = db.prepare("SELECT m, h FROM bars WHERE mint = ? AND m >= ? AND m <= ? AND src != 'backfill-rejected'");
function peak6h(m, fs) { let B = barsQ.all(m, Math.floor(fs / 60), Math.floor((fs + 21600) / 60)); if (!B.length) B = barsQ.all(m, fs - 60, fs + 21600); let pk = 0; for (const b of B) pk = Math.max(pk, b.h * 1e9); return B.length ? Math.round(pk) : ""; }
console.log("C,mint,first_look_uk,migrated,s_to_mig,peak6h_usd,reached100k,created_uk,n_tx_read,dev,dev_buy_sol,dev_buy_pct,bundle_w,bundle_pct,snip_w,snip_pct,creator_age_h,first15_n,fresh1h,fresh24h,fresh_median_age_h,shared_funder_max,funded_by_creator,funded_by_creator_funder,creator_funder_is_buyer_funder,status");
console.log("K,mint,cut_s,mc_sol,buys,sells,buyers,sellers,sol_in,sol_out,max_buy_sol,holders,top10_pct,top1_pct,dev_held_pct,dev_sold_share,fees_sol,repeat_buyers,last_trade_s");
let done = 0;
async function study(mint) {
  const g = mig.get(mint), run = runners.get(mint);
  const txs = []; let tok = null, t0 = null, stop = false, capped = false;
  for (let p = 0; p < 25 && !stop; p++) { if (p === 24) capped = true;
    const r = await rpc("getTransactionsForAddress", [mint, { transactionDetails: "full", limit: 100, sortOrder: "asc", encoding: "jsonParsed", maxSupportedTransactionVersion: 1, filters: { status: "succeeded" }, ...(tok ? { paginationToken: tok } : {}) }]);
    const d = r?.data || []; for (const x of d) { if (t0 == null) t0 = x.blockTime; if (x.blockTime - t0 > 180 || (g && x.blockTime >= g.fs)) { stop = true; break; } txs.push(x); }
    tok = r?.paginationToken; if (!tok || !d.length) { capped = false; break; } }
  if (stop) capped = false;
  const lookT = first.get(mint);
  if (!txs.length) { console.log(`C,${mint},${uk(lookT)},${g ? 1 : 0},,,,,0,,,,,,,,,,,,,,,,,no_tx`); return; }
  const s0 = txs[0].slot, tMig = g ? g.fs - t0 : null;
  // creation: curve = owner with the biggest token gain in tx 0 (gets the supply); dev = signer who bought in tx 0 (or first buyer if none)
  const mv0 = moves(txs[0], mint); let curve = null, cg = 0; for (const [o, v] of mv0) if (v.d > cg) { cg = v.d; curve = o; }
  const signer0 = keysOf(txs[0])[0]; let dev = signer0, devBuySol = 0, devBuyTok = 0;
  const bal = new Map(), buyCount = new Map(), firstBuyT = new Map(), order = [];
  let bundleTok = 0, bundleW = new Set(), snipTok = 0, snipW = new Set(), devSoldTok = 0, devTok = 0;
  const S = { buys: 0, sells: 0, buyers: new Set(), sellers: new Set(), solIn: 0, solOut: 0, maxBuy: 0, fees: 0, px: null, lastT: 0 };
  const cutRows = []; let ci = 0;
  const snap = (cut) => { const hs = [...bal].filter(([o, v]) => o !== curve && v > 1).sort((p, q) => q[1] - p[1]);
    const top10 = hs.slice(0, 10).reduce((s, [, v]) => s + v, 0) / 1e7, top1 = hs.length ? hs[0][1] / 1e7 : 0, rep = [...buyCount.values()].filter((n) => n >= 2).length;
    cutRows.push(`K,${mint},${cut},${S.px != null ? (S.px * 1e9).toFixed(1) : ""},${S.buys},${S.sells},${S.buyers.size},${S.sellers.size},${S.solIn.toFixed(3)},${S.solOut.toFixed(3)},${S.maxBuy.toFixed(3)},${hs.length},${top10.toFixed(2)},${top1.toFixed(2)},${((bal.get(dev) || 0) / 1e7).toFixed(2)},${devTok > 0 ? (devSoldTok / devTok).toFixed(3) : ""},${S.fees.toFixed(4)},${rep},${S.lastT}`); };
  txs.forEach((x, k) => {
    const age = x.blockTime - t0; while (ci < CUTS.length && age >= CUTS[ci]) { if (tMig == null || CUTS[ci] < tMig) snap(CUTS[ci]); ci++; }
    S.fees += (x.meta?.fee || 0) / 1e9;
    for (const [o, v] of moves(x, mint)) { bal.set(o, (bal.get(o) || 0) + v.d); if (o === curve) continue;
      if (v.d > 0 && v.sol < -0.0005) { // buy
        if (k === 0 && o === signer0) { devBuySol += -v.sol; devBuyTok += v.d; devTok += v.d; continue; }
        if (o === dev) { devTok += v.d; continue; }
        S.buys++; S.buyers.add(o); S.solIn += -v.sol; S.maxBuy = Math.max(S.maxBuy, -v.sol); S.px = -v.sol / v.d; S.lastT = age; buyCount.set(o, (buyCount.get(o) || 0) + 1);
        if (!firstBuyT.has(o)) { firstBuyT.set(o, x.blockTime); order.push(o); }
        if (x.slot === s0) { bundleTok += v.d; bundleW.add(o); } if (x.slot - s0 <= 2) { snipTok += v.d; snipW.add(o); } }
      else if (v.d < 0) { if (o === dev) devSoldTok += -v.d; else { S.sells++; S.sellers.add(o); } if (v.sol > 0) { S.solOut += v.sol; S.px = v.sol / -v.d; S.lastT = age; } } } });
  const lastAge = txs.at(-1).blockTime - t0; while (ci < CUTS.length) { if ((tMig == null || CUTS[ci] < tMig) && lastAge < CUTS[ci] && !capped) snap(CUTS[ci]); ci++; }
  // wallets: first 15 buyers + creator
  const f15 = order.slice(0, 15); const info = await Promise.all(f15.map((w) => walletFirst(w))); const cre = await walletFirst(dev);
  const ages = f15.map((w, i) => (info[i] && info[i].t ? (firstBuyT.get(w) - info[i].t) / 3600 : null)).filter((x) => x != null).sort((a, b) => a - b);
  const funders = new Map(); info.forEach((x) => { if (x?.funder) funders.set(x.funder, (funders.get(x.funder) || 0) + 1); });
  const byCre = info.filter((x) => x?.funder === dev).length, byCreF = cre?.funder ? info.filter((x) => x?.funder === cre.funder).length : 0;
  const status = capped ? "capped" : "ok";
  console.log(`C,${mint},${uk(lookT)},${g ? 1 : 0},${tMig ?? ""},${g ? peak6h(mint, g.fs) : ""},${run ? 1 : 0},${uk(t0)},${txs.length},${dev},${devBuySol.toFixed(3)},${(devBuyTok / 1e7).toFixed(2)},${bundleW.size},${(bundleTok / 1e7).toFixed(2)},${snipW.size},${(snipTok / 1e7).toFixed(2)},${cre?.t ? ((t0 - cre.t) / 3600).toFixed(2) : ""},${f15.length},${ages.filter((a) => a < 1).length},${ages.filter((a) => a < 24).length},${ages.length ? ages[ages.length >> 1].toFixed(2) : ""},${funders.size ? Math.max(...funders.values()) : 0},${byCre},${byCreF},${cre?.funder && funders.has(cre.funder) ? 1 : 0},${status}`);
  for (const l of cutRows) console.log(l);
  done++;
}
await pool(WORK, CONC, study);
console.log(`== done ${done} of ${WORK.length} coins in ${((Date.now() - T0) / 60000).toFixed(1)} min · rpc calls ${calls} · 429s ${r429} · failed ${fails} · next offset ${OFF + taken}${Date.now() >= deadline ? " · STOPPED at the time limit" : ""}`);
