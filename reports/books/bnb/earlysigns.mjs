// Read-only: EARLY TELLTALE SIGNS of BNB runners (owner 18 Dec 01:10 "how do we catch these coins early… analyse everything").
// Cohort: Flap coins launched in the last <hours> h (default 36) that got real attention (≥ $3K traded in their first 10 min).
//   RUNNER  = highest price within 6 h of launch ≥ 10x the launch price AND peak market cap ≥ $30K
//   FAKEOUT = got the same attention but never reached 3x
// For each coin, everything visible at 1, 3 and 10 minutes after launch (what we could act on), then what happened AFTER that moment
// (best price in the next 2 h and the price 1 h later, both ÷ the price at that moment). Supply is 1e9 for Flap coins.
// usage: node earlysigns.mjs [hours] [from] [count] [deep]   → prints a header + one CSV row per coin (sorted by address, so pages are stable)
//        "deep" adds: fresh-wallet share among the first 30 buyers (wallet transaction count ≤ 5, one RPC call each) and GMGN links / creator launches.
import { DatabaseSync } from "node:sqlite"; import { DATA } from "./config.mjs"; import { env, rpc } from "./rpc.mjs"; import { Gmgn } from "./gmgn.mjs";
const H = Number(process.argv[2]) || 36, FROM = Number(process.argv[3]) || 0, N = Number(process.argv[4]) || 25, DEEP = process.argv[5] === "deep";
const db = new DatabaseSync(DATA + "/bnb.db", { readOnly: true }), now = Date.now(), since = Math.floor((now - H * 3600e3) / 1000), SUP = 1e9;
const toks = db.prepare("SELECT token, symbol, name, created_ts, created_n, creator FROM tokens WHERE created_ts >= ? AND created_ts <= ?").all(since, Math.floor((now - 2 * 3600e3) / 1000));
const tr = db.prepare("SELECT n, ts_ms, side, trader, tok, usd, price_usd, venue FROM trades WHERE token=? AND ts_ms<=? ORDER BY ts_ms, n, li");
const pick = []; for (const k of toks) { const t0 = k.created_ts * 1000, rows = tr.all(k.token, t0 + 6 * 3600e3); if (rows.length < 10) continue;
  const v10 = rows.filter((r) => r.ts_ms <= t0 + 600e3).reduce((a, r) => a + (r.usd || 0), 0); if (v10 < 3000) continue;
  const first = rows.find((r) => r.price_usd > 0 && r.usd >= 2.85); if (!first) continue; let hi = 0, hiT = 0; for (const r of rows) if (r.usd >= 1 && r.price_usd > hi) { hi = r.price_usd; hiT = r.ts_ms; }
  const x = hi / first.price_usd, cls = x >= 10 && hi * SUP >= 30000 ? "R" : x < 3 ? "F" : null; if (cls) pick.push({ k, rows, p0: first.price_usd, hi, hiT, x, cls }); }
pick.sort((a, b) => (a.k.token < b.k.token ? -1 : 1));
const gm = new Gmgn({ key: env.GMGN_API_KEY || "" }), nonce = new Map();
async function fresh(w) { if (nonce.has(w)) return nonce.get(w); let v = null; try { v = Number(BigInt(await rpc("eth_getTransactionCount", [w, "latest"]))); } catch {} nonce.set(w, v); return v; }
const f = (v, d = 0) => (v == null || !Number.isFinite(v) ? "" : v.toFixed(d));
if (FROM === 0) console.log(`# cohort ${H} h: ${pick.length} coins (R ${pick.filter((p) => p.cls === "R").length} · F ${pick.filter((p) => p.cls === "F").length}) from ${toks.length} launches`);
const CK = [60e3, 180e3, 600e3];
console.log("sym,cls,peakX,peakMcK,minToPeak,graduated6h," + CK.map((c) => { const m = c / 60e3; return [`xNow${m}`, `buyers${m}`, `sellers${m}`, `buyK${m}`, `sellPct${m}`, `top10Pct${m}`, `top1Pct${m}`, `maxBuy${m}`, `avgBuy${m}`, `repeat${m}`, `grad${m}`, `fwdMax${m}`, `fwd1h${m}`].join(","); }).join(",") + ",snip3n,snip3K,devBuy,devSold,first10K" + (DEEP ? ",freshN30,freshPctUsd30,xLink,site,tg,creatorLaunches,holders" : ""));
for (const p of pick.slice(FROM, FROM + N)) { const { k, rows, p0 } = p, t0 = k.created_ts * 1000, out = [String(k.symbol || "").replace(/[,\n]/g, " ").slice(0, 14), p.cls, p.x.toFixed(1), ((p.hi * SUP) / 1000).toFixed(0), ((p.hiT - t0) / 60e3).toFixed(1), rows.some((r) => r.venue === "v2") ? 1 : 0];
  for (const c of CK) { const upto = rows.filter((r) => r.ts_ms <= t0 + c), bal = new Map(), bw = new Set(), sw = new Set(), cnt = new Map(); let bu = 0, su = 0, mx = 0, nb = 0, last = p0;
    for (const r of upto) { const w = String(r.trader).toLowerCase(), q = Number(r.tok) || 0; if (r.side === "buy") { bal.set(w, (bal.get(w) || 0) + q); bw.add(w); bu += r.usd || 0; nb++; mx = Math.max(mx, r.usd || 0); cnt.set(w, (cnt.get(w) || 0) + 1); } else { bal.set(w, (bal.get(w) || 0) - q); sw.add(w); su += r.usd || 0; } if (r.price_usd > 0 && r.usd >= 1) last = r.price_usd; }
    const hold = [...bal.values()].filter((v) => v > 0).sort((a, b) => b - a), t10 = hold.slice(0, 10).reduce((a, v) => a + v, 0);
    const after = rows.filter((r) => r.ts_ms > t0 + c && r.ts_ms <= t0 + c + 7200e3 && r.usd >= 1 && r.price_usd > 0); let fm = 0, p1h = null; for (const r of after) { fm = Math.max(fm, r.price_usd); if (r.ts_ms <= t0 + c + 3600e3) p1h = r.price_usd; }
    out.push(f(last / p0, 2), bw.size, sw.size, f(bu / 1000, 1), f(bu ? (100 * su) / bu : 0), f((100 * t10) / SUP, 1), f((100 * (hold[0] || 0)) / SUP, 1), f(mx), f(nb ? bu / nb : 0), [...cnt.values()].filter((v) => v > 1).length, upto.some((r) => r.venue === "v2") ? 1 : 0, f(fm ? fm / last : null, 2), f(p1h ? p1h / last : null, 2)); }
  const cn = k.created_n, sn = rows.filter((r) => r.side === "buy" && cn && r.n <= cn + 3), devW = String(rows.find((r) => r.side === "buy")?.trader || "").toLowerCase();
  let db_ = 0, ds = 0; for (const r of rows) if (String(r.trader).toLowerCase() === devW) (r.side === "buy" ? (db_ += r.usd || 0) : (ds += r.usd || 0));
  const first10 = rows.filter((r) => r.side === "buy").slice(0, 10).reduce((a, r) => a + (r.usd || 0), 0);
  out.push(new Set(sn.map((r) => r.trader)).size, f(sn.reduce((a, r) => a + (r.usd || 0), 0) / 1000, 1), f(db_), f(ds), f(first10 / 1000, 1));
  if (DEEP) { const buyers = [], seen = new Set(); for (const r of rows) if (r.side === "buy" && !seen.has(r.trader)) { seen.add(r.trader); buyers.push(r); if (buyers.length >= 30) break; }
    let fn = 0, fu = 0, tu = 0; for (const b of buyers) { const nn = await fresh(b.trader); tu += b.usd || 0; if (nn != null && nn <= 5) { fn++; fu += b.usd || 0; } }
    let g = null; try { g = await gm.get(k.token, AbortSignal.timeout(4000)); } catch {} const lk = g?.link || {};
    out.push(fn, f(tu ? (100 * fu) / tu : null), lk.twitter_username ? 1 : 0, lk.website ? 1 : 0, lk.telegram ? 1 : 0, g?.stat?.creator_created_count ?? "", g?.holder_count ?? g?.stat?.holder_count ?? ""); }
  console.log(out.join(",")); }
