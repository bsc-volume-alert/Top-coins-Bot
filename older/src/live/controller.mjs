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
  books: ["HIT50-NOW"], modes: ["sleep"], order_timeout_s: 30, expire_s: 90,
  reserve_sol: 0.03 /* never buy if the wallet would hold less than this after the buy: fees, deposits and exits are paid from it (ChatGPT review 30 Nov: a total-spending cap) */ };
const BUY_PAD = 0.0075 /* the most a buy may cost above its stake, as the SIGNER allows it (ChatGPT check of 5ec2826, finding 2): priority fee cap 0.003 + other small transfers cap 0.002 + token-account deposit ~0.00204 + base fees ~0.00001 = 0.00705, rounded up */, EXIT_PAD = 0.004 /* a sale's fees */, FEE_CAP = 0.003 /* a failed trade's fee before the chain receipt is read */, DAY = 86400, dayOf = (t) => Math.floor(t / DAY);

export class LiveController {
  constructor({ path = ":memory:", executor, limits = {}, clock = () => Date.now() / 1000, log = () => {} } = {}) {
    if (!executor) throw new Error("an executor is required (MockExecutor in this branch)");
    this.ex = executor; this.L = { ...LIMITS, ...limits }; this.clock = clock; this.log = log;
    const db = (this.db = new Database(path)); db.pragma("journal_mode = WAL");
    db.exec(`CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY, mint TEXT, side TEXT, by TEXT, book TEXT, sol_in REAL, tok_in REAL,
               state TEXT, sig TEXT, t REAL, sub_t REAL, done_t REAL, sol_out REAL, tok_out REAL, fee_sol REAL, why TEXT, payload TEXT); /* payload: the SIGNED transaction + request id (no key) — kept so its outcome can be asked again after a restart */
             CREATE TABLE IF NOT EXISTS inv (mint TEXT PRIMARY KEY, tok REAL, cost REAL, book TEXT, t REAL, prin REAL); /* cost = SOL paid incl. fees; prin = the stake still at risk (the limits count this) */
             CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);`);
    for (const c of ["signal TEXT", "basis REAL", "sol_spent REAL", "chain INTEGER", "fee_paid REAL", "dec INTEGER", "slot INTEGER", "fee_pending INTEGER", "acked INTEGER"]) try { db.exec("ALTER TABLE orders ADD COLUMN " + c); } catch {} // signal: the paper buy that asked (one real buy per signal, ever); basis: the cost of the tokens a sale sold (for the day's result)
    db.exec("CREATE UNIQUE INDEX IF NOT EXISTS orders_signal ON orders(signal) WHERE signal IS NOT NULL");
    this.ready = false; // set by reconcile(): no new buy before it
  }
  _meta(k, v) { if (v === undefined) { const r = this.db.prepare("SELECT v FROM meta WHERE k=?").get(k); return r ? JSON.parse(r.v) : null; } this.db.prepare("INSERT OR REPLACE INTO meta VALUES (?,?)").run(k, JSON.stringify(v)); }
  get paused() { return !!this._meta("paused"); }
  /** STANDBY (owner 30 Nov 23:33 UK): with `standby: true` nothing is bought until he presses Start on the page (kept over restarts); sales always work */
  get standby() { return this.L.standby === true && !this._meta("started"); }
  start(on = true, why = "page") { this._meta("started", on ? { t: this.clock(), why } : null); }
  pauseBuys(on = true, why = "by hand") { this._meta("paused", on ? { t: this.clock(), why } : null); }
  inventory(mint) { return this.db.prepare("SELECT * FROM inv WHERE mint=?").get(mint) || null; }
  positions() { return this.db.prepare("SELECT * FROM inv WHERE tok > 0").all(); }
  open(mint) { return this.db.prepare("SELECT * FROM orders WHERE mint=? AND state IN ('planned','submitted','unknown')").get(mint) || null; }
  unresolved() { return this.db.prepare("SELECT * FROM orders WHERE state IN ('planned','submitted','unknown') ORDER BY id").all(); }
  orders(mint) { return this.db.prepare("SELECT * FROM orders WHERE mint=? ORDER BY id").all(mint); }
  /** today's loss (ChatGPT review 30 Nov): realised results of today's sales against what those tokens COST (so a buy from yesterday is
   *  never today's profit), every fee paid today — failed transactions included — and the open positions' unrealised losses at a
   *  conservative value (a position whose value is unknown counts as worth nothing). Gains of open positions are not counted. */
  dayLoss(valueOf = () => null) { const d = dayOf(this.clock()); let pnl = 0;
    for (const o of this.db.prepare("SELECT * FROM orders WHERE state IN ('confirmed','failed')").all()) { if (dayOf(o.done_t) !== d) continue;
      if (o.state === "failed") pnl -= o.fee_sol || 0; else if (o.side === "sell") pnl += (o.sol_out || 0) - (o.basis || 0) - (o.fee_sol || 0); /* a buy's fee is inside its cost (basis) */ }
    for (const p of this.positions()) { const v = valueOf(p.mint); pnl += Math.min(0, (v == null ? 0 : v) - p.cost); }
    return -pnl; }
  _committed() { let n = 0, sol = 0; for (const p of this.positions()) { n++; sol += p.prin ?? p.cost; } for (const o of this.unresolved()) if (o.side === "buy") { n++; sol += o.sol_in; } return { n, sol }; }

  /** a buy signal from the paper engine. Every refusal is returned with its reason (recorded by the caller on paper). */
  async buy({ mint, book, mode, research = false, valueOf, signal = null, walletSol, min_tok = null, add = null, stake: stakeOv = null }) { // stake: a SMALLER stake than the limit for one book (FLIP live 0.01 SOL, 6 Dec 2026) // add: ADD TO A HELD COIN (owner 5 Dec 18:49 UK) — the SOL to add (0.1 / 0.2), his double tap
    const L = this.L, why = (w) => ({ ok: false, why: w }); let stake = add ?? (stakeOv > 0 && stakeOv <= L.stake_sol ? stakeOv : L.stake_sol);
    if (L.flip_only && (add != null || !String(book).startsWith("FLIP:"))) return why("live pilot: only the FLIP book may buy (old buy / add / re-buy paths are off)"); // enforced HERE, at the one place every buy passes (ChatGPT 7 Dec: a legacy 0.2 SOL add was still accepted)
    if (add != null) { if (![0.1, 0.2].includes(add)) return why("add 0.1 or 0.2 SOL"); if (!((this.inventory(mint)?.tok || 0) > 0)) return why("add: the coin is not held");
      // ONE ADD AT A TIME (owner: "you can't buy again for another 30 seconds… wait 10 seconds after buy is confirmed"): the last add must be finished
      // (confirmed, failed or expired) at least 10 s ago, and at least 30 s must have passed since it was asked
      const la = this.db.prepare("SELECT state, t, done_t FROM orders WHERE mint=? AND side='buy' AND by='add' ORDER BY id DESC LIMIT 1").get(mint), now = this.clock();
      if (la) { if (["planned", "submitted", "unknown"].includes(la.state)) return why("the last add is still waiting for the chain");
        const wait = Math.max(la.t + 30 - now, (la.done_t ?? la.t) + 10 - now); if (wait > 0) return why(`wait ${Math.ceil(wait)} s before adding again`); } }
    if (research) return why("research buy: never the wallet");
    if (!this.ready) return why("not reconciled since start");
    if (this.standby) return why("live trading not started (press Start on the page)");
    if (this._meta("paused")?.why === "daily loss limit" && !(L.daily_loss_sol != null && this.dayLoss(valueOf) >= L.daily_loss_sol)) this.pauseBuys(false); // the limit was removed or raised: its pause lifts itself
    if (this.paused) return why("new buys paused");
    if (this._meta("flat")) return why("selling everything: no new buys");
    if (signal != null && this.db.prepare("SELECT id FROM orders WHERE signal=?").get(String(signal))) return why("this signal was already used (one real buy per signal)");
    if (!L.modes.includes(mode)) return why(`mode ${mode}: live buying only in ${L.modes.join("/")}`);
    if (!L.books.includes("*") && !L.books.includes(book)) return why(`${book} is not a live book`); /* "*": every paper wallet buy (owner 1 Dec 08:26 UK) */
    if (this.open(mint)) return why("an order for this coin is still open");
    if (add == null && (this.inventory(mint)?.tok || 0) > 0) return why("already held (one position per coin)");
    const c = this._committed(); if (c.n >= L.max_positions) return why(`${c.n} positions/pending: limit ${L.max_positions}`);
    if (c.sol + stake > L.max_open_sol + 1e-9) return why(`open ${c.sol.toFixed(3)} SOL + ${stake}: limit ${L.max_open_sol}`);
    if (walletSol !== undefined) { if (walletSol == null) return why("wallet balance not read yet (or older than 5 minutes)"); const pend = this.unresolved().filter((o) => o.side === "buy").reduce((a, o) => a + o.sol_in + BUY_PAD, 0), held = this.positions().length; walletSol = walletSol - pend - EXIT_PAD * held; /* ChatGPT check of 56ed5f1, finding 2: EVERY buy still in flight is reserved at its stake + the most its fees and token account can cost; each coin held keeps its sale's fees */ if (walletSol - stake - BUY_PAD < L.reserve_sol) { // SPEND TO THE END (owner 6 Dec 03:05 UK: "just spend until we have nothing left"): the last buy is smaller — whatever is left after
        // its own fee allowance — as long as it is at least min_last_sol; below that the wallet really is empty
        const last = Math.floor((walletSol - BUY_PAD - L.reserve_sol) * 1e4) / 1e4; if (add == null && L.spend_to_end && last >= (L.min_last_sol ?? 0.01)) stake = last;
        else return why(`wallet ${walletSol.toFixed(4)} SOL: a buy would leave less than the ${L.reserve_sol} SOL reserve`); } }
    if (L.daily_loss_sol != null && this.dayLoss(valueOf) >= L.daily_loss_sol) { this.pauseBuys(true, "daily loss limit"); return why("daily loss limit reached: new buys paused"); }
    return this._send({ mint, side: "buy", by: add != null ? "add" : "rule", book, sol_in: stake, tok_in: null, signal: signal == null ? null : String(signal), min_tok });
  }
  /** a sale — by the rule or by hand, the same path: one order per coin, the quantity from the CONFIRMED inventory */
  async sell({ mint, frac = 1, by = "rule", claim = null }) {
    const inv = this.inventory(mint); if (!inv || !(inv.tok > 0)) return { ok: false, why: "nothing held" };
    const o = this.open(mint); if (o) return { ok: false, why: `order ${o.id} (${o.side}, ${o.state}) still open for this coin` };
    if (!(frac > 0 && frac <= 1)) return { ok: false, why: "fraction 0–1" };
    return this._send({ mint, side: "sell", by, book: inv.book, sol_in: null, tok_in: frac >= 1 ? inv.tok : Math.floor(inv.tok * frac), claim }); // whole raw units (ChatGPT review: no fractional token amounts)
  }
  /** may a sale of this coin be tried now? After n failed sales in a row (read from the journal, so failures found later count too):
   *  wait 5 s, 10 s, 20 s … up to 2 minutes after the last one (ChatGPT re-check 1 Dec 2026) */
  retryDue(mint) { let n = 0, last = null; for (const o of this.db.prepare("SELECT state, done_t FROM orders WHERE mint=? AND side='sell' ORDER BY id DESC LIMIT 12").all(mint)) { if (o.state !== "failed" && o.state !== "expired") break; n++; last ??= o.done_t; } /* an expired sale counts as a failed one (ChatGPT check of 47769df) */
    return !n || this.clock() >= last + Math.min(120, 5 * 2 ** (n - 1)); }
  /** SELL EVERYTHING (ChatGPT review 30 Nov: must finish): a durable instruction to become flat — new buys stop; every position without an
   *  open order is sold now, and step() keeps selling (late fills, the rest after a pending part-sale) until nothing is held and nothing
   *  is open; then the instruction clears (buys stay paused until he resumes them). */
  async liquidateAll() { this._meta("flat", { t: this.clock() }); this.pauseBuys(true, "sell everything"); return this.flatten(); }
  async flatten() { const out = []; for (const p of this.positions()) if (!this.open(p.mint) && this.retryDue(p.mint)) out.push([p.mint, await this.sell({ mint: p.mint, frac: 1, by: "liquidate" })]); if (!this.positions().length && !this.unresolved().length) this._meta("flat", null); return out; }
  /** the regular step (the live wiring calls it every second): resolve open orders, then finish a sell-everything instruction */
  async step() { this.db.prepare("UPDATE orders SET state='failed', done_t=?, fee_sol=0, why='not sent: never got past planning (no signature) in 2 minutes' WHERE state='planned' AND sig IS NULL AND payload IS NULL AND t < ?").run(this.clock(), this.clock() - 120); /* a planned order with nothing signed was never sent: it must not block the coin for ever (4 Dec 10:48 UK) */
    for (const o of this.unresolved()) await this.resolve(o.id); if (!this.ready && !this.unresolved().length) this.ready = true; /* ChatGPT P0-05: ready again once nothing is left unresolved */ if (this._meta("flat")) await this.flatten(); }
  async _send(o) { const t = this.clock();
    // JOURNAL FIRST — and a hand sale's request is CLAIMED by this order in the same transaction, before anything is signed or sent
    // (ChatGPT check of 47769df, finding 2: the request stayed "waiting" while its sale was in flight, so a second sale could be sent for it)
    let id; try { id = this.db.transaction(() => { const n = this.db.prepare("INSERT INTO orders (mint, side, by, book, sol_in, tok_in, state, t, signal) VALUES (?,?,?,?,?,?, 'planned', ?, ?)").run(o.mint, o.side, o.by, o.book, o.sol_in, o.tok_in, t, o.signal ?? null).lastInsertRowid;
      if (o.claim && !o.claim(n)) throw new Error("CLAIM"); return n; })(); } catch (x) { if (x.message === "CLAIM") return { ok: false, why: "this request is already being handled" }; throw x; }
    if (this.ex.prepare) { // the real executor: prepare (quote + sign) → journal the signed transaction → send
      let p; try { let tm = null; p = await Promise.race([this.ex.prepare({ id, ...o }), new Promise((_, no) => { tm = setTimeout(() => no(new Error("no quote/signature within 25 s")), 25_000); tm.unref?.(); })]).finally(() => clearTimeout(tm)); } /* PREPARE TIMEOUT (4 Dec 10:48 UK: PASTE-BUY order 681 sat "planned" 6 min — its quote never came back — and blocked every buy of MUSK). Nothing is sent before prepare returns, so a timeout is a clean failure; a late answer is dropped. */ catch (x) { this.db.prepare("UPDATE orders SET state='failed', done_t=?, fee_sol=0, why=? WHERE id=? AND state='planned'").run(this.clock(), "not sent: " + String(x.message || x).slice(0, 300), id); return { ok: false, id, state: "failed", why: String(x.message || x) }; } // nothing was sent: a refusal before sending is a clean failure
      this.db.prepare("UPDATE orders SET state='submitted', sig=?, payload=?, sub_t=? WHERE id=? AND state='planned'").run(p.sig, p.payload, this.clock(), id);
      let s; try { s = await this.ex.send(p.payload); } catch (x) { this.db.prepare("UPDATE orders SET state='unknown', why=? WHERE id=? AND state IN ('planned','submitted')").run(String(x.message || x).slice(0, 120), id); return { ok: false, id, state: "unknown", why: "outcome unknown — will be resolved before anything else is sent for this coin" }; }
      this._settle(id, s); const f = this.db.prepare("SELECT * FROM orders WHERE id=?").get(id); return { ok: f.state === "confirmed", id, state: f.state, why: f.why }; }
    let r; try { r = await this.ex.submit({ id, ...o }); }
    catch (x) { // a throw or timeout is NOT proof of failure: the transaction may still land
      this.db.prepare("UPDATE orders SET state='unknown', sub_t=?, why=? WHERE id=? AND state IN ('planned','submitted')").run(this.clock(), String(x.message || x).slice(0, 120), id);
      return { ok: false, id, state: "unknown", why: "outcome unknown — will be resolved before anything else is sent for this coin" }; }
    this.db.prepare("UPDATE orders SET state='submitted', sig=?, sub_t=? WHERE id=? AND state='planned'").run(r.sig, this.clock(), id);
    await this.resolve(id); const f = this.db.prepare("SELECT * FROM orders WHERE id=?").get(id); return { ok: f.state === "confirmed", id, state: f.state, why: f.why }; }
  /** the real executor's answer in the controller's terms (raw units → tokens / SOL) */
  /** the executor's answer in the controller's terms. When the chain was read (s.chain): a buy's tokens are the tokens that arrived and its
   *  cost is the SOL that left the wallet (fees and the token-account deposit included); a sale's SOL is what came in (its fee already
   *  taken off, a returned deposit included) — so no fee is counted twice (ChatGPT final review 1 Dec, P0-11/12). */
  _norm(o, s) { if (s.state !== "confirmed") return s;
    if (s.chain) { // the chain's receipt must show the trade it was meant to be (ChatGPT re-check): a buy brings tokens in; a sale takes tokens out
      if (o.side === "buy" && !(s.tok_delta > 0)) return { state: "failed", final: true, sig: s.sig, fee_sol: Math.max(0, -s.sol_delta), why: "the chain receipt shows no tokens received — the SOL that left is counted as lost" };
      if (o.side === "sell" && !(s.tok_delta < 0)) return { state: "unknown", sig: s.sig, why: "the chain receipt shows no tokens leaving" };
      return o.side === "buy" ? { ...s, tok_out: Math.round(s.tok_delta), sol_spent: -s.sol_delta, fee_sol: 0, fee_paid: s.fee_sol } : { ...s, tok_sold: Math.round(-s.tok_delta), sol_out: s.sol_delta /* net of its fee; may be negative */, fee_sol: 0, fee_paid: s.fee_sol }; }
    if (s.out_raw == null) return s; return o.side === "buy" ? { ...s, tok_out: Number(s.out_raw) } : { ...s, tok_sold: s.in_raw != null ? Number(s.in_raw) : o.tok_in, sol_out: Number(s.out_raw) / 1e9 }; }
  _settle(id, s) { const o = this.db.prepare("SELECT * FROM orders WHERE id=?").get(id); if (s.sig) this.db.prepare("UPDATE orders SET sig=COALESCE(sig, ?) WHERE id=?").run(s.sig, id); /* ChatGPT re-check: a signature that comes with an unknown answer is kept */ s = this._norm(o, s);
    if (s.state === "confirmed") return this._apply(o, s);
    if (s.state === "failed") return this.db.prepare("UPDATE orders SET state='failed', done_t=?, fee_sol=?, fee_pending=?, why=?, sig=COALESCE(?, sig), slot=? WHERE id=? AND state IN ('planned','submitted','unknown')").run(this.clock(), s.fee_sol ?? (s.sig || o.sig ? FEE_CAP : 0), s.fee_sol == null && (s.sig || o.sig) ? 1 : 0, s.why || "failed", s.sig ?? null, s.slot ?? null, id) /* ChatGPT check of 56ed5f1, finding 4: a fee not read yet is counted at its cap and read later (backfillFees), never a silent 0 */;
    if (o.state !== "unknown" && this.clock() - (o.sub_t ?? o.t) > this.L.order_timeout_s) this.db.prepare("UPDATE orders SET state='unknown' WHERE id=? AND state='submitted'").run(id); }
  /** resolve one open order from the executor's status. An order with no signature can only be resolved by its id (mock) or expiry. */
  async resolve(id) { const o = this.db.prepare("SELECT * FROM orders WHERE id=?").get(id); if (!o || !["planned", "submitted", "unknown"].includes(o.state)) return o?.state;
    let s; try { s = await this.ex.status(o.sig, o.id, o.payload); if (s?.sig) this.db.prepare("UPDATE orders SET sig=COALESCE(sig, ?) WHERE id=?").run(s.sig, o.id); s = this._norm(o, s); } catch { s = { state: "unknown" }; }
    if (s.state === "confirmed") { this._apply(o, s); return "confirmed"; }
    if (s.state === "failed") { this.db.prepare("UPDATE orders SET state='failed', done_t=?, fee_sol=?, fee_pending=?, why=?, sig=COALESCE(?, sig), slot=? WHERE id=? AND state IN ('planned','submitted','unknown')").run(this.clock(), s.fee_sol ?? (s.sig || o.sig ? FEE_CAP : 0), s.fee_sol == null && (s.sig || o.sig) ? 1 : 0, s.why || "failed", s.sig ?? null, s.slot ?? null, id) /* ChatGPT check of 56ed5f1, finding 4: a fee not read yet is counted at its cap and read later (backfillFees), never a silent 0 */; return "failed"; }
    if (s.final) /* the executor says it can never land (its blockhash expired and the chain has nothing): that, not the clock, decides */ { this.db.prepare("UPDATE orders SET state='expired', done_t=? WHERE id=? AND state IN ('planned','submitted','unknown')").run(this.clock(), id); return "expired"; } // expired only when the executor says it can no longer land
    if (o.state !== "unknown" && this.clock() - (o.sub_t ?? o.t) > this.L.order_timeout_s) this.db.prepare("UPDATE orders SET state='unknown' WHERE id=? AND state='submitted'").run(id);
    return this.db.prepare("SELECT state FROM orders WHERE id=?").get(id).state; }
  /** apply a confirmation ONCE (ChatGPT review 30 Nov: two resolve() calls could both apply it): the order moves from open to confirmed
   *  only if it is still open, in the same transaction as the inventory change; a second call changes nothing. Raw units are whole numbers. */
  _apply(o, s) { const t = this.clock(); let done = false; this.db.transaction(() => {
      const inv = this.inventory(o.mint);
      const sold = o.side === "sell" ? Math.min(Math.floor(s.tok_sold ?? o.tok_in), inv?.tok || 0) : 0, basis = o.side === "sell" && inv && inv.tok > 0 ? inv.cost * (sold / inv.tok) : null;
      const ch = this.db.prepare("UPDATE orders SET state='confirmed', done_t=?, sol_out=?, tok_out=?, fee_sol=?, basis=?, sig=COALESCE(?, sig), sol_spent=?, chain=?, fee_paid=?, dec=?, slot=? WHERE id=? AND state IN ('planned','submitted','unknown')").run(t, s.sol_out ?? null, s.tok_out != null ? Math.floor(s.tok_out) : null, s.fee_sol || 0, basis, s.sig ?? null, s.sol_spent ?? null, s.chain ? 1 : 0, s.fee_paid ?? null, s.dec ?? null, s.slot ?? null, o.id); // sig: the REAL transaction id (Jupiter's / the chain's), ChatGPT P0-08
      if (!ch.changes) return; done = true;
      if (o.side === "buy") this.db.prepare("INSERT OR REPLACE INTO inv VALUES (?,?,?,?,?,?)").run(o.mint, (inv?.tok || 0) + Math.floor(s.tok_out), (inv?.cost || 0) + (s.sol_spent ?? o.sol_in + (s.fee_sol || 0)), o.book, inv?.t ?? t, (inv?.prin || 0) + o.sol_in); // cost: what really left the wallet when the chain was read
      else { const left = (inv?.tok || 0) - sold, k = inv && inv.tok > 0 ? left / inv.tok : 0; this.db.prepare("UPDATE inv SET tok=?, cost=?, prin=? WHERE mint=?").run(left > 0 ? left : 0, (inv?.cost || 0) * k, (inv?.prin || 0) * k, o.mint); } })();
      // AN ADD TO A HELD COIN (owner 5 Dec 18:49 UK), in the SAME transaction as the inventory change, so no price check ever sees the extra tokens
      // against the old buy: the coin's stop record becomes ONE blended buy — tokens and SOL added, the buy price the average paid, and the
      // peak restarted at the price of this add (so the trail and "half at 2×" count from the blended buy, not the first one)
      if (o.side === "buy" && o.by === "add") { try { const c = this.db.prepare("SELECT * FROM cstop WHERE mint=?").get(o.mint), tokAdd = Math.floor(s.tok_out), S = s.sol_spent ?? o.sol_in + (s.fee_sol || 0);
        if (c && c.tok0 > 0 && c.sol0 > 0 && c.p_buy > 0 && tokAdd > 0 && S > 0) { const k = c.sol0 / (c.tok0 * c.p_buy), tok = c.tok0 + tokAdd, sol = c.sol0 + S, pb = sol / (k * tok), pAdd = S / (k * tokAdd);
          this.db.prepare("UPDATE cstop SET tok0=?, sol0=?, p_buy=?, peak=? WHERE mint=?").run(tok, sol, pb, pAdd / pb, o.mint); } } catch {} }
    return done; }
  /** after a start: every unresolved order is asked about; new buys only when none is left unresolved */
  async reconcile() { for (const o of this.unresolved()) { if (this.ex.prepare && o.state === "planned" && !o.payload) { this.db.prepare("UPDATE orders SET state='failed', done_t=?, fee_sol=0, why=? WHERE id=? AND state='planned'").run(this.clock(), "never sent (stopped before signing)", o.id); continue; } /* a two-step order with no signed transaction in the journal was never sent */ await this.resolve(o.id); } const left = this.unresolved(); this.ready = left.length === 0; return { ready: this.ready, unresolved: left.map((o) => o.id) }; }
  /** failed trades whose fee was not on the chain yet: read their receipts again (the live wiring asks every 30 s) */
  async backfillFees() { if (!this.ex.receipt) return 0; let n = 0; for (const o of this.db.prepare("SELECT * FROM orders WHERE fee_pending=1 AND sig IS NOT NULL ORDER BY id LIMIT 5").all()) { const c = await this.ex.receipt(o.sig, o.mint).catch(() => null); if (!c) { if (this.clock() - (o.done_t || 0) > 1800) this.db.prepare("UPDATE orders SET fee_pending=2 WHERE id=? AND fee_pending=1").run(o.id); /* no receipt after 30 minutes: it most likely never landed; kept at the cap (the cautious side), no longer asked */ continue; }
      this.db.prepare("UPDATE orders SET fee_sol=?, fee_pending=0, slot=COALESCE(slot, ?) WHERE id=? AND fee_pending=1").run(c.fee_sol || 0, c.slot ?? null, o.id); n++; } return n; }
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
