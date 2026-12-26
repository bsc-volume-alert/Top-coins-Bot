// SIGNAL WATCH — RECORD-ONLY (owner 16 Dec 2026 18:00: "I need to see every wallet that buys… after 24 hours we'll have a really good idea").
// Nothing here buys, sells or blocks. For every signal on a coin old enough to buy (bought OR skipped — not "under 30 min old"):
//   1. data/buyers.jsonl: one line with the signal (time, book, why skipped, signal-time price = market cap in SOL) and each buying wallet:
//      address, SOL bought in the window, entered from zero (first), feed flags (est = established, ns = newly seen, cob = co-buy linked,
//      fund = shared funding, g = group). The separate wallet recorder (tools/burst_wallets.mjs) looks these wallets up on-chain.
//   2. data/sigpath.jsonl: the coin's price for 6 h after its latest signal, one line per minute with trades — confirmed price (median of
//      the last 5 trades of 0.05 SOL+, as the engine uses), its high and low in that minute, and the single highest raw trade.
// So skipped coins (like SAKURA at $52K) get the same "how high did it go after 30 min / 2 h / 6 h" as bought ones.
// 16 Dec 19:28 OWNER ("is it existing holders or new buyers pumping the coin… old people putting money back in and selling on the pump?"):
//   each minute row also splits the money (trades of 0.05 SOL+): bNew = SOL bought by wallets not seen buying it since the watch began,
//   bAgain = SOL bought by wallets already seen buying it, sOld = SOL sold by wallets never seen buying since the watch began (holders from
//   BEFORE — exit), sRound = SOL sold by wallets that bought since the watch began (in-and-out), with wallet counts (nNew, nAgain, nOld, nRound).
import { appendFileSync } from "node:fs";
const med = (v) => { const a = [...v].sort((x, y) => x - y); return a[Math.floor(a.length / 2)]; };
export const watchable = (why) => !/under \d+ min old|age not known|feed just started/.test(why || "");
export class SigWatch {
  constructor({ dir = ".", now = () => Date.now(), write = null, keepMs = 6 * 3600e3, maxCoins = 4000, maxBuyers = 60 } = {}) {
    this.write = write || ((f, o) => { try { appendFileSync(dir + "/" + f, JSON.stringify(o) + "\n"); } catch {} });
    Object.assign(this, { now, keepMs, maxCoins, maxBuyers, W: new Map(), n: { signals: 0, coins: 0, rows: 0, full: 0 } });
  }
  signal(l) {
    if ((l?.kind !== "signal" && l?.kind !== "signal-skipped") || !l.mint || !watchable(l.why)) return false;
    const t = l.recv ?? l.t ?? this.now(), mem = l.evidence?.members;
    const buyers = (mem || []).slice().sort((a, b) => (b.sol || 0) - (a.sol || 0)).slice(0, this.maxBuyers);
    this.write("buyers.jsonl", { t, mint: l.mint, kind: l.kind, why: l.why || null, book: l.book ?? null, slot: l.slot ?? null, price: l.price ?? null,
      windowS: l.windowS ?? null, nBuyers: mem?.length ?? l.buyers ?? null, net: l.net ?? null, move: l.move ?? null, ev: l.evidence ? { ...l.evidence } : null, buyers });
    this.n.signals++;
    let w = this.W.get(l.mint);
    if (!w) { if (this.W.size >= this.maxCoins) { this.n.full++; return true; } w = { px: [], until: 0, hi: null, lo: null, raw: null, last: null, n: 0, seen: new Set(), m: null }; this.W.set(l.mint, w); this.n.coins++; }
    for (const b of mem || []) if (w.seen.size < 5000) w.seen.add(b.w);
    w.until = Math.max(w.until, t + this.keepMs);
    return true;
  }
  trade(s) {
    const w = this.W.get(s?.mint); if (!w || !(s.price > 0)) return;
    w.px.push(s.price); if (w.px.length > 5) w.px.shift();
    const c = med(w.px); w.last = c; w.hi = Math.max(w.hi ?? 0, c); w.lo = Math.min(w.lo ?? Infinity, c); w.raw = Math.max(w.raw ?? 0, s.price); w.n++;
    if (!s.owner || !(s.sol > 0)) return;
    const m = (w.m ??= { bNew: 0, bAgain: 0, sOld: 0, sRound: 0, w: new Map() }), was = w.seen.has(s.owner);
    const k = s.buy ? (was ? "bAgain" : "bNew") : (was ? "sRound" : "sOld"); m[k] += s.sol; if (!m.w.has(s.owner)) m.w.set(s.owner, k);
    if (s.buy && !was && w.seen.size < 5000) w.seen.add(s.owner);
  }
  tick(t = this.now()) {
    const m = Math.floor(t / 60e3) * 60e3;
    for (const [mint, w] of this.W) {
      if (w.n) { const f = w.m, cnt = (k) => f ? [...f.w.values()].filter((x) => x === k).length : 0, r2 = (v) => Math.round((v || 0) * 1e3) / 1e3;
        this.write("sigpath.jsonl", { mint, t: m, last: w.last, hi: w.hi, lo: w.lo, raw: w.raw, n: w.n, bNew: r2(f?.bNew), bAgain: r2(f?.bAgain), sOld: r2(f?.sOld), sRound: r2(f?.sRound), nNew: cnt("bNew"), nAgain: cnt("bAgain"), nOld: cnt("sOld"), nRound: cnt("sRound") });
        this.n.rows++; w.hi = w.lo = w.raw = null; w.n = 0; w.m = null; }
      if (t > w.until) this.W.delete(mint);
    }
  }
  status() { return { watching: this.W.size, ...this.n }; }
}
