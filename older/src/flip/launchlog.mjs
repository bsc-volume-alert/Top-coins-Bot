// LAUNCH LOG (owner 8 Dec 2026 ~00:10 UK, "Option 1 — logging only"): every launch and every migration announcement PumpPortal sends,
// saved BEFORE FLIP's 1-SOL creator-buy filter, to an append-only research file. RECORDING ONLY — no trading rule, subscription or book
// reads it. It gives the research a complete sampling frame (all launches, all migration CANDIDATES); it does NOT record the early trades,
// buyers or Twitter of coins FLIP does not watch.
//   * a migration announcement is a CANDIDATE only — completion / official migration must still be verified on chain
//   * fields PumpPortal did not send are written as null (unknown), never as 0
//   * writes are buffered (flushed every flushMs or at maxBuf lines); received / saved / dropped / write-error counts are kept in .st
//   * marker rows: start, connect, disconnect (from flip.mjs) — so gaps in the feed are visible in the file
export const LAUNCHLOG_V = 1;
const num = (x) => (x === undefined || x === null || x === "" || !Number.isFinite(Number(x)) ? null : Number(x));
const str = (x) => (typeof x === "string" && x.length ? x.slice(0, 300) : null);

export class LaunchLog {
  constructor({ append = null, now = () => Date.now(), flushMs = 2000, maxBuf = 500, maxPending = 20000, timers = true } = {}) {
    Object.assign(this, { append, now, flushMs, maxBuf, maxPending }); this.buf = [];
    this.st = { v: LAUNCHLOG_V, since: now(), launches_rx: 0, migrations_rx: 0, markers: 0, saved: 0, dropped: 0, write_errors: 0, last_error: null, last_flush: null };
    if (timers) setInterval(() => this.flush(), flushMs).unref?.();
    this.marker("start");
  }
  push(o) { if (this.buf.length >= this.maxPending) { this.st.dropped++; return; } this.buf.push(JSON.stringify(o)); if (this.buf.length >= this.maxBuf) this.flush(); }
  /** PumpPortal "create" message, as received */
  launch(m) { this.st.launches_rx++; const t = this.now();
    this.push({ k: "launch", v: LAUNCHLOG_V, rx: t, mint: str(m.mint), creator: str(m.traderPublicKey), sig: str(m.signature), slot: num(m.slot),
      dev_sol: num(m.solAmount), dev_sol_units: "SOL as reported by PumpPortal (solAmount; gross/net not stated by the feed)", dev_tok: num(m.initialBuy),
      curve: str(m.bondingCurveKey), vS: num(m.vSolInBondingCurve), vT: num(m.vTokensInBondingCurve), mc_sol: num(m.marketCapSol),
      pool: str(m.pool), uri: str(m.uri), sym: str(m.symbol), name: str(m.name) }); }
  /** PumpPortal migration message, as received — a CANDIDATE */
  migration(m) { this.st.migrations_rx++;
    this.push({ k: "migration_candidate", v: LAUNCHLOG_V, rx: this.now(), mint: str(m.mint), pool: str(m.pool), sig: str(m.signature), slot: num(m.slot), tx_type: str(m.txType) }); }
  marker(what, detail = null) { this.st.markers++; this.push({ k: "marker", v: LAUNCHLOG_V, rx: this.now(), what, detail: detail == null ? null : String(detail).slice(0, 120), rx_so_far: { launches: this.st.launches_rx, migrations: this.st.migrations_rx }, saved_so_far: this.st.saved, dropped_so_far: this.st.dropped, write_errors_so_far: this.st.write_errors }); }
  flush() { if (!this.buf.length || !this.append) return; const lines = this.buf; this.buf = [];
    try { this.append(lines.join("\n") + "\n"); this.st.saved += lines.length; this.st.last_flush = this.now(); }
    catch (e) { this.st.write_errors++; this.st.last_error = String(e?.message || e).slice(0, 120); if (this.buf.length + lines.length <= this.maxPending) this.buf = lines.concat(this.buf); else this.st.dropped += lines.length; } }
}
