// HISTORY SCAN — fills the token database for coins created before the bot started watching (we only buy coins ≥30 min old, so most candidates
// were created earlier). Reads the Flap Portal's creation-time events (created, quote token, tax, DEX preference, migrator, version, curve,
// threshold, CL pool, graduation) for the last N days from Alchemy (archive; Chainstack's free plan has none). Resumable; never overwrites what
// the live feed recorded. Runs beside the bot (separate SQLite connection, WAL).
// usage (on the droplet, in reports/books/bnb):  BNB_DIR=/root/bnb-burst node history.mjs <days> [step]
import { readFileSync, writeFileSync } from "node:fs"; import { DatabaseSync } from "node:sqlite";
import { A, T, DATA } from "./config.mjs"; import { P, call, hex, num, redact } from "./rpc.mjs"; import { decode } from "./flap.mjs";
const DAYS = Math.min(30, Number(process.argv[2]) || 7), STEP = Number(process.argv[3]) || 1500, CK = DATA + "/history.json";
const TOP = [T.flapCreate, T.flapQuote, T.flapTax, T.flapDex, T.flapCLPool, T.flapDexPref, T.flapMigrator, T.flapVersion, T.flapCurveV2, T.flapThresh];
const db = new DatabaseSync(DATA + "/bnb.db"); db.exec("PRAGMA busy_timeout=10000");
const ins = db.prepare(`INSERT INTO tokens(token, first_seen, source) VALUES(?, ?, 'history') ON CONFLICT(token) DO NOTHING`);
const U = { create: db.prepare(`UPDATE tokens SET created_ts=COALESCE(created_ts,?), created_n=COALESCE(created_n,?), creator=COALESCE(creator,?), name=COALESCE(name,?), symbol=COALESCE(symbol,?) WHERE token=?`),
  quote: db.prepare(`UPDATE tokens SET quote=COALESCE(quote,?), quote_known=1 WHERE token=?`), tax: db.prepare(`UPDATE tokens SET tax_bps=COALESCE(tax_bps,?) WHERE token=?`),
  dexpref: db.prepare(`UPDATE tokens SET dexpref=COALESCE(dexpref,?) WHERE token=?`), migrator: db.prepare(`UPDATE tokens SET migrator=COALESCE(migrator,?) WHERE token=?`), version: db.prepare(`UPDATE tokens SET version=COALESCE(version,?) WHERE token=?`),
  clpool: db.prepare(`UPDATE tokens SET cl_pool_id=COALESCE(cl_pool_id,?) WHERE token=?`), grad: db.prepare(`UPDATE tokens SET graduated=1, grad_n=COALESCE(grad_n,?), pool=COALESCE(pool,?) WHERE token=?`),
  pool: db.prepare(`INSERT INTO pools(pool, token, kind, quote, created_n) VALUES(?,?,?,?,?) ON CONFLICT(pool) DO NOTHING`) };
const head = num(await call(P.alc || P.cs, "eth_blockNumber", [])), start = head - DAYS * 192000;
let ck = { from: start, to: head, cur: start, logs: 0, tokens: 0, startedAt: Date.now() }; try { const c = JSON.parse(readFileSync(CK, "utf8")); if (c.from <= start + 5000 && c.cur < c.to) ck = { ...c, to: head }; } catch {}
console.log(`history: blocks ${ck.cur}–${ck.to} (${DAYS} days), step ${STEP}`);
let step = STEP; const seen = new Set();
while (ck.cur < ck.to) { const a = ck.cur + 1, b = Math.min(ck.to, a + step - 1); let logs;
  try { logs = await call(P.alc, "eth_getLogs", [{ fromBlock: hex(a), toBlock: hex(b), address: A.FLAP, topics: [TOP] }], 60000); }
  catch (e) { if (/limit|too many|exceed|size|range/i.test(e.message) && step > 50) { step = Math.floor(step / 2); continue; } console.log("retry after error: " + redact(e.message).slice(0, 80)); await new Promise((r) => setTimeout(r, 3000)); continue; }
  db.exec("BEGIN"); for (const l of logs) { const ev = decode(l); if (!ev?.token) continue; ins.run(ev.token, Date.now()); if (!seen.has(ev.token)) { seen.add(ev.token); ck.tokens++; }
    switch (ev.k) { case "create": U.create.run(ev.ts, ev.n, ev.creator, ev.name, ev.symbol, ev.token); break; case "quote": U.quote.run(ev.quote, ev.token); break; case "tax": U.tax.run(ev.taxBps, ev.token); break;
      case "dexpref": case "migrator": case "version": U[ev.k].run(ev.value, ev.token); break; case "clpool": U.clpool.run(ev.poolId, ev.token); break;
      case "grad": U.grad.run(ev.n, ev.pool, ev.token); U.pool.run(ev.pool, ev.token, "unverified", null, ev.n); break; } }
  db.exec("COMMIT"); ck.logs += logs.length; ck.cur = b; if (logs.length < 3000 && step < STEP) step = Math.min(STEP, step * 2);
  writeFileSync(CK, JSON.stringify(ck)); if (Math.random() < 0.05) console.log(`… block ${b} (${(100 * (b - ck.from) / (ck.to - ck.from)).toFixed(1)}%) · logs ${ck.logs} · tokens ${ck.tokens} · Alchemy CU ≈ ${Math.round((await import("./rpc.mjs")).meter.alc)}`); }
// coins created in the scanned window with NO quote event trade against native BNB (Flap only emits TokenQuoteSet for other quotes)
const r = db.prepare(`UPDATE tokens SET quote_known=1 WHERE quote_known=0 AND created_n IS NOT NULL AND created_n >= ?`).run(ck.from);
const t = db.prepare(`SELECT COUNT(*) c, SUM(graduated) g, SUM(quote IS NOT NULL) q, SUM(tax_bps IS NOT NULL) tx, SUM(dexpref IS NOT NULL) dp, SUM(migrator IS NOT NULL) mg FROM tokens WHERE created_n >= ?`).get(ck.from);
console.log(`history done: ${ck.logs} events · ${ck.tokens} coins · in window: ${t.c} created, ${t.g} graduated, ${t.q} non-BNB quote, ${t.tx} tax set, ${t.dp} DEX preference, ${t.mg} migrator · BNB-quoted marked ${r.changes} · ${((Date.now() - ck.startedAt) / 60000).toFixed(1)} min`);
