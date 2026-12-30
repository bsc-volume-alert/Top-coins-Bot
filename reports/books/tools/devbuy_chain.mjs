// READ-ONLY (6 Dec 2026, owner: "can you link the 100K to the amount of investment the dev made in the early stages of the coin?").
// The run database has no dev-buy field, so it is read on-chain (Helius, as wallet_why.mjs does). For the last H hours (default 48):
//   universe = new coins with a 5-minute look (nc_checks NEW-5M); runners = those that reached $100K within 6 h (nc_runners);
//   ALL runners + a random sample of non-runners (default 500). Per coin: its first transactions oldest first; the creation transaction's
//   signers (the dev side) → tokens they received (% of a 1B supply) and SOL they spent (incl. ~0.02–0.03 SOL of creation rent/fees);
//   then, in the next transactions (up to TX in total), dev buys again / dev sells.
// Runner rate per band is weighted back to the whole universe (non-runners × universe/sample). Two scopes: all coins, and catchable at the
// 5-minute look (MC $8K–$100K and not yet at $100K — removes most thin-pool coins with a bad price).
// Helius key from /root/older/.env — never printed. Stops reading at 11 minutes and reports what it has.
// v2 (same day): real coins only — known launchpad and more than MINH holders at the 5-minute look (removes the thin-pool coins where the
// creator holds ~100% and the price is bad); runners and sample read in random order (v1 read the sample last and lost most of it);
// main measure = dev's EARLY buy = creation-tx buy + the dev side's buys in the first TX transactions (met-dbc puts the dev's first buy in a
// separate transaction). Bands per launchpad as well.
// usage: node devbuy_chain.mjs <database> [hours=48] [sample=1000] [tx=10] [minHolders=10]
import { readFileSync } from "node:fs"; import Database from "better-sqlite3";
let key = null; try { const m = readFileSync("/root/older/.env", "utf8").match(/^\s*HELIUS_API_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) key = m[1]; } catch {}
if (!key) { console.log("no Helius key found — stop."); process.exit(0); }
const RPC = "https://mainnet.helius-rpc.com/?api-key=" + key, a = process.argv.slice(2), DBP = a.find((x) => /\//.test(x) || /\.db$/.test(x)), nums = a.filter((x) => /^\d+$/.test(x)).map(Number);
const H = nums[0] || 48, NS = nums[1] ?? 1000, TX = nums[2] || 10, MINH = nums[3] ?? 10, T0 = Date.now(), DEADLINE = T0 + 11 * 60 * 1000;
const uk = (t) => new Date(t * 1000).toLocaleString("en-GB", { timeZone: "Europe/London", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
let calls = 0, fails = 0;
const rpc = async (method, params) => { for (let i = 0; i < 4; i++) { calls++; try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(15000) }); if (r.status === 429) { await new Promise((z) => setTimeout(z, 800 * (i + 1))); continue; } const j = await r.json(); if (j.error) { fails++; return null; } return j.result; } catch { await new Promise((z) => setTimeout(z, 500)); } } fails++; return null; };
async function pool(items, n, f) { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length && Date.now() < DEADLINE) { const k = i++; out[k] = await f(items[k], k); } })); return out; }
const getTx = (s) => rpc("getTransaction", [s, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" }]);
const db = new Database(DBP, { readonly: true, fileMustExist: true }), now = Date.now() / 1000, since = now - H * 3600;
const runners = new Map(db.prepare("SELECT mint, t, created, peak FROM nc_runners WHERE t >= ? AND created IS NOT NULL AND t - created <= 21600").all(since).map((r) => [r.mint, r]));
const uni = new Map();
for (const r of db.prepare("SELECT t, mint, book, j FROM nc_checks WHERE t >= ? AND book = 'NEW-5M'").iterate(since)) { if (uni.has(r.mint)) continue; let j; try { j = JSON.parse(r.j); } catch { continue; } if (!j.lp || !(j.holders > MINH)) continue; uni.set(r.mint, { t: r.t, sym: j.sym, lp: j.lp, mc: j.mc, holders: j.holders }); }
const R = [...uni.keys()].filter((m) => runners.has(m)), NR = [...uni.keys()].filter((m) => !runners.has(m)), S = NR.sort(() => Math.random() - 0.5).slice(0, NS);
const W = NR.length / Math.max(1, S.length);
console.log(`== DEV'S EARLY BUY vs $100K — on-chain, last ${H} h (${uk(since)} → ${uk(now)} UK) ==`);
console.log(`universe (coins with a 5-min look, known launchpad, holders > ${MINH} at 5 min): ${uni.size} · runners in it: ${R.length} · non-runners: ${NR.length}, sampled ${S.length} (each counts ×${W.toFixed(1)})`);
async function feat(mint) {
  const r = await rpc("getTransactionsForAddress", [mint, { transactionDetails: "signatures", limit: TX, sortOrder: "asc", filters: { status: "succeeded" } }]); const s = r?.data || []; if (!s.length) return null;
  const txs = await pool(s, 4, (x) => getTx(x.signature)); const t0 = txs[0]; if (!t0?.meta) return null;
  const signers = new Set(t0.transaction.message.accountKeys.filter((k) => k.signer).map((k) => k.pubkey)), keys0 = t0.transaction.message.accountKeys.map((k) => k.pubkey);
  const tokOf = (tx, owners) => { let d = 0; for (const b of tx.meta.preTokenBalances || []) if (owners.has(b.owner) && b.mint === mint) d -= Number(b.uiTokenAmount.uiAmount || 0); for (const b of tx.meta.postTokenBalances || []) if (owners.has(b.owner) && b.mint === mint) d += Number(b.uiTokenAmount.uiAmount || 0); return d; };
  const solOf = (tx, owners) => { const k = tx.transaction.message.accountKeys.map((x) => x.pubkey); let d = 0; k.forEach((p, i) => { if (owners.has(p)) d += (tx.meta.postBalances[i] - tx.meta.preBalances[i]) / 1e9; }); return d; };
  const devTok = Math.max(0, tokOf(t0, signers)), devSol = devTok > 0 ? Math.max(0, -solOf(t0, signers)) : 0;
  let moreBuySol = 0, moreBuys = 0, sold = false, sellSec = null, sameSlot = 0; const slot0 = t0.slot, bt0 = t0.blockTime;
  for (const tx of txs.slice(1)) { if (!tx?.meta) continue; const payer = tx.transaction.message.accountKeys[0]?.pubkey; const dt = tokOf(tx, signers);
    if (signers.has(payer) && dt > 0) { moreBuys++; moreBuySol += Math.max(0, -solOf(tx, signers)); } else if (dt < 0) { if (!sold) sellSec = tx.blockTime - bt0; sold = true; }
    else if (tx.slot === slot0 && tokOf(tx, new Set([payer])) > 0) sameSlot++; }
  return { devSol, devPct: devTok / 1e7, moreBuys, moreBuySol, sold, sellSec, sameSlot, span: (txs.at(-1)?.blockTime ?? bt0) - bt0, dev: keys0[0] };
}
const miss = [0, 0];
const work = [...R.map((m) => [m, true]), ...S.map((m) => [m, false])].sort(() => Math.random() - 0.5);
const res = (await pool(work, 6, async ([m, run]) => { const f = await feat(m); if (!f) miss[run ? 0 : 1]++; return f ? { m, run, ...f, early: f.devSol + f.moreBuySol, lp: uni.get(m).lp } : null; })).filter(Boolean);
console.log(`read: ${res.filter((x) => x.run).length} runners (no answer ${miss[0]}), ${res.filter((x) => !x.run).length} non-runners (no answer ${miss[1]}) · RPC calls ${calls}, failed ${fails} · ${Math.round((Date.now() - T0) / 1000)} s${Date.now() >= DEADLINE ? " (stopped at the time limit)" : ""}`);
const Wr = NR.length / Math.max(1, res.filter((x) => !x.run).length);
const catchable = (x) => { const u = uni.get(x.m), r = runners.get(x.m); return u.mc != null && u.mc >= 8000 && u.mc < 100000 && !(r && r.t <= u.t); };
const band = (label, f, B, fmt, base = res) => { for (const [scope, set] of [["all", base], ["catchable at 5 min", base.filter(catchable)]]) {
  const cells = []; let tr = 0, tc = 0;
  for (let i = 0; i < B.length - 1; i++) { const inB = set.filter((x) => { const v = f(x); return v != null && v >= B[i] && v < B[i + 1]; }); const nr = inB.filter((x) => x.run).length, nn = inB.length - nr, est = nn * Wr; tr += nr; tc += nr + est;
    if (inB.length) cells.push(`${fmt(B[i], B[i + 1])}: ${nr} runners / ~${Math.round(nr + est)} coins (${(100 * nr / (nr + est)).toFixed(1)}%)`); }
  console.log(`  ${label} — ${scope} (base ${(100 * tr / Math.max(1, tc)).toFixed(1)}%):\n    ${cells.join(" · ")}`); } };
console.log("\n== RUNNER RATE BY BAND (non-runners weighted back to the universe) ==");
const SB = [0, 1e-9, 0.5, 1, 2, 5, 10, 20, 50, 1e9], sf = (lo, hi) => (hi === 1e-9 ? "no dev buy" : lo === 1e-9 ? "0–0.5" : hi >= 1e9 ? `${lo}+` : `${lo}–${hi}`);
band(`dev EARLY buy SOL (creation tx + dev buys in the first ${TX} tx)`, (x) => x.early, SB, sf);
for (const lp of ["pump.fun", "met-dbc"]) { const sub = res.filter((x) => x.lp === lp); if (sub.length) band(`  ${lp} only — dev EARLY buy SOL`, (x) => x.early, SB, sf, sub); }
band("dev buy SOL in the creation tx", (x) => x.devSol, [0, 1e-9, 0.5, 1, 2, 3, 5, 10, 20, 1e9], (lo, hi) => (hi === 1e-9 ? "no dev buy" : lo === 1e-9 ? "0–0.5" : hi >= 1e9 ? `${lo}+` : `${lo}–${hi}`));
band("dev % of supply in the creation tx", (x) => x.devPct, [0, 1e-9, 1, 3, 5, 10, 20, 1e9], (lo, hi) => (hi === 1e-9 ? "none" : lo === 1e-9 ? "0–1%" : hi >= 1e9 ? `${lo}%+` : `${lo}–${hi}%`));
band(`dev bought again in the first ${TX} tx`, (x) => (x.moreBuys ? 1 : 0), [0, 1, 2], (lo) => (lo ? "yes" : "no"));
band(`dev sold in the first ${TX} tx`, (x) => (x.sold ? 1 : 0), [0, 1, 2], (lo) => (lo ? "yes" : "no"));
const med = (v) => { v = v.filter((x) => x != null).sort((p, q) => p - q); return v.length ? v[Math.floor(v.length / 2)] : null; };
console.log("\n== MEDIANS (dev buy > 0 only) ==");
for (const [k, f] of [["dev early buy SOL", (x) => x.early], ["dev % supply (creation tx)", (x) => x.devPct]]) { const r = res.filter((x) => x.run && x.early > 0).map(f), o = res.filter((x) => !x.run && x.early > 0).map(f);
  console.log(`  ${k}: runners ${med(r)?.toFixed(2) ?? "-"} (${r.length}) · non-runners ${med(o)?.toFixed(2) ?? "-"} (${o.length})`); }
console.log(`  dev bought nothing at creation: runners ${res.filter((x) => x.run && !(x.devSol > 0)).length}/${res.filter((x) => x.run).length} · non-runners ${res.filter((x) => !x.run && !(x.devSol > 0)).length}/${res.filter((x) => !x.run).length}`);
console.log("\n== BY LAUNCHPAD (runners: dev-buy median SOL / none) ==");
const lps = {}; for (const x of res) { const lp = uni.get(x.m).lp; (lps[lp] ||= []).push(x); }
for (const [lp, v] of Object.entries(lps).sort((p, q) => q[1].length - p[1].length).slice(0, 8)) { const r = v.filter((x) => x.run), o = v.filter((x) => !x.run);
  console.log(`  ${lp}: runners ${r.length} (dev buy median ${med(r.filter((x) => x.devSol > 0).map((x) => x.devSol))?.toFixed(2) ?? "-"} SOL, none ${r.filter((x) => !(x.devSol > 0)).length}) · sampled non-runners ${o.length} (median ${med(o.filter((x) => x.devSol > 0).map((x) => x.devSol))?.toFixed(2) ?? "-"}, none ${o.filter((x) => !(x.devSol > 0)).length})`); }
console.log("\n== EVERY RUNNER READ (CSV) ==");
console.log("symbol,mint,launchpad,peak_usd,catchable5,holders5,dev_early_sol,dev_buy_sol,dev_pct,dev_more_buys,dev_more_sol,dev_sold,dev_sold_after_s,first_tx_span_s");
for (const x of res.filter((x) => x.run).sort((p, q) => runners.get(q.m).peak - runners.get(p.m).peak)) { const u = uni.get(x.m);
  console.log([String(u.sym || "").replace(/[,\n]/g, " "), x.m, u.lp, Math.round(runners.get(x.m).peak || 0), catchable(x) ? 1 : 0, u.holders ?? "", x.early.toFixed(3), x.devSol.toFixed(3), x.devPct.toFixed(2), x.moreBuys, x.moreBuySol.toFixed(3), x.sold ? 1 : 0, x.sellSec ?? "", x.span].join(",")); }
