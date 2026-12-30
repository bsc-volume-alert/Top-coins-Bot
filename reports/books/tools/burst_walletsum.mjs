// READ-ONLY (owner 16 Dec 19:37): one CSV row per recorded burst — the owner's three buyer groups + connection to holders, and what the coin did after (sigpath).
// fresh = first on-chain tx under 1 day before the burst · existing = wallet's token account for this coin had activity before the burst window (held/traded before)
// older-new = not existing and 1 day+ old (or busier than 2,000 txs) · connected = first funder is a top-20 holder, or funded a holder, or shares a first funder with a holder
// (funders that fund 10+ different wallets in the file are "hubs"/exchanges and are NOT counted as links). SOL = SOL bought in the signal window.
import { readFileSync } from "node:fs"; const D = "/root/burst/data/";
const rd = (f) => { try { return readFileSync(D + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
const R = rd("wallets.jsonl"), P = rd("sigpath.jsonl"); const fan = new Map();
for (const r of R) for (const x of [...(r.buyers || []), ...(Array.isArray(r.holders) ? r.holders : [])]) if (x.funder && x.w) { if (!fan.has(x.funder)) fan.set(x.funder, new Set()); fan.get(x.funder).add(x.w); }
const hub = (f) => (fan.get(f)?.size || 0) >= 10; const byMint = new Map(); for (const p of P) { if (!byMint.has(p.mint)) byMint.set(p.mint, []); byMint.get(p.mint).push(p); }
const H = ["time_utc", "mint", "kind", "why_skipped", "book", "mcap_usd_signal", "window_s", "buyers_in_window", "looked_up", "fresh_n", "fresh_sol", "existing_n", "existing_sol", "oldernew_n", "oldernew_sol", "age_unknown_n", "connected_n", "connected_sol", "buyer_buyer_samefunder_n", "hub_funded_n", "total_sol", "feed_newlyseen", "feed_cobuy", "high_x_30m", "high_x_2h", "high_x_6h", "path_minutes", "bNew_sol_2h", "bAgain_sol_2h", "sOld_sol_2h", "sRound_sol_2h", "bNew_sol_2_6h", "sOld_sol_2_6h"];
console.log("CSV_START"); console.log(H.join(","));
for (const r of R) { const B = r.buyers || [], hs = Array.isArray(r.holders) ? r.holders.filter((h) => h.w && !h.pool) : [], hw = new Set(hs.map((h) => h.w)), hf = new Set(hs.map((h) => h.funder).filter((f) => f && !hub(f)));
  const bf = new Map(); for (const b of B) if (b.funder && !hub(b.funder)) bf.set(b.funder, (bf.get(b.funder) || 0) + 1);
  const g = { fresh: [0, 0], existing: [0, 0], oldernew: [0, 0], unk: 0, conn: [0, 0], same: 0, hubn: 0, tot: 0 };
  for (const b of B) { const sol = b.sol || 0; g.tot += sol; const ex = b.heldBefore === 1, age = b.ageD;
    if (ex) { g.existing[0]++; g.existing[1] += sol; } else if (age != null && b.exact && age < 1) { g.fresh[0]++; g.fresh[1] += sol; } else if ((age != null && age >= 1) || (b.exact === false)) { g.oldernew[0]++; g.oldernew[1] += sol; } else g.unk++;
    const conn = (b.funder && !hub(b.funder) && (hw.has(b.funder) || hf.has(b.funder))) || hs.some((h) => h.funder === b.w);
    if (conn) { g.conn[0]++; g.conn[1] += sol; } if (b.funder && !hub(b.funder) && bf.get(b.funder) > 1) g.same++; if (b.funder && hub(b.funder)) g.hubn++; }
  const path = (byMint.get(r.mint) || []).filter((p) => p.t >= r.t - 60e3), hi = (ms) => { const v = path.filter((p) => p.t <= r.t + ms).map((p) => p.hi).filter(Number.isFinite); return v.length && r.price ? (Math.max(...v) / r.price).toFixed(2) : ""; };
  const sum = (a, b, k) => path.filter((p) => p.t >= r.t + a && p.t < r.t + b).reduce((s, p) => s + (p[k] || 0), 0).toFixed(2);
  const f2 = (v) => v.toFixed(3);
  console.log([new Date(r.t).toISOString().slice(0, 19), r.mint, r.kind, JSON.stringify(r.why || ""), r.book, Math.round((r.price || 0) * 54), r.windowS, r.nBuyers, B.length, g.fresh[0], f2(g.fresh[1]), g.existing[0], f2(g.existing[1]), g.oldernew[0], f2(g.oldernew[1]), g.unk, g.conn[0], f2(g.conn[1]), g.same, g.hubn, f2(g.tot), r.ev?.newlySeen ?? "", r.ev?.coBuyLinked ?? "", hi(1800e3), hi(7200e3), hi(21600e3), path.length, sum(0, 7200e3, "bNew"), sum(0, 7200e3, "bAgain"), sum(0, 7200e3, "sOld"), sum(0, 7200e3, "sRound"), sum(7200e3, 21600e3, "bNew"), sum(7200e3, 21600e3, "sOld")].join(",")); }
console.log("CSV_END");
