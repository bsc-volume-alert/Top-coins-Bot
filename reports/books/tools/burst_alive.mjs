// READ-ONLY (owner 15 Dec 16:15: "on the 3 minute… check the volume, buys versus sells, number of holders… if the coin's still alive we can hold it,
// then come out maybe on 5 minutes"). Base rule: 65% below buy → 25% trailing once 2x; quiet exit 60 s. Time exit at 3 min if never 2x — UNLESS the
// coin is "alive" at 3 min, then the deadline moves to 5 / 10 min. "Alive" tested several ways on the trades in the LAST 60 s before the 3-min mark
// (trades ≥0.05 SOL from our recorded path, our own excluded): buy SOL vs sell SOL, NEW buyer wallets (never seen on the coin since our buy), trade count.
import { readFileSync } from "node:fs"; const D = "/root/burst/data/", from = Date.parse("2026-12-13T00:00:00Z");
const rd = (f) => readFileSync(D + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
const T = rd("trades.jsonl").filter((t) => !t.paper && t.t >= from && t.entry > 0 && t.fillT && (t.sellPrice ?? t.exit) > 0).sort((a, b) => a.t - b.t), P = new Map(); for (const x of rd("path.jsonl")) { if (!x.id) continue; (P.get(x.id) || P.set(x.id, []).get(x.id)).push(x); }
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const look = (t, L, at) => { const w = L.filter((x) => x.t >= t.fillT + at - 60e3 && x.t < t.fillT + at), seen = new Set(L.filter((x) => x.t >= t.fillT && x.t < t.fillT + at - 60e3 && x.buy).map((x) => x.owner)); let b = 0, s = 0; const nw = new Set(); for (const x of w) { if (x.buy) { b += x.sol; if (!seen.has(x.owner)) nw.add(x.owner); } else s += x.sol; } return { b, s, n: w.length, nw: nw.size }; };
const sim = (t, L, alive, ext) => { const px = []; let n = 0, high = t.entry, lastT = t.fillT, last = t.entry, dl = 180e3, checked = false;
  for (const x of L) { if (x.t < t.fillT) continue; const el = x.t - t.fillT;
    if (!checked && el >= 180e3) { checked = true; if (high < t.entry * 2 && alive && alive(look(t, L, 180e3))) dl = ext; }
    if (el >= dl && high < t.entry * 2) return [last, 0]; if (x.t - lastT >= 60e3) return [last, 0]; lastT = x.t; px.push(x.price); if (px.length > 5) px.shift(); last = med(px); if (++n < 3) continue; high = Math.max(high, last);
    const on = high >= t.entry * 2, ref = on ? high : t.entry, st = on ? 0.25 : 0.65; if (last <= ref * (1 - st)) return [last, 0]; }
  return [last, 1]; };
const rows = T.map((t) => ({ t, L: (P.get(t.buySig || t.id) || []).filter((x) => x.owner !== t.wallet).sort((a, b) => a.t - b.t) })).filter((r) => r.L.length >= 3), half = Math.floor(rows.length / 2);
const A = { "plain 3 min (no alive check)": null, "buys ≥ sells (SOL)": (m) => m.b >= m.s, "buys ≥ 1.5× sells": (m) => m.b >= 1.5 * m.s, "net buying ≥ 1 SOL": (m) => m.b - m.s >= 1, "≥ 3 new buyer wallets": (m) => m.nw >= 3, "≥ 5 new buyer wallets": (m) => m.nw >= 5, "≥ 10 trades": (m) => m.n >= 10, "≥ 20 trades": (m) => m.n >= 20, "buys ≥ sells AND ≥ 3 new buyers": (m) => m.b >= m.s && m.nw >= 3, "always hold to the later time": () => true };
console.log(`trades ${rows.length} · real ${rows.reduce((a, r) => a + r.t.pnl, 0).toFixed(3)} SOL\n`);
for (const ext of [300e3, 600e3]) for (const [k, f] of Object.entries(A)) { if (!f && ext === 600e3) continue; let a = 0, h1 = 0, h2 = 0, w = 0, kept = 0, big = 0;
  rows.forEach((r, i) => { const [p] = sim(r.t, r.L, f, ext), v = r.t.pnl + 0.05 * (p - (r.t.sellPrice ?? r.t.exit)) / r.t.entry; a += v; i < half ? (h1 += v) : (h2 += v); if (v > 0) w++; if (p >= r.t.entry * 2) big++; if (f && f(look(r.t, r.L, 180e3))) kept++; });
  console.log(`${a.toFixed(3).padStart(7)} | halves ${h1.toFixed(3)} / ${h2.toFixed(3)} | winners ${w} | 2x+ ${big} | alive at 3 min ${kept} | ${f ? `hold to ${ext / 60e3} min if ` : ""}${k}`); }
