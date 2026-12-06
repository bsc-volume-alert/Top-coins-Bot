// READ-ONLY (owner 6 Dec 2026 13:21 UK: "go back to the dev and how much he's involved… if the dev is putting more than 1, 2, 3 in, snipe it early —
// can we do something similar with Elysium?"): does the size of the creator's own buy in the launch transaction say anything about what the coin does next?
//   A. every launch still in the recorder's coin list that is 1–6 h old (cold coins are dropped after 6 h, so older ones would be survivors only)
//   B. every recorded coin (reached $20K since 2 Dec) by the same buckets — no denominator, shown for the runners only
// Reads /root/montra-data/pools.json and state.json; changes nothing. usage: node montra_dev.mjs DB
import { readFileSync } from "node:fs";
const D = "/root/montra-data", P = JSON.parse(readFileSync(`${D}/pools.json`, "utf8")), S = JSON.parse(readFileSync(`${D}/state.json`, "utf8"));
const pools = P.pools || [], hype = S.stats?.hype || 60, now = Date.now() / 1000, usd = (h) => h * hype;
const B = [[0, 0, "none"], [1e-9, 0.5, "under 0.5"], [0.5, 1, "0.5–1"], [1, 2, "1–2"], [2, 5, "2–5"], [5, 10, "5–10"], [10, 20, "10–20"], [20, 1e9, "20+"]], bk = (v) => B.findIndex(([a, b]) => (v === 0 ? a === 0 && b === 0 : v >= a && v < b && a > 0));
const med = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; }, pc = (n, d) => (d ? ((n / d) * 100).toFixed(1) + "%" : "-"), f = (v, d = 2) => (v == null ? "-" : v.toFixed(d));
// market cap (HYPE) right after the creator's buy = what a sniper in the next block pays (before fee): pool formula with the saved liquidity
const entry = (c) => { const sp = Math.sqrt(1e9 / c.mc0), L = c.liq; if (!(L > 0) || !(c.creatorBuyH > 0)) return c.mc0; const sp2 = (L * sp) / (L + c.creatorBuyH * 0.97 * sp); return 1e9 / (sp2 * sp2); };
console.log(`HYPE $${hype} · coins in list ${pools.length} · now ${new Date().toISOString().slice(0, 16)} UTC`);
const A = pools.filter((c) => c.t && now - c.t >= 3600 && now - c.t <= 6 * 3600 && c.mc0 > 0);
console.log(`\n== A. all launches 1–6 h old: ${A.length}. "x" = highest market cap after launch ÷ market cap right after the creator's buy (before fees)`);
console.log("creator buy (HYPE)   coins   share   anyone else bought   peak 1.5x+   2x+     3x+     5x+    reached $20K   median peak x   median other buys   entry mc $ (median)");
for (let i = 0; i < B.length; i++) { const g = A.filter((c) => bk(c.creatorBuyH || 0) === i); if (!g.length) { console.log(B[i][2].padEnd(20), "0"); continue; }
  const x = g.map((c) => (c.peak > 0 ? c.peak / entry(c) : 0)), n = g.length, ge = (k) => x.filter((v) => v >= k).length;
  console.log(B[i][2].padEnd(20), String(n).padStart(5), pc(n, A.length).padStart(7), pc(g.filter((c) => c.buys > 0).length, n).padStart(14), " ".repeat(8), pc(ge(1.5), n).padStart(7), pc(ge(2), n).padStart(7), pc(ge(3), n).padStart(7), pc(ge(5), n).padStart(7), `${g.filter((c) => c.cross && c.cross[20000]).length}`.padStart(8), " ".repeat(6), f(med(x)).padStart(8), " ".repeat(8), String(med(g.map((c) => c.buys))).padStart(6), " ".repeat(10), "$" + Math.round(usd(med(g.map(entry))))); }
const big = A.filter((c) => (c.creatorBuyH || 0) >= 1).map((c) => ({ c, x: c.peak > 0 ? c.peak / entry(c) : 0 })).sort((a, b) => b.x - a.x);
console.log(`\ncreator buy 1+ HYPE: ${big.length} coins; best 15 by peak x:`); for (const { c, x } of big.slice(0, 15)) console.log(`  ${String(c.sym || "?").padEnd(14)} dev ${f(c.creatorBuyH, 1).padStart(6)} HYPE  entry $${Math.round(usd(entry(c)))}  peak $${Math.round(usd(c.peak))}  ${f(x)}x  buys ${c.buys} sells ${c.sells}  now $${Math.round(usd(c.mc))}`);
console.log(`now vs entry for creator buy 1+ HYPE: median ${f(med(big.map(({ c }) => c.mc / entry(c))))}x; under 0.5x: ${pc(big.filter(({ c }) => c.mc / entry(c) < 0.5).length, big.length)}`);
const R = Object.values(S.coins || {}).filter((r) => r.cross && r.cross[20000]);
console.log(`\n== B. recorded coins that reached $20K: ${R.length}`); console.log("creator buy (HYPE)   coins   peak $100K+   peak $50K+   median peak $");
for (let i = 0; i < B.length; i++) { const g = R.filter((r) => bk(r.creatorBuyH || 0) === i); if (!g.length) continue; console.log(B[i][2].padEnd(20), String(g.length).padStart(5), String(g.filter((r) => r.peak$ >= 100000).length).padStart(10), String(g.filter((r) => r.peak$ >= 50000).length).padStart(12), "      $" + Math.round(med(g.map((r) => r.peak$ || 0)))); }
console.log("runners ($100K+):", R.filter((r) => r.peak$ >= 100000).map((r) => `${r.sym} dev ${f(r.creatorBuyH || 0, 1)}`).join(", "));
