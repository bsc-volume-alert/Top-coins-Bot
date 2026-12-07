// ENRICH (owner 6 Dec 2026 22:56–22:59 UK: "the more data we have…"). RECORDED ONLY — no book uses any of it. For every watched coin, after
// its 21-second row is written (so no decision is slowed):
//   DEV: the creator wallet's history (transactions, first activity = wallet age), its first funding (SOL in, from whom) when the whole
//        history fits in one read, and its pump.fun record (coins created, how many migrated — pump.fun's own list, best effort);
//   EARLY BUYERS: the first 10 non-creator buyers — how many are FRESH wallets (fewer than 50 transactions ever, first one within 24 h
//        of the launch);
//   OUTCOME: market cap 5, 15 and 60 minutes after launch (bonding-curve account read directly; after migration Jupiter's price) and
//        the price multiple against the price at 20 s — for coins bought and not bought, so missed runners and early sales show.
// Wallet lookups are cached, so a serial launcher is read once. One request at a time (never a burst).
export class Enrich {
  constructor({ rpcUrl, fetchImpl = globalThis.fetch, prices = null, solUsd = () => null, now = () => Date.now(), write = () => {}, onOutcome = () => {}, buyerSample = 1, gapMs = 0 } = {}) {
    Object.assign(this, { rpcUrl, fetch: fetchImpl, prices, solUsd, now, write, onOutcome, buyerSample, gapMs }); this.dev = new Map(); this.wal = new Map(); this.q = []; this.busy = false; this.due = [];
    this.st = { coins: 0, rpc: 0, fail: 0, outcomes: 0, queue: 0, lastErr: null };
  }
  async rpc(method, params) { this.st.rpc++; if (this.gapMs) await new Promise((z) => setTimeout(z, this.gapMs)); /* background work: at most ~4 reads a second, behind everything else */ const r = await this.fetch(this.rpcUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }); const j = await r.json(); if (j.error) throw new Error(method + ": " + (j.error.message || "error")); return j.result; }
  push(fn) { if (this.q.length > 3000) { this.st.dropped = (this.st.dropped || 0) + 1; return; } this.q.push(fn); if (!this.busy) this.run(); }
  async run() { this.busy = true; while (this.q.length) { const f = this.q.shift(); this.st.queue = this.q.length; try { await f(); } catch (e) { this.st.fail++; this.st.lastErr = String(e.message).slice(0, 100); } } this.busy = false; }
  cap(map) { if (map.size > 20000) map.delete(map.keys().next().value); }
  async wallet(w, t0s) { let x = this.wal.get(w); if (!x) { const s = (await this.rpc("getSignaturesForAddress", [w, { limit: 50 }])) || []; x = { n: s.length, first: s.at(-1)?.blockTime ?? null }; this.wal.set(w, x); this.cap(this.wal); }
    return { n: x.n, fresh: x.n < 50 && x.first != null && t0s - x.first < 86400 }; }
  async pumpRecord(creator) { try { const ac = new AbortController(), to = setTimeout(() => ac.abort(), 5000); const r = await this.fetch(`https://frontend-api-v3.pump.fun/coins/user-created-coins/${creator}?offset=0&limit=100&includeNsfw=true`, { signal: ac.signal }); clearTimeout(to); const j = await r.json(); const a = Array.isArray(j) ? j : j?.coins; if (!Array.isArray(a)) return null;
      return { created: a.length, created_more: a.length >= 100, migrated: a.filter((c) => c.complete === true).length }; } catch { return null; } }
  async devInfo(creator) { let d = this.dev.get(creator); if (d) return d; const s = (await this.rpc("getSignaturesForAddress", [creator, { limit: 1000 }])) || []; const full = s.length >= 1000, first = s.at(-1);
    d = { tx_n: s.length, tx_more: full, first_t: first?.blockTime ?? null, fund_sol: null, fund_from: null, pump: null };
    if (!full && first) { const tx = await this.rpc("getTransaction", [first.signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 1 }]); const keys = (tx?.transaction?.message?.accountKeys || []).map((k) => (typeof k === "string" ? k : k.pubkey)), i = keys.indexOf(creator);
      if (tx?.meta && i >= 0) { const got = (tx.meta.postBalances[i] - tx.meta.preBalances[i]) / 1e9; if (got > 0) { d.fund_sol = +got.toFixed(4); d.fund_from = keys[0] !== creator ? keys[0] : null; } } }
    d.pump = await this.pumpRecord(creator); this.dev.set(creator, d); this.cap(this.dev); return d; }
  /** dev history + early buyers for one labelled coin (row is updated in place and a record is written) */
  enrich(row, buyers) { this.push(async () => { const t0s = row.t0 / 1000, d = await this.devInfo(row.creator); const B = [], doB = Math.random() < this.buyerSample; if (doB) for (const w of buyers.slice(0, 10)) B.push(await this.wallet(w, t0s)); // early-buyer wallets on a random sample of coins only (7 Dec: 10 reads a coin was most of the read load)
    row.dev = { tx_n: d.tx_n, tx_more: d.tx_more, age_h: d.first_t != null && !d.tx_more ? +((t0s - d.first_t) / 3600).toFixed(2) : null, fund_sol: d.fund_sol, fund_payer: d.fund_from, /* the fee payer of the earliest balance increase — the real sender is not resolved */ read_t: Math.round(this.now() / 1000), /* read AFTER the launch: history, not what the bot knew at entry */ created: d.pump?.created ?? null, created_more: d.pump?.created_more ?? null, migrated: d.pump?.migrated ?? null };
    row.early = doB ? { n: B.length, fresh: B.filter((b) => b.fresh).length } : null; this.st.coins++; this.write({ kind: "enrich", mint: row.mint, dev: row.dev, early: row.early }); }); }
  /** market cap 5 / 15 / 60 minutes after launch */
  track(row, curve, px20) { if (!curve) return; for (const m of [5, 15, 60]) this.due.push({ at: row.t0 + m * 60000, m, row, curve, px20 }); if (this.due.length > 20000) this.due.splice(0, this.due.length - 20000); }
  tick() { const t = this.now(), now = this.due.filter((d) => d.at <= t); if (!now.length) return; this.due = this.due.filter((d) => d.at > t); for (let i = 0; i < now.length; i += 50) { const batch = now.slice(i, i + 50); this.push(() => this.outcomes(batch)); } }
  async outcomes(batch) { const su = Number(this.solUsd()) || null; const acc = (await this.rpc("getMultipleAccounts", [batch.map((d) => d.curve), { encoding: "base64" }]))?.value || []; const later = [];
    batch.forEach((d, i) => { const raw = acc[i]?.data?.[0]; const b = raw ? Buffer.from(raw, "base64") : null; if (b && b.length >= 49 && b[48] !== 1) { const vT = Number(b.readBigUInt64LE(8)) / 1e6, vS = Number(b.readBigUInt64LE(16)) / 1e9; if (vT > 0) return this.done(d, vS / vT, su ? (vS / vT) * 1e9 * su : null, "curve"); } later.push(d); });
    if (later.length && this.prices) { let P = null; try { P = (await this.prices([...new Set(later.map((d) => d.row.mint))])).prices; } catch (e) { this.st.lastErr = "prices " + String(e.message).slice(0, 60); }
      for (const d of later) { const usd = P?.get(d.row.mint)?.px; if (usd > 0) this.done(d, su ? usd / su : null, usd * 1e9, "jupiter"); else this.done(d, null, null, "no price"); } } else for (const d of later) this.done(d, null, null, "no price"); }
  done(d, pxSol, mcUsd, src) { const o = { late_s: Math.round((this.now() - d.at) / 1000), mc: mcUsd != null ? Math.round(mcUsd) : null, x: pxSol != null && d.px20 > 0 ? +(pxSol / d.px20).toFixed(3) : null, src }; (d.row.out ||= {})["m" + d.m] = o; this.st.outcomes++; this.write({ kind: "outcome", mint: d.row.mint, min: d.m, ...o }); this.onOutcome(d.row.mint, d.m, { mc: o.mc, px: pxSol }); }
}
