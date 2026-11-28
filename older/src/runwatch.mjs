// runwatch.mjs — THE RUNNERS WATCHER (owner's go 28 Nov 2026 21:31 UK, after two second-opinion reviews the same evening). RECORDING ONLY:
// nothing here buys, sells, or changes a book's rule.
//
// Why: the runners list (newcoin.mjs) learnt that a measured coin reached $100K only from the pool feed, and the pool feed only sees
// PumpSwap pools. About two thirds of the coins the looks measure are from other launchpads (Meteora, Raydium LaunchLab, bags.fun…) or
// are pump.fun coins still on their launch curve: they could never be counted, bought, picked up or missed (CEO, 27 Nov 23:15).
//
// What: every coin the looks measured is watched from its first look until six hours after its first pool was created (Jupiter's
// clock). Once a minute it is either COVERED BY THE POOL FEED (its pool is known and followed live and its state is trusted now —
// engine.poolCovers; trade inactivity is not a test) or asked about: Jupiter /price/v3, at most 50 coins a request, in a background
// FLOOR lane that is never promoted above position prices and drops a request not sent within 45 s.
//   cap   = price × circulating supply (the look's own Jupiter record) — or, if that is missing, the same record's market cap ÷ its
//           price ("implied"). Without either the cap is unknown. Total supply is never used (it would turn a $20K coin into $200K).
//   a hit = the FIRST reading at or over the line received inside the six hours ("sampled": a one-minute sampler can miss a short
//           spike). Flags beside it, not changing the count: persisted (a later reading with a strictly NEWER block also over the
//           line), liquid (Jupiter liquidity ≥ $10K at the hit), below_before (a reading under the line came first; otherwise
//           "first observed above").
//   a missing price (omitted by Jupiter, an error, a dropped request, a skipped minute, the bot not running) is UNKNOWN, never zero.
//   COVERAGE per coin = covered minutes ÷ scheduled minutes, and the longest stretch without a covered minute. At the end of its six
//           hours a coin that never reached the line is "not observed to reach" only if ≥ 95% of its minutes were covered and no
//           stretch was longer than 180 s; otherwise "coverage incomplete". Coins still inside their window: "still being followed".
// Budget: at most RW.cap_per_min requests a minute (rolling), coins asked longest-ago first; a coin whose minute could not be served
// is counted as skipped. About 1,040 coins over the market-cap line are in their window at a time (about 700 not on pump.fun) → about 21
// requests a minute at most, fewer once pump.fun coins move to their pool → about 1,000–1,250 credits an hour (cap 24 a minute = 1,440).
// Storage: one row per coin (table nc_watch), rewritten in place; no per-minute rows.
import * as S from "./spec.mjs";

export const RW = { slot_s: 60, cap_per_min: 24, per_tick: 2, expire_ms: 45000, cover_min: 0.95, gap_max_s: 180, liquid_usd: 10000, prio: 3 };

export class RunWatch {
  /** prices(mints, opts) → { t, prices: Map(mint → { px, liqUsd, blockId }), omitted } · onHit(mint, cap, t, belowBefore, ev) → the runners list */
  constructor({ engine, prices, store = null, now = () => Date.now() / 1000, log = () => {}, onHit = () => {} }) {
    Object.assign(this, { engine, prices, store, now, log, onHit }); this.w = new Map(); this.sent = []; this.busy = new Set(); this.dirty = new Set();
    this.st = { added: 0, requests: 0, answered: 0, omitted: 0, errors: 0, expired: 0, skipped: 0, pool_slots: 0, hits: 0, req_hour: [] };
    this.done = {}; // launchpad → { reached, not_observed, incomplete }
    try { for (const r of this.store?.watchOpen?.() || []) this.w.set(r.mint, r); for (const r of this.store?.watchDone?.() || []) this.tallyDone(r); } catch (e) { this.log("[runners watch] not read back: " + e.message); }
  }
  /** a look measured this coin (newcoin.mjs check): start watching it, or refresh its supply for later readings */
  add({ mint, created, lp = null, t, mc = null, px = null, circ = null }) {
    if (!mint || !(created > 0)) return null; const end = created + S.RUN_WINDOW_S, now = this.now(); if (now >= end) return null;
    const sup = circ > 0 ? { supply: circ, basis: "circulating", sup_t: t } : mc > 0 && px > 0 ? { supply: mc / px, basis: "implied (cap ÷ price)", sup_t: t } : null;
    let r = this.w.get(mint);
    if (!r) { r = { mint, created, lp, start: now, end, v: 1, supply: null, basis: null, sup_t: null, att: 0, ok: 0, pool: 0, miss: 0, err: 0, exp: 0, skip: 0, last_try: null, last_ok: null, gap_max: 0, next: now, first_below_t: null, last_below_t: null, hit: null, high: null, done: false, outcome: null };
      this.w.set(mint, r); this.st.added++; }
    if (sup && (r.basis !== "circulating" || sup.basis === "circulating")) Object.assign(r, sup); // a circulating figure is never replaced by an implied one; later readings use the newest
    this.dirty.add(mint); return r; }
  /** one minute of this coin served (by the pool feed or a price reading received at `t`) */
  served(r, t) { const from = r.last_ok ?? r.start; if (t - from > r.gap_max) r.gap_max = Math.round(t - from); r.last_ok = t; r.ok++; }
  reading(r, { px, liqUsd = null, blockId = null }, t) {
    if (t > r.end) return; // received after the six hours: not backdated
    const cap = r.supply > 0 && px > 0 ? px * r.supply : null; if (cap == null) { r.miss++; return; } // a price without a supply basis is no market cap
    this.served(r, t); if (r.high == null || cap > r.high) r.high = Math.round(cap);
    if (cap < S.RUN_LINE_USD) { r.last_below_t = Math.round(t); r.first_below_t ??= r.last_below_t; return; }
    if (!r.hit) { r.hit = { t: +t.toFixed(1), mc: Math.round(cap), block: blockId, liq: liqUsd == null ? null : Math.round(liqUsd), basis: r.basis, below_before: r.last_below_t != null, persisted: false, liquid: liqUsd != null && liqUsd >= RW.liquid_usd }; this.st.hits++;
      try { this.onHit(r.mint, cap, t, r.hit.below_before, { ...r.hit }); } catch (e) { this.log("[runners watch] hit not recorded: " + e.message); } }
    else if (!r.hit.persisted && blockId != null && r.hit.block != null && blockId > r.hit.block) { r.hit.persisted = true; try { this.onHit(r.mint, cap, t, r.hit.below_before, { ...r.hit, update: true }); } catch {} } // a strictly newer block, still over the line
  }
  finish(r) { const slots = Math.max(1, Math.floor((r.end - r.start) / RW.slot_s)), tail = r.end - (r.last_ok ?? r.start); if (tail > r.gap_max) r.gap_max = Math.round(tail);
    r.slots = slots; r.cover = +Math.min(1, r.ok / slots).toFixed(3); r.outcome = r.hit ? "reached" : r.cover >= RW.cover_min && r.gap_max <= RW.gap_max_s ? "not observed to reach" : "coverage incomplete"; r.done = true; this.tallyDone(r); (this.closed ||= []).push(r); }
  tallyDone(r) { const lp = r.lp || "unknown", d = (this.done[lp] ||= { reached: 0, not_observed: 0, incomplete: 0 }); if (r.outcome === "reached") d.reached++; else if (r.outcome === "not observed to reach") d.not_observed++; else d.incomplete++; }
  /** every few seconds (main.mjs): close finished coins, serve the pool-covered ones, ask Jupiter for at most RW.per_tick batches */
  tick() { const now = this.now(), due = [];
    for (const r of this.w.values()) { if (now >= r.end) { this.finish(r); this.w.delete(r.mint); continue; } if (r.next > now || this.busy.has(r.mint)) continue;
      if (this.engine?.poolCovers?.(r.mint, now)) { this.served(r, now); r.pool++; this.st.pool_slots++; r.next = now + RW.slot_s; this.dirty.add(r.mint); continue; } due.push(r); }
    due.sort((a, b) => (a.last_try ?? -1) - (b.last_try ?? -1)); // asked longest ago first (never by last success: an omitted coin cannot crowd out the rest)
    this.sent = this.sent.filter((x) => x > now - 60); let room = Math.min(RW.per_tick, RW.cap_per_min - this.sent.length), i = 0;
    while (room > 0 && i < due.length) { const batch = due.slice(i, i + 50); i += batch.length; room--; this.ask(batch, now); }
    for (; i < due.length; i++) { const r = due[i]; if (r.next <= now - RW.slot_s) { r.skip++; this.st.skipped++; r.next += RW.slot_s; this.dirty.add(r.mint); } } // a minute that could not be served within the budget: counted, not hidden
    this.save(); }
  ask(batch, now) { this.sent.push(now); this.st.requests++; this.st.req_hour.push(now); for (const r of batch) { r.att++; r.last_try = now; r.next = now + RW.slot_s; this.busy.add(r.mint); this.dirty.add(r.mint); }
    const mints = batch.map((r) => r.mint), done = () => { for (const m of mints) this.busy.delete(m); };
    return Promise.resolve().then(() => this.prices(mints, { prio: RW.prio, floor: true, expireMs: RW.expire_ms })).then((res) => { this.st.answered++; const t = res?.t ?? this.now();
      for (const r of batch) { const p = res?.prices?.get?.(r.mint); if (p) { this.st.returned = (this.st.returned || 0) + 1; this.reading(r, p, t); } else { r.miss++; this.st.omitted++; } this.dirty.add(r.mint); } },
      (e) => { if (e?.expired) { this.st.expired++; for (const r of batch) r.exp++; } else { this.st.errors++; for (const r of batch) r.err++; } }).finally(done); }
  save() { if (!this.dirty.size || !this.store?.saveWatch) { this.dirty.clear(); return; } const rows = []; for (const m of this.dirty) { const r = this.w.get(m); if (r) rows.push(r); } this.dirty.clear();
    for (const r of this.closed || []) rows.push(r); this.closed = [];
    try { this.store.saveWatch(rows); } catch (e) { if (!this.saveErr) { this.saveErr = true; this.log("[runners watch] not saved: " + e.message); } } }
  view(now = this.now()) { this.st.req_hour = this.st.req_hour.filter((x) => x > now - 3600); const by = {};
    for (const r of this.w.values()) { const lp = r.lp || "unknown", b = (by[lp] ||= { following: 0, reached: 0 }); b.following++; if (r.hit) b.reached++; }
    return { on: true, watching: this.w.size, requests_hour: this.st.req_hour.length, credits_hour: this.st.req_hour.length, omitted_share: this.st.omitted + (this.st.returned || 0) ? +(this.st.omitted / (this.st.omitted + (this.st.returned || 0))).toFixed(3) : null,
      skipped: this.st.skipped, expired: this.st.expired, errors: this.st.errors, pool_slots: this.st.pool_slots, hits: this.st.hits, following: by, finished: this.done, rules: RW }; }
}
