// AFTER-BUY WHO-IS-BUYING — RECORD-ONLY (owner 17 Dec 2026 03:04). For every coin we BUY, from our fill: SOL and wallets of buys by NEW HOLDERS
// (balance went from zero), EXISTING holders (topping up) and unknown, plus SOL sold, and — 1.9.0 — how many of the new holders are wallets
// 3+ / 7+ / 30+ days old (wallet-age cache) — written at 1, 2, 3 and 5 minutes to data/afterbuy.jsonl with the price × our buy.
// 17 Dec 03:40 fixes (ChatGPT): each buy recorded ONCE (no re-creation after 5 min); a checkpoint only uses trades up to its exact deadline.
import { appendFileSync } from "node:fs";
export const MARKS = [60e3, 120e3, 180e3, 300e3];
export class AfterBuy {
  constructor({ dir = ".", write = null, self = null, age = () => undefined } = {}) { this.write = write || ((o) => { try { appendFileSync(dir + "/afterbuy.jsonl", JSON.stringify(o) + "\n"); } catch {} }); Object.assign(this, { self, age, S: new Map(), seen: new Set() }); }
  watch(p, restored = false) { if (!p?.mint || p.entry == null || !p.fillT) return; const k = p.mint + "|" + p.fillT; if (this.seen.has(k)) return; this.seen.add(k); if (this.seen.size > 5000) this.seen.delete(this.seen.values().next().value);
    this.S.set(k, { mint: p.mint, fillT: p.fillT, entry: p.entry, rebuy: !!p.rebuy, restored, last: p.entry, done: new Set(), g: { new: new Map(), top: new Map(), unk: new Map(), sell: new Map() } }); }
  emit(st, m) { st.done.add(m); const sum = (k) => [...st.g[k].values()].reduce((a, v) => a + v, 0), r = (v) => Math.round(v * 1000) / 1000, tot = sum("new") + sum("top") + sum("unk"), dl = st.fillT + m;
    const ages = { known: 0, d3: [0, 0], d7: [0, 0], d30: [0, 0] }; for (const [w, sol] of st.g.new) { const ft = this.age(w); if (!ft) continue; ages.known++; const d = (dl - ft) / 864e5; for (const [k, lim] of [["d3", 3], ["d7", 7], ["d30", 30]]) if (d >= lim) { ages[k][0]++; ages[k][1] += sol; } }
    this.write({ mint: st.mint, fillT: st.fillT, atS: m / 1000, rebuy: st.rebuy, restored: st.restored, mcapSol: st.entry, x: Math.round(1000 * st.last / st.entry) / 1000, newSol: r(sum("new")), newN: st.g.new.size, topSol: r(sum("top")), topN: st.g.top.size, unkSol: r(sum("unk")), unkN: st.g.unk.size, sellSol: r(sum("sell")), sellN: st.g.sell.size,
      newShare: tot ? Math.round(100 * sum("new") / tot) : null, agesKnown: ages.known, est3: [ages.d3[0], r(ages.d3[1])], est7: [ages.d7[0], r(ages.d7[1])], est30: [ages.d30[0], r(ages.d30[1])] }); }
  trade(s) { if (!(s?.sol > 0) || !s.mint || (this.self && s.owner === this.self)) return; const t = s.recv ?? s.t;
    for (const st of this.S.values()) { if (st.mint !== s.mint || t < st.fillT) continue; for (const m of MARKS) if (!st.done.has(m) && t > st.fillT + m) this.emit(st, m); if (t > st.fillT + MARKS.at(-1)) continue;
      if (s.price > 0) st.last = s.price; const k = !s.buy ? "sell" : s.change === 1 ? "new" : s.change === 0 ? "top" : "unk"; st.g[k].set(s.owner || "?", (st.g[k].get(s.owner || "?") || 0) + s.sol); } }
  tick(now = Date.now()) { for (const [key, st] of this.S) { for (const m of MARKS) if (!st.done.has(m) && now >= st.fillT + m) this.emit(st, m); if (st.done.size === MARKS.length) this.S.delete(key); } }
}
