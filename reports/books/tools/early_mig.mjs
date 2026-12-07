// READ-ONLY (7 Dec 2026, owner: "early coin behaviour in the first 60–180 seconds → the coin migrating… holder count, fresh wallets, every piece
// of information… use Helius… go full out"). STEP 2 of EARLYMIG.md, v2 after ChatGPT's design review (7 Dec ~13:20 UK).
// No writes; Helius key read from /root/older/.env, never printed.
// TRADES come from pump.fun's own TradeEvent / CreateEvent records (same decoding as src/flip/chaincheck.mjs, copied here so the tool is
// self-contained): user, buy/sell, SOL, tokens, curve virtual reserves after each swap (→ price, market cap in SOL, curve progress).
// Universe: pump.fun coins first measured by the old bot's looks 26 Nov 00:00 → 6 Dec 12:00 UK; migrated = PumpSwap pool first seen
// (coins.first_seen). Sample: fixed pseudo-random rank from (seed, mint); list interleaves 1 migrated : 2 not; a job reads [offset, offset+count).
// Weights: header prints the population counts, so each case can be weighted back (migrants are ~1.6% of launches).
// Per coin: every transaction from creation to the migration (migrated coins) or to 600 s (the rest), up to 4,000. Per cut (10/20/30/60/90/120/180 s) — trades strictly before t0+cut, only
// while not yet migrated — features + an EXECUTABLE-ENTRY replay: entry = the curve price at cut+2 s (latency; last trade at or before it — the curve
// can be bought at any time); if the coin migrates first → missed. Frozen exit (chain prices): take profit at 2× (filled at 2×), stop at −30% (filled at the price of the
// trade that crossed it — the gap counts), else the last price within 30 min of entry. After migration the path continues on 1-minute bars
// (USD, converted with this coin's SOL/USD at migration; a bar that touches both barriers counts as the stop). No costs here (add in analysis).
// Wallets: the 12 largest buyers (SOL) in the first 60 s + the creator: first-ever transaction (oldest-first), whether the wallet signed it, and
// its funder (the account whose SOL fell most in that transaction). Cached within the job.
// usage: node early_mig.mjs <database> [seed=7] [offset=0] [count=300] [conc=8] [maxmin=13]   ·   node early_mig.mjs <database> list [n] → prints the sample list (saved as tools/earlymig_sample.csv)
import Database from "better-sqlite3"; import { readFileSync, existsSync } from "node:fs"; import { createHash } from "node:crypto"; import { gzipSync } from "node:zlib"; import { execSync } from "node:child_process";
let key = null; try { const m = readFileSync("/root/older/.env", "utf8").match(/^\s*HELIUS_API_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) key = m[1]; } catch {}
if (!key) { console.log("no Helius key found — stop"); process.exit(0); }
const RPC = "https://mainnet.helius-rpc.com/?api-key=" + key;
const A = process.argv.slice(2), DBP = A[0], [SEED, OFF, CNT, CONC, MAXMIN] = [A[1] ?? "7", +(A[2] ?? 0), +(A[3] ?? 300), +(A[4] ?? 8), +(A[5] ?? 13)];
const T00 = Date.now(); let T0 = Date.now(), deadline = T0 + MAXMIN * 60000;
const db = new Database(DBP, { readonly: true, fileMustExist: true });
const sec = (t) => (t == null ? null : t > 1e12 ? t / 1000 : t);
const uk = (t) => new Date(t * 1000).toLocaleString("en-GB", { timeZone: "Europe/London", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" }).replace(",", "");
// ---------- pump.fun event decoding (from src/flip/chaincheck.mjs v2)
const PUMP = "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P";
const TRADE = Buffer.from([189, 219, 127, 211, 78, 230, 97, 238]), CREATE = Buffer.from([27, 114, 169, 77, 222, 235, 99, 118]), EVENT_IX = Buffer.from([0xe4, 0x45, 0xa5, 0x2e, 0x51, 0xcb, 0x9a, 0x1d]);
const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const b58 = (buf) => { let n = BigInt("0x" + (Buffer.from(buf).toString("hex") || "0")), s = ""; while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; } for (const x of buf) { if (x === 0) s = "1" + s; else break; } return s; };
const b58dec = (s) => { let n = 0n; for (const c of s) { const i = B58.indexOf(c); if (i < 0) throw new Error("b58"); n = n * 58n + BigInt(i); } let h = n.toString(16); if (h.length % 2) h = "0" + h; const out = n === 0n ? Buffer.alloc(0) : Buffer.from(h, "hex"); let z = 0; for (const c of s) { if (c === "1") z++; else break; } return Buffer.concat([Buffer.alloc(z), out]); };
const pk = (b, o) => b58(b.subarray(o, o + 32)), u64 = (b, o) => Number(b.readBigUInt64LE(o));
function decodeTrade(p) { if (p.length < 32 + 8 + 8 + 1 + 32 + 8 + 16) return null; let o = 0; const mint = pk(p, o); o += 32; const sol = u64(p, o) / 1e9; o += 8; const tok = u64(p, o) / 1e6; o += 8; const buy = p[o] === 1; o += 1; const user = pk(p, o); o += 32; o += 8; return { mint, sol, tok, buy, user, vS: u64(p, o) / 1e9, vT: u64(p, o + 8) / 1e6, rT: p.length >= o + 32 ? u64(p, o + 24) / 1e6 : null }; }
const decodeCreate = (p) => { try { let o = 0; const str = () => { const n = p.readUInt32LE(o); o += 4; const s = p.subarray(o, o + n).toString("utf8"); o += n; return s; }; str(); str(); str(); return { mint: pk(p, o), user: pk(p, o + 64), creator: pk(p, o + 96) }; } catch { return null; } };
function eventsOf(tx) {
  const dec = (buf, out) => { if (buf.length < 16) return; const d = buf.subarray(0, 8), p = buf.subarray(8); if (d.equals(TRADE)) { const e = decodeTrade(p); if (e) out.push({ kind: "trade", ...e }); } else if (d.equals(CREATE)) { const e = decodeCreate(p); if (e) out.push({ kind: "create", ...e }); } };
  const fromLogs = [], stack = []; let truncated = false;
  for (const l of tx.meta?.logMessages || []) { const inv = l.match(/^Program (\w+) invoke/); if (inv) { stack.push(inv[1]); continue; } if (/^Program \w+ (success|failed)/.test(l)) { stack.pop(); continue; } if (l === "Log truncated") truncated = true;
    if (l.startsWith("Program data: ") && stack.at(-1) === PUMP) { try { dec(Buffer.from(l.slice(14), "base64"), fromLogs); } catch {} } }
  const keys = [...(tx.transaction?.message?.accountKeys || []), ...(tx.meta?.loadedAddresses?.writable || []), ...(tx.meta?.loadedAddresses?.readonly || [])].map((k) => (typeof k === "string" ? k : k.pubkey)), fromCpi = [];
  for (const g of tx.meta?.innerInstructions || []) for (const ix of g.instructions || []) { const prog = ix.programId ?? keys[ix.programIdIndex]; if (prog !== PUMP || typeof ix.data !== "string") continue; let b; try { b = b58dec(ix.data); } catch { continue; } if (b.length > 16 && b.subarray(0, 8).equals(EVENT_IX)) dec(b.subarray(8), fromCpi); }
  const out = fromCpi.length > fromLogs.length ? fromCpi : fromLogs; out.truncated = truncated && fromCpi.length <= fromLogs.length; return out;
}
// ---------- universe
const FROM = Date.UTC(2026, 10, 26, 0, 0) / 1000, TO = Date.UTC(2026, 11, 6, 12, 0) / 1000;
const first = new Map(), mig = new Map(), runners = new Set(); let LIST = [], popM = 0, popN = 0;
let SAMPLE = new URL("./earlymig_sample.csv", import.meta.url).pathname;
if (!existsSync(SAMPLE)) { try { SAMPLE = execSync("find /root -maxdepth 7 -name earlymig_sample.csv 2>/dev/null | head -1", { encoding: "utf8" }).trim() || SAMPLE; } catch {} }
for (const r of db.prepare("SELECT mint, first_seen FROM coins WHERE pump_origin IS NOT NULL AND first_seen IS NOT NULL").iterate()) mig.set(r.mint, sec(r.first_seen));
try { for (const r of db.prepare("SELECT mint FROM nc_runners").iterate()) runners.add(r.mint); } catch {}
if (existsSync(SAMPLE) && A[1] !== "list") { // fixed sample list made once by "list" mode (saves ~3 min of database reading per job)
  const L = readFileSync(SAMPLE, "utf8").trim().split("\n"); const h = L.shift(); const m = h.match(/population (\d+) (\d+)/); popM = +m[1]; popN = +m[2];
  for (const l of L) { const [mint, , t] = l.split(","); LIST.push(mint); first.set(mint, +t); }
} else {
  for (const r of db.prepare("SELECT t, mint, j FROM nc_checks WHERE t >= ? AND t < ?").iterate(FROM, TO)) { if (first.has(r.mint)) continue; let lp = null; try { lp = JSON.parse(r.j).lp; } catch {} first.set(r.mint, lp === "pump.fun" ? r.t : null); }
  const rank = (m) => createHash("sha1").update((A[1] === "list" ? "7" : SEED) + ":" + m).digest().readUInt32BE(0);
  const M = [], N = []; for (const [m, t] of first) if (t != null) (mig.has(m) ? M : N).push(m);
  M.sort((a, b) => rank(a) - rank(b)); N.sort((a, b) => rank(a) - rank(b)); popM = M.length; popN = N.length;
  for (let i = 0, j = 0; i < M.length || j < N.length;) { if (i < M.length) LIST.push(M[i++]); for (let k = 0; k < 2 && j < N.length; k++) LIST.push(N[j++]); }
  if (A[1] === "list") { const st0 = +(A[2] ?? 0), n = +(A[3] ?? 3000); const out = [`LIST population ${popM} ${popN} seed 7 start ${st0}`, ...LIST.slice(st0, st0 + n).map((m) => `${m},${mig.has(m) ? 1 : 0},${first.get(m)}`), "LIST END"].join("\n") + "\n"; process.stdout.write(out, () => process.exit(0)); await new Promise(() => {}); }
}
const WORK = LIST.slice(OFF, OFF + CNT);
T0 = Date.now(); deadline = T0 + MAXMIN * 60000; // the clock starts after the universe is built
console.log(`== sample ${existsSync(SAMPLE) && A[1] !== "list" ? "from list file" : "built from the database"} · universe ready in ${((T0 - T00) / 1000).toFixed(0)} s`);
console.log(`== EARLY-MIG v2 · population pump.fun ${popM + popN} (migrated ${popM}, not ${popN}) · seed ${SEED} · items ${OFF}–${OFF + WORK.length - 1} of ${LIST.length} · conc ${CONC}`);
// ---------- rpc
let calls = 0, r429 = 0, fails = 0, taken = 0;
const MAXF = +(process.env.EM_MAXF || 4); let inF = 0; const waitQ = []; const acquire = () => (inF < MAXF ? (inF++, Promise.resolve()) : new Promise((z) => waitQ.push(z))); const release = () => { const z = waitQ.shift(); if (z) z(); else inF--; };
const rpc = async (method, params) => { await acquire(); try { return await rpc0(method, params); } finally { release(); } };
const rpc0 = async (method, params) => { for (let i = 0; i < 6; i++) { calls++; try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(20000) });
  if (r.status === 429) { r429++; await new Promise((z) => setTimeout(z, 500 * (i + 1))); continue; } const j = await r.json(); if (j.error) { fails++; if (fails <= 3) console.log(`RPCERR,${method},${JSON.stringify(j.error).replace(/https?:\S+/g, "<url>").slice(0, 200)}`); return null; } return j.result; } catch { await new Promise((z) => setTimeout(z, 400)); } } fails++; return null; };
async function pool(items, n, f) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length && Date.now() < deadline) { const k = i++; taken = i; try { await f(items[k]); } catch (e) { console.log(`ERR,${items[k]},${String(e?.message || e).replace(/https?:\S+/g, "<url>").slice(0, 160)}`); } } })); }
const keysOf = (tx) => (tx.transaction?.message?.accountKeys || []).map((k) => (typeof k === "string" ? k : k.pubkey));
const wcache = new Map();
async function walletFirst(w) { if (wcache.has(w)) return wcache.get(w);
  const r = await rpc("getTransactionsForAddress", [w, { transactionDetails: "full", limit: 1, sortOrder: "asc", encoding: "jsonParsed", maxSupportedTransactionVersion: 1 }]);
  const x = r?.data?.[0]; let res = null;
  if (x) { const ks = keysOf(x), pre = x.meta?.preBalances || [], post = x.meta?.postBalances || []; let fund = null, best = 0; ks.forEach((k, i) => { const d = (pre[i] || 0) - (post[i] || 0); if (k !== w && d > best) { best = d; fund = k; } }); res = { t: x.blockTime, signer: ks[0] === w ? 1 : 0, funder: fund }; }
  else if (r) res = { t: null, signer: null, funder: null };
  wcache.set(w, res); return res; }
const barsQ = db.prepare("SELECT m, o, h, l, c FROM bars WHERE mint = ? AND m >= ? AND m <= ? AND src != 'backfill-rejected' ORDER BY m");
const barsOf = (m, fs) => { let B = barsQ.all(m, Math.floor(fs / 60), Math.floor((fs + 7200) / 60)); if (!B.length) B = barsQ.all(m, fs - 60, fs + 7200).map((b) => ({ ...b, m: Math.floor(b.m / 60) })); return B; };
const CUTS = [10, 20, 30, 60, 90, 120, 180], LAT = 2, HOR = 1800, TP = 2, SL = 0.7;
console.log("C,mint,first_look_uk,created_uk,migrated,s_to_mig,mig_mc_sol,sol_usd_at_mig,peak2h_usd,reached100k,trades_read,status,creator,dev_buy_sol,dev_buy_pct,sameslot_w,sameslot_pct,sameslot_sol,snip2_w,snip2_pct,cre_age_h,cre_signed_first,cre_funder,w_n,w_known,fresh1h,fresh24h,fresh_buysol_share,unknown_buysol_share,max_funder_cluster_buysol_share,max_funder_cluster_n,funded_by_creator_n,creator_funder_shared,first_sell_s,first_sell_sol,first_sell_drop,new_buyers_20s_after_first_sell,funders,last_vS,last_t_s,max_mc_sol,max_mc_t_s,mc_300s_sol,mc_600s_sol,t_first_150sol_s,t_first_300sol_s,curve_complete_evt_s,min_mc_after60_sol,w20_n,w20_fresh24_sol_share,w20_unknown_sol_share,w20_cluster_sol_share,sell_shock_vs_prev20s_buys,firsttime_net_sol_next20s,recovery_s,mc_sol_sell_plus22");
console.log("K,mint,cut_s,mc_sol,vS,buys,sells,buyers,sellers,new_buyers_since_prev_cut,buy_sol,sell_sol,net_sol,net_sol_ex_dom,largest_buyer_share,max_buy_sol,holders,top10_pct,top1_pct,dev_held_pct,dev_sold_share,creator_net_sol,repeat_buyers,last_trade_age,entry,entry_mc_sol,entry_price_age_s,exit_x,exit_why,exits_A0_A10_A20_B0_B10_B20_C0_C10_C20,peak_x_before_exit,migrated_after_entry_s,x2_before_half,max_x_after_entry");
let done = 0; let BUF = []; // the job printout is capped at ~200 KB: data lines go out gzip+base64 in blocks
const out = (l) => { BUF.push(l); };
const flush = () => { if (!BUF.length) return; console.log("Z," + gzipSync(Buffer.from(BUF.join("\n"))).toString("base64")); BUF = []; };
async function study(mint) {
  const fs = mig.get(mint) ?? null, look = first.get(mint);
  let nTx = 0, lastT = null; const T = []; let create = null, trunc = 0; let tok = null, t0 = null, stop = false, capped = false;
  for (let p = 0; p < 100; p++) { const r = await rpc("getTransactionsForAddress", [mint, { transactionDetails: "full", limit: 100, sortOrder: "asc", encoding: "jsonParsed", maxSupportedTransactionVersion: 1, filters: { status: "succeeded" }, ...(tok ? { paginationToken: tok } : {}) }]);
    if (!r) { capped = "rpc"; break; } const d = r.data || []; for (const x of d) { if (t0 == null) t0 = x.blockTime; if (fs ? x.blockTime > fs + 5 : x.blockTime - t0 > 2000) { stop = true; break; } nTx++; lastT = x.blockTime;
      const ev = eventsOf(x), sig = x.transaction?.signatures?.[0]; if (ev.truncated) trunc++; for (const e of ev) { if (e.mint !== mint) continue; if (e.kind === "create" && !create) create = { slot: x.slot, t: x.blockTime, user: e.user, creator: e.creator, sig }; if (e.kind === "trade") T.push({ t: x.blockTime, slot: x.slot, sig, mint: undefined, kind: undefined, user: e.user, buy: e.buy, sol: e.sol, tok: e.tok, vS: e.vS, vT: e.vT, rT: e.rT }); } }
    const got = d.length; d.length = 0;
    tok = r.paginationToken; if (stop || !tok || !got) break; if (p === 99) capped = "pages"; }
  if (!nTx) { out(`C,${mint},${uk(look)},,${fs ? 1 : 0},,,,,,0,${capped || "no_tx"}`); return; }
  if (!create) { out(`C,${mint},${uk(look)},${uk(t0)},${fs ? 1 : 0},,,,,,${T.length},no_create_event`); return; }
  const devTx = T.find((e) => e.sig === create.sig && e.buy); const tc = create.t, s0 = create.slot, cre = devTx ? devTx.user : create.creator || create.user, tMig = fs ? fs - tc : null;
  const status = capped ? "capped_" + capped : trunc ? "truncated_" + trunc : "ok";
  const px = (e) => e.vS / e.vT; // SOL per token
  const TT = T.map((e) => e.t); const priceAt = (t) => { let lo = 0, hi = TT.length - 1, k = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (TT[m] <= t) { k = m; lo = m + 1; } else hi = m - 1; } return k >= 0 ? px(T[k]) : null; };
  const readEnd = lastT; // last transaction time read
  // EXIT SIMULATION (ChatGPT review 7 Dec): barriers from the actual entry fill; a barrier is SEEN on a trade, the sale fills at the curve price LAT s later;
  // cfg: tp1 (sell frac1 there), tp2 (sell the rest), sl (on what remains); common 30-min cap; after graduation 1-min bars (stop first when a bar touches both; flagged).
  const sim = (p0, eT, cfg, BB, su) => { let pos = 1, got = 0, half = false, amb = 0, why = "";
    const fill = (t) => { const q = priceAt(t + LAT); return q == null ? null : q / p0; };
    for (const e of T) { if (e.t <= eT) continue; if (e.t - eT > HOR) break; if (fs && e.t >= fs) break; const x = px(e) / p0;
      if (x <= cfg.sl) { const f = fs && e.t + LAT >= fs ? x : fill(e.t); got += pos * (f ?? x); pos = 0; why = "sl"; break; }
      if (!half && cfg.tp1 && x >= cfg.tp1) { const f = fill(e.t) ?? x; got += cfg.frac1 * f; pos -= cfg.frac1; half = true; }
      if (x >= cfg.tp2) { const f = fill(e.t) ?? x; got += pos * f; pos = 0; why = "tp"; break; } }
    if (pos > 0 && fs) { if (!(su && BB.length)) return { x: null, why: "grad_no_bars" }; const pu = p0 * su;
      for (const b of BB) { const tb = b.m * 60; if (tb - eT > HOR) { break; } const hx = b.h / pu, lx = b.l / pu, cx = b.c / pu;
        const hitT = (!half && cfg.tp1 && hx >= cfg.tp1) || hx >= cfg.tp2;
        if (lx <= cfg.sl) { if (hitT) amb++; got += pos * Math.min(cfg.sl, hitT ? lx : cx); pos = 0; why = hitT ? "sl_bar_ambiguous" : "sl_bar"; break; }
        if (!half && cfg.tp1 && hx >= cfg.tp1) { got += cfg.frac1 * cfg.tp1; pos -= cfg.frac1; half = true; }
        if (hx >= cfg.tp2) { got += pos * cfg.tp2; pos = 0; why = "tp_bar"; break; } }
      if (pos > 0) { const lb = BB.filter((b) => b.m * 60 - eT <= HOR).at(-1); if (!lb) return { x: null, why: "grad_no_bars" }; got += pos * (lb.c / pu); pos = 0; why = "time_bar"; } }
    if (pos > 0) { if (capped) return { x: null, why: "unobserved" }; /* otherwise everything to 2,000 s (≥ entry + 30 min) was read, or the coin went quiet */ const q = priceAt(eT + HOR) ?? px(T.at(-1)); got += pos * (q / p0); pos = 0; why = why || "time"; }
    return { x: got, why }; };
  const EXITS = [["A", { tp2: 2, sl: 0.7 }], ["B", { tp2: 1.5, sl: 0.7 }], ["C", { tp1: 1.5, frac1: 0.5, tp2: 2, sl: 0.7 }]], SLIPS = [0, 0.1, 0.2];
  let devBuySol = 0, devBuyTok = 0; for (const e of T) { if (e.sig === create.sig && e.user === cre && e.buy) { devBuySol += e.sol; devBuyTok += e.tok; } }
  const ss = new Map(), sn = new Map(); for (const e of T) { if (!e.buy || e.user === cre) continue; if (e.slot === s0) { const v = ss.get(e.user) || [0, 0]; ss.set(e.user, [v[0] + e.tok, v[1] + e.sol]); } if (e.slot - s0 <= 2) sn.set(e.user, (sn.get(e.user) || 0) + e.tok); }
  const ssTok = [...ss.values()].reduce((s, v) => s + v[0], 0), ssSol = [...ss.values()].reduce((s, v) => s + v[1], 0), snTok = [...sn.values()].reduce((s, v) => s + v, 0);
  const lastPre = T.filter((e) => !fs || e.t <= fs).at(-1); let solUsd = null, peak = null, B = [];
  if (fs) { B = barsOf(mint, fs); if (B.length && lastPre) { solUsd = (B[0].o || B[0].c) / px(lastPre); peak = Math.round(Math.max(...B.map((b) => b.h)) * 1e9); } }
    const fsell = T.find((e) => !e.buy && e.sol >= 0.3 && e.user !== cre); let fsInfo = ",,,";
  if (fsell) { const before = T.filter((e) => e.t < fsell.t).at(-1), seen = new Set(T.filter((e) => e.t <= fsell.t && e.buy).map((e) => e.user)); const nb = new Set(T.filter((e) => e.t > fsell.t && e.t <= fsell.t + 20 && e.buy && !seen.has(e.user)).map((e) => e.user));
    fsInfo = `${fsell.t - tc},${fsell.sol.toFixed(3)},${before ? (px(fsell) / px(before)).toFixed(3) : ""},${fsell.t + 20 <= lastT || stop ? nb.size : ""}`; }
  // price path over everything read (to the migration or 600 s): max market cap and when, at 300/600 s, first crossing of 150 / 300 SOL (≈$10K / $20K at ~$70), lowest after 60 s
  let mxMc = 0, mxT = "", c150 = "", c300 = "", m300 = "", m600 = "", mn60 = Infinity;
  for (const e of T) { const mc = px(e) * 1e9, a = e.t - tc; if (mc > mxMc) { mxMc = mc; mxT = a; } if (c150 === "" && mc >= 150) c150 = a; if (c300 === "" && mc >= 300) c300 = a; if (a <= 300) m300 = mc; if (a <= 600) m600 = mc; if (a > 60) mn60 = Math.min(mn60, mc); }
  const cEv = T.find((e) => e.rT != null && e.rT < 1); const pathInfo = `${mxMc.toFixed(1)},${mxT},${m300 === "" ? "" : m300.toFixed(1)},${m600 === "" ? "" : m600.toFixed(1)},${c150},${c300},${cEv ? cEv.t - tc : T.some((e) => e.rT != null) ? "none" : "no_field"},${isFinite(mn60) ? mn60.toFixed(1) : ""}`;
  const b60 = new Map(); for (const e of T) { if (e.t - tc >= 60) break; if (e.buy && e.user !== cre) b60.set(e.user, (b60.get(e.user) || 0) + e.sol); }
  const top = [...b60].sort((a, b) => b[1] - a[1]).slice(0, 12); const firstBuy = new Map(); for (const e of T) if (e.buy && !firstBuy.has(e.user)) firstBuy.set(e.user, e.t);
  const info = await Promise.all(top.map(([w]) => walletFirst(w))), ci = await walletFirst(cre);
  const totSol = top.reduce((s, [, v]) => s + v, 0) || 1; let fresh1 = 0, fresh24 = 0, freshSol = 0, unkSol = 0, known = 0; const fcl = new Map();
  top.forEach(([w, v], i) => { const x = info[i]; if (!x || x.t == null) { unkSol += v; return; } known++; const age = (firstBuy.get(w) - x.t) / 3600; if (age < 1) fresh1++; if (age < 24) { fresh24++; freshSol += v; } if (x.funder) { const c = fcl.get(x.funder) || [0, 0]; c[0]++; c[1] += v; fcl.set(x.funder, c); } });
  let maxCl = [0, 0]; for (const c of fcl.values()) if (c[0] >= 2 && c[1] > maxCl[1]) maxCl = c;
  const byCre = info.filter((x) => x?.funder === cre).length, creShared = ci?.funder && fcl.has(ci.funder) ? 1 : 0;
  const b20 = new Map(); for (const e of T) { if (e.t - tc >= 20) break; if (e.buy && e.user !== cre) b20.set(e.user, (b20.get(e.user) || 0) + e.sol); }
  const top20 = [...b20].sort((a, b) => b[1] - a[1]).slice(0, 8), inf20 = await Promise.all(top20.map(([w]) => walletFirst(w))); const tot20 = top20.reduce((s, [, v]) => s + v, 0) || 1;
  let f20 = 0, u20 = 0; const cl20 = new Map(); top20.forEach(([w, v], i) => { const x = inf20[i]; if (!x || x.t == null) { u20 += v; return; } if ((firstBuy.get(w) - x.t) / 3600 < 24) f20 += v; if (x.funder) { const c = cl20.get(x.funder) || [0, 0]; c[0]++; c[1] += v; cl20.set(x.funder, c); } });
  let mc20 = 0; for (const c of cl20.values()) if (c[0] >= 2) mc20 = Math.max(mc20, c[1]);
  const w20 = `${top20.length},${(f20 / tot20).toFixed(3)},${(u20 / tot20).toFixed(3)},${(mc20 / tot20).toFixed(3)}`;
  // post-sell replenishment (ChatGPT): shock size vs buy SOL in the 20 s before; first-time buyers' net SOL in the next 20 s excluding creator, same-slot buyers and
  // wallets in a 60-s funder cluster; seconds until the price is back to the pre-sell level (≤60 s); market cap 22 s after the sell
  let rep_ = ",,,,";
  if (fsell) { const pre = T.filter((e) => e.t >= fsell.t - 20 && e.t < fsell.t && e.buy && e.user !== cre).reduce((s, e) => s + e.sol, 0); const before = T.filter((e) => e.t < fsell.t).at(-1);
    const clW = new Set(top.filter((_, i) => info[i]?.funder && (fcl.get(info[i].funder)?.[0] || 0) >= 2).map(([w]) => w)); const seen = new Set(T.filter((e) => e.t <= fsell.t && e.buy).map((e) => e.user));
    let nf = 0; for (const e of T) { if (e.t <= fsell.t || e.t > fsell.t + 20) continue; if (e.user === cre || ss.has(e.user) || clW.has(e.user) || seen.has(e.user)) continue; nf += e.buy ? e.sol : -e.sol; }
    let rec = ""; if (before) { const pb = px(before); for (const e of T) { if (e.t <= fsell.t) continue; if (e.t > fsell.t + 60) break; if (px(e) >= pb) { rec = e.t - fsell.t; break; } } }
    const q = priceAt(fsell.t + 22); rep_ = `${pre ? (fsell.sol / pre).toFixed(3) : ""},${fsell.t + 20 <= readEnd ? nf.toFixed(3) : ""},${rec},${q ? (q * 1e9).toFixed(1) : ""}`; }
  out(`C,${mint},${uk(look)},${uk(tc)},${fs ? 1 : 0},${tMig ?? ""},${lastPre && fs ? (px(lastPre) * 1e9).toFixed(1) : ""},${solUsd ? solUsd.toFixed(1) : ""},${peak ?? ""},${runners.has(mint) ? 1 : 0},${T.length},${status},${cre},${devBuySol.toFixed(3)},${(devBuyTok / 1e7).toFixed(2)},${ss.size},${(ssTok / 1e7).toFixed(2)},${ssSol.toFixed(3)},${sn.size},${(snTok / 1e7).toFixed(2)},${ci?.t ? ((tc - ci.t) / 3600).toFixed(2) : ""},${ci?.signer ?? ""},${ci?.funder ?? ""},${top.length},${known},${fresh1},${fresh24},${(freshSol / totSol).toFixed(3)},${(unkSol / totSol).toFixed(3)},${(maxCl[1] / totSol).toFixed(3)},${maxCl[0]},${byCre},${creShared},${fsInfo},${[...fcl.keys()].map((k) => k.slice(0, 8)).join(" ")},${lastPre ? lastPre.vS.toFixed(2) : ""},${lastPre ? lastPre.t - tc : ""},${pathInfo},${w20},${rep_}`);
  for (const cut of CUTS) {
    if (tMig != null && cut >= tMig) continue; if (capped && lastT - tc < cut) continue;
    const P = T.filter((e) => e.t - tc < cut); if (!P.length) continue;
    const bal = new Map(), bsol = new Map(), nsol = new Map(), bc = new Map(); let buys = 0, sells = 0, buySol = 0, sellSol = 0, maxBuy = 0; const sellers = new Set(); let devSold = 0, devTok = 0, creNet = 0;
    for (const e of P) { bal.set(e.user, (bal.get(e.user) || 0) + (e.buy ? e.tok : -e.tok)); nsol.set(e.user, (nsol.get(e.user) || 0) + (e.buy ? -e.sol : e.sol));
      if (e.user === cre) { if (e.buy) devTok += e.tok; else devSold += e.tok; creNet += e.buy ? -e.sol : e.sol; continue; }
      if (e.buy) { buys++; buySol += e.sol; maxBuy = Math.max(maxBuy, e.sol); bsol.set(e.user, (bsol.get(e.user) || 0) + e.sol); bc.set(e.user, (bc.get(e.user) || 0) + 1); } else { sells++; sellSol += e.sol; sellers.add(e.user); } }
    const prevCut = CUTS[CUTS.indexOf(cut) - 1] ?? 0; const earlier = new Set(T.filter((e) => e.buy && e.t - tc < prevCut).map((e) => e.user)); const newB = [...bsol.keys()].filter((w) => !earlier.has(w)).length;
    let largest = null, lv = 0; for (const [w, v] of bsol) if (v > lv) { lv = v; largest = w; }
    let exDom = 0; for (const [w, v] of nsol) { if (w === cre || ss.has(w) || w === largest) continue; exDom -= v; }
    const hs = [...bal].filter(([, v]) => v > 1).sort((a, b) => b[1] - a[1]); const top10 = hs.slice(0, 10).reduce((s, [, v]) => s + v, 0) / 1e7;
    const last = P.at(-1);
    const eT = tc + cut + LAT, ent = T.filter((e) => e.t <= eT).at(-1); let entry = "missed", eMc = "", eDelay = "", exitX = "", why = "", exitS = "", pkx = "", migAfter = "", x2h = "", mxAfter = "";
    if (tMig != null && cut + LAT >= tMig) entry = "missed_migrated";
    else if (capped && lastT < eT) entry = "unknown_capped";
    else if (ent) { entry = "ok"; const p0 = px(ent); eMc = (p0 * 1e9).toFixed(1); eDelay = eT - ent.t; let mx = 1, fin = false;
      for (const e of T) { if (e.t <= eT) continue; if (e.t - eT > HOR) break; if (fs && e.t >= fs) break; mx = Math.max(mx, px(e) / p0); }
      if (fs) migAfter = fs - eT;
      const grid = []; for (const [nm, cfg] of EXITS) for (const sl of SLIPS) { const r = sim(p0 * (1 + sl), eT, cfg, B, solUsd); grid.push(r.x == null ? "" : r.x.toFixed(3)); if (nm === "A" && sl === 0) { exitX = r.x == null ? "" : r.x.toFixed(3); why = r.why; } }
      exitS = grid.join("|");
      pkx = mx.toFixed(3);
      // second label: 2x before 0.5x (no time limit inside what was read); and the highest multiple after entry (curve trades, then bars after graduation)
      let lab = "", mxa = 1; for (const e of T) { if (e.t <= eT) continue; if (fs && e.t > fs) break; const x = px(e) / p0; mxa = Math.max(mxa, x); if (lab === "") { if (x >= 2) lab = "win"; else if (x <= 0.5) lab = "loss"; } }
      if (fs && solUsd && B.length) { const p0usd = p0 * solUsd; for (const b of B) { const hx = b.h / p0usd, lx = b.l / p0usd; if (lab === "") { if (lx <= 0.5) lab = "loss"; else if (hx >= 2) lab = "win"; } mxa = Math.max(mxa, hx); } }
      x2h = lab || (capped ? "unknown" : "neither"); mxAfter = mxa.toFixed(3); }
    out(`K,${mint.slice(0, 10)},${cut},${(px(last) * 1e9).toFixed(1)},${last.vS.toFixed(2)},${buys},${sells},${bsol.size},${sellers.size},${newB},${buySol.toFixed(3)},${sellSol.toFixed(3)},${(buySol - sellSol).toFixed(3)},${exDom.toFixed(3)},${buySol ? (lv / buySol).toFixed(3) : ""},${maxBuy.toFixed(3)},${hs.length},${top10.toFixed(2)},${hs.length ? (hs[0][1] / 1e7).toFixed(2) : "0"},${((bal.get(cre) || 0) / 1e7).toFixed(2)},${devTok > 0 ? (devSold / devTok).toFixed(3) : ""},${creNet.toFixed(3)},${[...bc.values()].filter((n) => n >= 2).length},${last.t - tc},${entry},${eMc},${eDelay},${exitX},${why},${exitS},${pkx},${migAfter},${x2h},${mxAfter}`);
  }
  done++; if (done % 25 === 0) flush();
}
const summary = () => `== done ${done} of ${WORK.length} in ${((Date.now() - T0) / 60000).toFixed(1)} min · rpc ${calls} · 429s ${r429} · failed ${fails} · wallets cached ${wcache.size} · next offset ${OFF + taken}`;
setTimeout(() => { flush(); process.stdout.write(summary() + " · HARD STOP (coins in flight not printed; next offset skips them)\n", () => process.exit(0)); }, (MAXMIN + 1.5) * 60000).unref();
await pool(WORK, CONC, study); flush();
console.log(`== done ${done} of ${WORK.length} in ${((Date.now() - T0) / 60000).toFixed(1)} min · rpc ${calls} · 429s ${r429} · failed ${fails} · wallets cached ${wcache.size} · next offset ${OFF + taken}${Date.now() >= deadline ? " · STOPPED at the time limit" : ""}`);
