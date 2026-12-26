// Read-only: is a burst driven by EXISTING holders buying again, or by NEW wallets? For every buy signal on a coin 30+ min old (last <hours> h, one per coin per 10 min):
// in the signal's window, buy USD and buyers split into RETURNING (the wallet traded this coin before the window) and NEW (first trade on this coin), plus whether the
// returning wallets still held tokens (net bought > net sold before). Outcome: highest price in the next 1 h ÷ signal price, and last price at +1 h. CSV. usage: node returning.mjs [hours]
import { readFileSync } from "node:fs"; import { DatabaseSync } from "node:sqlite"; import { DATA } from "./config.mjs";
const db = new DatabaseSync(DATA + "/bnb.db", { readOnly: true }), H = Number(process.argv[2]) || 24, since = Date.now() - H * 3600e3;
const tok = db.prepare("SELECT symbol, created_ts, creator FROM tokens WHERE token=?"), win = db.prepare("SELECT side, trader, usd, tok FROM trades WHERE token=? AND ts_ms>? AND ts_ms<=? AND usd>=1");
const before = db.prepare("SELECT side, SUM(tok) t, COUNT(*) n FROM trades WHERE token=? AND trader=? AND ts_ms<=? GROUP BY side"), first = db.prepare("SELECT MIN(ts_ms) m FROM trades WHERE token=?");
const hi = db.prepare("SELECT MAX(price_usd) p FROM trades WHERE token=? AND ts_ms>? AND ts_ms<=? AND usd>=1"), at = db.prepare("SELECT price_usd p FROM trades WHERE token=? AND ts_ms<=? AND usd>=1 ORDER BY ts_ms DESC LIMIT 1");
const last = new Map(); console.log("sym,book,decision,ageH,dataFromH,buyers,newBuyers,retBuyers,retHolders,buyUsd,newUsd,retUsd,retHolderUsd,creatorUsd,max1h,x1h");
for (const l of readFileSync(DATA + "/engine.jsonl", "utf8").split("\n")) { if (!l.includes('"signal')) continue; let e; try { e = JSON.parse(l); } catch { continue; }
  if (!(e.kind === "signal" || e.kind === "signal-skipped") || !e.mint || !(e.price > 0)) continue; const t = e.recv || e.t; if (t < since || t > Date.now() - 3600e3) continue;
  const k = tok.get(e.mint); const cr = k?.created_ts ? k.created_ts * 1000 : null; if (cr && t - cr < 1800e3) continue; if ((last.get(e.mint) || 0) > t - 600e3) continue; last.set(e.mint, t);
  const w0 = t - Math.max(10, e.windowS || 60) * 1000, rows = win.all(e.mint, w0, t), seen = new Map(); let buyUsd = 0, newUsd = 0, retUsd = 0, rhUsd = 0, cUsd = 0; const cre = (k?.creator || "").toLowerCase();
  for (const r of rows) { if (r.side !== "buy") continue; const w = String(r.trader).toLowerCase(); buyUsd += r.usd; if (w === cre) cUsd += r.usd;
    if (!seen.has(w)) { const b = before.all(e.mint, r.trader, w0); let bt = 0, st = 0, n = 0; for (const x of b) { n += x.n; if (x.side === "buy") bt += x.t || 0; else st += x.t || 0; } seen.set(w, { ret: n > 0, holder: bt - st > 0 }); }
    const s = seen.get(w); if (s.ret) { retUsd += r.usd; if (s.holder) rhUsd += r.usd; } else newUsd += r.usd; }
  const vals = [...seen.values()], m = hi.get(e.mint, t, t + 3600e3)?.p, p1 = at.get(e.mint, t + 3600e3)?.p, f = first.get(e.mint)?.m;
  console.log([String(k?.symbol || "").replace(/[,\n]/g, " ").slice(0, 16), e.book, e.kind === "signal" ? "signal" : String(e.why || "").replace(/,/g, " ").slice(0, 30), cr ? ((t - cr) / 3600e3).toFixed(1) : "", f ? ((t - f) / 3600e3).toFixed(1) : "", vals.length, vals.filter((v) => !v.ret).length, vals.filter((v) => v.ret).length, vals.filter((v) => v.holder).length,
    buyUsd.toFixed(0), newUsd.toFixed(0), retUsd.toFixed(0), rhUsd.toFixed(0), cUsd.toFixed(0), m ? (m / e.price).toFixed(2) : "", p1 ? (p1 / e.price).toFixed(2) : ""].join(",")); }
