// AFTER-BUY WHO-IS-BUYING — RECORD-ONLY (owner 17 Dec 2026 03:04: "if after our buy we're getting a lot of old wallets buying, the potential of it running
// is much higher — be more lenient; if not, come out quickly"). For every coin we BUY, from our fill: SOL and wallets of buys by NEW HOLDERS (balance went
// from zero — on the 181-coin study these were ~all older wallets new to the coin; fresh wallets ~0%), by EXISTING holders (topping up) and unknown, plus
// SOL sold — written at 1, 2, 3 and 5 minutes to data/afterbuy.jsonl, with the price × our buy and the PAPER verdict of the two-group rule
// ("weak" = new-holder SOL under the test thresholds). Nothing here buys, sells or blocks.
import { appendFileSync } from "node:fs";
export const MARKS = [60e3, 120e3, 180e3, 300e3], TEST_SOL = [5, 10, 15, 20];
export class AfterBuy {
  constructor({ dir = ".", write = null, self = null } = {}) { this.write = write || ((o) => { try { appendFileSync(dir + "/afterbuy.jsonl", JSON.stringify(o) + "\n"); } catch {} }); this.self = self; this.S = new Map(); }
  watch(p) { if (!p?.mint || p.entry == null || !p.fillT) return; const k = p.mint + "|" + p.fillT; if (!this.S.has(k)) this.S.set(k, { mint: p.mint, fillT: p.fillT, entry: p.entry, rebuy: !!p.rebuy, last: p.entry, done: new Set(), g: { new: [0, new Set()], top: [0, new Set()], unk: [0, new Set()], sell: [0, new Set()] } }); }
  trade(s) { if (!(s?.sol > 0) || !s.mint || (this.self && s.owner === this.self)) return;
    for (const st of this.S.values()) { if (st.mint !== s.mint || (s.t ?? s.recv) < st.fillT) continue; if (s.price > 0) st.last = s.price;
      const k = !s.buy ? "sell" : s.change === 1 ? "new" : s.change === 0 ? "top" : "unk"; st.g[k][0] += s.sol; if (s.owner) st.g[k][1].add(s.owner); } }
  tick(now = Date.now()) { for (const [key, st] of this.S) { for (const m of MARKS) if (!st.done.has(m) && now - st.fillT >= m) { st.done.add(m); const r = (k) => Math.round(st.g[k][0] * 1000) / 1000, n = (k) => st.g[k][1].size, tot = r("new") + r("top") + r("unk");
        this.write({ mint: st.mint, fillT: st.fillT, atS: m / 1000, rebuy: st.rebuy, mcapSol: st.entry, x: Math.round(1000 * st.last / st.entry) / 1000, newSol: r("new"), newN: n("new"), topSol: r("top"), topN: n("top"), unkSol: r("unk"), unkN: n("unk"), sellSol: r("sell"), sellN: n("sell"),
          newShare: tot ? Math.round(100 * r("new") / tot) : null, paperWeak: Object.fromEntries(TEST_SOL.map((x) => [x, r("new") < x])) }); }
      if (now - st.fillT > MARKS.at(-1) + 5e3) this.S.delete(key); } }
}
