// BNB NEWS-BURST BOT — main process (pm2 "bnb-burst" on the BNB droplet only): feed + decoder + token state + prices + THE SOLANA ENGINE
// (engine/strategy/pool copied unchanged) + the BNB order sender. Real orders only while /root/bnb-burst/LIVE holds "on" and a wallet file exists.
// Status → data/status.json every 5 s; the website's live state → data/live.json every second (the website is a separate process, bnb-view,
// so website updates never stop trading). Website buttons arrive as small files in data/cmd/ (checked twice a second).
// usage: node run.mjs            (pm2)        node run.mjs status   (print the status file, redacted)
import { writeFileSync, renameSync, readFileSync, mkdirSync } from "node:fs";
import { VERSION, DATA } from "./config.mjs"; import { meter, redact } from "./rpc.mjs"; import { startFeed } from "./feed.mjs"; import { decode, dstats } from "./flap.mjs";
import { apply, ss, fastCoins, db, tokenRow, freshRow } from "./state.mjs"; import { DIR, SOL_USD } from "./config.mjs"; import { env } from "./rpc.mjs";
import { LiveBooks } from "./strategy.mjs"; import { Pool, SUSPENDED } from "./pool.mjs"; import { LIVE_EXIT, BCFG } from "./engine.mjs"; import { Trader, Sender, TCFG } from "./trader.mjs"; import { Gmgn } from "./gmgn.mjs"; import { loadWallet, WALLET_FILE } from "./keys.mjs"; import { XWatch } from "./xwatch.mjs";
import { existsSync, readdirSync, unlinkSync, appendFileSync } from "node:fs"; import { refreshBnb, px } from "./prices.mjs";
mkdirSync(DATA, { recursive: true }); const STATUS = DATA + "/status.json";
if (process.argv[2] === "status") { try { const s = JSON.parse(readFileSync(STATUS, "utf8")); console.log(redact(JSON.stringify(s, null, 1)).slice(0, 6000)); } catch (e) { console.log("no status yet: " + e.message); } process.exit(0); }
if (typeof WebSocket === "undefined") { console.error("needs Node 22+"); process.exit(1); }
{ const LOCK = DATA + "/bot.pid"; for (let i = 0; i < 20; i++) { let other = 0; try { other = Number(readFileSync(LOCK, "utf8")); } catch {} let alive = false; if (other && other !== process.pid) { try { process.kill(other, 0); alive = true; } catch {} }
  if (!alive) break; if (i === 19) { console.error("another bot copy (pid " + other + ") is still running — exiting so two copies never share the wallet"); process.exit(1); } await new Promise((r) => setTimeout(r, 500)); } writeFileSync(LOCK, String(process.pid)); }
const T0 = Date.now(); await refreshBnb(); console.log(`${VERSION} starting · BNB $${px.bnb.toFixed(2)}`);
let queue = Promise.resolve(), reorgs = [];
// ---------- the trading engine (identical rules to Solana; amounts in SOL-equivalent = USD ÷ 57) ----------
const log = (m) => console.log(new Date().toISOString().slice(11, 23) + " " + m), rec = (f, o) => { try { appendFileSync(DATA + "/" + f, JSON.stringify(o) + "\n"); } catch {} };
const SLOTS = Math.max(1, Math.min(10, Number(env.BNB_SLOTS || 1))); /* commissioning: 1 coin at a time (owner, 15 Dec) */
const strategy = new LiveBooks({ mode: "all" }), signals = [], alerts = []; const alert = (text) => { const a = { t: Date.now(), text }; alerts.push(a); if (alerts.length > 50) alerts.shift(); rec("alerts.jsonl", a); log("[ALERT] " + text); };
const engine = new Pool({ n: SLOTS, capacity: SLOTS, strategy, onLog: (l) => { rec("engine.jsonl", l); if (l.kind === "signal" || l.kind === "signal-skipped") { const r = tokenRow(l.mint); signals.push({ ...l, sym: r?.symbol || null, skipped: l.kind === "signal-skipped" ? l.why : null }); if (signals.length > 200) signals.shift(); } } });
const PAPER = env.BNB_PAPER !== "off"; /* 20 Dec 2026 18:56 OWNER: "let's just go paper trading and go for all coins now… keep the top 10 over 14%, the bundles over 4%… everything else recorded, paper traded" — while NOT armed, every signal that passes the same checks as a real buy opens a PAPER position (trader.mjs) */
engine.suspended = PAPER ? new Set() : SUSPENDED; /* paper: every book runs (incl. classic / momentum5) so all of them are measured; real buying keeps the suspension */
const DAY_LOSS_USD = Number(env.BNB_DAY_LOSS_USD || 6), PER_HOUR = Number(env.BNB_MAX_PER_HOUR || 3);
for (const e of engine.engines) Object.assign(e.cfg, LIVE_EXIT, { dayLoss: DAY_LOSS_USD / SOL_USD, maxPerHour: PER_HOUR, staleMs: 2500 }); /* staleMs: BSC blocks arrive in bursts (p99 0.75 s) — 2.5 s of silence = feed stale (Solana: 1 s of its much denser stream) */
const HSTART = Number(db.prepare("SELECT MIN(created_ts) m FROM tokens WHERE created_ts > 1600000000").get().m || 0) * 1000; /* history start: a Flap coin whose creation we never saw is older than this */
/* EARLY book (owner 16 Dec 13:17: "a strict criteria for the first 30 minutes… just in case there's a super run in the beginning").
   A coin under 30 min old may be bought when a signal fires AND, counting every trade since launch: sells < 10% of buys (USD), the creator's own buys < $150,
   and 8+ different wallets have bought. GMGN is skipped (its data isn't ready on coins this new); tax ≤ 3% and the sale test still apply; same $3 and exits.
   Backtest on 102 under-30-min coins (15–16 Dec): bought 26 — 11 reached 3x+ (incl. YZai, STEALTH, 恩皮西, CANCERCOIN, 金符, QRM), 5 middling, 10 rugs. */
let PAPER_ON = false; const PAPER_MIN_AGE_MS = 5 * 60e3; /* paper, owner 20 Dec "all coins": same 5-minute floor as the Solana paper release 2.2 */
const EARLY = { on: env.BNB_EARLY !== "off", maxSellPct: 0.05, maxCreatorUsd: 100, minBuyers: 10 }; /* owner go 16 Dec 14:22: "EARLY Strict" from the ChatGPT cross-check (was 10% / $150 / 8) — backtest 21 buys: 10 runners, 5 middling, 6 rugs, all 7 of the 5x+ kept */
const earlyQ = db.prepare("SELECT side, trader, usd FROM trades WHERE token=? AND ts_ms>=? AND ts_ms<=?");
engine.earlyOk = (sig, cr) => { if (!EARLY.on && !PAPER_ON) return false; if (PAPER_ON && sig.recv - cr < PAPER_MIN_AGE_MS) return false; try { const k = tokenRow(sig.mint), cre = (k?.creator || "").toLowerCase(); let b = 0, s = 0, cb = 0; const buyers = new Set();
  for (const r of earlyQ.all(sig.mint, cr - 60e3, sig.recv)) { const u = Number(r.usd) || 0; if (r.side === "buy" || r.side === 1 || r.side === "1") { b += u; buyers.add(String(r.trader).toLowerCase()); if (String(r.trader).toLowerCase() === cre) cb += u; } else s += u; }
  const f = { sellPct: b > 0 ? s / b : 1, creatorUsd: cb, buyers: buyers.size, ageMin: (sig.recv - cr) / 60e3 };
  const ok = f.sellPct < EARLY.maxSellPct && f.creatorUsd < EARLY.maxCreatorUsd && f.buyers >= EARLY.minBuyers;
  if (ok || PAPER_ON) sig.early = { sigPrice: sig.price, sellPct: +(f.sellPct * 100).toFixed(1), creatorUsd: +cb.toFixed(0), buyers: f.buyers, ageMin: +f.ageMin.toFixed(1), strict: ok };
  return ok || !!PAPER_ON; /* paper: every coin 5 min+ old is taken; the EARLY Strict result is only recorded */ } catch (e) { log("[early] check error: " + e.message); return false; } };
engine.ageOf = (m) => { const r = tokenRow(m); if (r?.created_ts > 0) return r.created_ts * 1000; return HSTART > 0 ? HSTART : undefined; };
const XW = new XWatch({ key: env.TWITTERAPI_KEY || "", dir: DATA, log, capUsd: Number(env.BNB_X_CAP_USD || 5), everyMs: 30000 /* live stream does the fast work; search every 30 s is the backup (≈ $0.40/day) */ }).start(); /* CZ / Binance posts → linked coins, RECORD ONLY (owner 16 Dec 00:24) */
/* 20 Dec 2026 OWNER: "take a book out of my Solana book about new wallets buying… volume going, the number of BNB remaining positive, price going up, and also buy pressure".
   The Solana four-way test (NEWSBURST.md 20 Dec 13:10), read over the 60 s before each paper buy: NEW wallets (bought this coin, never traded it before the window),
   net buying (USD in − out), price change (first → last print), buy pressure (buy USD ÷ all USD), volume. all4 = 5+ new wallets AND net > 0 AND price +10%+ AND pressure 60%+.
   RECORD ONLY — it changes no buy; every paper trade carries it so the report can compare the groups. (Solana replay: the four together doubled the runner rate but still lost.) */
const w4Q = db.prepare("SELECT side, trader, usd, price_usd FROM trades WHERE token=? AND ts_ms>=? AND ts_ms<=? ORDER BY ts_ms"), w4Prev = db.prepare("SELECT 1 FROM trades WHERE token=? AND trader=? AND ts_ms<? LIMIT 1");
const walletRead = (mint, tEnd) => { const t0 = tEnd - 60e3; let b = 0, s = 0, p0 = null, p1 = null; const buyers = new Set();
  for (const r of w4Q.all(mint, t0, tEnd)) { const u = Number(r.usd) || 0, isB = r.side === "buy" || r.side === 1 || r.side === "1"; if (isB) { b += u; buyers.add(r.trader); } else s += u; const pr = Number(r.price_usd); if (pr > 0) { if (p0 == null) p0 = pr; p1 = pr; } }
  let fresh = 0; for (const w of buyers) if (!w4Prev.get(mint, w, t0)) fresh++;
  const o = { newWallets: fresh, buyers: buyers.size, netUsd: +(b - s).toFixed(0), volUsd: +(b + s).toFixed(0), pricePct: p0 && p1 ? +((p1 / p0 - 1) * 100).toFixed(1) : null, pressure: b + s > 0 ? +((100 * b) / (b + s)).toFixed(1) : null };
  o.all4 = o.newWallets >= 5 && o.netUsd > 0 && (o.pricePct ?? 0) >= 10 && (o.pressure ?? 0) >= 60; return o; };
/* 21 Dec 2026 15:45 OWNER "go": NEW WALLETS exit for PAPER positions (the Solana new-wallet philosophy; Solana's 15 SOL / 6 SOL × the bot's $57) —
   it replaces the 3-minute selling rule (paper 24 h: that rule −$8.36 on 44 trades; it sold NB at 1.78x → 45x, VOYAGE 1.56x → 68x, 鳄小将 1.71x → 35x).
   A NEW wallet = one that had never traded this coin before the window being measured.
   · at 2 min after our buy: 10+ new wallets have bought since our buy — otherwise sell
   · from 2 min, every second, over the last 3 min: 8+ new wallets AND $800+ bought by them = HOLD (no price exit except the 65% stop);
     otherwise sell when the price is under our buy price, or 20% or more off its high
   · at 5 min: net buying since our buy (every wallet, bought − sold USD) is +$350 or more — otherwise sell
   · unchanged: 65% stop below our buy, 35% off the high once 3x, sell after 60 s with no trades. */
const NW = { at2Ms: 120e3, min2: 10, winMs: 180e3, holdNew: 8, holdUsd: 800, offHigh: 0.2, at5Ms: 300e3, net5: 350 };
const nwFirstQ = db.prepare("SELECT trader, MIN(ts_ms) f FROM trades WHERE token=? AND ts_ms<? GROUP BY trader"), nwRowsQ = db.prepare("SELECT n, li, ts_ms, side, trader, usd FROM trades WHERE token=? AND ts_ms>=? ORDER BY ts_ms");
function nwSync(p) { let s = p.nwS; if (!s) { s = p.nwS = { first: new Map(), rows: [], keys: new Map(), lastTs: p.fillT - 3000 }; for (const r of nwFirstQ.all(p.mint, p.fillT - 3000)) s.first.set(r.trader, r.f); }
  for (const r of nwRowsQ.all(p.mint, s.lastTs - 5000)) { const k = r.n + ":" + r.li; if (s.keys.has(k)) continue; s.keys.set(k, r.ts_ms); if (!s.first.has(r.trader)) s.first.set(r.trader, r.ts_ms);
    s.rows.push({ t: r.ts_ms, buy: r.side === "buy" || r.side === 1 || r.side === "1", w: r.trader, u: Number(r.usd) || 0 }); if (r.ts_ms > s.lastTs) s.lastTs = r.ts_ms; }
  if (s.keys.size > 20000) for (const [k, t] of s.keys) { if (t >= s.lastTs - 10000) break; s.keys.delete(k); } return s; }
function nwRead(s, t0, t1) { const nb = new Map(); let b = 0, sv = 0; for (const r of s.rows) { if (r.t < t0 || r.t > t1) continue; if (r.buy) { b += r.u; if ((s.first.get(r.w) ?? 0) >= t0) nb.set(r.w, (nb.get(r.w) || 0) + r.u); } else sv += r.u; }
  let nu = 0; for (const u of nb.values()) nu += u; return { newW: nb.size, newUsd: nu, net: b - sv }; }
setInterval(() => { const now = Date.now(); for (const e of engine.engines) { const p = e.pos; if (!p || !p.paper || !p.nw || p.entry == null || !p.fillT || p.exiting || p.retryAt || p.hold) continue;
  try { const s = nwSync(p), age = now - p.fillT, from = p.fillT - 3000; p.nwLog ||= {}; if (age < NW.at2Ms) continue; const say = (m) => e.exit("NEW WALLETS: " + m, p.last, now);
    if (!p.nw2) { p.nw2 = true; const r = nwRead(s, from, now); p.nwLog.at2 = { newW: r.newW, newUsd: Math.round(r.newUsd), net: Math.round(r.net) }; if (r.newW < NW.min2) { say(`${r.newW} new wallets in the first 2 min (needs ${NW.min2})`); continue; } }
    if (age >= NW.at5Ms && !p.nw5) { p.nw5 = true; const r = nwRead(s, from, now); p.nwLog.at5 = { newW: r.newW, newUsd: Math.round(r.newUsd), net: Math.round(r.net) }; if (r.net < NW.net5) { say(`net buying $${Math.round(r.net)} by 5 min (needs +$${NW.net5})`); continue; } }
    const r = nwRead(s, now - NW.winMs, now), hold = r.newW >= NW.holdNew && r.newUsd >= NW.holdUsd; p.nwHold = hold; p.nwLog.last = { newW: r.newW, newUsd: Math.round(r.newUsd), hold };
    if (hold || !(p.sinceFill >= 3)) continue; const hi = p.high ?? p.entry;
    if (p.last < p.entry) say(`new-wallet buying faded (${r.newW} new · $${Math.round(r.newUsd)} in 3 min) and the price is under our buy`);
    else if (p.last <= hi * (1 - NW.offHigh)) say(`new-wallet buying faded (${r.newW} new · $${Math.round(r.newUsd)} in 3 min) and the price is 20% off its high`);
    if (p.nw5 && s.rows.length > 20000) s.rows = s.rows.filter((x) => x.t >= now - 400e3); } catch (err) { log("[nw] " + err.message); } } }, 1000);
const GM = new Gmgn({ key: env.GMGN_API_KEY || "", file: DATA + "/gmgn.jsonl", log });
let wallet = null, sender = null; try { if (existsSync(WALLET_FILE)) { wallet = loadWallet(); sender = new Sender(wallet, log); } } catch (e) { alert("wallet file unreadable — no trading: " + e.message.slice(0, 80)); }
if (wallet) { engine.addTraders((e, k) => new Trader({ wallet, sender, engine: e, dir: DATA, flag: DIR + "/LIVE", log, gmgn: GM, tokenRow: freshRow, cfg: { posFile: k ? `position-${k + 1}.json` : "position.json", paper: PAPER, features: walletRead, minPressure: Number(env.BNB_PAPER_MIN_PRESSURE ?? 60), nwExit: env.BNB_PAPER_NW !== "off", dropSlowEarly: true, paperStakes: [50, 100] /* owner 21 Dec 15:45 "go" — paper only */ } })); log("[bnb] positions: " + (await engine.init())); }
else for (const e of engine.engines) e.onBuy = () => e.buyFailed("no wallet on the server yet — signal recorded only");
{ const paperTick = () => { PAPER_ON = PAPER && !!wallet && !engine.traders?.[0]?.armed?.(); engine.paperMode = PAPER_ON; /* paper results never touch the day-loss limit */ }; paperTick(); setInterval(paperTick, 5000); }
/* 16 Dec 12:30 fix: a restart wiped today's limits (coins bought again, day loss reset) — rebuild them from today's real buys and sales */
try { const e0 = engine.engines[0], now = Date.now(), day = Math.floor(now / 86400e3); e0.syncDay(now); const rd = (f) => { try { return readFileSync(DATA + "/" + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
  let nb = 0, pnl = 0; for (const o of rd("orders.jsonl")) if (o.kind === "buy" && o.mint && Math.floor(o.t / 86400e3) === day) { e0.perDay.set(o.mint, (e0.perDay.get(o.mint) || 0) + 1); if (now - o.t < 3600e3) e0.buys.push(o.t); nb++; }
  for (const o of rd("paper-open.jsonl")) if (o.mint && Math.floor(o.t / 86400e3) === day) e0.perDay.set(o.mint, (e0.perDay.get(o.mint) || 0) + 1); /* 20 Dec 23:25: paper buys count toward once-per-coin-per-day after a restart too */
  const DAY_FROM = Date.parse("2026-12-16T16:58:00Z"); /* owner 16 Dec 16:55 "just keep trading": the day-loss count restarts from 16:58 today (CZ + momentum5 losses removed with those books) */
  for (const r of rd("trades.jsonl")) if (Math.floor((r.exitT || 0) / 86400e3) === day && (r.exitT || 0) >= DAY_FROM && Number.isFinite(r.pnlUsd)) pnl += r.pnlUsd;
  e0.dayPnl = pnl / SOL_USD; log(`[bnb] restored today: ${nb} buys, day result $${pnl.toFixed(2)}`); } catch (err) { log("[bnb] restore failed: " + err.message); }
/* CZ day limit counts only buys actually sent (16 Dec 07:38: refusals were counted and used up the 10) */
for (const e of engine.engines) { const ob = e.bought.bind(e); e.bought = (m, t) => { if (e.pos?.sig?.book === "cz" && !e.pos.czCounted) { e.pos.czCounted = true; const d = new Date().toISOString().slice(0, 10); if (CZ.day !== d) { CZ.day = d; CZ.n = 0; } CZ.n++; CZ.bought++; } return ob(m, t); }; }
/* CZ BOOK (owner 16 Dec 01:56–01:57): a Flap coin launched within 15 min of a post by CZ, He Yi, Binance, BNB Chain, Flap, Four.meme or Genius,
   named after a word in that post, is bought even if under 30 min old — EVERY matching coin ("vamps are part of the game"), then the normal exit.
   Default trigger (mode buyers3): once 3+ different wallets have bought it with net buying (seconds after launch); BNB_CZ_MODE=now buys at launch.
   Kept: tax ≤ 3% and the full buy → sell test from our wallet. Skipped: GMGN (no data on a seconds-old coin) and the 30-minute age rule.
   Limits: $3 a buy, at most BNB_CZ_MAX_DAY (10) buys a UTC day, a free slot needed. */
const CZ = { pending: [], mode: env.BNB_CZ_MODE === "now" ? "now" : "buyers3", maxDay: Number(env.BNB_CZ_MAX_DAY || 10), windowS: 900, cands: new Map(), day: null, n: 0, bought: 0, skipped: {}, off: false, posts: new Set() }; CZ.mode = "leader"; CZ.maxDay = 5; /* 16 Dec 15:49 owner: "remove the CZ book 100%" — 12 buys, 0 won, −$13.48; posts and coins still recorded, never bought */
/* 16 Dec 12:26 fix: the day count survives restarts — rebuilt from today's real CZ buys in orders.jsonl */
try { const d = new Date().toISOString().slice(0, 10); CZ.day = d; for (const l of readFileSync(DATA + "/orders.jsonl", "utf8").split("\n")) { if (!l.includes('"cz"') || !l.includes('"kind":"buy"')) continue; try { const o = JSON.parse(l); if (o.kind === "buy" && o.book === "cz" && new Date(o.t).toISOString().slice(0, 10) === d && o.t >= Date.parse("2026-12-16T16:58:00Z")) CZ.n++; } catch {} } } catch {}
function czSkip(token, why) { CZ.skipped[why] = (CZ.skipped[why] || 0) + 1; rec("orders.jsonl", { kind: "buy-refused", mint: token, t: Date.now(), why: "CZ book: " + why, book: "cz" }); }
function czCandidate(token, lk, t, inBlock = true) { CZ.cands.set(token, { lk, t, buyers: new Set(), net: 0, done: false }); log(`[cz] candidate ${lk.symbol || lk.name} ← @${lk.user} (+${lk.secsAfterPost} s)`); if (CZ.mode === "now" && !CZ.off) { if (inBlock) CZ.pending.push(token); else czBuy(token); } } /* in a block: bought once the WHOLE block is applied — the coin's migrator / tax / quote events come after its create event (16 Dec 07:38 fix) */
/* LEADER mode (owner 16 Dec 17:14: "find the coin that's running… the winner… and buy that one"): of all the copies named after one post, buy only the
   FIRST copy that shows real demand within 15 min of launch — 10+ different buyers, $500+ net buying, sells under 30% of buys, creator's own buys under $100 —
   and only ONE coin per post. Copies that never get there are never bought. */
const CZ_LEAD = { buyers: 10, netUsd: 500, maxSellPct: 0.30, maxCreatorUsd: 100, windowMs: 900e3 };
function czTrade(tr) { const c = CZ.cands.get(tr.mint); if (!c || c.done) return; if (tr.t - c.t > CZ_LEAD.windowMs) { c.done = true; return czSkip(tr.mint, `never took off within 15 min (${c.buyers.size} buyers, $${Math.round(c.net)} net)`); }
  const u = Number(tr.usd) || 0; c.cre ??= (tokenRow(tr.mint)?.creator || "").toLowerCase(); c.bu ??= 0; c.su ??= 0; c.cu ??= 0;
  if (tr.buy) { c.buyers.add(tr.owner); c.bu += u; if (String(tr.owner).toLowerCase() === c.cre) c.cu += u; } else c.su += u; c.net = c.bu - c.su;
  if (CZ.mode === "leader" && c.buyers.size >= CZ_LEAD.buyers && c.net >= CZ_LEAD.netUsd && c.su < CZ_LEAD.maxSellPct * c.bu && c.cu < CZ_LEAD.maxCreatorUsd) {
    if (CZ.posts.has(c.lk.post)) { c.done = true; return czSkip(tr.mint, "another copy of this post was already bought"); } czBuy(tr.mint); if (engine.shared.claims.has(tr.mint)) CZ.posts.add(c.lk.post); }
  else if (CZ.mode === "buyers3" && c.buyers.size >= 3 && c.net > 0) czBuy(tr.mint); }
function czBuy(token) { const c = CZ.cands.get(token); if (!c || c.done) return; c.done = true; const day = new Date().toISOString().slice(0, 10); if (CZ.day !== day) { CZ.day = day; CZ.n = 0; }
  if (CZ.off) return czSkip(token, "CZ book removed (owner 16 Dec 15:49) — recorded only"); { const e0 = engine.engines[0]; e0.syncDay(Date.now()); if (e0.dayPnl <= -e0.cfg.dayLoss) return czSkip(token, "day-loss limit"); if (e0.buys.filter((t) => Date.now() - t < 3600e3).length >= e0.cfg.maxPerHour) return czSkip(token, "hourly trade limit"); } /* 17 Dec 14:30 fault fix: CZ buys skipped the day-loss and hourly limits */ if (!wallet) return czSkip(token, "no wallet"); const czPend = engine.engines.filter((x) => x.pos?.sig?.book === "cz" && !x.pos.czCounted).length; if (CZ.n + czPend >= CZ.maxDay) return czSkip(token, `day limit (${CZ.maxDay} CZ buys)`); /* 16 Dec 12:22 fix: buys still in flight count too — 3 copies at once went past the limit */
  if (engine.shared.claims.has(token)) return czSkip(token, "already held");
  const k = engine.engines.findIndex((e, i) => i < SLOTS && !e.pos && !engine.traders[i]?.p); if (k < 0) return czSkip(token, "all slots busy");
  const e = engine.engines[k], now = Date.now(), lk = c.lk;
  const sig = { mint: token, t: now, recv: now, price: null, book: "cz", matches: ["cz"], manual: true, buyers: c.buyers.size, net: c.net / SOL_USD, move: 0, windowS: Math.round((now - c.t) / 1000), trigger: "cz:" + lk.post, created: c.t, czPost: { user: lk.user, post: lk.post, term: lk.term, secsAfterPost: lk.secsAfterPost } };
  e.syncDay(now); engine.shared.claims.add(token); e.pos = { mint: token, sig, entry: null, last: null, px: [], sinceFill: 0, opened: now }; e.onLog({ kind: "signal", ...sig }); log(`[cz] BUY → ${lk.symbol || lk.name} (@${lk.user} post, ${c.buyers.size} buyers)`); e.onBuy(e.pos); }
setInterval(() => { const now = Date.now(); for (const [k, c] of CZ.cands) if (now - c.t > 900e3) CZ.cands.delete(k); }, 60000);
/* a post that reaches us AFTER coins named after it were already launched (search delay): check every Flap coin created since the post, at once */
const recentCreates = db.prepare("SELECT token, name, symbol, created_ts FROM tokens WHERE created_ts >= ? AND created_ts IS NOT NULL");
XW.onPost = (p) => { try { for (const r of recentCreates.all(Math.floor(p.t / 1000) - 2)) { if (CZ.cands.has(r.token)) continue; const ms = r.created_ts * 1000; const lk = XW.created(r.token, r.name, r.symbol, Math.max(ms, p.t)); if (lk && lk.post === p.id) czCandidate(r.token, lk, ms, false); } } catch (e) { log("[cz] post check error: " + e.message); } };
const feedState = { lastLive: 0 }, applyErr = { n: 0, last: null }; /* one bad event never drops the rest of its block */
const feed = startFeed((blk) => { queue = queue.then(async () => { const now = Date.now();
    if (blk.live) { feedState.lastLive = now; engine.heartbeat(now, true); }
    for (const l of blk.logs) { const ev = decode(l); if (!ev) continue; let tr; try { tr = await apply(ev, blk); } catch (e) { applyErr.n++; applyErr.last = e.message; continue; } if (ev.k === "create" && blk.live) { try { const lk = XW.created(ev.token, ev.name, ev.symbol, blk.ms || now); if (lk && lk.secsAfterPost <= CZ.windowS) czCandidate(ev.token, lk, blk.ms || now); } catch {} }
      if (tr && CZ.cands.has(tr.mint)) czTrade(tr); if (!tr || !tr.bnbQuote) continue;
      engine.swap({ mint: tr.mint, sig: tr.tx, idx: tr.li, slot: tr.n, index: tr.li, t: Math.min(tr.t || now, now), owner: tr.owner, buy: tr.buy, sol: tr.usd / SOL_USD, price: tr.price, change: null, late: !blk.live }, now); }
    while (CZ.pending.length) czBuy(CZ.pending.shift()); })
    .catch((e) => console.error("[apply]", e.message)); },
  (n) => { reorgs.push({ n, at: Date.now() }); if (reorgs.length > 50) reorgs.shift(); strategy.reset(); });
setInterval(() => { const now = Date.now(); engine.gate = now - feedState.lastLive > 2000 ? "feed behind or silent (over 2 s) — no new buys" : null; engine.tick(now); }, 200);
setInterval(() => { for (const t of engine.traders) t.refreshBal().catch(() => {}); }, 15000);
/* website X links (owner 16 Dec 01:53): the coin's X post/account from GMGN for coins on the page — background, one GMGN call every 2 s at most */
setInterval(() => { const want = [...fastCoins(5).map((c) => c.token), ...(wallet ? (engine.status().opens || []).map((o) => o.mint) : []), ...signals.slice(-10).map((x) => x.mint)]; for (const t of want) if (!GM.xmap?.has(t)) { GM.xlink(t).catch(() => {}); break; } }, 2500);
// website buttons → data/cmd/<id>.json  { action: "sell", mint, frac: 1 | 0.5 }  (the website writes them; only the bot trades)
mkdirSync(DATA + "/cmd", { recursive: true });
setInterval(() => { let files = []; try { files = readdirSync(DATA + "/cmd").filter((f) => f.endsWith(".json")); } catch {} for (const f of files) { let c = null; try { c = JSON.parse(readFileSync(DATA + "/cmd/" + f, "utf8")); } catch {} try { unlinkSync(DATA + "/cmd/" + f); } catch {}
  if (!c || c.action !== "sell" || !/^0x[0-9a-f]{40}$/.test(c.mint || "")) continue; const k = engine.engines.findIndex((e) => e.pos?.mint === c.mint), e = engine.engines[k], tr = engine.traders[k]; let out;
  if (!e || !tr) out = { ok: false, why: "coin not held" }; else if (c.frac >= 1) { e.pos.hold = false; e.exit("sold by hand (SELL 100%)", e.pos.last, Date.now()); out = { ok: true, why: "sale sent" }; } else out = tr.sellPart(0.5);
  rec("commands.jsonl", { t: Date.now(), ...c, ...out }); log(`[cmd] ${c.action} ${c.frac} ${c.mint.slice(0, 10)}: ${out.why}`); } }, 500);
function status() { const f = feed.stats(), tok = db.prepare("SELECT COUNT(*) c, SUM(graduated) g, SUM(quote_known) q, SUM(created_n IS NOT NULL) seen FROM tokens").get();
  return { version: VERSION, mode: !wallet ? "WATCH-ONLY (no wallet)" : engine.armed() ? "ARMED — real orders" : "NOT ARMED (wallet ready, owner switch off)", at: new Date().toISOString(), upMin: +((Date.now() - T0) / 60000).toFixed(1), bnbUsd: +px.bnb.toFixed(2),
    feed: { blocks: f.blocks, live: f.live, history: f.history, liveAgeMs: { p50: f.p50, p95: f.p95, p99: f.p99 }, behind: f.behind, reorgs: f.reorgs, retries: f.retries, errors: f.errors, csHealthy: f.csHealthy, csDrops: f.csDrops, csStalls: f.csStalls, alcBlocks: f.alcBlocks, fallbackOn: f.fallbackOn, fallbackMs: f.fallbackMs, lastBlock: f.lastBlock, lastEmitAgoMs: Date.now() - f.lastEmit },
    usage: { chainstackRequests: meter.cs, alchemyCU: Math.round(meter.alc), publicnode: meter.pub, errors: meter.errors }, decoded: dstats, trades: ss,
    tokens: { known: Number(tok.c), seenCreated: Number(tok.seen), quoteKnown: Number(tok.q), graduated: Number(tok.g) }, fastCoins: fastCoins(5), reorgs: reorgs.slice(-5), engine: { signals: engine.st.signals, eligible: engine.st.eligible, blocked: engine.st.blocked, coins: strategy.coins.size, ready: strategy.since != null }, applyErrors: applyErr, trader: wallet ? engine.status() : null, gmgn: GM.status(), x: (({ recentPosts, ...r }) => r)(XW.status()) }; }
setInterval(() => { try { const tmp = STATUS + ".tmp"; writeFileSync(tmp, JSON.stringify(status())); renameSync(tmp, STATUS); } catch (e) { console.error("[status]", e.message); } }, 5000);
const LIVE = DATA + "/live.json";
setInterval(() => { try { const now = Date.now(), f = feed.stats(), st = wallet ? engine.status() : { armed: false, paused: "no wallet yet", bal: null, opens: [] };
  const live = { now, version: VERSION, bnbUsd: px.bnb, wallet: wallet?.address || null, armed: !!st.armed, paused: st.paused || null, bal: st.bal ?? null, dayPnlUsd: engine.dayPnl * SOL_USD, opens: st.opens || [], slots: SLOTS,
    feed: { lastLiveAgo: now - feedState.lastLive, p95: f.p95, behind: f.behind, csHealthy: f.csHealthy, fallbackOn: f.fallbackOn, lastBlock: f.lastBlock }, fast: fastCoins(10).map((c) => ({ ...c, created: tokenRow(c.token)?.created_ts ? tokenRow(c.token).created_ts * 1000 : null, graduated: !!tokenRow(c.token)?.graduated, tax: tokenRow(c.token)?.tax_bps ?? null })),
    signals: signals.slice(-80), alerts: alerts.slice(-20), gmgn: GM.status(), x: XW.status(), xlinks: GM.xlinks(), cz: { mode: CZ.mode, maxDay: CZ.maxDay, today: CZ.n, bought: CZ.bought, skipped: CZ.skipped, candidates: CZ.cands.size }, strategy: strategy.status([]), engine: { signals: engine.st.signals, eligible: engine.st.eligible, blocked: engine.st.blocked, ready: strategy.since != null, gate: engine.gate },
    cfg: { stakeUsd: TCFG.stakeUsd, maxTaxBps: TCFG.maxTaxBps, maxLossPct: TCFG.maxLossPct, buySlip: TCFG.buySlip, sellSlips: TCFG.sellSlips, dayLossUsd: DAY_LOSS_USD, perHour: PER_HOUR, slots: SLOTS, solUsd: SOL_USD, exit: LIVE_EXIT, quietS: BCFG.quietMs / 1000, minAgeMin: BCFG.minAgeMs / 60000, perCoinDay: BCFG.maxPerCoinDay, suspended: [...SUSPENDED], paper: PAPER_ON } };
  writeFileSync(LIVE + ".tmp", JSON.stringify(live)); renameSync(LIVE + ".tmp", LIVE); } catch (e) { console.error("[live]", e.message); } }, 1000);
setInterval(() => { const f = feed.stats(); console.log(`[1m] blocks ${f.blocks} live ${f.live} hist ${f.history} p95 ${f.p95}ms behind ${f.behind} trades ${ss.trades} usd ${Math.round(ss.usd)} creates ${ss.creates} grads ${ss.grads}`); }, 60000);
process.on("unhandledRejection", (e) => console.error("[unhandled]", redact(e?.message || e)));
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => { feed.saveCursor(); setTimeout(() => process.exit(0), 200); });
