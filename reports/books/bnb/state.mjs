// Token state (Flap first). Durable in SQLite (node:sqlite) so restarts keep each coin's quote token, tax, route and graduation.
import { DatabaseSync } from "node:sqlite"; import { mkdirSync } from "node:fs"; import { DATA } from "./config.mjs"; import { quoteInfo, px } from "./prices.mjs";
mkdirSync(DATA, { recursive: true });
export const db = new DatabaseSync(DATA + "/bnb.db");
db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=10000;
CREATE TABLE IF NOT EXISTS tokens(token TEXT PRIMARY KEY, created_ts INTEGER, created_n INTEGER, creator TEXT, name TEXT, symbol TEXT, quote TEXT, quote_known INTEGER DEFAULT 0,
  tax_bps INTEGER, dexpref TEXT, migrator TEXT, version TEXT, graduated INTEGER DEFAULT 0, grad_n INTEGER, pool TEXT, cl_pool_id TEXT, first_seen INTEGER, source TEXT);
CREATE TABLE IF NOT EXISTS pools(pool TEXT PRIMARY KEY, token TEXT, kind TEXT, quote TEXT, token_is0 INTEGER, verified INTEGER DEFAULT 0, created_n INTEGER);
CREATE TABLE IF NOT EXISTS trades(n INTEGER, li INTEGER, tx TEXT, ts_ms INTEGER, token TEXT, venue TEXT, side TEXT, trader TEXT, tok REAL, quote_amt REAL, usd REAL, price_usd REAL, live INTEGER, PRIMARY KEY(n, li));
CREATE INDEX IF NOT EXISTS trades_tok ON trades(token, ts_ms);`);
const up = db.prepare(`INSERT INTO tokens(token, first_seen, source) VALUES(?, ?, 'live') ON CONFLICT(token) DO NOTHING`);
const setCol = (col) => db.prepare(`UPDATE tokens SET ${col}=? WHERE token=?`);
const S = { created: db.prepare(`UPDATE tokens SET created_ts=?, created_n=?, creator=?, name=?, symbol=? WHERE token=?`), quote: db.prepare(`UPDATE tokens SET quote=?, quote_known=1 WHERE token=?`),
  tax: setCol("tax_bps"), dexpref: setCol("dexpref"), migrator: setCol("migrator"), version: setCol("version"), grad: db.prepare(`UPDATE tokens SET graduated=1, grad_n=?, pool=? WHERE token=?`), cl: setCol("cl_pool_id"),
  pool: db.prepare(`INSERT INTO pools(pool, token, kind, quote, created_n) VALUES(?,?,?,?,?) ON CONFLICT(pool) DO NOTHING`), get: db.prepare(`SELECT * FROM tokens WHERE token=?`),
  trade: db.prepare(`INSERT OR IGNORE INTO trades VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`), poolOf: db.prepare(`SELECT * FROM pools WHERE pool=?`) };
export const ss = { trades: 0, usd: 0, unpriced: 0, untrusted: 0, unknownQuote: 0, creates: 0, grads: 0, v2tracked: 0, perMin: [] };
const cache = new Map(); export const recent = new Map(); // token → [{ms, side, trader, usd, priceUsd, live}] last 10 min, for the books
export function tokenRow(t) { let r = cache.get(t); if (!r) { up.run(t, Date.now()); r = S.get.get(t); cache.set(t, r); if (cache.size > 50000) cache.clear(); } return r; }
const refresh = (t) => { cache.delete(t); return tokenRow(t); };
export async function apply(ev, blk) {
  const t = ev.token; if (t) tokenRow(t);
  switch (ev.k) {
    case "create": ss.creates++; S.created.run(ev.ts, ev.n, ev.creator, ev.name, ev.symbol, t); refresh(t); return;
    case "quote": S.quote.run(ev.quote, t); refresh(t); quoteInfo(ev.quote); return;
    case "tax": S.tax.run(ev.taxBps, t); refresh(t); return;
    case "dexpref": case "migrator": case "version": S[ev.k].run(ev.value, t); refresh(t); return;
    case "clpool": S.cl.run(ev.poolId, t); refresh(t); return;
    case "grad": ss.grads++; S.grad.run(ev.n, ev.pool, t); S.pool.run(ev.pool, t, "unverified", null, ev.n); refresh(t); return;
    case "buy": case "sell": { let r = tokenRow(t); ss.trades++;
      // the history scan writes quote/created data into the DB while we run: re-read a coin whose quote is still unknown (at most every 30 s)
      if (!r.quote_known && r.created_n == null && Date.now() - (r._chk || 0) > 30000) { r = refresh(t); r._chk = Date.now(); }
      // a coin created while we watch has no TokenQuoteSet if it trades against BNB; a coin we did NOT see created keeps quote "unknown" until the history scan fills it
      const quoteKnown = r.quote_known || (r.created_n != null); const q = quoteKnown ? await quoteInfo(r.quote) : null;
      if (!q) { ss.unknownQuote++; } else if (!q.trusted) ss.untrusted++;
      const qAmt = q && q.dec != null ? Number(ev.qRaw) / 10 ** q.dec : null, tok = Number(ev.tokRaw) / 1e18;
      const usd = q?.trusted && qAmt != null ? qAmt * q.usd : null, priceUsd = usd != null && tok > 0 ? usd / tok : null; if (usd == null) ss.unpriced++; else ss.usd += usd;
      S.trade.run(ev.n, ev.li, ev.tx, blk.ms ?? 0, t, "flap", ev.k, ev.trader, tok, qAmt, usd, priceUsd, blk.live ? 1 : 0);
      const a = recent.get(t) || []; a.push({ ms: blk.ms, side: ev.k, trader: ev.trader, usd, priceUsd, live: blk.live, tx: ev.tx }); while (a.length && blk.ms - a[0].ms > 600000) a.shift(); recent.set(t, a); return; }
    case "v2swap": { const p = S.poolOf.get(ev.pool); if (!p) return; ss.v2tracked++; return; } // priced once the pool is verified (registry step)
  }
}
setInterval(() => { const cut = Date.now() - 600000; for (const [t, a] of recent) { while (a.length && a[0].ms < cut) a.shift(); if (!a.length) recent.delete(t); } }, 30000);
export function fastCoins(k = 10) { const now = Date.now(), out = [];
  for (const [t, a] of recent) { let v = 0, buyers = new Set(), last = null; for (const x of a) if (now - x.ms <= 300000) { v += x.usd || 0; if (x.side === "buy") buyers.add(x.trader); if (x.priceUsd) last = x.priceUsd; }
    if (v > 0) out.push({ token: t, sym: cache.get(t)?.symbol || null, vol5m: Math.round(v), buyers5m: buyers.size, mcUsd: last ? Math.round(last * 1e9) : null }); }
  return out.sort((a, b) => b.vol5m - a.vol5m).slice(0, k); }
