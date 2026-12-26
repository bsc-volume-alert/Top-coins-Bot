// READ-ONLY what-if (owner 19 Dec 18:02) on the real trades since the 2.2 start (18 Dec 23:00 UK): tighter new-wallet rules.
//  R1(N): at 2 minutes after our buy, fewer than N wallets NEW to the coin since its signal (sigpath nNew, trades ≥0.05 SOL) → sell then.
//  R2: "new buyers dried up" WITHOUT the 20%-off-the-high condition: from 2 min on, if the last 3 minutes had < 8 new wallets or < 15 SOL
//      of new buying → sell then (live rule also needs the price 20% below its high).
// Price at a rule's sale = the coin's confirmed price (median of last 5 trades ≥0.05 SOL) at the end of that minute (sigpath) — minute bars,
// so a guide. A rule only changes a trade if it would have sold EARLIER than the real sale; otherwise the real result stands.
// Costs per trade calibrated from the real result (what our coins fetched per 1.00× of price).
import { readFileSync } from "node:fs";
const D = "/root/burst/data/", rd = (f) => { try { return readFileSync(D + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
const FROMX = process.argv[3] === "wide" ? "2026-12-16T18:00:00Z" : "2026-12-18T23:00:00Z", WIDE = process.argv[3] === "wide";
const T = rd("trades.jsonl").filter((t) => !t.paper && (t.fillT || t.t) >= Date.parse(FROMX) && Number.isFinite(Number(t.pnl)) && Number(t.entry) > 0);
const mints = new Set(T.map((t) => t.mint)), SP = new Map(); for (const r of rd("sigpath.jsonl")) { if (!mints.has(r.mint)) continue; (SP.get(r.mint) || SP.set(r.mint, []).get(r.mint)).push(r); }
for (const a of SP.values()) a.sort((x, y) => x.t - y.t);
const uk = (t) => new Date(t).toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" });
function sim(t, rule, N) { const f = t.fillT || t.t, e = Number(t.entry), rows = (SP.get(t.mint) || []).filter((r) => r.t + 60e3 > f && r.t < f + 6 * 3600e3);
  const at = (end) => { const r = rows.filter((x) => x.t + 60e3 <= end + 60e3 && x.t < end).pop(); return r?.last ? r.last / e : null; };
  if (rule === "R1") { const w = rows.filter((r) => r.t < f + 120e3).reduce((s, r) => s + (r.nNew || 0), 0); if (w < N && f + 120e3 < t.exitT) { const x = at(f + 120e3); return x ? { x, t: f + 120e3, why: `${w} new wallets at 2 min` } : null; } return null; }
  if (rule === "R2") { for (const r of rows) { const end = r.t + 60e3; if (end < f + 120e3) continue; if (end >= t.exitT) break; const win = rows.filter((q) => q.t + 60e3 > end - 180e3 && q.t + 60e3 <= end), n = win.reduce((s, q) => s + (q.nNew || 0), 0), sol = win.reduce((s, q) => s + (q.bNew || 0), 0);
      if (n < 8 || sol < 15) return r.last ? { x: r.last / e, t: end, why: `${n} new wallets / ${sol.toFixed(1)} SOL in 3 min` } : null; } return null; } }
const res = (t, s) => { const spent = Number(t.spent) > 0 ? Number(t.spent) : 0.055, rx = Number(t.sellPrice ?? t.sold ?? t.exit) / Number(t.entry), k = (Number(t.pnl) + spent) / rx; return s ? k * s.x - spent : Number(t.pnl); };
const real = T.reduce((a, t) => a + Number(t.pnl), 0);
console.log(`WHAT-IF on ${T.length} real trades since ${FROMX} · real result ${real.toFixed(4)} SOL`);
const RULES = WIDE ? [30, 40, 50, 75, 100].flatMap((n) => [[`2-min: ${n} new wallets`, "R1", n], [`${n} at 2 min + dried up w/o 20%`, "BOTH", n]]).concat([["dried up WITHOUT the 20% drop", "R2"]]) : [["2-min check: 30 new wallets", "R1", 30], ["2-min check: 50 new wallets", "R1", 50], ["dried up WITHOUT the 20% drop", "R2"], ["50 at 2 min + dried up without 20%", "BOTH", 50]];
for (const [name, rule, N] of RULES) {
  let tot = 0, ch = 0, won = 0; const lines = [];
  for (const t of T) { let s = rule === "BOTH" ? [sim(t, "R1", N), sim(t, "R2")].filter(Boolean).sort((a, b) => a.t - b.t)[0] || null : sim(t, rule, N); const v = res(t, s); tot += v; if (v > 0) won++;
    if (s) { ch++; lines.push(`    ${uk(t.fillT)} ${(t.sym || t.mint.slice(0, 6)).padEnd(12).slice(0, 12)} ${t.xb} real ${Number(t.pnl) >= 0 ? "+" : ""}${Number(t.pnl).toFixed(4)} (${String(t.why || "").slice(0, 28)}) → ${v >= 0 ? "+" : ""}${v.toFixed(4)} sold at ${s.x.toFixed(2)}× ${uk(s.t)} (${s.why})`); } }
  const diffs = T.map((t) => { const s2 = rule === "BOTH" ? [sim(t, "R1", N), sim(t, "R2")].filter(Boolean).sort((a, b) => a.t - b.t)[0] || null : sim(t, rule, N); return res(t, s2) - Number(t.pnl); }).sort((a, b) => b - a), noTop = diffs.slice(3).reduce((a, b) => a + b, 0), young = T.filter((t) => t.created && t.fillT - t.created < 864e5), old = T.filter((t) => t.created && t.fillT - t.created >= 864e5), dsum = (a) => a.reduce((z, t) => { const s2 = rule === "BOTH" ? [sim(t, "R1", N), sim(t, "R2")].filter(Boolean).sort((p, q) => p.t - q.t)[0] || null : sim(t, rule, N); return z + res(t, s2) - Number(t.pnl); }, 0);
  console.log(`\n${name}: ${tot >= 0 ? "+" : ""}${tot.toFixed(4)} SOL (${(tot - real >= 0 ? "+" : "") + (tot - real).toFixed(4)} vs real; without its 3 biggest gains ${(noTop >= 0 ? "+" : "") + noTop.toFixed(4)}) · ${won}/${T.length} won · ${ch} changed · young <24h ${(dsum(young) >= 0 ? "+" : "") + dsum(young).toFixed(4)} (${young.length}) · old ≥24h ${(dsum(old) >= 0 ? "+" : "") + dsum(old).toFixed(4)} (${old.length})`); if (!WIDE) for (const l of lines) console.log(l); }
