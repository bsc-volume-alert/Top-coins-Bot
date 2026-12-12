// NEWS-BURST ENGINE (owner 12 Dec 2026 16:36 UK). Pure logic, no network, no wallet: the receiver feeds it executed swaps, it says when to buy and sell.
// RULE (frozen): per coin, inside a rolling 10 seconds — 10 or more different buyer addresses, +15 SOL net buying (SOL/WSOL legs only), and price up
// 10% or more from the first print in that window → BUY once. One position at a time. SELL the whole position 30 s after the buy fills, or as soon
// as the price is 12% or more under the actual entry price, whichever comes first. "Price" for the stop is the MIDDLE of the last five prints, and at
// least three prints after the fill — single trade prints are unreliable (tips, routed trades): on Punch one odd print would have stopped us out
// 1 s after the buy at +25% instead of holding to +128% (replay 12 Dec 2026).
// THE STOP'S PRICE: prints on the position's coin, on either venue, buys and sells alike, that (a) the decoder accepts as a swap — one signer,
// one coin, SOL/WSOL the other way (so no USDC-paid or coin-for-coin trades), (b) have a SOL leg of minSol (0.05) or more, and (c) are not our own
// orders. The stop compares the MIDDLE of the last five such prints (fewer if fewer exist) with the entry, and waits for three such prints after the
// fill. So one or two bad prints cannot fire it, and a real fall needs three of the last five prints under the line.
// SAFETY: no new buys while the feed is stale (no message for staleMs) and for windowMs after it recovers (the window must be rebuilt from live data);
// swaps older than lateMs when received (replay / catch-up) rebuild windows but never trigger; one signal per coin per cooldownMs; a day-loss limit
// and a trades-per-hour limit pause new buys. Open positions are always managed.
export const BCFG = { windowMs: 10000, buyers: 10, netSol: 15, move: 0.1, holdMs: 30000, stop: 0.12, minSol: 0.05, cooldownMs: 1800e3, staleMs: 1000, lateMs: 2000, idleMs: 60000, dayLoss: 0.25, maxPerHour: 20 };
const med = (v) => { const a = [...v].sort((x, y) => x - y); return a[Math.floor(a.length / 2)]; };
export class Burst {
  constructor({ now = () => Date.now(), cfg = {}, onBuy = () => {}, onSell = () => {}, onLog = () => {} } = {}) { Object.assign(this, { now, cfg: { ...BCFG, ...cfg }, onBuy, onSell, onLog }); this.m = new Map(); this.seen = new Map(); this.pos = null; this.lastMsg = 0; this.freshFrom = 0; this.fired = new Map(); this.buys = []; this.dayPnl = 0; this.st = { swaps: 0, dup: 0, late: 0, signals: 0, blocked: {} }; }
  heartbeat(t = this.now()) { if (this.lastMsg && t - this.lastMsg > this.cfg.staleMs) { this.freshFrom = t + this.cfg.windowMs; this.onLog({ kind: "stale", gapMs: t - this.lastMsg, t }); } this.lastMsg = t; }
  // swap: { mint, sig, idx, slot, t (ms the trade happened, slot-derived or receipt), owner, buy (bool), sol (SOL/WSOL leg, absolute), price (SOL per token or cap — any consistent unit) }
  swap(s, recv = this.now()) { this.heartbeat(recv); const id = s.sig + ":" + (s.idx ?? 0); if (this.seen.has(id)) { this.st.dup++; return null; } this.seen.set(id, recv); if (this.seen.size > 400000) { let n = 0; for (const k of this.seen.keys()) { this.seen.delete(k); if (++n >= 100000) break; } }
    this.st.swaps++; const late = recv - s.t > this.cfg.lateMs; if (late) this.st.late++;
    if (this.pos && this.pos.mint === s.mint && s.sol >= this.cfg.minSol && s.owner !== this.cfg.self) { const p = this.pos; (p.px ||= []).push(s.price); if (p.px.length > 5) p.px.shift(); p.last = med(p.px); if (p.entry != null && !p.exiting && p.sinceFill >= 0 && ++p.sinceFill >= 3 && p.last <= p.entry * (1 - this.cfg.stop)) this.exit("stop 12%", p.last, recv); }
    if (!(s.sol >= this.cfg.minSol)) return null; let c = this.m.get(s.mint); if (!c) this.m.set(s.mint, (c = { w: [] })); c.w.push({ t: s.t, o: s.owner, buy: s.buy, sol: s.sol, p: s.price }); c.touch = recv; while (c.w.length && c.w[0].t < s.t - this.cfg.windowMs) c.w.shift();
    if (!s.buy) return null; let net = 0; const b = new Set(); for (const x of c.w) { net += x.buy ? x.sol : -x.sol; if (x.buy) b.add(x.o); } const move = s.price / c.w[0].p - 1;
    if (!(b.size >= this.cfg.buyers && net >= this.cfg.netSol && move >= this.cfg.move)) return null; const lf = this.fired.get(s.mint); if (lf && recv - lf < this.cfg.cooldownMs) return null; this.fired.set(s.mint, recv); this.st.signals++;
    const sig = { mint: s.mint, t: s.t, recv, slot: s.slot, price: s.price, buyers: b.size, net, move, trigger: id }; const why = late ? "late data (replay)" : recv < this.freshFrom ? "feed just recovered" : this.pos ? "position open" : this.dayPnl <= -this.cfg.dayLoss ? "day-loss limit" : this.buys.filter((t) => recv - t < 3600e3).length >= this.cfg.maxPerHour ? "hourly trade limit" : null;
    if (why) { this.st.blocked[why] = (this.st.blocked[why] || 0) + 1; this.onLog({ kind: "signal-skipped", why, ...sig }); return { ...sig, skipped: why }; }
    this.buys.push(recv); this.buys = this.buys.filter((t) => recv - t < 3600e3); this.pos = { mint: s.mint, sig, entry: null, last: s.price, px: [s.price], opened: recv }; this.onLog({ kind: "signal", ...sig }); this.onBuy(this.pos); return sig; }
  filled(price, t = this.now(), extra = {}) { if (!this.pos) return; Object.assign(this.pos, { entry: price, fillT: t, sinceFill: 0, ...extra }); }
  buyFailed(why, t = this.now()) { if (!this.pos) return; this.onLog({ kind: "buy-failed", why, mint: this.pos.mint, t }); this.pos = null; }
  tick(t = this.now()) { if (this.pos && this.pos.entry != null && !this.pos.exiting && t - this.pos.fillT >= this.cfg.holdMs) this.exit("30 s", this.pos.last, t); if (this.pos && this.pos.entry == null && t - this.pos.opened > 90000) this.buyFailed("no fill reported in 90 s", t); for (const [k, c] of this.m) if (t - c.touch > this.cfg.idleMs) this.m.delete(k); }
  exit(why, price, t = this.now()) { if (!this.pos || this.pos.exiting) return; this.pos.exiting = true; this.pos.exitWhy = why; this.pos.exitRef = price; this.pos.exitT = t; this.onSell(this.pos, why); }
  closed(pnlSol, t = this.now(), extra = {}) { if (!this.pos) return; this.dayPnl += pnlSol; this.onLog({ kind: "closed", mint: this.pos.mint, why: this.pos.exitWhy, entry: this.pos.entry, exitRef: this.pos.exitRef, pnl: pnlSol, dayPnl: this.dayPnl, t, ...extra }); this.pos = null; }
  /** a cost with no position attached (a failed order's fees) — counts toward the day-loss limit */
  cost(sol, why, t = this.now()) { this.dayPnl -= Math.abs(sol); this.onLog({ kind: "cost", sol: -Math.abs(sol), why, dayPnl: this.dayPnl, t }); }
  /** after a restart: put back a position that is still held; the 30 s timer keeps running from the original fill */
  restore(p) { this.pos = { mint: p.mint, sig: p.sig || null, entry: p.entry, fillT: p.fillT, sinceFill: 0, last: p.entry, px: [], opened: p.opened || p.fillT, restored: true }; this.fired.set(p.mint, p.opened || p.fillT); }
  newDay() { this.dayPnl = 0; }
}
