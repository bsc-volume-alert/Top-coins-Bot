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
engine.suspended = SUSPENDED; /* Classic: real buying suspended (Solana owner decision 15 Dec 18:35) — signals recorded */
const DAY_LOSS_USD = Number(env.BNB_DAY_LOSS_USD || 6), PER_HOUR = Number(env.BNB_MAX_PER_HOUR || 3);
for (const e of engine.engines) Object.assign(e.cfg, LIVE_EXIT, { dayLoss: DAY_LOSS_USD / SOL_USD, maxPerHour: PER_HOUR, staleMs: 2500 }); /* staleMs: BSC blocks arrive in bursts (p99 0.75 s) — 2.5 s of silence = feed stale (Solana: 1 s of its much denser stream) */
const HSTART = Number(db.prepare("SELECT MIN(created_ts) m FROM tokens WHERE created_ts > 1600000000").get().m || 0) * 1000; /* history start: a Flap coin whose creation we never saw is older than this */
engine.ageOf = (m) => { const r = tokenRow(m); if (r?.created_ts > 0) return r.created_ts * 1000; return HSTART > 0 ? HSTART : undefined; };
const XW = new XWatch({ key: env.TWITTERAPI_KEY || "", dir: DATA, log, capUsd: Number(env.BNB_X_CAP_USD || 5) }).start(); /* CZ / Binance posts → linked coins, RECORD ONLY (owner 16 Dec 00:24) */
const GM = new Gmgn({ key: env.GMGN_API_KEY || "", file: DATA + "/gmgn.jsonl", log });
let wallet = null, sender = null; try { if (existsSync(WALLET_FILE)) { wallet = loadWallet(); sender = new Sender(wallet, log); } } catch (e) { alert("wallet file unreadable — no trading: " + e.message.slice(0, 80)); }
if (wallet) { engine.addTraders((e, k) => new Trader({ wallet, sender, engine: e, dir: DATA, flag: DIR + "/LIVE", log, gmgn: GM, tokenRow: freshRow, cfg: { posFile: k ? `position-${k + 1}.json` : "position.json" } })); log("[bnb] positions: " + (await engine.init())); }
else for (const e of engine.engines) e.onBuy = () => e.buyFailed("no wallet on the server yet — signal recorded only");
const feedState = { lastLive: 0 }, applyErr = { n: 0, last: null }; /* one bad event never drops the rest of its block */
const feed = startFeed((blk) => { queue = queue.then(async () => { const now = Date.now();
    if (blk.live) { feedState.lastLive = now; engine.heartbeat(now, true); }
    for (const l of blk.logs) { const ev = decode(l); if (!ev) continue; let tr; try { tr = await apply(ev, blk); } catch (e) { applyErr.n++; applyErr.last = e.message; continue; } if (ev.k === "create" && blk.live) { try { XW.created(ev.token, ev.name, ev.symbol, blk.ms || now); } catch {} } if (!tr || !tr.bnbQuote) continue;
      engine.swap({ mint: tr.mint, sig: tr.tx, idx: tr.li, slot: tr.n, index: tr.li, t: Math.min(tr.t || now, now), owner: tr.owner, buy: tr.buy, sol: tr.usd / SOL_USD, price: tr.price, change: null, late: !blk.live }, now); } })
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
    signals: signals.slice(-80), alerts: alerts.slice(-20), gmgn: GM.status(), x: XW.status(), xlinks: GM.xlinks(), strategy: strategy.status([]), engine: { signals: engine.st.signals, eligible: engine.st.eligible, blocked: engine.st.blocked, ready: strategy.since != null, gate: engine.gate },
    cfg: { stakeUsd: TCFG.stakeUsd, maxTaxBps: TCFG.maxTaxBps, maxLossPct: TCFG.maxLossPct, buySlip: TCFG.buySlip, sellSlips: TCFG.sellSlips, dayLossUsd: DAY_LOSS_USD, perHour: PER_HOUR, slots: SLOTS, solUsd: SOL_USD, exit: LIVE_EXIT, quietS: BCFG.quietMs / 1000, minAgeMin: BCFG.minAgeMs / 60000, perCoinDay: BCFG.maxPerCoinDay, suspended: [...SUSPENDED] } };
  writeFileSync(LIVE + ".tmp", JSON.stringify(live)); renameSync(LIVE + ".tmp", LIVE); } catch (e) { console.error("[live]", e.message); } }, 1000);
setInterval(() => { const f = feed.stats(); console.log(`[1m] blocks ${f.blocks} live ${f.live} hist ${f.history} p95 ${f.p95}ms behind ${f.behind} trades ${ss.trades} usd ${Math.round(ss.usd)} creates ${ss.creates} grads ${ss.grads}`); }, 60000);
process.on("unhandledRejection", (e) => console.error("[unhandled]", redact(e?.message || e)));
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => { feed.saveCursor(); setTimeout(() => process.exit(0), 200); });
