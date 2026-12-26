// READ-ONLY (owner 19 Dec 17:03): does COIN AGE at our buy matter? All real trades since 13 Dec, grouped by age. Two views:
//  · our real result (depends on that release's exit rules), and
//  · what the COIN did after our buy regardless of exits: best confirmed price while held or up to 6 h after the sale, vs our buy
//    (so "we bought a minute earlier/later" matters less than the coin's own move), and how often it fell 50%+ first.
import { readFileSync } from "node:fs";
const D = "/root/burst/data/", rd = (f) => { try { return readFileSync(D + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
const FROM = Date.parse(process.argv[3] || "2026-12-13T00:00:00Z");
const AM = new Map(); for (const x of rd("aftermath.jsonl")) AM.set(x.id, x); try { for (const x of JSON.parse(readFileSync(D + "aftermath-live.json", "utf8")).records || []) AM.set(x.id, x); } catch {}
const A6 = new Map(); for (const x of rd("after6h.jsonl")) A6.set(x.mint + "|" + (x.buyT || x.t0 || ""), x);
const T = rd("trades.jsonl").filter((t) => !t.paper && (t.fillT || t.t) >= FROM && Number.isFinite(Number(t.pnl)) && Number(t.entry) > 0);
const ageH = (t) => (t.created && t.fillT ? (t.fillT - t.created) / 3600e3 : null);
const B = [["a  <30 min", 0, 0.5], ["b  30 min–2 h", 0.5, 2], ["c  2–6 h", 2, 6], ["d  6–24 h", 6, 24], ["e  1–3 days", 24, 72], ["f  3–7 days", 72, 168], ["g  7–30 days", 168, 720], ["h  30 days+", 720, 1e9], ["z  age unknown", null, null]];
const best = (t) => { const e = Number(t.entry), am = AM.get(t.id || t.buySig); const hs = [Number(t.high) || 0, Number(am?.after?.confHigh) || 0, Number(am?.hold?.confHigh) || 0]; return Math.max(...hs) / e; };
const row = (name, a) => { if (!a.length) return; const n = a.length, net = a.reduce((s, t) => s + Number(t.pnl), 0), won = a.filter((t) => t.pnl > 0).length, bx = a.map(best), c = (m) => bx.filter((x) => x >= m).length, cov = a.filter((t) => AM.get(t.id || t.buySig)?.after).length;
  const s = [...a.map((t) => Number(t.pnl))].sort((x, y) => y - x), ex3 = s.slice(3).reduce((p, q) => p + q, 0);
  console.log(`${name.padEnd(16)} ${String(n).padStart(4)} trades · won ${String(won).padStart(3)} (${Math.round(100 * won / n)}%) · net ${(net >= 0 ? "+" : "") + net.toFixed(3)} · avg ${(net / n >= 0 ? "+" : "") + (net / n).toFixed(4)} · w/o best 3 ${(ex3 >= 0 ? "+" : "") + ex3.toFixed(3)} · coin went ≥1.5× ${Math.round(100 * c(1.5) / n)}% · ≥2× ${c(2)} (${Math.round(100 * c(2) / n)}%) · ≥3× ${c(3)} · ≥5× ${c(5)} · after-sale data ${cov}/${n}`); };
console.log(`COIN AGE AT OUR BUY · ${T.length} real trades since ${new Date(FROM).toISOString().slice(0, 10)} (all releases; exit rules changed over time — the "coin went" columns don't depend on our exits)`);
for (const [name, lo, hi] of B) row(name, T.filter((t) => { const h = ageH(t); return lo == null ? h == null : h != null && h >= lo && h < hi; }));
console.log("\nSAME, ONLY THE CURRENT BUYING RULES (since 17 Dec 19:41):"); const T2 = T.filter((t) => (t.fillT || t.t) >= Date.parse("2026-12-17T19:41:00Z"));
for (const [name, lo, hi] of B) row(name, T2.filter((t) => { const h = ageH(t); return lo == null ? h == null : h != null && h >= lo && h < hi; }));
console.log("\nOVER vs UNDER 24 h, by buy rule:"); for (const bk of [...new Set(T.map((t) => t.signal?.book || "-"))]) { row(bk + " <24h", T.filter((t) => (t.signal?.book || "-") === bk && ageH(t) != null && ageH(t) < 24)); row(bk + " ≥24h", T.filter((t) => (t.signal?.book || "-") === bk && ageH(t) >= 24)); }
console.log("\nBIG MOVERS among coins ≥24 h old (coin reached ≥3× our buy):"); for (const t of T.filter((t) => ageH(t) >= 24 && best(t) >= 3).sort((a, b) => best(b) - best(a)).slice(0, 15)) console.log(`  ${(t.sym || t.mint.slice(0, 6)).padEnd(12).slice(0, 12)} age ${(ageH(t) / 24).toFixed(1)} d · ${new Date(t.fillT).toISOString().slice(5, 16)} · coin reached ${best(t).toFixed(2)}× · our result ${Number(t.pnl).toFixed(4)} · ${t.signal?.book || "-"} · ${String(t.why || "").slice(0, 40)}`);
