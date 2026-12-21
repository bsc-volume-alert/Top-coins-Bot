// BNB NEWS-BURST WEBSITE — its own pm2 process ("bnb-view", port 8795), separate from the bot so website changes never stop trading.
// It only READS the bot's files (data/live.json every second, trades.jsonl, orders.jsonl, the SQLite trade history for 1 h / 24 h / 7 d) and,
// for the SELL 100% / SELL 50% buttons, drops a small command file in data/cmd/ that the bot picks up within half a second.
// Access: ?k=<site key> (BNB_SITE_KEY in /root/bnb-burst/.env — never printed). No key on the server → the page refuses everyone.
import http from "node:http"; import { readFileSync, statSync, writeFileSync, renameSync, mkdirSync } from "node:fs"; import { randomUUID } from "node:crypto"; import { DatabaseSync } from "node:sqlite";
import { DATA } from "./config.mjs"; import { env } from "./rpc.mjs"; import { render } from "./page.mjs";
const KEY = env.BNB_SITE_KEY || "", PORT = Number(env.BNB_VIEW_PORT || 8795);
const cache = new Map(); const jsonl = (f, max = 5000) => { const p = DATA + "/" + f; try { const m = statSync(p).mtimeMs; const c = cache.get(f); if (c && c.m === m) return c.rows;
  const rows = readFileSync(p, "utf8").split("\n").filter(Boolean).slice(-max).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); cache.set(f, { m, rows }); return rows; } catch { return []; } };
let db = null; const q = () => { if (!db) { try { db = new DatabaseSync(DATA + "/bnb.db", { readOnly: true }); db.exec("PRAGMA busy_timeout=2000"); } catch { db = null; } } return db; };
const chCache = new Map(); // token → { at, v }
function changes(tokens, now) { const d = q(), out = {}; if (!d) return out; let st; try { st = d.prepare("SELECT price_usd p FROM trades WHERE token=? AND ts_ms<=? AND price_usd>0 ORDER BY ts_ms DESC LIMIT 1"); } catch { return out; }
  for (const t of new Set(tokens)) { const c = chCache.get(t); if (c && now - c.at < 10000) { out[t] = c.v; continue; }
    try { const cur = st.get(t, now)?.p, at = (ms) => st.get(t, now - ms)?.p; const v = {}; if (cur) for (const [k, ms] of [["h1", 3600e3], ["h24", 86400e3], ["d7", 7 * 86400e3]]) { const p = at(ms); v[k] = p ? (cur / p - 1) * 100 : null; } out[t] = v; chCache.set(t, { at: now, v }); } catch {} }
  if (chCache.size > 5000) chCache.clear(); return out; }
// for each linked coin: highest market cap and market cap now, from the recorded trades (Flap supply 1e9)
function linkPx(links) { const d = q(), out = {}; if (!d) return out; try { const st = d.prepare("SELECT MAX(price_usd) hi, (SELECT price_usd FROM trades WHERE token=? AND price_usd>0 ORDER BY ts_ms DESC LIMIT 1) now FROM trades WHERE token=? AND ts_ms>=? AND price_usd>0");
  for (const l of links) { const r = st.get(l.token, l.token, l.t); out[l.token] = { hiMc: r?.hi ? r.hi * 1e9 : null, nowMc: r?.now ? r.now * 1e9 : null }; } } catch {} return out; }
// owner 16 Dec 01:47: follow every sold coin for 6 hours — highest price after our sale and the price now (from the bot's own trade record)
const aCache = new Map(); function afterSale(trades, now) { const d = q(), out = {}; if (!d) return out; let st; try { st = d.prepare("SELECT MAX(price_usd) hi, (SELECT price_usd FROM trades WHERE token=? AND price_usd>0 AND ts_ms<=? ORDER BY ts_ms DESC LIMIT 1) last FROM trades WHERE token=? AND ts_ms>? AND ts_ms<=? AND price_usd>0"); } catch { return out; }
  for (const r of trades) { const id = r.id || r.buyHash; if (!id || !r.exitT) continue; const c = aCache.get(id); if (c && (c.final || now - c.at < 15000)) { out[id] = c.v; continue; } const end = Math.min(now, r.exitT + 6 * 3600e3);
    try { const x = st.get(r.mint, end, r.mint, r.exitT, end); const v = { hi: x?.hi || null, now: x?.last || null }; out[id] = v; aCache.set(id, { at: now, v, final: now - r.exitT > 6 * 3600e3 + 60e3 }); } catch {} } return out; }
function state() { const now = Date.now(); let live = {}; try { live = JSON.parse(readFileSync(DATA + "/live.json", "utf8")); } catch {}
  const trades = jsonl("trades.jsonl"), orders = jsonl("orders.jsonl", 2000), xlinks = jsonl("xlinks.jsonl", 300);
  const toks = [...(live.fast || []).slice(0, 5).map((c) => c.token), ...(live.opens || []).map((o) => o.mint), ...trades.slice(-60).map((r) => r.mint), ...xlinks.slice(-30).map((l) => l.token)];
  const paper = jsonl("paper.jsonl").map((r) => ({ ...r, id: "p:" + r.mint + ":" + r.exitT })); /* owner 21 Dec 15:45: paper box with $3 / $50 / $100 */
  return { now, live, trades, orders, paper, paperAfter: afterSale(paper.slice(-60), now), after: afterSale(trades.slice(-200), now), xlinks, xlinkPx: linkPx(xlinks.slice(-30)), changes: changes(toks, now) }; }
http.createServer((req, res) => { const u = new URL(req.url, "http://x");
  if (u.pathname === "/health") { res.writeHead(200, { "content-type": "application/json" }); return res.end(JSON.stringify({ ok: true })); }
  if (!KEY) { res.writeHead(503); return res.end("no site key on the server — page closed"); }
  if (u.searchParams.get("k") !== KEY) { res.writeHead(403); return res.end("key needed"); }
  try {
    if (u.pathname === "/sell") { res.writeHead(req.method === "POST" ? 200 : 405, { "content-type": "application/json", "cache-control": "no-store" }); if (req.method !== "POST") return res.end('{"ok":false,"why":"POST only"}');
      const mint = String(u.searchParams.get("mint") || "").toLowerCase(), frac = Number(u.searchParams.get("frac")); if (!/^0x[0-9a-f]{40}$/.test(mint) || ![1, 0.5].includes(frac)) return res.end('{"ok":false,"why":"bad coin or amount"}');
      mkdirSync(DATA + "/cmd", { recursive: true }); const f = DATA + "/cmd/" + Date.now() + "-" + randomUUID().slice(0, 8) + ".json"; writeFileSync(f + ".tmp", JSON.stringify({ action: "sell", mint, frac, t: Date.now() })); renameSync(f + ".tmp", f);
      return res.end(JSON.stringify({ ok: true, why: (frac === 1 ? "SELL 100%" : "SELL 50%") + " sent to the bot — it sells within a few seconds" })); }
    if (u.pathname === "/api") { res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" }); const s = state(); return res.end(JSON.stringify({ ...s, orders: s.orders.slice(-200) })); }
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }); const st = state(); st.stake = u.searchParams.get("stake") || "real"; st.key = KEY; res.end(render(st)); }
  catch (e) { res.writeHead(500); res.end("page error"); console.error("[view]", e.message); } }).listen(PORT, "0.0.0.0", () => console.log("bnb-view on port " + PORT + (KEY ? "" : " — NO SITE KEY: page closed")));
