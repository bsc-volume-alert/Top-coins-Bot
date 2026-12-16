// Read-only: would the EARLY Strict rule have bought this coin? For every "under 30 min old" refused signal of coins whose name/ticker contains <text>
// (last <hours> h): sells as % of buys, creator's own buys, different buyers since launch — and the verdict. usage: node earlycheck.mjs <text> [hours] Use "all" for every coin, or part of the contract address.
import { readFileSync } from "node:fs"; import { DatabaseSync } from "node:sqlite"; import { DATA } from "./config.mjs";
const db = new DatabaseSync(DATA + "/bnb.db", { readOnly: true }), txt = (process.argv[2] || "").toLowerCase(), H = Number(process.argv[3]) || 12, since = Date.now() - H * 3600e3;
const tok = db.prepare("SELECT * FROM tokens WHERE token=?"), tr = db.prepare("SELECT side, trader, usd FROM trades WHERE token=? AND ts_ms>=? AND ts_ms<=?"), hi = db.prepare("SELECT MAX(price_usd) p FROM trades WHERE token=? AND ts_ms>? AND usd>=1");
const uk = (t) => new Date(t).toLocaleTimeString("en-GB", { timeZone: "Europe/London" }); const seen = new Set();
for (const l of readFileSync(DATA + "/engine.jsonl", "utf8").split("\n")) { if (!l.includes("under 30 min")) continue; let e; try { e = JSON.parse(l); } catch { continue; }
  const t = e.recv || e.t; if (t < since || !e.mint) continue; const k = tok.get(e.mint); if (!k || (txt !== "all" && !`${k.symbol} ${k.name} ${e.mint}`.toLowerCase().includes(txt))) continue; const key = e.mint + "|" + Math.floor(t / 60e3); if (seen.has(key)) continue; seen.add(key);
  const cr = k.created_ts * 1000, cre = (k.creator || "").toLowerCase(); let b = 0, s = 0, cb = 0; const W = new Set();
  for (const r of tr.all(e.mint, cr - 60e3, t)) { const u = Number(r.usd) || 0; if (r.side === "buy") { b += u; W.add(String(r.trader).toLowerCase()); if (String(r.trader).toLowerCase() === cre) cb += u; } else s += u; }
  const sp = b ? s / b : 1, ok = sp < 0.05 && cb < 100 && W.size >= 10, h = hi.get(e.mint, t)?.p;
  console.log(`${k.symbol} ${e.mint.slice(0, 8)} · signal ${uk(t)} (${e.book}) age ${((t - cr) / 60e3).toFixed(1)} min · sells ${(sp * 100).toFixed(1)}% · creator $${cb.toFixed(0)} · buyers ${W.size} · ${ok ? "WOULD BUY" : "refused"} · later high ${h && e.price ? (h / e.price).toFixed(1) + "x" : "?"}`); }
