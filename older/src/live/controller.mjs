// THE LIVE CONTROLLER — MOCK MODE ONLY (owner's go 30 Nov 2026 22:02 UK, scope from ChatGPT's review: "build the isolated
// executor in mock mode; no funded wallet or real private key loaded").
//
// Kept apart from the paper engine on purpose. The paper engine gives every buy ~25 independent rows (each with its own
// pretend tokens) and starts a hand sale from the full fill even after a rule sold half (book.mjs newEntry / requestManual):
// fine on paper, a double-sell with real tokens. Here there is ONE confirmed inventory per coin and ONE order in flight per
// coin; every order is written to the journal BEFORE it is handed to the executor; an order whose outcome is not known is
// never replaced by a new one until its status is resolved; after a restart nothing new is bought until every unresolved
// order has been reconciled.
//
// The executor is an interface: submit(order) → { sig } (may throw or time out) and status(sig) → { state: "confirmed" |
// "failed" | "unknown", in?, out? }. Only MockExecutor exists in this branch. There is no signer and no key anywhere here.
import Database from "better-sqlite3";

export const LIMITS = { // engineering-pilot limits (ChatGPT review 30 Nov 21:5x): not trading parameters
  stake_sol: 0.02, max_positions: 3 /* pending buys included */, max_open_sol: 0.06, daily_loss_sol: 0.1 /* fees included */,
  books: ["HIT50-NOW"], modes: ["sleep"], order_timeout_s: 30, expire_s: 90 };
const DAY = 86400, dayOf = (t) => Math.floor(t / DAY);

export class LiveController {
  constructor({ path = ":memory:", executor, limits = {}, clock = () => Date.now() / 1000, log = () => {} } = {}) {
    if (!executor) throw new Error("an executor is required (MockExecutor in this branch)");
    this.ex = executor; this.L = { ...LIMITS, ...limits }; this.clock = clock; this.log = log;
    const db = (this.db = new Database(path)); db.pragma("journal_mode = WAL");
    db.exec(`CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY, mint TEXT, side TEXT, by TEXT, book TEXT, sol_in REAL, tok_in REAL,
               state TEXT, sig TEXT, t REAL, sub_t REAL, done_t REAL, sol_out REAL, tok_out REAL, fee_sol REAL, why TEXT, payload TEXT); /* payload: the SIGNED transaction + request id (no key) — kept so its outcome can be asked again after a restart */
             CREATE TABLE IF NOT EXISTS inv (mint TEXT PRIMARY KEY, tok REAL, cost REAL, book TEXT, t REAL, prin REAL); /* cost = SOL paid incl. fees; prin = the stake still at risk (the limits count this) */
             CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);`);
    this.ready = false; // set by reconcile(): no new buy before it
  }
  _meta(k, v) { if (v === undefined) { const r = this.db.prepare("SELECT v FROM meta WHERE k=?").get(k); return r ? JSON.parse(r.v) : null; } this.db.prepare("INSERT OR REPLACE INTO meta VALUES (?,?)").run(k, JSON.stringify(v)); }
  get paused() { return !!this._meta("paused"); }
  pauseBuys(on = true, why = "by hand") { this._meta("paused", on ? { t: this.clock(), why } : null); }
  inventory(mint) { return this.db.prepare("SELECT * FROM inv WHERE mint=?").get(mint) || null; }
  positions() { return this.db.prepare("SELECT * FROM inv WHERE tok > 0").all(); }
  open(mint) { return this.db.prepare("SELECT * FROM orders WHERE mint=? AND state IN ('planned','submitted','unknown')").get(mint) || null; }
  unresolved() { return this.db.prepare("SELECT * FROM orders WHERE state IN ('planned','submitted','unknown') ORDER BY id").all(); }
  orders(mint) { return this.db.prepare("SELECT * FROM orders WHERE mint=? ORDER BY id").all(mint); }
  /** realised loss today (SOL out − SOL in of today's finished orders, fees included) plus the open positions at a conservative value */
  dayLoss(valueOf = () => 0) { const d = dayOf(this.clock()); let pnl = 0;
    for (const o of this.db.prepare("SELECT * FROM orders WHERE state='confirmed'").all()) if (dayOf(o.done_t) === d) pnl += (o.side === "sell" ? o.sol_out : -o.sol_in) - (o.fee_sol || 0);
    for (const p of this.positions()) if (dayOf(p.t) === d) pnl += Math.max(0, valueOf(p.mint) ?? 0); // a position bought today counts back only what it is worth now (unknown = 0: conservative)
    return -pnl; }
  _committed() { let n = 0, sol = 0; for (const p of this.positions()) { n++; sol += p.prin ?? p.cost; } for (const o of this.unresolved()) if (o.side === "buy") { n++; sol += o.sol_in; } return { n, sol }; }

  /** a buy signal from the paper engine. Every refusal is returned with its reason (recorded by the caller on paper). */
  async buy({ mint, book, mode, research = false, valueOf }) {
    const L = this.L, why = (w) => ({ ok: false, why: w });
    if (research) return why("research buy: never the wallet");
    if (!this.ready) return why("not reconciled since start");
    if (this.paused) return why("new buys paused");
    if (!L.modes.includes(mode)) return why(`mode ${mode}: live buying only in ${L.modes.join("/")}`);
    if (!L.books.includes(book)) return why(`${book} is not a live book`);
    if (this.open(mint)) return why("an order for this coin is still open");
    if ((this.inventory(mint)?.tok || 0) > 0) return why("already held (one position per coin)");
    const c = this._committed(); if (c.n >= L.max_positions) return why(`${c.n} positions/pending: limit ${L.max_positions}`);
    if (c.sol + L.stake_sol > L.max_open_sol + 1e-9) return why(`open ${c.sol.toFixed(3)} SOL + ${L.stake_sol}: limit ${L.max_open_sol}`);
    if (this.dayLoss(valueOf) >= L.daily_loss_sol) { this.pauseBuys(true, "daily loss limit"); return why("daily loss limit reached: new buys paused"); }
    return this._send({ mint, side: "buy", by: "rule", book, sol_in: L.stake_sol, tok_in: null });
  }
  /** a sale — by the rule or by hand, the same path: one order per coin, the quantity from the CONFIRMED inventory */
  async sell({ mint, frac = 1, by = "rule" }) {
    const inv = this.inventory(mint); if (!inv || !(inv.tok > 0)) return { ok: false, why: "nothing held" };
    const o = this.open(mint); if (o) return { ok: false, why: `order ${o.id} (${o.side}, ${o.state}) still open for this coin` };
    if (!(frac > 0 && frac <= 1)) return { ok: false, why: "fraction 0–1" };
    return this._send({ mint, side: "sell", by, book: inv.book, sol_in: null, tok_in: frac >= 1 ? inv.tok : inv.tok * frac });
  }
  /** try to sell every position (does not stop exit management; pausing buys is separate) */
  async liquidateAll() { const out = []; for (const p of this.positions()) out.push([p.mint, await this.sell({ mint: p.mint, frac: 1, by: "liquidate" })]); return out; }

  async _send(o) { const t = this.clock();
    const id = this.db.prepare("INSERT INTO orders (mint, side, by, book, sol_in, tok_in, state, t) VALUES (?,?,?,?,?,?, 'planned', ?)").run(o.mint, o.side, o.by, o.book, o.sol_in, o.tok_in, t).lastInsertRowid; // JOURNAL FIRST
    if (this.ex.prepare) { // the real executor: prepare (quote + sign) → journal the signed transaction → send
      let p; try { p = await this.ex.prepare({ id, ...o }); } catch (x) { this.db.prepare("UPDATE orders SET state='failed', done_t=?, fee_sol=0, why=? WHERE id=?").run(this.clock(), "not sent: " + String(x.message || x).slice(0, 110), id); return { ok: false, id, state: "failed", why: String(x.message || x) }; } // nothing was sent: a refusal before sending is a clean failure
      this.db.prepare("UPDATE orders SET state='submitted', sig=?, payload=?, sub_t=? WHERE id=?").run(p.sig, p.payload, this.clock(), id);
      let s; try { s = await this.ex.send(p.payload); } catch (x) { this.db.prepare("UPDATE orders SET state='unknown', why=? WHERE id=?").run(String(x.message || x).slice(0, 120), id); return { ok: false, id, state: "unknown", why: "outcome unknown — will be resolved before anything else is sent for this coin" }; }
      this._settle(id, s); const f = this.db.prepare("SELECT * FROM orders WHERE id=?").get(id); return { ok: f.state === "confirmed", id, state: f.state, why: f.why }; }
    let r; try { r = await this.ex.submit({ id, ...o }); }
    catch (x) { // a throw or timeout is NOT proof of failure: the transaction may still land
      this.db.prepare("UPDATE orders SET state='unknown', sub_t=?, why=? WHERE id=?").run(this.clock(), String(x.message || x).slice(0, 120), id);
      return { ok: false, id, state: "unknown", why: "outcome unknown — will be resolved before anything else is sent for this coin" }; }
    this.db.prepare("UPDATE orders SET state='submitted', sig=?, sub_t=? WHERE id=?").run(r.sig, this.clock(), id);
    await this.resolve(id); const f = this.db.prepare("SELECT * FROM orders WHERE id=?").get(id); return { ok: f.state === "confirmed", id, state: f.state, why: f.why }; }
  /** the real executor's answer in the controller's terms (raw units → tokens / SOL) */
  _norm(o, s) { if (s.state !== "confirmed" || s.out_raw == null) return s; return o.side === "buy" ? { ...s, tok_out: Number(s.out_raw) } : { ...s, tok_sold: s.in_raw != null ? Number(s.in_raw) : o.tok_in, sol_out: Number(s.out_raw) / 1e9 }; }
  _settle(id, s) { const o = this.db.prepare("SELECT * FROM orders WHERE id=?").get(id); s = this._norm(o, s);
    if (s.state === "confirmed") return this._apply(o, s);
    if (s.state === "failed") return this.db.prepare("UPDATE orders SET state='failed', done_t=?, fee_sol=?, why=? WHERE id=?").run(this.clock(), s.fee_sol || 0, s.why || "failed", id);
    if (o.state !== "unknown" && this.clock() - (o.sub_t ?? o.t) > this.L.order_timeout_s) this.db.prepare("UPDATE orders SET state='unknown' WHERE id=?").run(id); }
  /** resolve one open order from the executor's status. An order with no signature can only be resolved by its id (mock) or expiry. */
  async resolve(id) { const o = this.db.prepare("SELECT * FROM orders WHERE id=?").get(id); if (!o || !["planned", "submitted", "unknown"].includes(o.state)) return o?.state;
    let s; try { s = this._norm(o, await this.ex.status(o.sig, o.id, o.payload)); } catch { s = { state: "unknown" }; }
    if (s.state === "confirmed") { this._apply(o, s); return "confirmed"; }
    if (s.state === "failed") { this.db.prepare("UPDATE orders SET state='failed', done_t=?, fee_sol=?, why=? WHERE id=?").run(this.clock(), s.fee_sol || 0, s.why || "failed", id); return "failed"; }
    if (this.clock() - o.t > this.L.expire_s && s.final) { this.db.prepare("UPDATE orders SET state='expired', done_t=? WHERE id=?").run(this.clock(), id); return "expired"; } // expired only when the executor says it can no longer land
    if (o.state !== "unknown" && this.clock() - (o.sub_t ?? o.t) > this.L.order_timeout_s) this.db.prepare("UPDATE orders SET state='unknown' WHERE id=?").run(id);
    return this.db.prepare("SELECT state FROM orders WHERE id=?").get(id).state; }
  _apply(o, s) { const t = this.clock(), tx = this.db.transaction(() => {
      this.db.prepare("UPDATE orders SET state='confirmed', done_t=?, sol_out=?, tok_out=?, fee_sol=? WHERE id=?").run(t, s.sol_out ?? null, s.tok_out ?? null, s.fee_sol || 0, o.id);
      const inv = this.inventory(o.mint);
      if (o.side === "buy") this.db.prepare("INSERT OR REPLACE INTO inv VALUES (?,?,?,?,?,?)").run(o.mint, (inv?.tok || 0) + s.tok_out, (inv?.cost || 0) + o.sol_in + (s.fee_sol || 0), o.book, inv?.t ?? t, (inv?.prin || 0) + o.sol_in);
      else { const sold = Math.min(s.tok_sold ?? o.tok_in, inv?.tok || 0), left = (inv?.tok || 0) - sold; const k = inv && inv.tok > 0 ? left / inv.tok : 0; this.db.prepare("UPDATE inv SET tok=?, cost=?, prin=? WHERE mint=?").run(left > 1e-9 ? left : 0, (inv?.cost || 0) * k, (inv?.prin || 0) * k, o.mint); } });
    tx(); }
  /** after a start: every unresolved order is asked about; new buys only when none is left unresolved */
  async reconcile() { for (const o of this.unresolved()) { if (this.ex.prepare && o.state === "planned" && !o.payload) { this.db.prepare("UPDATE orders SET state='failed', done_t=?, fee_sol=0, why=? WHERE id=?").run(this.clock(), "never sent (stopped before signing)", o.id); continue; } /* a two-step order with no signed transaction in the journal was never sent */ await this.resolve(o.id); } const left = this.unresolved(); this.ready = left.length === 0; return { ready: this.ready, unresolved: left.map((o) => o.id) }; }
  close() { this.db.close(); }
}

/** A pretend executor for tests: no key, no network. Faults are scripted per order id or by the next call. */
export class MockExecutor {
  constructor({ tokPerSol = 1e6, feeSol = 0.00001 } = {}) { this.tokPerSol = tokPerSol; this.feeSol = feeSol; this.sent = []; this.plan = new Map(); this.landed = new Map(); this.n = 0; }
  /** script the next submit: "ok" | "throw" (lands anyway later if land=true) | "fail" | "unknown" (status unknown until settle) */
  next(kind, o = {}) { this.queue = this.queue || []; this.queue.push({ kind, ...o }); }
  async submit(order) { const p = (this.queue || []).shift() || { kind: "ok" }; const sig = "mock" + ++this.n; this.sent.push({ ...order, sig, kind: p.kind });
    this.plan.set(order.id, { ...p, sig, order });
    if (p.kind === "throw") throw new Error("timeout (mock)");
    return { sig }; }
  settle(id, state) { const p = this.plan.get(id); if (p) p.settled = state; }
  async status(sig, id) { const p = this.plan.get(id); if (!p) return { state: "unknown", final: false };
    const k = p.settled || (p.kind === "throw" ? (p.land ? "ok" : "unknown") : p.kind);
    if (k === "fail") return { state: "failed", fee_sol: this.feeSol, why: "mock failure" };
    if (k === "unknown") return { state: "unknown", final: !!p.final };
    if (k === "dropped") return { state: "unknown", final: true };
    const o = p.order; return o.side === "buy" ? { state: "confirmed", tok_out: o.sol_in * this.tokPerSol * (p.slip ?? 1), fee_sol: this.feeSol } : { state: "confirmed", tok_sold: o.tok_in, sol_out: (o.tok_in / this.tokPerSol) * (p.px ?? 1), fee_sol: this.feeSol }; }
}
