// SLOTS — 13 Dec 2026, owner: "let's not have one [coin] at a time… we can hold as many coins as possible."
// N engine+trader pairs share ONE feed, ONE wallet and ONE set of limits (cooldowns, per-coin counts, hourly buys, the real day tally, the coins
// held). Each slot holds at most one coin; a signal goes to the first FREE slot; a coin is never held by two slots. Every slot runs the same tested
// single-position code. The runner talks to the pool exactly as it talked to one engine and one trader.
import { Burst } from "./engine.mjs"; import { MIG_PAUSE, CHECK_PAUSE } from "./trader.mjs";
/* 15 Dec 18:35 owner (ChatGPT review agreed): real buying suspended for these books. Their signals are still logged as skipped; a suspended book's
   signal is NOT re-assigned to another book it also matched (replay v3: rejecting beats falling through). */
export const SUSPENDED = new Set(["classic", "slow"]); /* 2.1 OWNER 17 Dec 19:37: slow book off (02:00–17:45: 34 trades −0.288, 1 runner) */ /* applied to the LIVE pool by run.mjs (pool.suspended); tests keep every book */
export class Pool {
  constructor({ n, capacity = n, strategy = null, engineOpts = {}, onLog = () => {} }) { this.n = n; this.capacity = capacity; this.strategy = strategy; this.shared = { fired: new Map(), perDay: new Map(), buys: [], tally: { v: 0 }, claims: new Set() };
    this.engines = Array.from({ length: n }, (_, k) => new Burst({ ...engineOpts, shared: this.shared, onLog: (l) => this.logFrom(k, l, onLog) })); this.traders = []; this.isolate = () => false; this.suspended = new Set(); }
  // one signal → one log line: "held by another slot" means another slot took it (not logged); "position open" is logged once, from the LAST slot, as all slots full
  logFrom(k, l, onLog) { if (l.kind === "signal-skipped" && /held by another slot|position open/.test(l.why || "")) { if (k !== this.n - 1 || /held by another slot/.test(l.why)) return; l = { ...l, why: `all ${this.n} slots full` }; } if ((l.kind === "stale" || l.kind === "recovered" || l.kind === "recover") && k !== 0) return; onLog({ ...l, engineSlot: k + 1 }); }
  addTraders(mk) { this.traders = this.engines.map((e, k) => { const t = mk(e, k); t.pool = this; return t; }); return this.traders; }
  // ---- engine side (what the runner used to call on the one engine) ----
  swap(s, now, onAccepted) {
    if (!this.strategy) {
      let result = null;
      for (const e of this.engines) result = e.swap(s, now) || result;
      return result;
    }
    const cfg = this.engines[0].cfg;
    if (this.strategy.since == null || s.late || !s.owner || s.owner === this.address ||
        !Number.isFinite(s.price) || s.price <= 0 || !Number.isFinite(s.sol) || s.sol <= 0 ||
        !Number.isSafeInteger(s.slot) || s.slot <= 0 || !Number.isFinite(s.t) ||
        s.t > now || now - s.t >= cfg.lateMs) return null;
    const event = { ...s, recv: now, index: s.index ?? 0 };
    const accepted = this.strategy.add(event);
    if (!accepted) return null;

    // A held position always has priority over evidence gathering and new entries.
    const holder = this.engines.find(e => e.pos?.mint === s.mint);
    if (holder && accepted.latest) holder.mark(event, now);
    onAccepted?.(event, accepted);
    const last = this.shared.fired.get(s.mint);
    if (holder || this.shared.claims.has(s.mint) || (last != null && now - last < cfg.cooldownMs)) return null;
    const sig = this.strategy.decide(event, accepted);
    if (!sig) return null;
    if (sig.book === "slow") { /* slow climb: coins under 24 h old only (owner 14 Dec 12:24) */
      const cr = this.engines[0].ageOf?.(s.mint);
      if (!(Number.isFinite(cr) && cr > 0 && s.t - cr < 24 * 3600e3)) {
        if (!sig.matches.includes("momentum5")) return null;
        sig.book = "momentum5"; sig.exit = { ...sig.exit, stop: this.engines[0].cfg.stop };
      }
    }
    const occupied = this.engines.filter((e, k) => e.pos || this.traders[k]?.p).length;
    const free = occupied < this.capacity ? this.engines.find((e, k) => k < this.capacity && !e.pos && !this.traders[k]?.p) : null;
    const slot = free ?? this.engines.at(-1);
    /* OWNER GO 20 Dec 18:55: while NOT armed, the suspended slow book trades ON PAPER for coins under 2 hours old (track "slow-young"). Real buying of slow stays suspended. */
    let youngSlow = false; if (sig.book === "slow" && this.suspended.has("slow") && this.paperSlowMs > 0 && this.paperOnly?.() === true) { const cr = this.engines[0].ageOf?.(s.mint); youngSlow = Number.isFinite(cr) && cr > 0 && s.t - cr < this.paperSlowMs; if (youngSlow) sig.track = "slow-young"; }
    const blocked = this.suspended.has(sig.book) && !youngSlow ? `book suspended: ${sig.book} (owner 15 Dec — signal recorded, not bought, not passed to another book)` : !free ? "all trading slots busy" : !sig.matches.includes(sig.book) ? "independence checks failed"
      : this.paused ? "wallet paused" : this.busy() ? "wallet busy" : null;
    return slot.consider(sig, blocked);
  }

  /* 14 Dec 02:37 owner: Buy 0.1 / 0.5 / 1 SOL buttons on the fast-coins table. A hand buy takes a free slot and is then managed exactly like a
     Momentum coin (35% trailing stop, 60 s quiet exit, SELL buttons). The 30-minute age rule and the GMGN filter do not apply; the wallet,
     day-loss and arming checks still do. */
  manualBuy(mint, sol, now = Date.now()) {
    if (!(sol > 0 && sol <= 1)) return { ok: false, why: "amount must be 0.1, 0.5 or 1 SOL" };
    if (this.engines.some(e => e.pos?.mint === mint) || this.shared.claims.has(mint)) return { ok: false, why: "already held" };
    if (this.paused) return { ok: false, why: "wallet paused" };
    if (this.busy()) return { ok: false, why: "wallet busy with another order — try again in a few seconds" };
    const k = this.engines.findIndex((e, i) => i < this.capacity && !e.pos && !this.traders[i]?.p);
    if (k < 0) return { ok: false, why: "all trading slots busy" };
    const e = this.engines[k], sig = { mint, t: now, recv: now, price: null, book: "momentum", matches: ["momentum"], manual: true, stake: sol,
      exit: { stop: e.cfg.stop, trail: e.cfg.trail, quietMs: e.cfg.quietMs }, buyers: 0, net: 0, move: 0, trigger: "manual:" + now, created: e.ageOf?.(mint) ?? null };
    e.syncDay?.(now); this.shared.claims.add(mint); e.pos = { mint, sig, entry: null, last: null, px: [], sinceFill: 0, opened: now };
    e.onLog({ kind: "signal", ...sig }); e.onBuy(e.pos);
    return { ok: true, why: `buy of ${sol} SOL sent` };
  }

  heartbeat(t, clockOK = true) {
    const first = this.engines[0];
    if (this.strategy) {
      if (first.lastMsg && first.silent(t)) {
        for (const e of this.engines) if (e.pos) e.pos.lastPrintT = t;
        this.strategy.reset();
      }
      if (!clockOK) this.strategy.reset();
      else if (this.strategy.since == null) {
        this.strategy.ready(t);
        for (const e of this.engines) e.freshFrom = Math.max(e.freshFrom, t + e.cfg.windowMs);
      }
    }
    for (const e of this.engines) e.heartbeat(t);
  }
  recover(t, why) {
    this.strategy?.reset();
    for (const e of this.engines) e.recover(t, why);
  }
  tick(t) {
    this.engines[0].syncDay(t);
    if (this.strategy && t - (this.lastPrune ?? 0) >= 5000) {
      this.strategy.prune(t);
      this.lastPrune = t;
    }
    for (const e of this.engines) {
      // Feed silence is not evidence that a particular coin stopped trading.
      if (this.strategy && e.pos && (this.strategy.since == null || e.silent(t))) e.pos.lastPrintT = t;
      e.tick(t);
    }
  }
  newDay() { this.engines[0].newDay(); }
  set gate(v) { for (const e of this.engines) e.gate = v; } get gate() { return this.engines[0].gate; }
  set paperMode(v) { for (const e of this.engines) e.paperMode = v; }
  set walletAge(f) { for (const e of this.engines) e.walletAge = f; } /* 1.9.0 */
  set ageOf(f) { for (const e of this.engines) e.ageOf = f; } get ageOf() { return this.engines[0].ageOf; }
  get m() { return this.strategy?.coins ?? this.engines[0].m; } get freshFrom() { return this.engines[0].freshFrom; } get dayPnl() { return this.shared.tally.v; } set dayPnl(v) { this.shared.tally.v = v; }
  get st() {
    if (this.strategy) {
      const st = { eligible: 0, signals: 0, dup: this.strategy.dup, blocked: {} };
      for (const e of this.engines) {
        st.eligible += e.st.eligible;
        st.signals += e.st.signals;
        for (const [key, n] of Object.entries(e.st.blocked)) {
          const reason = key === "position open" ? `all ${this.n} slots full` : key;
          st.blocked[reason] = (st.blocked[reason] || 0) + n;
        }
      }
      return st;
    }
    const last = this.engines[this.n - 1].st, blocked = {}; for (const [k, v] of Object.entries(last.blocked)) { if (/held by another slot/.test(k)) continue; blocked[/position open/.test(k) ? `all ${this.n} slots full` : k] = v; } const eligible = this.engines.reduce((a, e) => a + e.st.eligible, 0); return { ...last, eligible, signals: eligible + Object.values(blocked).reduce((a, v) => a + v, 0), blocked }; }
  posOf(mint) { for (const e of this.engines) if (e.pos && e.pos.mint === mint) return e.pos; return null; }
  positions() { return this.engines.map((e) => e.pos).filter(Boolean); }
  get pos() { return this.positions()[0] || null; }
  // ---- trader side ----
  observe(n) { for (const t of this.traders) t.observe(n); }
  get address() { return this.traders[0]?.address; } armed() { return this.traders[0]?.armed() ?? false; } get cfg() { return this.traders[0]?.cfg; }
  get bal() { return this.traders.reduce((b, t) => (t.balSlot >= (b.s ?? -1) ? { v: t.bal, s: t.balSlot } : b), {}).v ?? null; }
  get paused() { const ps = this.traders.filter((t) => t.fatal || t.paused); if (!ps.length) return null; const iso = this.isolated(); if (iso && ps.length === 1 && ps[0] === iso) return null; return ps.map((t) => t.fatal || t.paused)[0]; } /* any pause on any slot stops all buying — EXCEPT one isolated coin (below, switch off by default) */
  /** 15 Dec 12:48 owner: STUCK-COIN ISOLATION (switch: /root/burst/ISOLATE, off unless the file exists). Other slots may keep buying only when ALL hold:
   *  exactly one slot is paused, and its pause is a sale stuck for a reason proven specific to that coin (verified curve-finished proof, or our own price
   *  check refusing) with NO sale or half-sale ever sent for it; no slot has a fatal error; the wallet SOL balance is readable. The stuck coin keeps its
   *  slot (it still counts as occupied, and a held coin is never bought twice) and keeps retrying on its own timer — exits are never gated by buys.
   *  The moment it sends a transaction, a second slot pauses, or anything else is uncertain, buying stops again as before. */
  isolated() { if (!this.isolate()) return null; const st = this.traders.filter((t) => t.paused); if (st.length !== 1) return null; const t = st[0], p = t.p;
    if (!p || !p.coinStuck || t.pauseKind !== "migration" || (t.paused !== MIG_PAUSE && t.paused !== CHECK_PAUSE) || p.sellSigs?.length || p.partSigs?.length || p.partBusy) return null;
    if (this.traders.some((x) => x.fatal) || this.bal == null) return null; return t; }
  busy() { const iso = this.isolated(); return this.traders.some((t) => t.p && (t.p.state !== "open" || t.p.partBusy || t.p.partUnresolved) && t !== iso); } /* 18 Dec (ChatGPT review): a 25% sale in flight or unresolved also holds new buys */ /* an isolated coin retrying its sale does not hold up buys; anything it SENDS ends the isolation */
  get p() { return this.traders.map((t) => t.p).find(Boolean) || null; }
  open() { return this.traders.filter((t) => t.p) }
  set info(f) { for (const t of this.traders) t.info = f; } set head(f) { for (const t of this.traders) t.head = f; } set venue(f) { for (const t of this.traders) t.venue = f; }
  async init() { const out = []; for (const t of this.traders) out.push(await t.init()); for (const t of this.traders) { try { t.paperRestore?.(); } catch {} } /* 20 Dec: open paper positions come back after a restart */ return out.map((x, k) => `slot ${k + 1}: ${x}`).filter((x) => !/no open position$/.test(x)).join(" · ") || "no open positions"; }
  async settleFlat() { return 0; }
  status() { const s0 = this.traders[0].status(), opens = this.traders.map((t) => t.status().open).filter(Boolean); const iso = this.isolated(); return { ...s0, bal: this.bal, paused: this.paused, isolated: iso ? { mint: iso.p.mint, since: iso.pauseSince, why: iso.paused } : null, isolateOn: !!this.isolate(), open: opens[0] || null, opens, slots: this.n, dayPnl: this.dayPnl }; }
}
