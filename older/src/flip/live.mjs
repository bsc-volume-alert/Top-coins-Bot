// FLIP LIVE (owner 6 Dec 2026 22:49–23:24 UK: real trades at 0.01 SOL; gates fixed with ChatGPT 23:22 — reports/books/OLDER.md).
// A thin layer over the EXISTING live controller (src/live/controller.mjs: journal before sending, one order per coin, outcome only
// from the chain, nothing new while an order is unresolved, restart reconciliation, signer limits) — the same single signer, so only
// one program ever signs for the wallet. Everything that must survive a restart lives in the journal database:
//   armed state (meta flip_live: { left: N supervised buys still allowed, book, auto }) — OFF by default, decremented BEFORE sending;
//   one position at a time incl. pending (whole wallet); no re-entry on a coin; one buy per 60 s; 3 failed FLIP orders in a row → off;
//   the half sale is "done" when the journal holds a flip-half sale that is not failed/expired (so it cannot run twice);
//   EMERGENCY sell-all intent per coin (table flip_pos): feed break, migration or a restart while holding → the pending order is
//   resolved first, then everything confirmed is sold through Jupiter, retried with the controller's back-off. Never dropped.
// Exits (the frozen protected exit): sell all when realised + value − next sale's cost ≤ 0.8 × cost (rent deposit left out — it comes
// back); at +180 s sell all if no half sale and ≤ 1.10 ×; half once at 1.5 ×; then trail 30 % from the high; 24 h close.
export const FL = { stake: 0.01, throttle_s: 60, fail_stop: 3, min_avail: 0.02, buy_pad: 0.0075, exit_pad: 0.004 /* reserve kept in the wallet for sale fees */, sell_tries: 8, sell_cost: 0.0001 /* a sale's expected fee, in the floor rule */, rent: 0.00203928, d60_hold_s: 1800 };
const OPEN = "('planned','submitted','unknown')";
export class FlipLive {
  constructor({ lc, balNow = () => null, mode = "sleep", log = () => {}, clock = () => Date.now() / 1000 } = {}) {
    Object.assign(this, { lc, balNow, mode, log, clock }); this.busy = new Set(); this.refused = {};
    lc.db.exec("CREATE TABLE IF NOT EXISTS flip_pos (mint TEXT PRIMARY KEY, t REAL, high REAL, emergency TEXT, sym TEXT)"); try { lc.db.exec("ALTER TABLE flip_pos ADD COLUMN max_hold REAL"); } catch {} // max_hold: a supervised test's own time limit (sell all after N s)
    for (const p of this.held()) this.emergency(p.mint, "restart while holding — the trade stream is not continuous"); // boot: never sit blind
  }
  armed() { return this.lc._meta("flip_live") || { left: 0 }; }
  arm(o) { this.lc._meta("flip_live", { ...o, t: this.clock() }); }
  held() { return this.lc.positions().filter((p) => String(p.book).startsWith("FLIP:")); }
  holds(mint) { const i = this.lc.inventory(mint); return !!(i && i.tok > 0 && String(i.book).startsWith("FLIP:")) || !!this.lc.db.prepare(`SELECT id FROM orders WHERE mint=? AND book LIKE 'FLIP:%' AND state IN ${OPEN}`).get(mint); }
  no(w) { this.refused[w] = (this.refused[w] || 0) + 1; return { ok: false, why: w }; }
  /** a book's signal → at most one real 0.01 SOL buy */
  async onSignal({ mint, book, sym = null, evidence = null, minTok = null }) {
    const a = this.armed(), db = this.lc.db; if (!(a.auto || a.left > 0)) return { ok: false, why: "live off" }; if (a.book && a.book !== book) return { ok: false, why: "not the live book" };
    if (this.lc.positions().length || this.lc.unresolved().length) return this.no("one position at a time (pending included)");
    if (db.prepare("SELECT id FROM orders WHERE mint=? AND side='buy' AND state != 'failed'").get(mint)) return this.no("no re-entry on a coin");
    const last = db.prepare("SELECT t FROM orders WHERE side='buy' AND book LIKE 'FLIP:%' ORDER BY id DESC LIMIT 1").get(); if (last && this.clock() - last.t < FL.throttle_s) return this.no("one buy per 60 s");
    const rec = db.prepare("SELECT state FROM orders WHERE book LIKE 'FLIP:%' AND t >= ? ORDER BY id DESC LIMIT ?").all(a.t ?? 0, FL.fail_stop); /* only failures SINCE the arming count (7 Dec 11:57 UK: a fresh arming was switched off at once by the three failures from before it) */ if (rec.length === FL.fail_stop && rec.every((r) => r.state === "failed" || r.state === "expired")) { this.arm({ left: 0, why: "3 failed orders in a row — switched off" }); return this.no("3 failed orders in a row"); }
    const w = this.balNow(); if (w == null) return this.no("wallet balance not read"); if (w - FL.stake - FL.buy_pad - FL.exit_pad < FL.min_avail) return this.no("wallet too low to buy and still sell");
    if (!a.auto) this.arm({ ...a, left: a.left - 1 }); // counted BEFORE sending: a crash cannot give a free extra buy
    db.prepare("INSERT OR REPLACE INTO flip_pos (mint, t, high, emergency, sym, max_hold) VALUES (?,?,NULL,NULL,?,?)").run(mint, this.clock(), sym, a.max_hold_s > 0 ? a.max_hold_s : null);
    this.lc._meta("flip_ev:" + mint, { t: this.clock(), book, min_tok: minTok, evidence, state: "authorised — before sending" }); // the evidence is on disk BEFORE anything is sent (ChatGPT 7 Dec)
    const r = await this.lc.buy({ mint, book: "FLIP:" + book, mode: this.mode, stake: FL.stake, signal: `flip ${book} ${mint}`, walletSol: w, valueOf: () => null, min_tok: minTok }); // min_tok: at least 70% of the tokens the curve showed at the decision, or the transaction is not signed
    this.lc._meta("flip_ev:" + mint, { t: this.clock(), book, min_tok: minTok, order: r.id ?? null, ok: r.ok, why: r.why ?? null, evidence }); this.log(`[flip live] BUY ${sym || mint.slice(0, 8)} (${book}): ${r.ok ? "confirmed" : r.state || "refused"} ${r.why || ""}`); return r;
  }
  emergency(mint, why) { const db = this.lc.db; if (!this.holds(mint)) return; db.prepare("INSERT INTO flip_pos (mint, t, emergency) VALUES (?,?,?) ON CONFLICT(mint) DO UPDATE SET emergency=COALESCE(emergency, excluded.emergency)").run(mint, this.clock(), why); }
  /** a sale that keeps failing pays a fee each time: after 8 failed sales of a coin the bot stops and the page says SELL BY HAND */
  spent(mint) { return this.lc.db.prepare("SELECT COUNT(*) n FROM orders WHERE mint=? AND side='sell' AND state IN ('failed','expired')").get(mint).n >= FL.sell_tries; }
  facts(mint) { const db = this.lc.db, inv = this.lc.inventory(mint); if (!inv || !(inv.tok > 0) || !String(inv.book).startsWith("FLIP:")) return null;
    const b = db.prepare("SELECT * FROM orders WHERE mint=? AND side='buy' AND state='confirmed' ORDER BY id LIMIT 1").get(mint); if (!b) return null; const dec = b.dec ?? 6, spent = b.sol_spent ?? b.sol_in + (b.fee_sol || 0);
    const cost = spent - b.sol_in > 0.001 ? b.sol_in + (b.fee_paid || 0) : spent, /* what left the wallet beyond the stake and the network fee is the token account's deposit (it comes back on closing) — read from the order itself, not assumed: 7 Dec 12:18 UK PUMPCLOAK, deposit ≈0.0015 not 0.00204, was sold in 3 s by a floor ~3% under the buy */ tok0 = b.tok_out / 10 ** dec, got = db.prepare("SELECT COALESCE(SUM(sol_out),0) s FROM orders WHERE mint=? AND side='sell' AND state='confirmed'").get(mint).s;
    const half = !!db.prepare(`SELECT id FROM orders WHERE mint=? AND side='sell' AND by='flip-half' AND state IN ('planned','submitted','unknown','confirmed')`).get(mint);
    return { inv, tok: inv.tok / 10 ** dec, cost, pxE: cost / tok0, got, half, held_s: this.clock() - (b.done_t ?? b.t), st: db.prepare("SELECT * FROM flip_pos WHERE mint=?").get(mint) || null }; }
  /** the exit rules on a new price (valueFn: tokens → SOL if sold now on the curve; px: SOL per token) */
  async manage(mint, valueFn, px) { if (this.busy.has(mint)) return; const f = this.facts(mint); if (!f || f.st?.emergency || this.lc.open(mint) || !this.lc.retryDue(mint) || this.spent(mint)) return; if (!(px > 0)) return;
    const db = this.lc.db; if (!f.st) db.prepare("INSERT OR IGNORE INTO flip_pos (mint, t) VALUES (?,?)").run(mint, this.clock()); const high = Math.max(f.st?.high || 0, px, f.pxE); if (high > (f.st?.high || 0)) db.prepare("UPDATE flip_pos SET high=? WHERE mint=?").run(high, mint);
    const V = valueFn(f.tok), x = px / f.pxE; let frac = 0, by = null;
    if (f.inv.book === "FLIP:DEMAND-60") { // exit A (owner 8 Dec): all at 2×, all at 0.70× (stop), all 30 min after the buy — prices against the real entry cost per token
      if (f.held_s >= FL.d60_hold_s) [frac, by] = [1, "flip-30m"]; else if (x >= 2) [frac, by] = [1, "flip-tp2"]; else if (x <= 0.7) [frac, by] = [1, "flip-stop70"]; }
    else if (f.st?.max_hold > 0 && f.held_s >= f.st.max_hold) [frac, by] = [1, "flip-test-time"]; else if (f.held_s >= 86400) [frac, by] = [1, "flip-24h"]; else if (f.got + V - FL.sell_cost <= 0.8 * f.cost) [frac, by] = [1, "flip-floor"]; else if (!f.half && f.held_s >= 180 && f.got + V <= 1.1 * f.cost) [frac, by] = [1, "flip-180s"];
    else if (!f.half && x >= 1.5) [frac, by] = [0.5, "flip-half"]; else if (f.half && px <= high * 0.7) [frac, by] = [1, "flip-trail"];
    if (!by) return; this.busy.add(mint); try { const r = await this.lc.sell({ mint, frac, by }); this.log(`[flip live] SELL ${mint.slice(0, 8)} ${by} ${Math.round(frac * 100)}%: ${r.ok ? "confirmed" : r.state || "refused"} ${r.why || ""}`); } finally { this.busy.delete(mint); } }
  /** every second: carry out emergency sell-all intents (after any pending order of that coin is resolved) */
  async tick() { for (const s of this.lc.db.prepare("SELECT * FROM flip_pos WHERE emergency IS NOT NULL").all()) { const inv = this.lc.inventory(s.mint); const open = this.lc.open(s.mint);
      if (!open && !(inv?.tok > 0)) { if (!this.holds(s.mint)) this.lc.db.prepare("UPDATE flip_pos SET emergency=NULL WHERE mint=?").run(s.mint); continue; } if (open || this.busy.has(s.mint) || !this.lc.retryDue(s.mint) || this.spent(s.mint)) continue;
      this.busy.add(s.mint); try { const r = await this.lc.sell({ mint: s.mint, frac: 1, by: "flip-emergency" }); this.log(`[flip live] EMERGENCY SELL ${s.mint.slice(0, 8)} (${s.emergency}): ${r.ok ? "confirmed" : r.state || "refused"} ${r.why || ""}`); } finally { this.busy.delete(s.mint); } } }
  view() { const db = this.lc.db; return { armed: this.armed(), ready: this.lc.ready, standby: this.lc.standby, paused: this.lc.paused, wallet: this.balNow(), refused: this.refused, held: this.held().map((p) => ({ mint: p.mint, tok: p.tok, cost: p.cost, by_hand: this.spent(p.mint), ...(db.prepare("SELECT high, emergency, sym FROM flip_pos WHERE mint=?").get(p.mint) || {}) })),
    orders: db.prepare("SELECT id, mint, side, by, book, state, t, sub_t, done_t, sol_in, sol_spent, tok_out, sol_out, fee_paid, why, sig FROM orders WHERE book LIKE 'FLIP:%' ORDER BY id DESC LIMIT 20").all() }; }
}
