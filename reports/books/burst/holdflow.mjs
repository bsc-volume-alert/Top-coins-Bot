// HOLD FLOW — RECORD-ONLY (owner 17 Dec 2026 12:25: "do the recording every 60 seconds, new money coming in… 7+ days and under 7 days, plus
// existing holders buying and selling, price… for 30 minutes after our sale… and if you can, 5 minutes before we buy").
// Nothing here buys, sells or blocks. For every real buy we make, one line per minute to data/holdflow.jsonl:
//   phase "pre"   — the 5 minutes BEFORE our fill (from a 6-minute buffer of every coin's trades of 0.05 SOL+),
//   phase "hold"  — every minute while we hold,
//   phase "after" — every minute for 30 minutes after our sale.
// Each minute: price (last confirmed = median of the last 5 trades) as a multiple of our buy, high and low; FIRST-TIME buyers (feed flag
// change===1) split by wallet age 7+ days / under 7 days / age not known yet; EXISTING holders buying (change===0); buyers the feed could not
// mark; sellers. Wallets and SOL for each. Our own wallet is left out. A minute is written 30 s after it ends so wallet ages can arrive.
import { appendFileSync } from "node:fs";
const MIN = 60e3, PRE = 5, AFTER = 30, LAG = 30e3, AGE7 = 7 * 864e5;
const med = (v) => { const a = [...v].sort((x, y) => x - y); return a[Math.floor(a.length / 2)]; };
const r3 = (v) => Math.round(v * 1000) / 1000;
export class HoldFlow {
  constructor({ dir = ".", write = null, self = null, age = () => undefined, want = () => {}, maxCoins = 5000, maxTrades = 400 } = {}) {
    this.write = write || ((o) => { try { appendFileSync(dir + "/holdflow.jsonl", JSON.stringify(o) + "\n"); } catch {} });
    Object.assign(this, { self, age, want, maxCoins, maxTrades, B: new Map(), S: new Map(), seen: new Set() });
  }
  /* every trade of every coin (0.05 SOL+) */
  trade(s) {
    if (!s?.mint || !(s.sol > 0) || (this.self && s.owner === this.self)) return;
    const t = s.recv ?? s.t, x = { t, buy: !!s.buy, sol: Number(s.sol), o: s.owner || null, ch: s.change, price: s.price > 0 ? s.price : null };
    let b = this.B.get(s.mint); if (!b) { if (this.B.size >= this.maxCoins) this.B.delete(this.B.keys().next().value); b = []; this.B.set(s.mint, b); }
    b.push(x); if (b.length > this.maxTrades) b.shift();
    for (const st of this.S.values()) if (st.mint === s.mint && t >= st.start) { st.tr.push(x); if (x.buy && x.ch === 1 && x.o) this.want(x.o); }
  }
  /* call with the bot's real open positions (each needs mint, fillT, entry) */
  watch(positions, now = Date.now()) {
    const held = new Set();
    for (const p of positions || []) { if (!p?.mint || !p.fillT || !(p.entry > 0) || p.paper) continue; const k = p.mint + "|" + p.fillT; held.add(k);
      if (this.seen.has(k)) continue; this.seen.add(k); if (this.seen.size > 5000) this.seen.delete(this.seen.values().next().value);
      const start = p.fillT - PRE * MIN, tr = (this.B.get(p.mint) || []).filter((x) => x.t >= start);
      for (const x of tr) if (x.buy && x.ch === 1 && x.o) this.want(x.o);
      this.S.set(k, { k, mint: p.mint, fillT: p.fillT, entry: p.entry, rebuy: !!p.rebuy, start, soldT: null, next: -PRE, px: [], tr }); }
    for (const st of this.S.values()) if (st.soldT == null && !held.has(st.k)) st.soldT = now;
  }
  row(st, m, a, b) {
    const T = st.tr.filter((x) => x.t >= a && x.t < b), g = () => ({ w: new Set(), sol: 0 }), G = { f7: g(), fy: g(), fu: g(), ex: g(), uk: g(), sell: g() };
    let hi = null, lo = null;
    for (const x of T) { if (x.price) { st.px.push(x.price); if (st.px.length > 5) st.px.shift(); const c = med(st.px); hi = Math.max(hi ?? 0, c); lo = Math.min(lo ?? Infinity, c); }
      let k; if (!x.buy) k = "sell"; else if (x.ch === 1) { const ft = x.o ? this.age(x.o) : undefined; k = ft ? (x.t - ft >= AGE7 ? "f7" : "fy") : "fu"; } else if (x.ch === 0) k = "ex"; else k = "uk";
      G[k].w.add(x.o || "?"); G[k].sol += x.sol; }
    const last = st.px.length ? med(st.px) : null, X = (v) => (v == null ? null : r3(v / st.entry)), o = {};
    for (const [k, v] of Object.entries(G)) { o[k + "N"] = v.w.size; o[k + "Sol"] = r3(v.sol); }
    const firstSol = G.f7.sol + G.fy.sol + G.fu.sol, buySol = firstSol + G.ex.sol + G.uk.sol;
    return { mint: st.mint, fillT: st.fillT, rebuy: st.rebuy, mcapSol: st.entry, min: m, phase: m < 0 ? "pre" : st.soldT != null && a >= st.soldT ? "after" : "hold", t: a, soldT: st.soldT,
      x: X(last), hi: X(hi), lo: X(lo), trades: T.length, ...o, firstShare: buySol ? Math.round(100 * firstSol / buySol) : null, sellVsBuy: buySol ? r3(G.sell.sol / buySol) : null };
  }
  tick(now = Date.now()) {
    for (const [k, st] of this.S) {
      while (true) { const a = st.fillT + st.next * MIN, b = a + MIN; if (now < b + LAG) break;
        if (st.soldT != null && a >= st.soldT + AFTER * MIN) { this.S.delete(k); break; }
        this.write(this.row(st, st.next, a, b)); st.next++; st.tr = st.tr.filter((x) => x.t >= b); }
    }
    const cut = now - (PRE + 1) * MIN; for (const [m, b] of this.B) { while (b.length && b[0].t < cut) b.shift(); if (!b.length) this.B.delete(m); }
  }
  status() { return { coins: this.B.size, watching: this.S.size }; }
}
