// Read-only data export for an independent review (owner 16 Dec 10:07: "let ChatGPT analyse their own data"). Prints two CSV tables:
// 1) COINS: every Flap coin whose buy signal was refused ONLY because it was under 30 min old (signal fields + token facts + outcome)
// 2) TAPE: every recorded trade of those coins from launch to 6 h after the signal (capped at 400 per coin) — raw data, no conclusions.
import { readFileSync } from "node:fs"; import { DatabaseSync } from "node:sqlite"; import { DATA } from "./config.mjs";
const db = new DatabaseSync(DATA + "/bnb.db", { readOnly: true }), PART = process.argv[2] || "coins", FROM = Number(process.argv[3]) || 0, N = Number(process.argv[4]) || 25; /* job output is capped (~64 KB): coins | tape <from> <n> */
const eng = readFileSync(DATA + "/engine.jsonl", "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
const first = new Map(); for (const e of eng) if (e.kind === "signal-skipped" && /under 30 min old/.test(e.why || "") && e.mint && e.price > 0 && !first.has(e.mint)) first.set(e.mint, e);
const tok = db.prepare("SELECT * FROM tokens WHERE token=?"), tape = db.prepare("SELECT ts_ms, side, trader, tok, usd, price_usd, venue FROM trades WHERE token=? AND ts_ms<=? ORDER BY ts_ms LIMIT 400");
const q = (v) => (v == null ? "" : /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v));
const toks0 = 0; if (PART === "coins") { console.log("#COINS"); console.log("token,symbol,name,creator,created_utc,tax_bps,graduated,signal_utc,signal_book,signal_window_s,signal_buyers,signal_net_usd,signal_move_pct,signal_price_usd,signal_mc_usd");
} const toks = []; for (const e of first.values()) { const k = tok.get(e.mint); if (!k?.created_ts) continue; const t = e.recv || e.t; toks.push([e.mint, t]);
  if (PART === "coins") console.log([e.mint, k.symbol, k.name, k.creator, new Date(k.created_ts * 1000).toISOString(), k.tax_bps, k.graduated, new Date(t).toISOString(), e.book, e.windowS, e.buyers, ((e.net || 0) * 57).toFixed(2), ((e.move || 0) * 100).toFixed(1), e.price, (e.price * 1e9).toFixed(0)].map(q).join(",")); }
if (PART === "tape") { console.log("#TAPE " + FROM + "-" + (FROM + N)); console.log("token,ts_utc,side,trader,tokens,usd,price_usd,venue");
for (const [m, t] of toks.slice(FROM, FROM + N)) for (const r of tape.all(m, t + 6 * 3600e3)) console.log([m, new Date(r.ts_ms).toISOString(), r.side, r.trader, r.tok?.toFixed(0), r.usd?.toFixed(2), r.price_usd, r.venue].map(q).join(",")); }
