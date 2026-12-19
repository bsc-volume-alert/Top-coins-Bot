// AFTERMATH — per-purchase price measurement (owner 15 Dec 14:49, after ChatGPT's review of the "highest" figures).
// One record per BUY (keyed by the buy transaction signature), never shared between two buys of the same coin. It holds:
//   • while held: raw high (single highest trade) and confirmed high (see below), lowest confirmed price
//   • after the sale decision: raw high, CONFIRMED high (the headline figure), time of that high, the lowest confirmed price before it,
//     the largest running drawdown, the lowest after the sale, and the confirmed price at fixed checkpoints after the sale
//   • coverage: how long the feed was down inside the window — so a figure with holes is marked, not trusted
// CONFIRMED price = median of the last 3 qualifying trades (≥ minSol, the feed's own 0.05 SOL floor) that are: 3 different transactions,
// from ≥ 2 different wallets, in ≥ 2 different slots, within 5 s, with at least one sale among them. A single spike — or a mis-decoded
// trade at an absurd price — can never become the confirmed price on its own; it stays in the raw high, which is kept only for checking.
// Measurement only: every call is wrapped by the runner; nothing here can delay or change a buy or a sale.
import { readFileSync, writeFileSync, renameSync } from "node:fs";

export const AM_CFG = { minSol: 0.05, n: 3, wallets: 2, slots: 2, windowMs: 5000, needSale: true, afterMs: 6 * 3600e3, maxPts: 4000,
  checks: [10e3, 30e3, 60e3, 120e3, 300e3, 600e3, 900e3, 1800e3, 3600e3, 7200e3, 14400e3, 21600e3], gapMs: 15000 };
export const CHECK_NAMES = ["10s", "30s", "1m", "2m", "5m", "10m", "15m", "30m", "1h", "2h", "4h", "6h"];

const med3 = (a) => [...a].sort((x, y) => x - y)[1];

export class Aftermath {
  constructor({ file = null, rec = () => {}, now = () => Date.now(), usd = () => null, cfg = {} } = {}) {
    this.file = file; this.rec = rec; this.now = now; this.usd = usd; this.c = { ...AM_CFG, ...cfg };
    this.R = new Map(); this.buf = new Map(); this.lastConf = new Map(); this.feedDownSince = null;
    if (file) { try { const j = JSON.parse(readFileSync(file, "utf8")), down = Number.isFinite(j.t) ? this.now() - j.t : 0; for (const r of j.records || []) { if (down >= this.c.gapMs && !r.done) r.gapsMs = (r.gapsMs || 0) + down; /* the bot itself was down: counted as a hole in the record */ this.R.set(r.id, r); } } catch {} }
  }
  save() { if (!this.file) return; const tmp = this.file + ".tmp"; writeFileSync(tmp, JSON.stringify({ t: this.now(), records: [...this.R.values()] })); renameSync(tmp, this.file); }

  /** a real buy filled — idempotent (a restart or a repeat call never resets a record) */
  open({ id, mint, fillT, entry, book = null }) { if (!id || !mint || this.R.has(id)) return this.R.get(id) || null;
    const r = { id, mint, book, fillT, entry, exitT: null, exitRef: null, why: null, usdAtSale: null, done: false,
      hold: { rawHigh: null, confHigh: null, confHighT: null, confLow: null, n: 0 },
      after: null, pts: [], gapsMs: 0, unconfirmed: 0 };
    this.R.set(id, r); return r; }

  /** the sale decision (engine "closed") — the after-sale window starts HERE, not at settlement */
  sold({ mint, t, exitRef = null, why = null }) { const r = [...this.R.values()].find((x) => x.mint === mint && x.exitT == null); if (!r) return null;
    r.exitT = t; r.exitRef = exitRef; r.why = why; try { r.usdAtSale = this.usd() ?? null; } catch {}
    const ref = exitRef ?? this.lastConf.get(mint)?.p ?? null;
    r.after = { ref, rawHigh: null, confHigh: null, confHighT: null, lowBeforeHigh: null, minSoFar: null, runHigh: ref, maxDD: 0, low: null, checks: {}, n: 0, lastConfT: null };
    // confirmed prices already seen after the decision (the feed can deliver them before this call) move from 'hold' to 'after'
    for (const pt of r.pts) if ((pt.from ?? pt.t) >= t) this.afterPoint(r, pt.t, pt.p);
    r.pts = r.pts.filter((pt) => pt.t >= t - 60e3); return r; }

  /** one decoded trade (only trades the runner already follows: ≥ 0.05 SOL, accepted by the decoder) */
  print(s) { const { mint } = s; if (!Number.isFinite(s.price) || s.price <= 0) return; let any = false;
    for (const r of this.R.values()) if (r.mint === mint && !r.done && s.t >= (r.fillT ?? 0)) { any = true; break; } if (!any) return;
    // the shared buffer per coin → confirmed price
    const b = this.buf.get(mint) || []; if (!b.some((x) => x.sig && x.sig === s.sig && x.idx === s.idx)) b.push({ t: s.t, p: s.price, sig: s.sig ?? null, idx: s.idx ?? 0, owner: s.owner ?? null, slot: s.slot ?? null, buy: !!s.buy, sol: s.sol ?? 0 });
    while (b.length > this.c.n) b.shift(); this.buf.set(mint, b);
    let conf = null, confFrom = null; const q = b.filter((x) => (x.sol ?? 0) >= this.c.minSol);
    if (q.length >= this.c.n) { const L = q.slice(-this.c.n), sigs = new Set(L.map((x) => x.sig + ":" + x.idx)), ws = new Set(L.map((x) => x.owner).filter(Boolean)), sl = new Set(L.map((x) => x.slot).filter((x) => x != null));
      if (sigs.size === this.c.n && ws.size >= this.c.wallets && sl.size >= this.c.slots && L.at(-1).t - L[0].t <= this.c.windowMs && (!this.c.needSale || L.some((x) => !x.buy))) { conf = med3(L.map((x) => x.p)); confFrom = L[0].t; } }
    if (conf != null) this.lastConf.set(mint, { t: s.t, p: conf });
    for (const r of this.R.values()) { if (r.mint !== mint || r.done || s.t < (r.fillT ?? 0)) continue;
      const afterSale = r.exitT != null && s.t >= r.exitT; if (afterSale && s.t > r.exitT + this.c.afterMs) continue;
      /* a confirmed price only counts for a phase when ALL three trades behind it are inside that phase (no mixing of before/after the sale or the buy) */
      if (!afterSale) { const h = r.hold; h.n++; h.rawHigh = Math.max(h.rawHigh ?? 0, s.price); if (conf != null && confFrom >= (r.fillT ?? 0)) { if (conf > (h.confHigh ?? 0)) { h.confHigh = conf; h.confHighT = s.t; } h.confLow = Math.min(h.confLow ?? Infinity, conf); r.pts.push({ t: s.t, p: conf, from: confFrom }); if (r.pts.length > this.c.maxPts) r.pts.shift(); } }
      else { const a = r.after; a.n++; a.rawHigh = Math.max(a.rawHigh ?? 0, s.price); if (conf != null && confFrom >= r.exitT) this.afterPoint(r, s.t, conf); else if (q.length >= this.c.n) r.unconfirmed = (r.unconfirmed || 0) + 1; /* a trade that did not (yet) make a confirmed price */ } } }

  afterPoint(r, t, p) { const a = r.after; this.fillChecks(r, t); a.lastConfT = t; a.last = p;
    if (a.ref == null) { a.ref = p; a.runHigh = p; }
    a.minSoFar = Math.min(a.minSoFar ?? Infinity, p); a.low = Math.min(a.low ?? Infinity, p);
    if (p > (a.confHigh ?? 0)) { a.confHigh = p; a.confHighT = t; a.lowBeforeHigh = a.minSoFar; }
    a.runHigh = Math.max(a.runHigh ?? p, p); a.maxDD = Math.max(a.maxDD, 1 - p / a.runHigh); }

  /** checkpoints take the LAST confirmed price at or before the checkpoint time (never the first trade after it) */
  fillChecks(r, upTo) { const a = r.after; if (!a) return; this.c.checks.forEach((ms, i) => { const k = CHECK_NAMES[i]; if (a.checks[k] !== undefined || r.exitT + ms > upTo) return;
    a.checks[k] = a.last != null ? { p: a.last, age: Math.round((r.exitT + ms - (a.lastConfT ?? r.exitT)) / 1000) } : null; }); }

  /** every second from the runner: feed health (gaps inside a window are counted), checkpoints that passed with no new trades, finished windows */
  tick(now, feedOK = true) { if (!feedOK) { if (this.feedDownSince == null) this.feedDownSince = now; } else if (this.feedDownSince != null) { const d = now - this.feedDownSince; this.feedDownSince = null;
      if (d >= this.c.gapMs) for (const r of this.R.values()) if (!r.done) r.gapsMs += d; }
    for (const r of [...this.R.values()]) { if (r.exitT == null || r.done) continue; this.fillChecks(r, now);
      if (now >= r.exitT + this.c.afterMs) { r.done = true; r.finishedT = now; const out = this.view(r); this.rec("aftermath.jsonl", out); this.R.delete(r.id); } }
    for (const [m] of this.buf) if (![...this.R.values()].some((r) => r.mint === m)) { this.buf.delete(m); this.lastConf.delete(m); } }

  quality(r) { if (!r.exitT || !r.done) return r.exitT ? "tracking" : "held"; if (r.gapsMs >= 60e3) return "incomplete"; if (r.after?.confHigh == null) return "incomplete"; return "verified"; }
  /** what the page and the files show — no working buffers */
  view(r) { const { pts, ...rest } = r; return { ...rest, quality: this.quality(r) }; }
  list() { return [...this.R.values()].map((r) => this.view(r)); }
}
