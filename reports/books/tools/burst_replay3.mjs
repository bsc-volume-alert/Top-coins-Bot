// READ-ONLY — REPLAY v3 (15 Dec 18:33, after ChatGPT's review of v2). Fixes:
//  1. ONE portfolio replay per strategy (exit rule + which books buy), same accounting everywhere — no adding up numbers from different reports.
//  2. Book decisions only on trades AFTER the 14 Dec 12:30 book-definition change (exit rules use every trade since 14 Dec 00:00).
//  3. Event order fixed: the quiet exit fires at (last trade + 60 s) and the time exit at (buy + N min), whichever comes first, even when the next trade
//     arrives later; inside the recorded window a silent coin is a quiet exit; past the window it is "open" (no data).
//  4. Proper random numbers (mulberry32) and resampling BY COIN (all trades of a coin move together); reports P(profit > 0) and P(beats the old rule).
//  5. Calibration reported separately for normal sales (≤ 2 tries) and failed/stuck executions; owner HOLD/manual periods found from the bot log;
//     costs no longer use each trade's own realised sale (one median fee factor from all sales).
//  6. Book overlap modelled: "reject" (signal not bought at all) vs "fall through" (still bought if it also matched a kept book).
//  7. Portfolio limits: 10 slots — a trade is dropped if the replay still holds 10 coins at its buy time; a coin still held by the replay blocks its re-buy.
//  8. 5 vs 10 min time exit with the 25% trail starting at 1.5x and at 2x.
// usage: node burst_replay3.mjs DB calib | run
import { readFileSync, existsSync } from "node:fs"; const D = "/root/burst/data/", WALLET = "4C5Wc31G4YZiP4TrfhS4kWB6etpVaq3WeqvRiNgN5oy2", MODE = process.argv.find((x) => /^(calib|run|filters)$/.test(x)) || "run";
const FROM = Date.parse("2026-12-14T00:00:00Z"), BOOKS_FROM = Date.parse("2026-12-14T12:30:00Z"), NEWRULE_T = Date.parse("2026-12-15T15:18:00Z"), SLOTS = 10, LAG = 250;
const rd = (f) => readFileSync(D + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; }, q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const T = rd("trades.jsonl").filter((t) => !t.paper && t.t >= FROM && t.entry > 0 && t.fillT && t.tokens > 0 && t.spent > 0).sort((a, b) => a.t - b.t);
const byMint = new Map(); { const seen = new Set(); for (const x of rd("path.jsonl")) { if (!x.mint || x.owner === WALLET) continue; const k = x.sig + ":" + (x.idx ?? 0) + ":" + x.mint; if (seen.has(k)) continue; seen.add(k); (byMint.get(x.mint) || byMint.set(x.mint, []).get(x.mint)).push(x); } for (const L of byMint.values()) L.sort((a, b) => a.t - b.t || a.slot - b.slot); }
// recorded windows per coin: the bot records a coin's trades from each fill until 30 min after the fill AND 30 min after the sale
const win = new Map(); for (const t of T) { const a = t.fillT, b = Math.max(t.fillT, t.exitT ?? t.settledT ?? t.fillT) + 1800e3; (win.get(t.mint) || win.set(t.mint, []).get(t.mint)).push([a, b]); } for (const [m, w] of win) { w.sort((x, y) => x[0] - y[0]); const o = []; for (const s of w) { if (o.length && s[0] <= o.at(-1)[1]) o.at(-1)[1] = Math.max(o.at(-1)[1], s[1]); else o.push([...s]); } win.set(m, o); }
const coverEnd = (t) => { for (const [a, b] of win.get(t.mint) || []) if (t.fillT >= a && t.fillT <= b) return b; return t.fillT; };
// owner HOLD / manual sales from the bot's own log (HOLD switches the stops AND the quiet exit off — the replay must not judge those)
const holdMints = new Set(); for (const f of ["/root/.pm2/logs/burst-out.log", "/root/.pm2/logs/burst-out-0.log"]) { if (!existsSync(f)) continue; for (const l of readFileSync(f, "utf8").split("\n")) { const m = l.match(/\[web\] (auto-sell OFF|stop for|sell)[^·]*· ?([1-9A-HJ-NP-Za-km-z]{32,44})/) || l.match(/\[web\].*?([1-9A-HJ-NP-Za-km-z]{32,44})/); if (m) holdMints.add(m[m.length - 1]); } }
const manual = (t) => /hand|manual|page|button|SELL/i.test(t.why || "") || (holdMints.has(t.mint) && t.t >= NEWRULE_T - 6 * 3600e3);
const KMED = med(T.filter((t) => t.sellPrice > 0).map((t) => (t.spent + t.pnl) / (t.tokens * t.sellPrice / 1e9)).filter((k) => k > 0.5 && k < 1.2));
const rawAt = (L, t) => { let p = null; for (const x of L) { if (x.t > t) break; p = x.price; } return p; };
const CAL = (() => { const r = T.filter((t) => t.sellPrice > 0 && t.exitDecidedMs != null && (t.tries ?? 1) <= 2 && !manual(t)).map((t) => { const e = rawAt(byMint.get(t.mint) || [], t.fillT + t.exitDecidedMs + LAG); return e ? t.sellPrice / e : null; }).filter(Boolean); return med(r); })();
function sim(t, R) { const L = byMint.get(t.mint) || [], end = coverEnd(t), px = []; let n = 0, high = t.entry, lastT = t.fillT, last = t.entry;
  const timeAt = R.time ? t.fillT + R.time : Infinity, ex = (td, why) => { const raw = rawAt(L, td + LAG) ?? last, p = raw * CAL; return { t: td, p, why, pnl: KMED * t.tokens * p / 1e9 - t.spent }; };
  const due = () => { const qa = lastT + R.quiet, ta = high < t.entry * 2 ? timeAt : Infinity; return qa <= ta ? [qa, "quiet"] : [ta, "time"]; };
  for (const x of L) { if (x.t <= t.fillT || (t.buySlot && x.slot <= t.buySlot)) continue; if (x.t > end) break;
    const [d, w] = due(); if (d <= x.t) return ex(d, w);
    lastT = x.t; px.push(x.price); if (px.length > 5) px.shift(); last = med(px); if (++n < 3) continue; high = Math.max(high, last);
    const on = R.floor == null || high >= t.entry * R.arm, ref = on ? high : t.entry, st = on ? R.trail : R.floor; if (last <= ref * (1 - st)) return ex(x.t, on ? "trail" : "floor"); }
  const [d, w] = due(); if (d <= end) return ex(d, w); return { t: Infinity, p: last, why: "open", pnl: KMED * t.tokens * last / 1e9 - t.spent, open: true }; }
const ruleOf = (t) => ((t.exitT ?? t.t) >= NEWRULE_T ? { floor: 0.65, trail: 0.35, arm: 2, quiet: 60e3 } : { floor: null, trail: t.signal?.exit?.stop ?? 0.35, arm: 1, quiet: t.signal?.exit?.quietMs ?? 60e3 });
let s0 = 20261215; const rnd = () => { s0 |= 0; s0 = (s0 + 0x6d2b79f5) | 0; let z = Math.imul(s0 ^ (s0 >>> 15), 1 | s0); z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z; return ((z ^ (z >>> 14)) >>> 0) / 4294967296; };
if (MODE === "calib") { console.log(`median fee factor ${KMED.toFixed(4)} · sale price = ${CAL.toFixed(4)} × last raw trade ${LAG} ms after the decision (fitted on normal sales only) · owner HOLD/button coins found in the bot log: ${holdMints.size}`);
  for (const [nm, f] of [["NORMAL sales (≤ 2 tries, no owner HOLD/button)", (t) => (t.tries ?? 1) <= 2 && !manual(t)], ["FAILED / STUCK sales (3+ tries)", (t) => (t.tries ?? 1) > 2 && !manual(t)], ["owner HOLD / button / manual", (t) => manual(t)]]) { const S = T.filter(f); let r = 0, s = 0, same = 0; const e = []; const big = []; for (const t of S) { const z = sim(t, ruleOf(t)); r += t.pnl; s += z.pnl; e.push(Math.abs(z.pnl - t.pnl)); const rd2 = t.exitDecidedMs != null ? t.fillT + t.exitDecidedMs : t.exitT; if (Math.abs(z.t - rd2) < 3000) same++; else big.push(`${t.sym || t.mint.slice(0, 6)} real @${((rd2 - t.fillT) / 60e3).toFixed(1)}m ${String(t.why).slice(0, 14)} · replay @${((z.t - t.fillT) / 60e3).toFixed(1)}m ${z.why}`); }
    console.log(`\n${nm}: ${S.length} trades · REAL ${r.toFixed(4)} vs REPLAY ${s.toFixed(4)} (diff ${(s - r).toFixed(4)}) · per-trade |error| p50 ${q(e, 0.5)?.toFixed(4)} p90 ${q(e, 0.9)?.toFixed(4)} · exit within 3 s of the real decision ${same}/${S.length}`); for (const b of big.slice(0, 6)) console.log("   timing differs: " + b); } }
if (MODE === "run") {
  const rules = { OLD: { floor: null, trail: 0.35, arm: 1, quiet: 60e3 }, LIVE: { floor: 0.65, trail: 0.35, arm: 2, quiet: 60e3 } };
  for (const arm of [1.5, 2]) for (const time of [300e3, 600e3]) rules[`65%→trail25@${arm}x·${time / 60e3}min`] = { floor: 0.65, trail: 0.25, arm, time, quiet: 60e3 };
  const bookSets = { "all books": () => true, "no Classic (reject)": (t) => t.signal?.book !== "classic", "no Classic (fall through)": (t) => t.signal?.book !== "classic" || (t.signal?.matches || []).some((b) => b !== "classic"), "no Classic+Independent (reject)": (t) => !["classic", "independent"].includes(t.signal?.book), "no Classic+Independent (fall through)": (t) => !["classic", "independent"].includes(t.signal?.book) || (t.signal?.matches || []).some((b) => !["classic", "independent"].includes(b)) };
  const portfolio = (S, R) => { const held = new Map(), ends = [], v = []; let dropped = 0, open = 0; for (const t of S) { const live = ends.filter((e) => e > t.t); ends.length = 0; ends.push(...live); const u = held.get(t.mint); if ((u && t.t < u) || ends.length >= SLOTS) { dropped++; continue; } const z = sim(t, R); held.set(t.mint, z.t); ends.push(z.t); if (z.open) open++; v.push({ m: t.mint, x: z.pnl, t: t.t }); } return { v, dropped, open, tot: v.reduce((a, z) => a + z.x, 0) }; };
  const boot = (v, base) => { const ms = [...new Set(v.map((z) => z.m).concat(base ? base.map((z) => z.m) : []))], by = new Map(ms.map((m) => [m, [0, 0]])); for (const z of v) by.get(z.m)[0] += z.x; if (base) for (const z of base) by.get(z.m)[1] += z.x; let pos = 0, beat = 0; const sums = []; for (let b = 0; b < 2000; b++) { let s = 0, d = 0; for (let i = 0; i < ms.length; i++) { const g = by.get(ms[Math.floor(rnd() * ms.length)]); s += g[0]; d += g[0] - g[1]; } sums.push(s); if (s > 0) pos++; if (d > 0) beat++; } return { pPos: pos / 2000, pBeat: beat / 2000, lo: q(sums, 0.05), hi: q(sums, 0.95) }; };
  for (const [period, from] of [["EXIT RULES — all trades since 14 Dec 00:00, all books", FROM], ["STRATEGIES — trades since the 14 Dec 12:30 book definitions", BOOKS_FROM]]) {
    const S0 = T.filter((t) => t.t >= from), half = S0[Math.floor(S0.length / 2)]?.t; console.log(`\n=== ${period}: ${S0.length} real trades · REAL ${S0.reduce((a, t) => a + t.pnl, 0).toFixed(3)} SOL ===`);
    const sets = from === FROM ? { "all books": bookSets["all books"] } : bookSets; const baseOld = portfolio(S0, rules.OLD).v;
    for (const [bn, bf] of Object.entries(sets)) for (const [rn, R] of Object.entries(rules)) { const S = S0.filter(bf), P = portfolio(S, R), h1 = P.v.filter((z) => z.t < half).reduce((a, z) => a + z.x, 0), top = [...P.v].sort((a, b) => b.x - a.x), b = boot(P.v, baseOld);
      console.log(`${P.tot.toFixed(3).padStart(7)} | halves ${h1.toFixed(3).padStart(6)} / ${(P.tot - h1).toFixed(3).padStart(6)} | w/o best 2 ${(P.tot - (top[0]?.x ?? 0) - (top[1]?.x ?? 0)).toFixed(3).padStart(6)} | P(profit>0) ${(b.pPos * 100).toFixed(0).padStart(3)}% · P(beats OLD on all books) ${(b.pBeat * 100).toFixed(0).padStart(3)}% · 90% range ${b.lo.toFixed(2)}…${b.hi.toFixed(2)} | trades ${P.v.length} (dropped ${P.dropped}, open ${P.open}) | ${bn} · ${rn}`); } }
}

if (MODE === "filters") { // 15 Dec 19:05 owner: BUY filters (what separates Punch-type sustained runs from spikes that die), tested as one portfolio each
  const age = (t) => (t.created ? (t.t - t.created) / 3600e3 : null), mv = (t) => (t.signal?.move ?? 0) * 100, nw = (t) => (t.signal?.qualifyingWindows || []).length, ev = (t) => t.signal?.evidence || {};
  const grp = (t) => { const a = age(t); return a == null ? "?" : a < 24 ? "young" : a < 168 ? "mid" : "old"; };
  const F = { "no filter (Classic already off)": () => true,
    "skip signal move < 20%": (t) => mv(t) >= 20,
    "skip 1–7-day-old coins": (t) => grp(t) !== "mid",
    "OLD coins need 2+ windows": (t) => grp(t) !== "old" || nw(t) >= 2,
    "OLD coins: 2+ windows AND move ≥ 50%": (t) => grp(t) !== "old" || (nw(t) >= 2 && mv(t) >= 50),
    "OLD coins: largest wallet group < 30% (unconnected buyers)": (t) => grp(t) !== "old" || (ev(t).largestShare ?? 1) < 0.3,
    "FULL SET: young move≥50% or 2+ windows · mid skip · old 2+ windows & move≥50%": (t) => { const g = grp(t); return g === "young" ? mv(t) >= 50 || nw(t) >= 2 : g === "mid" ? false : g === "old" ? nw(t) >= 2 && mv(t) >= 50 : true; },
    "LIGHT SET: skip move<20% · skip mid · old need 2+ windows": (t) => mv(t) >= 20 && grp(t) !== "mid" && (grp(t) !== "old" || nw(t) >= 2) };
  const R = { LIVE: { floor: 0.65, trail: 0.35, arm: 2, quiet: 60e3 }, NEW: { floor: 0.65, trail: 0.25, arm: 1.5, time: 300e3, quiet: 60e3 } };
  const S0 = T.filter((t) => t.t >= BOOKS_FROM && t.signal?.book !== "classic"), half = S0[Math.floor(S0.length / 2)]?.t; console.log(`trades since 14 Dec 12:30, Classic excluded: ${S0.length} · REAL ${S0.reduce((a, t) => a + t.pnl, 0).toFixed(3)} SOL`);
  const run = (S, Rr) => { const held = new Map(), ends = [], v = []; let quiet = 0; for (const t of S) { const live = ends.filter((e) => e > t.t); ends.length = 0; ends.push(...live); const u = held.get(t.mint); if ((u && t.t < u) || ends.length >= SLOTS) continue; const z = sim(t, Rr); held.set(t.mint, z.t); ends.push(z.t); if (z.why === "quiet") quiet++; v.push({ m: t.mint, x: z.pnl, t: t.t }); } return { v, quiet }; };
  const bootP = (v) => { const ms = [...new Set(v.map((z) => z.m))], by = new Map(ms.map((m) => [m, 0])); for (const z of v) by.set(z.m, by.get(z.m) + z.x); let pos = 0; for (let b = 0; b < 2000; b++) { let s2 = 0; for (let i = 0; i < ms.length; i++) s2 += by.get(ms[Math.floor(rnd() * ms.length)]); if (s2 > 0) pos++; } return pos / 2000; };
  for (const [rn, Rr] of Object.entries(R)) { console.log(`\n=== exit ${rn} ===`); for (const [fn, f] of Object.entries(F)) { const S = S0.filter(f), { v, quiet } = run(S, Rr), tot = v.reduce((a, z) => a + z.x, 0), h1 = v.filter((z) => z.t < half).reduce((a, z) => a + z.x, 0), top = [...v].sort((a, b) => b.x - a.x);
    console.log(`${tot.toFixed(3).padStart(7)} | halves ${h1.toFixed(3).padStart(6)} / ${(tot - h1).toFixed(3).padStart(6)} | w/o best 2 ${(tot - (top[0]?.x ?? 0) - (top[1]?.x ?? 0)).toFixed(3).padStart(6)} | P(profit>0) ${(bootP(v) * 100).toFixed(0).padStart(3)}% | trades ${String(v.length).padStart(3)} · quiet exits ${quiet} · winners ${v.filter((z) => z.x > 0).length} | ${fn}`); } }
  // what bought the quiet-exit coins: the buy rule behind every real quiet exit since 14 Dec 12:30
  const Q = T.filter((t) => t.t >= BOOKS_FROM && /no trades/.test(t.why || "")), key = (t) => `${t.signal?.book} · ${t.signal?.windowS}s window · ${grp(t)} coin · move ${mv(t) < 20 ? "<20%" : mv(t) < 50 ? "20–49%" : "50%+"}`, k = {}; for (const t of Q) { const z = key(t); k[z] ??= { n: 0, p: 0 }; k[z].n++; k[z].p += t.pnl; }
  console.log(`\nBUY RULE behind the ${Q.length} real quiet exits (top 12):`); for (const [z, o] of Object.entries(k).sort((a, b) => b[1].n - a[1].n).slice(0, 12)) console.log(`  ${String(o.n).padStart(3)} × ${z} · ${o.p.toFixed(4)} SOL`); }
