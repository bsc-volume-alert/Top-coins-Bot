// HOUR TOP — RECORD-ONLY (owner 16 Dec 2026 23:37: "every hour, the top 3 coins that ran on Solana — did we get them, and why / why not").
// From the swaps the bot already reads (every pump.fun / PumpSwap trade of 0.05 SOL+), per coin per UTC hour: the confirmed price (median of the
// last 5 trades, as the engine uses), the biggest rise inside the hour (from its low to a later high), SOL bought/sold, different buyers, and the
// busiest 1 minute (different buyers). At each hour end → data/hourtop.jsonl: the top 40 by rise among coins with 20+ SOL traded and a high of
// ~$20K+ market cap. Nothing here buys, sells or blocks.
import { appendFileSync } from "node:fs";
const med = (v) => { const a = [...v].sort((x, y) => x - y); return a[a.length >> 1]; };
export class HourTop {
  constructor({ dir = ".", write = null, ageOf = () => undefined, minVol = 20, minHigh = 370, keep = 15 } = {}) {
    this.write = write || ((o) => { try { appendFileSync(dir + "/hourtop.jsonl", JSON.stringify(o) + "\n"); } catch {} });
    Object.assign(this, { ageOf, minVol, minHigh, keep, h: null, C: new Map(), px: new Map() });
  }
  add(s, t) {
    if (!(s?.sol >= 0.05) || !(s.price > 0) || !s.mint) return;
    const h = Math.floor(t / 3600e3); if (this.h == null) this.h = h; if (h !== this.h) this.flush(h);
    let p = this.px.get(s.mint); if (!p) { p = []; this.px.set(s.mint, p); } p.push(s.price); if (p.length > 5) p.shift(); const c = med(p);
    let o = this.C.get(s.mint); if (!o) { o = { open: c, lo: c, loT: t, best: 1, bLo: c, bLoT: t, bHi: c, bHiT: t, hi: c, buy: 0, sell: 0, n: 0, nb: 0, buyers: new Set(), bw: new Map(), minK: 0, minSet: new Set(), maxMin: 0, maxMinT: t }; this.C.set(s.mint, o); }
    o.n++; if (s.buy) { o.nb++; o.buy += s.sol; if (o.buyers.size < 5000) o.buyers.add(s.owner); if (s.owner && (o.bw.has(s.owner) || o.bw.size < 5000)) { const w = o.bw.get(s.owner) || { sol: 0, t: t, slot: s.slot ?? null }; w.sol += s.sol; o.bw.set(s.owner, w); } } else o.sell += s.sol; /* 23:39 owner: each runner's biggest buyers, so the hourly report can say who they were */
    const k = Math.floor(t / 60e3); if (k !== o.minK) { o.minK = k; o.minSet = new Set(); } if (s.buy) { o.minSet.add(s.owner); if (o.minSet.size > o.maxMin) { o.maxMin = o.minSet.size; o.maxMinT = t; } }
    if (c < o.lo) { o.lo = c; o.loT = t; } o.hi = Math.max(o.hi, c);
    if (c / o.lo > o.best) { o.best = c / o.lo; o.bLo = o.lo; o.bLoT = o.loT; o.bHi = c; o.bHiT = t; }
  }
  flush(newH) {
    const rows = [];
    for (const [mint, o] of this.C) if (o.buy + o.sell >= this.minVol && o.bHi >= this.minHigh) rows.push({ mint, buyTx: o.nb, rise: Math.round(o.best * 100) / 100, lo: o.bLo, loT: o.bLoT, hi: o.bHi, hiT: o.bHiT, open: o.open, close: med(this.px.get(mint) || [o.hi]),
      buySol: Math.round(o.buy * 10) / 10, sellSol: Math.round(o.sell * 10) / 10, buyers: o.buyers.size, trades: o.n, maxBuyers1m: o.maxMin, maxBuyers1mT: o.maxMinT, created: this.ageOf(mint) ?? null, o });
    /* 23:47 owner: top coins by volume, by rise, by buyers, by buy transactions — keep the top N of EACH (union) */
    const pick = new Map(); for (const k of ["rise", "buySol", "buyers", "buyTx"]) for (const r of [...rows].sort((a, b) => b[k] - a[k]).slice(0, this.keep)) pick.set(r.mint, r);
    const top = [...pick.values()].sort((a, b) => b.rise - a.rise).map(({ o, ...r }) => ({ ...r, riseBuyers: [...o.bw].filter(([, w]) => w.t >= r.loT - 60e3 && w.t <= r.hiT).sort((a, b) => b[1].sol - a[1].sol).slice(0, 40).map(([w, x]) => [w, Math.round(x.sol * 1000) / 1000, x.t, x.slot]) }));
    if (this.h != null) this.write({ hour: new Date(this.h * 3600e3).toISOString(), t: Date.now(), coins: this.C.size, top });
    this.C = new Map(); this.h = newH; if (this.px.size > 60000) this.px = new Map();
  }
}
