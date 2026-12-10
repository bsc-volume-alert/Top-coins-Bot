// main.mjs — older-coin paper project (spec older-2). PAPER ONLY: nothing here can sign or send a transaction.
// Env (values are never printed): OLDER_ENV file (default /root/older/.env), then /root/tracker/.env for keys already on the server.
//   RPC_WS / RPC_HTTP (any Solana RPC with WebSockets) — or HELIUS_API_KEY, from which both are built; GMGN_API_KEY;
//   OLDER_DB (default /root/older/older.db), OLDER_PORT (8793), OLDER_SITE_KEY (optional), OLDER_RES_MODE (pre|post), cost figures.
import { readFileSync, existsSync } from "node:fs";
for (const f of [process.env.OLDER_ENV || "/root/older/.env", "/root/tracker/.env"]) if (existsSync(f)) for (const l of readFileSync(f, "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ""); }
if (process.env.HELIUS_API_KEY) { process.env.RPC_WS ||= "wss://mainnet.helius-rpc.com/?api-key=" + process.env.HELIUS_API_KEY; process.env.RPC_HTTP ||= "https://mainnet.helius-rpc.com/?api-key=" + process.env.HELIUS_API_KEY; }
for (const k of ["RPC_WS", "RPC_HTTP"]) if (!process.env[k]) { console.error(`[older] ${k} is not set — cannot start the feed`); process.exit(1); }
const { Store } = await import("./store.mjs"); const { Engine } = await import("./engine.mjs");
const { startFeed, fs } = await import("./feed.mjs"); const { dec, IDL_PIN } = await import("./decoder.mjs");
const { startSolUsd, solUsd, sp } = await import("./solusd.mjs"); const { startBackfill, bf, gapRequests } = await import("./backfill.mjs");
const { inventory } = await import("./inventory.mjs"); const { gm, tokenInfoFirst, tokenInfoLate, tokenInfoRecord, tokenSecurity, gmgnOn, gmQueue } = await import("./gmgn.mjs"); const { parseAudit } = await import("./gates.mjs"); const { startWeb } = await import("./web.mjs");
const { verifyEntry, vf } = await import("./verify.mjs"); const { NEW_RULES: S_NEW_RULES, SPEC_VER, booksOf, GATES_11, NEW_BOOKS, POLICY_KEY, quotePlan, QUOTE_YOUNG_S: S_QUOTE_YOUNG_S, PAUSED, MODES, MODE_OLD: MODES_OLD } = await import("./spec.mjs"); const { riskStatus } = await import("./risk.mjs"); const { RISK_REFRESH_S } = await import("./spec.mjs");

const store = new Store(process.env.OLDER_DB || "/root/older/older.db");
const log = (s) => console.log(new Date().toISOString(), s);
const now0 = Date.now() / 1000, firstStart = store.firstStart(now0), lastSlot = new Map();
// the diagnostic account read applies to entries priced from a reconstructed pool state; routed-quote entries carry their quote evidence instead
// background measurement at every entry (never a filter): holder count and the provider's 5-minute / 1-hour statistics
const snapStats = { ok: 0, missing: 0, failed: 0 }; let Jx = null;
const snapshot = async (e) => { const want = e.decisionT; try { Jx ??= await import("./jupiter.mjs"); const r = await Jx.tokenStats(e.mint); e.snap = { decision_t: want, delay_s: +(r.req - want).toFixed(2), ...r }; r.ok ? snapStats.ok++ : snapStats.missing++; } catch (x) { snapStats.failed++; e.snap = { ok: false, decision_t: want, why: String(x.message).slice(0, 120) }; } store.saveEntry(e); };
// GMGN's token audit for every buy signal (owner 26 Nov 2026 00:43 UK): one queued token-security reading, stored on the entry with
// the time it was asked and answered. A background record like the snapshot above — it is never part of the decision, and it
// goes out as an ordinary call, behind the buy-checks. OLDER_AUDIT=0 switches it off.
const auditStats = { asked: 0, ok: 0, failed: 0 };
const audit = async (e) => { if (process.env.OLDER_AUDIT === "0" || !gmgnOn()) return; const t0 = Date.now() / 1000; auditStats.asked++;
  try { const a = parseAudit(await tokenSecurity(e.mint)); e.audit = { asked: t0, t: Date.now() / 1000, ...a }; auditStats.ok++; } catch (x) { auditStats.failed++; e.audit = { asked: t0, t: Date.now() / 1000, error: String(x.message).slice(0, 100) }; } store.saveEntry(e); };
let liveW = null; // LIVE TRADING (src/live/wire.mjs; owner 30 Nov 2026 22:27 UK): off unless the env file says LIVE=1
const engine = new Engine({ store, solUsd, log, firstStart, onEntry: (e) => { snapshot(e); audit(e); }, onFill: (e, c) => { liveW?.onFill(e).catch((x) => log(`[live] onFill error: ${String(x.message || x).slice(0, 120)}`)); if (e.exec !== "routed-quote" && !e.research /* HIT50-ALL research: no chain check (no extra calls) */) verifyEntry(e, c, { store, lastSlotOf: (m) => lastSlot.get(m) ?? null }); } });
const onEvent = engine.onEvent.bind(engine); engine.onEvent = (ev) => { if (ev.slot) lastSlot.set(ev.mint, ev.slot); const c = engine.coins.get(ev.mint); if (c) c.eventCount = (c.eventCount || 0) + 1; onEvent(ev); };
{ const { addClockBook } = await import("./migrate.mjs"); for (const f of ["HH-BREAK-4H"]) { const r = addClockBook(store, f, now0); if (r.added) log(`[older] ${f}: ${r.added} existing ${r.base} buys carried into the new book (${r.exact} versions unchanged, ${r.estimated} clock sales estimated from minute bars, ${r.live} still inside the clock)`); } }
engine.rebuy = process.env.OLDER_REBUY !== "0"; // buying again (older-9) — OLDER_REBUY=0 switches it off for a run
if (process.env.OLDER_BOOKS) { engine.setBooks(booksOf(process.env.OLDER_BOOKS)); log(`[books] ${process.env.OLDER_BOOKS}: ${engine.books.length} books make new buys — ${engine.books.join(", ")}`); } // older-11: unset = the legacy 29 (spec.mjs, booksOf)
// NEW-COIN BOOKS (spec NEW_COIN, newcoin.mjs): OLDER_NEWCOINS=1 adds the two books to the run's list. Unset = they do not exist for the run.
const NEWCOINS = process.env.OLDER_NEWCOINS === "1";
if (NEWCOINS) { engine.setBooks([...(engine.books ?? booksOf("")), ...NEW_BOOKS]); log(`[books] new-coin books ON: ${NEW_BOOKS.join(", ")} (coins measured at 5, 10, 15 and 20 minutes old; bought and sold on routed quotes)`); }
{ const P = await import("./page.mjs"); P.PAGE_OPTS.removed = true; } // spec REMOVED (owner 30 Nov 2026 12:09 UK): the follow-up books are off the page
if (NEWCOINS) { const { BACK_BOOKS, FEE_PER_10K, FARM_LOW, FOUND, HIT_ALL, COMEBACK, FAST_1H, PUMP30, MID, DIPBACK, TWEET } = await import("./spec.mjs"); engine.setBooks([...engine.books, ...BACK_BOOKS, FEE_PER_10K.book, FARM_LOW.family, FOUND.family, HIT_ALL.family, COMEBACK.family, FAST_1H.family, PUMP30.family, MID.family, DIPBACK.family, TWEET.family]); log(`[books] ${HIT_ALL.family} ON (research): every ${HIT_ALL.of} signal on paper; what the screen refuses is a research buy, never the wallet`); log(`[books] ${FOUND.family} ON: new coins the newest-coins list did not show (any-quote pump.fun pools from the feed; Jupiter top-traded / top-trending reconciliation), judged by the NEW look rules, bought by this book only (owner 30 Nov 17:10 UK)`); log(`[books] ${FARM_LOW.family} ON (buys in TRENCH only): holders ${FARM_LOW.holders.join("–")}, never traded $${FARM_LOW.vol_max_usd / 1000}K, market cap $${FARM_LOW.mc[0] / 1000}K–${FARM_LOW.mc[1] / 1000}K; all sold at $${FARM_LOW.target_usd / 1000}K; wallet row: only a ${FARM_LOW.safety_stop * 100}% stop under the buy (owner 30 Nov 12:31 UK)`); log(`[books] ${FEE_PER_10K.book} ON: a NEW-5M coin bought again only if its fees are ${FEE_PER_10K.min}+ SOL per $10K of the 1-hour volume (owner 30 Nov 00:44 UK)`); log(`[books] bought-back books ON: ${BACK_BOOKS.join(", ")} (a coin a NEW book bought and sold, bought back at $50K / $100K)`); } // spec BACK (owner 29 Nov 2026 17:29 UK)
if (PAUSED?.books?.length) { engine.pause(PAUSED.books); log(`[books] PAUSED since ${PAUSED.since} UK (no new buys, records kept): ${PAUSED.books.join(", ")}`); } // owner 29 Nov 2026 06:46 UK
// SAFE / DEGEN (spec MODES, owner 29 Nov 2026 07:27 UK): the mode chosen on the page, kept with every switch in <OLDER_OUT>/mode.json so a restart keeps it
const MODE_FILE = (process.env.OLDER_OUT || ".") + "/mode.json"; let modeRec = { mode: MODES.start, t: null, log: [] };
try { if (existsSync(MODE_FILE)) { const m = JSON.parse(readFileSync(MODE_FILE, "utf8")); if ([...MODES.modes, "confirm"].includes(MODES_OLD[m?.mode] || m?.mode)) modeRec = { mode: m.mode, t: m.t ?? null, log: Array.isArray(m.log) ? m.log.slice(-200) : [] }; } } catch (err) { log(`[mode] could not read ${MODE_FILE}: ${err.message}`); }
{ const { BOOK_MODE } = await import("./book.mjs"); BOOK_MODE.row = true; } // every new buy carries the wallet row that follows the mode (spec MODES)
// CONFIRM (owner 2 Dec 23:00 UK): the paper side runs as SLEEP; only the wallet waits for his BUY (src/live/wire.mjs)
const paperMode = (m) => (m === "confirm" ? "sleep" : m);
modeRec.mode = MODES_OLD[modeRec.mode] || modeRec.mode; engine.setMode(paperMode(modeRec.mode), modeRec.t ?? Date.now() / 1000); log(`[mode] ${modeRec.mode.toUpperCase()}${modeRec.mode === "sleep" ? " — every running book buys; half at 2x, then a 20% trail" : modeRec.mode === "trench" ? " — every running book buys; the wallet row sells nothing automatically (only his hand sales and the 24-hour limit)" : " — every running book buys"}`);
const setMode = async (m) => { if (m === "confirm" && !liveW) return { ok: false, why: "CONFIRM needs live trading (the wallet) — it is off" }; const r = engine.setMode(paperMode(m)); if (!r.ok) return r; if (liveW?.setConfirm) liveW.setConfirm(m === "confirm"); if (modeRec.mode !== m) { modeRec = { mode: m, t: r.t, log: [...modeRec.log, { mode: m, t: r.t }].slice(-200) }; try { const { writeFileSync } = await import("node:fs"); writeFileSync(MODE_FILE, JSON.stringify(modeRec)); } catch (err) { log(`[mode] could not save: ${err.message}`); } log(`[mode] switched to ${m.toUpperCase()} on the page`); } return { ok: true, mode: m, t: modeRec.t }; };
const modeView = () => ({ mode: modeRec.mode, t: modeRec.t, log: modeRec.log.slice(-20), safe_off: MODES.safe_off, skipped: engine.stats.safeSkipped || 0, buying: (engine.books || []).filter((f) => !engine.inactive.has(f)) }); // buying = the books that make new buys right now (owner 11:17 UK: "which ones are we using?")
// older-11: the owner's gates. OLDER_GATES=older-11 → one GMGN token-info reading per buy signal, sent ahead of the history repair
// (which then leaves GMGN_RESERVE units of the reported allowance untouched, default 2); the buy is filled only if the reading
// arrived by the time of the buy and passes. Unset → nothing is asked and nothing is gated (the behaviour of older-10).
if (process.env.OLDER_GATES) { if (process.env.OLDER_GATES !== "older-11") throw new Error(`unknown OLDER_GATES "${process.env.OLDER_GATES}"`);
  engine.gates = GATES_11; engine.readGate = (mint) => tokenInfoFirst(mint, Number(process.env.GMGN_FIRST_WAIT_MS ?? 300)); gm.reserve = Number(process.env.GMGN_RESERVE ?? 2);
  // LABEL (default) or CANCEL: OLDER_GATE_MODE=label → every signal is bought as before and labelled with the verdict (the
  // baseline stays intact and the checks are compared on the same buys); =cancel → a buy that fails or has no reading is cancelled.
  const gmode = (process.env.OLDER_GATE_MODE || "").trim() || "label"; if (gmode !== "label" && gmode !== "cancel") throw new Error(`unknown OLDER_GATE_MODE "${gmode}"`);
  engine.gateMode = gmode; if (gmode === "label") engine.readGateLate = (mint) => tokenInfoLate(mint);
  log(`[gates] older-11 gates ON (${gmode}): one GMGN reading per buy signal; history repair leaves ${gm.reserve} allowance units for them`); }
// older-11: the age from which the books that normally start at 8 hours are evaluated in this run (spec MIN_AGE_11_S). Unset = 8 hours.
if (process.env.OLDER_MIN_AGE_H) { const h = Number(process.env.OLDER_MIN_AGE_H); if (!(h >= 0 && h <= 8)) throw new Error(`OLDER_MIN_AGE_H must be a number from 0 to 8, not "${process.env.OLDER_MIN_AGE_H}"`); engine.minAgeS = h * 3600; log(`[books] the 8-hour books are evaluated from ${h} hours old in this run`); }
store.since(now0); // "counting since" is fixed at START-UP, when a book or stop first exists on this database — not at the first page view
store.restore(engine);
// WARM RESTART (warm.mjs): after a planned stop the price memory is read back, so the hour-scale books do not start empty.
// The time away stays an unobserved gap. Not used by a bounded validation run.
const { saveWarm, loadWarm } = await import("./warm.mjs"); const WARM_FILE = (process.env.OLDER_DB || "/root/older/older.db") + ".warm";
// older-11, A NEW RUN ON A NEW DATABASE: the price memory the previous run wrote at its stop can be carried in once
// (OLDER_WARM_FROM = that run's snapshot file), so the hour-scale books do not wait hours for history. Only on the very first
// start of this database (it has never been alive) and only when it has no snapshot of its own. What the other run decided
// (its one-buy marks) is NOT carried — warm.mjs, `fresh`. The same 60-second limit applies; older than that = cold start.
const carry = !existsSync(WARM_FILE) && process.env.OLDER_WARM_FROM && existsSync(process.env.OLDER_WARM_FROM) && store.lastAlive() == null;
const warm = process.env.OLDER_RUN_MINUTES || process.env.OLDER_WARM === "0" ? { loaded: false, why: "switched off" } : carry ? loadWarm(process.env.OLDER_WARM_FROM, engine, Date.now() / 1000, { fresh: true }) : loadWarm(WARM_FILE, engine);
log(warm.loaded ? `[older] warm ${carry ? "start of a new run (price memory carried from the previous run; none of its buys or one-buy marks)" : "restart"}: price memory of ${warm.coins} coins read back, ${warm.age_s} s after the stop${warm.skipped ? ` (${warm.skipped} skipped: observation method changed)` : ""}` : `[older] cold start: ${warm.why}`);
engine.restartGap(store.lastAlive(), now0, { warm: warm.loaded });
// planned stop (pm2 restart/stop sends SIGINT): every open position's peak is saved and the last-alive time is written first,
// so a planned restart loses nothing and its gap is measured from the real stop
let stopping = false; for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => { if (stopping) return; stopping = true; const tStop = Date.now() / 1000; try { const n = store.tx(() => engine.flush()); store.heartbeat(tStop); log(`[older] ${sig}: ${n} open positions saved, stopping`); } catch (e) { log("[older] save on stop failed: " + e.message); }
  if (!process.env.OLDER_RUN_MINUTES && process.env.OLDER_WARM !== "0") try { const w = saveWarm(WARM_FILE, engine, tStop); log(`[older] price memory saved for the next start: ${w.coins} coins, ${(w.bytes / 1e6).toFixed(1)} MB, ${w.ms} ms`); } catch (e) { log("[older] price memory NOT saved (the next start will be cold): " + e.message); }
  process.exit(0); });
// the entry window: OLDER_ENTRIES_UNTIL (unix seconds, or an ISO date) — after it nothing new is opened; open positions, their
// exits and the 24-hour runner tracking carry on until every included position is complete
if (process.env.OLDER_ENTRIES_UNTIL && process.env.OLDER_ENTRIES_UNTIL.trim()) { const v = process.env.OLDER_ENTRIES_UNTIL; engine.entriesUntil = /^\d+$/.test(v) ? Number(v) : Date.parse(v) / 1000; log(`[older] entry window closes ${new Date(engine.entriesUntil * 1000).toISOString()}`); }
let COMMIT = process.env.OLDER_COMMIT || null; try { const { execSync } = await import("node:child_process"); COMMIT = COMMIT || execSync("git rev-parse HEAD", { cwd: new URL(".", import.meta.url).pathname, stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch {}
store.db.prepare("INSERT INTO feed (t, ev, detail) VALUES (?,?,?)").run(now0, "start", `commit ${COMMIT || "unknown"}`);
await startSolUsd();
const J = await import("./jupiter.mjs");
// HISTORY REPAIR CAN BE SWITCHED OFF WITHOUT A RESTART (second opinion, 4: an isolated measurement of the provider's allowance
// needs the only other consumer of it out of the way): OLDER_REPAIR=0, or a file named repair.off in $OLDER_OUT — create it to
// pause, remove it to resume. While paused nothing is asked of GMGN for history; the hour-scale books simply know less.
let repOffAt = 0, repOff = false; const repairPaused = () => { if (process.env.OLDER_REPAIR === "0") return true; const n = Date.now(); if (n - repOffAt > 5000) { repOffAt = n; const was = repOff; repOff = !!process.env.OLDER_OUT && existsSync(process.env.OLDER_OUT + "/repair.off"); if (was !== repOff) log(`[backfill] history repair ${repOff ? "PAUSED (repair.off present)" : "resumed"}`); } return repOff; };
const backfill = startBackfill({ engine, store, jup: J, log, paused: repairPaused });
engine.needCreation = (mint) => backfill.want(mint, 2);
const { WSOL } = await import("./decoder.mjs"); const pools = store.loadPools(WSOL); // SOL-quoted pools only (feed.mjs, BOUNDED MEMORY)
let discoverSink = null; // set once the new-coin books start (spec FOUND): the feed hands in any-quote pump.fun pools
const OLD_PAUSED = (await import("./spec.mjs")).OLD_BOT_PAUSED === true; // spec OLD_BOT_PAUSED (owner 6 Dec 13:15 UK): save Helius
const feed = OLD_PAUSED ? null : startFeed({ engine, store, backfill, pools, log, onDiscover: (d) => { try { discoverSink?.(d); } catch {} } });
if (OLD_PAUSED) log("[older] OLD BOT PAUSED (spec OLD_BOT_PAUSED): no pool feed, no new-coin looks, no new cards — website and live wallet sales stay on");
// DIAGNOSTICS ONLY (no decision reads this): where the memory is. Recomputed at most once a minute.
let sizesAt = 0, sizesV = null;
const sizes = () => { const now = Date.now(); if (sizesV && now - sizesAt < 60000) return sizesV; sizesAt = now;
  let raw = 0, bars = 0, bfb = 0, wallets = 0, withData = 0, anchors = 0, withBreaks = 0, ownGaps = 0; for (const c of engine.coins.values()) { const sr = c.series; raw += sr.raw.length; bars += sr.bars.size; bfb += sr.bf.size; if (sr.raw.length || sr.bars.size) withData++; if (sr.anchor) anchors++; if (sr.own.length) { withBreaks++; ownGaps += sr.own.length; } for (const b of sr.bars.values()) wallets += b.buyers.size; }
  const m = process.memoryUsage(), mb = (x) => Math.round(x / 2 ** 20);
  return (sizesV = { rss_mb: mb(m.rss), heap_used_mb: mb(m.heapUsed), heap_total_mb: mb(m.heapTotal), external_mb: mb(m.external), coins: engine.coins.size, coins_with_data: withData, raw_obs: raw, live_bars: bars, backfill_bars: bfb, buyer_wallets: wallets, anchors, coins_with_price_breaks: withBreaks, price_breaks_on_record: ownGaps, entries_in_memory: engine.entries.size, dirty_bars: engine.dirtyBars?.size ?? null, ...feed ? feed.sizes() : null }); };

// initial discovery of existing pools: on first start, then once a day
async function runInventory() {
  try { const { watch } = await inventory({ store, solUsd, log }); for (const w of watch.sort((a, b) => Math.abs(Math.log(a.mc / 150000)) - Math.abs(Math.log(b.mc / 150000)))) { engine.coin(w.mint, { pool: w.pool }); backfill.want(w.mint, w.mc >= 20000 && w.mc <= 1e6 ? 1 : 3); } }
  catch (e) { log("[inventory] failed: " + e.message); }
}
const inv0 = store.db.prepare("SELECT v FROM meta WHERE k='inventory'").get();
if (!inv0 || Date.now() - Date.parse(JSON.parse(inv0.v).at) > 86400e3) runInventory();
setInterval(runInventory, 86400e3);

// EVENT-LOOP DELAY and CPU (validation protocol; Codex's review of 161d545): measured inside the process by Node's own
// monitor (10 ms resolution), kept as one line per minute — mean, 99th percentile, maximum — for the last 3 hours. One
// HTTP probe a minute from outside cannot establish the maximum. Counters restart with the process: every status carries
// the process start time and its own uptime so results are worked out per process lifetime, never across a restart.
const { monitorEventLoopDelay } = await import("node:perf_hooks"); const eld = monitorEventLoopDelay({ resolution: 10 }); eld.enable();
const loopMin = []; let cpu0 = process.cpuUsage(), cpuT0 = Date.now();
setInterval(() => { const c = process.cpuUsage(cpu0), dt = Date.now() - cpuT0; loopMin.push({ t: Math.round(Date.now() / 1000), mean_ms: +(eld.mean / 1e6).toFixed(2), p99_ms: +(eld.percentile(99) / 1e6).toFixed(1), max_ms: +(eld.max / 1e6).toFixed(1), cpu_pct: dt ? +(((c.user + c.system) / 1000 / dt) * 100).toFixed(1) : null });
  if (loopMin.length > 180) loopMin.shift(); eld.reset(); cpu0 = process.cpuUsage(); cpuT0 = Date.now(); }, 60000).unref?.();
const loopStatus = () => ({ resolution_ms: 10, minutes: loopMin.length, worst_max_ms: loopMin.length ? Math.max(...loopMin.map((x) => x.max_ms)) : null, worst_p99_ms: loopMin.length ? Math.max(...loopMin.map((x) => x.p99_ms)) : null, last: loopMin.slice(-60), current_minute_max_ms: +(eld.max / 1e6).toFixed(1) });
// clock: scheduled fills/exits every 100 ms (1 s and 0.7 s delays need a fine clock); bars, memory, heartbeat each minute
setInterval(() => engine.tick(Date.now() / 1000), 100);
let gapsSeen = engine.cov.gaps.length; // SIGNAL-coverage gaps (reconnects, late spells, silences): the list hour-scale windows are checked against — see backfill.gapRequests
setInterval(() => {
  const t = Date.now() / 1000; engine.prune(t); store.heartbeat(t);
  { const gr = gapRequests(engine.cov.gaps, gapsSeen); gapsSeen = gr.seen;
    if (gr.requests.length) { const mints = [...engine.byMint.keys()].filter((m) => engine.byMint.get(m).size); for (const [m, c] of engine.coins) if (c.series.lastPx && c.series.lastPx * c.supply >= 20000 && c.series.lastPx * c.supply <= 1e6) mints.push(m); const list = [...new Set(mints)]; for (const [a, b] of gr.requests) backfill.patchGap(a, b, list); } }
}, 60000);
setInterval(() => { const n = store.retention(Date.now() / 1000); if (n) log(`[retention] ${n} old bars removed`); }, 3600e3);

// ---- Solana-wide adapter (launchpad- and exchange-neutral): sampled prices + routed quotes through Jupiter. Off unless OLDER_SOLANA_WIDE=1.
const { Poller } = await import("./polled.mjs"); const { classifyMintAccount, TOKEN_2022 } = await import("./risk.mjs"); const { rpc } = await import("./feed.mjs");
let poller = null;
if (process.env.OLDER_SOLANA_WIDE === "1" && engine.gates) log("[older] Solana-wide adapter NOT started: this run uses the owner's gates, which are applied on the live method only — a sampled coin is never bought ungated");
else if (process.env.OLDER_SOLANA_WIDE === "1") {
  poller = new Poller({ engine, jup: J, store, log, hotEvery: Number(process.env.OLDER_HOT_S || 10), coldEvery: Number(process.env.OLDER_COLD_S || 60), quoteFast: Number(process.env.OLDER_QUOTE_FAST_S || 2), quoteSlow: Number(process.env.OLDER_QUOTE_SLOW_S || 10) });
  log(`[older] sampled coins restored to the watch list: ${poller.restore()}`);
  poller.start();
  log("[older] Solana-wide adapter ON (Jupiter polling + routed quotes)");
}
// ---- NEW-COIN BOOKS: the look / measure / buy loop, and a quote reader OF THEIR OWN that does nothing but price their open
// buys — no discovery, no price sampling (the Solana-wide adapter, when it is on, keeps its own list and never samples these
// coins). A buy whose every row is sold is followed for its highs after the sale through batched token data, not quotes: two hours after the last sale (spec NEW_RUNNER_S, NEW_FOLLOW_S).
let newcoins = null;
if (NEWCOINS) { const { NewCoins } = await import("./newcoin.mjs");
  const own = engine.onOwnership, qSlow = Number(process.env.OLDER_QUOTE_SLOW_S || 10), qPlan = quotePlan(Number(process.env.JUP_RPS || (process.env.JUP_API_KEY ? 1 : 0.5)), qSlow), quoter = new Poller({ engine, jup: J, store, log, quoteFast: Number(process.env.OLDER_QUOTE_FAST_S || 2), quoteSlow: qSlow, quoteYoung: Number(process.env.OLDER_QUOTE_YOUNG_S || qPlan.young), quoteBudget: Number(process.env.OLDER_QUOTE_BUDGET || qPlan.budget), quotePar: Number(process.env.OLDER_QUOTE_PAR || qPlan.par), runnerEvery: Infinity }); log(`[quotes] open positions: bought in the last ${S_QUOTE_YOUNG_S / 60} minutes every ${quoter.quoteYoung} s, older ones every ${quoter.quoteYoung}–${qSlow} s inside ${quoter.quoteBudget} requests a minute, ${quoter.quotePar} at a time`); engine.onOwnership = own; // a buy whose every row is sold is not quoted at all: its 24-hour high is estimated from token data, all such buys in one request (newcoin.mjs, runnerPass) // the adapter's own hook stays in place
  newcoins = new NewCoins({ engine, jup: J, quoter, store, log, rules: S_NEW_RULES, file: process.env.OLDER_OUT ? `${process.env.OLDER_OUT}/newcoins-${process.env.OLDER_RUN_NAME || "run"}.json` : null,
    // ahead of the history repair, like the other books' readings, waiting out a short pause of the allowance; if that request
    // cannot be sent or is refused, ONE ordinary queued request follows (the coin is bought only if it answers within NEW_GMGN_WAIT_S)
    readInfo: (mint) => tokenInfoFirst(mint, Number(process.env.NEWCOIN_GMGN_WAIT_MS ?? 5000)).catch(() => tokenInfoLate(mint, 25_000)), // the fallback is dropped unsent once the 30 s check has (nearly) given up (5 Dec)
    readEvidence: process.env.NEWCOIN_EVIDENCE === "0" ? null : (mint) => tokenInfoRecord(mint), // a near miss is read for the record in the ordinary lane, never ahead of a buy's reading (spec NEW_EVIDENCE)
    readRisk: async (mint) => classifyMintAccount((await rpc("getMultipleAccounts", [[mint], { encoding: "jsonParsed" }]))?.value?.[0]) });
  const back = newcoins.restore(); if (OLD_PAUSED) log("[new coins] paused (spec OLD_BOT_PAUSED): kept for the page and lookups only"); else { quoter.startQuotes(); newcoins.start();
  discoverSink = (d) => newcoins.discover(d.mint, "feed", { quote: d.quote, pool: d.pool }); // spec FOUND: any-quote pump.fun pools from the feed
  engine.onLine = (mint, mc, t, sawUnder) => newcoins.runnerHit(mint, mc, t, sawUnder); // the runners list: a measured new coin that reaches $100K on the pool feed (spec RUN_LINE_USD)
  // THE RUNNERS WATCHER (runwatch.mjs; owner's go 28 Nov 2026 21:31 UK): coins the pool feed cannot see, read once a minute in Jupiter's background floor lane. Recording only.
  if (process.env.OLDER_RUNWATCH !== "0") { const { RunWatch } = await import("./runwatch.mjs"); const rw = new RunWatch({ engine, store, log, prices: (m, o) => J.prices(m, o), onHit: (mint, cap, t, below, ev) => newcoins.runnerHit(mint, cap, t, below, "price", ev) });
    newcoins.watcher = rw; setInterval(() => { try { rw.tick(); } catch (e) { log("[runners watch] " + e.message); } }, 5000).unref?.(); } }
  if (!OLD_PAUSED) log(`[new coins] started: the newest coins are read every ${(await import("./spec.mjs")).NEW_LOOK_S} s and measured at 5, 10, 15 and 20 minutes old${back ? `; ${back} open new-coin buys back on the quote list` : ""}`); }
// TRANSFER RESTRICTIONS are read from the chain for BOTH observation methods, whether or not the sampled adapter is on (ninth
// review, A): coins with a position first, then coins a decision is waiting on, then — every RISK_REFRESH_S — coins we hold,
// because a fee can be raised while a position is open. One getMultipleAccounts call per round (risk.riskReadOnce). Until a
// coin's token program and extensions are known it is not entered (engine._decide).
(async () => { const { riskReadOnce } = await import("./risk.mjs"); const { RISK_REFRESH_S } = await import("./spec.mjs");
  while (true) { let n = 0; try { n = await riskReadOnce(engine, store, rpc, Date.now() / 1000, RISK_REFRESH_S); } catch {} await new Promise((r) => setTimeout(r, n ? 250 : 1000)); } })();
const inv = () => { try { return JSON.parse(store.db.prepare("SELECT v FROM meta WHERE k='inventory'").get()?.v || "null"); } catch { return null; } };
// the reserve reading counts as validated only when the owner sets OLDER_RES_VALIDATED=1 after reviewing docs/tx-validation.json
const valid = () => (process.env.OLDER_RES_VALIDATED === "1" ? { by: "OLDER_RES_VALIDATED" } : null);
// older-11: a run that chose its books shows only those on the site (page.mjs, web.mjs); a run that did not shows every book, as before
const runInfo = () => (engine.books ? { name: process.env.OLDER_RUN_NAME || null, books: engine.books, gates: !!engine.gates, gate_mode: engine.gates ? engine.gateMode : null, rebuy: engine.rebuy, min_age_h: engine.minAgeS / 3600, sampled: !!poller, newcoins: NEWCOINS } : null);
let lastDump = null; // how long each part of the last status dump held the program (set by dump() below, shown as status.dump)
// TWITTER ON EVERY LOOKUP (owner 5 Dec 14:38 UK): the token data's link when the bot has none, then the biggest linked account and its followers
const twCache = new Map(); // the page refreshes an open lookup every 5 s: one Twitter reading per coin per 10 minutes
// FAST LOOKUP (owner 5 Dec 16:57 UK: "it must be rapid"): never waits — returns the Twitter reading when it is ready (null until then) and starts it in the background; the page's 5-s refresh picks it up
const twitterLookup = (mint, link) => { let h = twCache.get(mint); if (!h || Date.now() - h.at > 600_000) { h = { at: Date.now(), v: null }; twCache.set(mint, h); if (twCache.size > 500) twCache.delete(twCache.keys().next().value); twitterRead(mint, link).then((v) => { h.v = v; }, () => { h.v = { tweet: { why: "Twitter not read" } }; }); } return h.v; };
const twitterRead = async (mint, link) => { let tw = link; if (!tw) { const J = await import("./jupiter.mjs"); const a = await Promise.race([J.tokens([mint]), new Promise((r) => setTimeout(r, 4000))]).catch(() => null); const t = Array.isArray(a) ? a[0] : null; if (t?.twitter) tw = t.twitter; }
  const { tweetCheck } = await import("./tweet.mjs"); const v = await tweetCheck(mint, tw).catch(() => null);
  return { twitter: tw ?? null, tweet: v?.ok && v.best ? { best: v.best, accounts: (v.accounts || []).slice(0, 4) } : { why: v?.ok ? "no Twitter account found" : "Twitter not read" } }; };
// FLIP BOOKS (owner 6 Dec 2026 14:35 UK): the six flipski-style books on PumpPortal's stream — PAPER REHEARSAL (src/flip/flip.mjs).
// The PumpPortal key is read from /root/pumpportal/key.json (made on the server, never printed); without it only launches are seen.
let flip = null; try { const { Flip } = await import("./flip/flip.mjs"); const { default: WebSocket } = await import("ws"); let ppKey = null; try { ppKey = JSON.parse(readFileSync("/root/pumpportal/key.json", "utf8")).apiKey || null; } catch {}
  const { Ledger } = await import("./flip/ledger.mjs"); const atlas = process.env.HELIUS_API_KEY ? "wss://atlas-mainnet.helius-rpc.com/?api-key=" + process.env.HELIUS_API_KEY : null;
  // HELIUS DECISION LEDGER (owner + ChatGPT 6 Dec 20:25 UK): the books decide only on the confirmed chain record (src/flip/ledger.mjs)
  const ledger = atlas && process.env.RPC_HTTP ? new Ledger({ WS: WebSocket, atlasUrl: atlas, rpcUrl: process.env.RPC_HTTP, log, onEvent: (m, e) => flip?.onLedger(m, e), onReady: (m, i) => flip?.onLedgerReady(m, i), onBreak: (m, w) => flip?.onLedgerBreak(m, w) }) : null;
  const { Enrich } = await import("./flip/enrich.mjs"); const { appendFileSync } = await import("node:fs"); const enrFile = (process.env.OLDER_OUT || ".") + "/flip-labels.jsonl";
  const enrich = process.env.RPC_HTTP ? new Enrich({ buyerSample: 0.05, gapMs: 250, rpcUrl: process.env.RPC_HTTP, prices: (m) => J.prices(m), solUsd, write: (o) => { try { appendFileSync(enrFile, JSON.stringify(o) + "\n"); } catch {} }, onOutcome: (m, min, o) => flip?.onOutcome(m, min, o) }) : null; // dev history, fresh early buyers, market cap at 5/15/60 min (owner 6 Dec 22:59 UK) — recorded only
  // THE LAUNCH CENSUS (owner 7 Dec 13:39 UK): one row per launch with fixed 20/30/60/120/180 s observations and outcomes to 60 min — recording only
  const { Census } = await import("./flip/census.mjs"); const cenFile = (process.env.OLDER_OUT || ".") + "/flip-census.jsonl", cenEvFile = (process.env.OLDER_OUT || ".") + "/flip-census-events.jsonl";
  const census = ledger && process.env.RPC_HTTP ? new Census({ solUsd, log, write: (o) => { try { appendFileSync(cenFile, JSON.stringify(o) + "\n"); } catch {} }, writeEvents: (o) => { try { appendFileSync(cenEvFile, JSON.stringify(o) + "\n"); } catch {} },
    readCurves: async (keys) => { const r = await fetch(process.env.RPC_HTTP, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getMultipleAccounts", params: [keys, { encoding: "base64" }] }) }); const j = await r.json(); if (!j.result) throw new Error(JSON.stringify(j.error || "no result").slice(0, 80));
      return j.result.value.map((a) => { const raw = a?.data?.[0], b = raw ? Buffer.from(raw, "base64") : null; if (!b || b.length < 49) return null; return { complete: b[48] === 1, vT: Number(b.readBigUInt64LE(8)) / 1e6, vS: Number(b.readBigUInt64LE(16)) / 1e9 }; }); } }) : null;
  const { LaunchLog } = await import("./flip/launchlog.mjs"); const llFile = (process.env.OLDER_OUT || ".") + "/flip-launches.jsonl"; const launchlog = new LaunchLog({ append: (s) => appendFileSync(llFile, s) }); // LAUNCH LOG (owner 8 Dec): every launch + migration announcement before the 1-SOL filter — recording only
  // STORY (owner 9 Dec 19:38 UK, step 1 — recording and paper only): the tweet behind every new coin read, graded by an AI model, copies grouped
  const { Story } = await import("./flip/story.mjs"); const { tweetRaw, userRaw } = await import("./tweet.mjs"); const stFile = (process.env.OLDER_OUT || ".") + "/flip-story.jsonl";
  const story = ledger ? new Story({ log, tweetRaw, userRaw, handlesFile: (process.env.OLDER_OUT || ".") + "/story-handles.json", write: (o) => { try { appendFileSync(stFile, JSON.stringify(o) + "\n"); } catch {} }, onGraded: (r) => { const L = flip?.recent.get(r.mint), c = flip?.coins.get(r.mint), curve = L?.m?.bondingCurveKey || c?.curve; if (!follow || !curve || !(c ? c.std : stdCurve(L.m))) return; follow.add({ mint: r.mint, curve, sym: r.sym, name: r.name, t0: r.t0, dev_sol: r.dev_sol, E: story.entry(r.mint) }); }, onGrade: (mint) => flip?.storyGrade(mint) }) : null;
  const { Follow } = await import("./flip/follow.mjs"); const { stdCurve } = await import("./flip/flip.mjs"); const follow = story && process.env.RPC_HTTP ? new Follow({ rpcUrl: process.env.RPC_HTTP, prices: (m) => J.prices(m), solUsd, file: (process.env.OLDER_OUT || ".") + "/flip-follow-state.json", write: (o) => { try { appendFileSync((process.env.OLDER_OUT || ".") + "/flip-follow.jsonl", JSON.stringify(o) + "\n"); } catch {} } }) : null; // the 4-hour narrative follow (owner 10 Dec 23:42 UK)
  if (follow) { setInterval(() => follow.tick(), 15000).unref?.(); log("[follow] 4-hour narrative follow on — " + follow.coins.size + " coins carried over"); }
  if (story) log(`[story] recording on — AI key ${story.st.aiKey ? "found" : "MISSING (stories recorded without a grade)"}`);
  flip = new Flip({ story, census, enrich, ledger, launchlog, solUsd, evalFile: (process.env.OLDER_OUT || ".") + "/flip-evals.jsonl", labelFile: (process.env.OLDER_OUT || ".") + "/flip-labels.jsonl", log, apiKey: ppKey, WebSocket, rpcUrl: process.env.RPC_HTTP || null, file: (process.env.OLDER_OUT || ".") + "/flip-state.json" }); if (ledger) ledger.start(); flip.follow = follow; flip.topWrite = (o) => { try { appendFileSync((process.env.OLDER_OUT || ".") + "/flip-top5.jsonl", JSON.stringify(o) + "\n"); } catch {} }; flip.start(); flip.startHelius(process.env.HELIUS_API_KEY ? "wss://atlas-mainnet.helius-rpc.com/?api-key=" + process.env.HELIUS_API_KEY : null); log(`[flip] FLIP books started (paper rehearsal) — PumpPortal key ${ppKey ? "found" : "MISSING: launches only"}`); } catch (e) { log("[flip] NOT started: " + e.message); }
const web = startWeb({ flip, port: Number(process.env.OLDER_PORT || 8793), store, engine, run: runInfo, twitter: twitterLookup, lookup: (mint) => (newcoins ? newcoins.lookup(mint) : { on: false }), runners: () => (newcoins ? newcoins.runnersView() : { on: false }), sell: (id, frac) => { const r = engine.manualSell(id, frac); if (r.ok && liveW) liveW.onHand(id, frac).catch(() => {}); return r; }, /* a hand sale of the paper buy a real position follows sells the same share for real */ real: () => liveW,  writeOff: (id) => engine.writeOff(id), ban: (name, on) => engine.setBan(name, on), setMode, status: () => ({ live: liveW ? liveW.view() : { on: false }, mode: modeView(), dump: lastDump, bans: engine.bans.view(), started: now0, first_start: firstStart, commit: COMMIT, run: process.env.OLDER_RUN_NAME || null, entries_until: engine.entriesUntil, idl: IDL_PIN,
  process: { pid: process.pid, started_at: now0, uptime_s: Math.round(process.uptime()), cpu_user_s: +(process.cpuUsage().user / 1e6).toFixed(1), cpu_system_s: +(process.cpuUsage().system / 1e6).toFixed(1) }, event_loop: loopStatus(),
  feed: { ...fs, lag_ms_avg: fs.lagN ? Math.round(fs.lagMsSum / fs.lagN) : null }, stream: engine.streamStatus(Date.now() / 1000), risk_reader: { ...riskStatus(engine, Date.now() / 1000, RISK_REFRESH_S), fee_unknown_evaluations: engine.stats.feeUnknown || 0, fee_unknown_coins: engine.stats.feeUnknownCoins || 0, cancelled_at_fill: engine.stats.cancelledAtFill || 0 }, engine: { ...engine.stats, coins: engine.coins.size, open: [...engine.byMint.values()].reduce((s, x) => s + x.size, 0), feed_gaps: engine.feedCov.gaps.length, usd_down: engine.usdDown },
  books: engine.books ?? "legacy", gates: engine.gates ? "older-11" : "off", gate_mode: engine.gates ? engine.gateMode : null, repair_paused: repairPaused(), rebuy: engine.rebuy, min_age_h: engine.minAgeS / 3600, decoder: { ...dec }, tx_validation: valid(), verify: { ...vf }, snapshots: { ...snapStats }, audits: { ...auditStats }, sol: { ...sp }, gmgn: { calls: gm.calls, errors: gm.errors, limited: gm.limited, banned: gm.banned, first: { ...gm.first }, held_back: gm.held_back, reserve: gm.reserve, refill_s: gm.refill_s ?? null, limited_repair: gm.limited_repair || 0, queue: gmQueue(), repair_yielded: gm.repair_yielded || 0, lastErr: gm.lastErr, rate_headers: gm.headers }, backfill: { ...bf }, backfillQ: backfill.size(), jupiter: { ...J.ju, key: !!process.env.JUP_API_KEY, rps: Number(process.env.JUP_RPS || (process.env.JUP_API_KEY ? 1 : 0.5)) }, poller: poller ? { ...poller.stats, cadence_avg_s: poller.stats.cadence.n ? +(poller.stats.cadence.sum / poller.stats.cadence.n).toFixed(1) : null, hot_s: poller.hotEvery, cold_s: poller.coldEvery } : null, inventory: inv(), newcoins: newcoins ? newcoins.status() : null, mem_mb: Math.round(process.memoryUsage().rss / 2 ** 20), sizes: sizes() }) });
liveW = await (await import("./live/wire.mjs")).bootLive({ engine, log, env: process.env, spec: (await import("./spec.mjs")).LIVE });
// WALLET WATCH: switched OFF at the owner's request (5 Dec 23:46 UK: "cancel the alerts"); src/walletwatch.mjs kept for later
if (flip && liveW?.lc) { try { const { FlipLive } = await import("./flip/live.mjs"); flip.live = new FlipLive({ lc: liveW.lc, balNow: liveW.balNow, log }); const a = flip.live.armed(); log(`[flip live] ready — ${a.auto ? "AUTOMATIC" : a.left > 0 ? a.left + " supervised buy(s) armed" : "OFF (no real buys)"}`); } catch (e) { log("[flip live] NOT started: " + e.message); } } // FLIP LIVE (owner 6 Dec 23:24 UK): the same single signer and journal as the old live part
if (liveW?.setConfirm) liveW.setConfirm(modeRec.mode === "confirm"); // CONFIRM survives a restart (the mode file) // LIVE TRADING (src/live/wire.mjs bootLive — the same code its startup test runs)
log(`[older] started, spec ${SPEC_VER}, paper only`);

// ---- monitoring copy: every 5 minutes the dashboard's own data is written to $OLDER_OUT/pub/state.json (no keys in it);
// scripts/publish.sh pushes that folder to the GitHub branch "older-data" so the run can be watched and reviewed remotely
if (process.env.OLDER_OUT && !process.env.OLDER_RUN_MINUTES) {
  const { writeFileSync, mkdirSync } = await import("node:fs"); const dir = process.env.OLDER_OUT + "/pub"; mkdirSync(dir, { recursive: true }); const { mkRow, saleRows, followRow } = await import("./page.mjs"); const { FOLLOW_BOOKS } = await import("./spec.mjs");
  // entries.json: EVERY entry of this database in compact form (state.json only carries the latest 40), so results can be worked
  // out per coin and per entry over the whole run. Returns are fractions of cost; null = not closed. Keys: t20…t40 = pure trail,
  // h20…h40 = sell half at 2× then trail, and the same with an x suffix for the stall-exit versions (CONT-STALL) and a k suffix for the 4-hour clock versions (HH-BREAK-4H).
  const compactOne = (e) => { const r = {}; for (const v of e.versions || []) r[POLICY_KEY[v.policy] + Math.round(v.stop * 100) + (v.stall === true ? "x" : v.stall ? "k" : "")] = v.exit?.ret == null ? null : +v.exit.ret.toFixed(4); /* the result lives on the exit record (v.exit.ret) — reading v.ret published every result as empty (fixed 21 Nov 13:30 UK) */ const wr = (e.versions || []).find((v) => v.policy === "mode"); if (wr) r.wallet = wr.exit?.ret == null ? null : +wr.exit.ret.toFixed(4); /* the WALLET row (policy "mode") under its own name: its key above is "NaN" (kept so older readers still work) */
    const w5 = e.features?.w5, s5 = e.snap?.stats5m, mv = {}; for (const c of e.cands || []) if (c.detail?.move_s != null) mv[c.family] = c.detail.move_s; return { id: e.id, mint: e.mint, sym: engine.coins.get(e.mint)?.info?.symbol ?? null, fee: e.token?.xfer_bps || 0, warm: e.warm_gap_s || 0, again: e.again ? Object.keys(e.again) : [], t: Math.round(e.decisionT), ag: e.ag, fam: e.families, mode: e.mode, pop: e.pop ?? null, status: e.status, mc: Math.round(e.signalMc || 0), delay: e.fill?.delay_s ?? null, max: e.runner?.maxX != null ? +e.runner.maxX.toFixed(3) : null, ret: r, chk: e.verify?.diff_quote != null ? +(e.verify.diff_quote * 100).toFixed(2) : null, flags: (e.flags || []).length,
      sale: saleRows(e) ?? null, /* quote-priced buys: how each sale was priced against its stop (page.mjs, saleRows) */
      mk: mkRow(e) ?? null, /* trading at the buy: volume, net buys, transactions, organic volume, volume / market cap (page.mjs, mkRow) */ holders: e.snap?.holders ?? null, liq_buy: e.features?.liq_usd != null ? Math.round(e.features.liq_usd) : undefined, liq0: e.liq0 ? Math.round(e.liq0.usd) : undefined, /* liquidity: the look's figure (token data) and the first live reading (price call) — to see whether the two calls measure the same thing */ hc5: s5?.holderChange ?? null, traders5: s5?.numTraders ?? null, b1: e.features?.w1?.buyers ?? null, b5: w5?.buyers ?? null, v5: w5?.vol_usd ?? null, top5: w5?.top_buyer_share ?? null, surge: e.features?.vol_surge5 ?? null, move_s: mv,
      hit: (e.cands || []).find((c) => c.detail?.line_usd != null && c.detail?.hit_t != null)?.detail ?? null, jfee: e.fill?.quote?.fee_bps ?? undefined, /* Jupiter's fee rate on a quote-priced fill (bps) — shows whether the platform fee is already inside the paper result */ research: e.research ? 1 : undefined, hit_all: e.hit_all ?? undefined, /* HIT50-ALL (spec HIT_ALL): research flag + the decision evidence frozen at the buy, so the forward test can be checked from published data */ man: e.manual ? { sales: (e.manual.sales || []).length, got: +(e.manual.got || 0).toFixed(4), closed: e.manual.closed ? { t: e.manual.closed.t, sol: +e.manual.closed.sol.toFixed(4), ret: e.manual.closed.ret, wo: e.manual.closed.written_off || undefined } : null } : undefined, /* his hand sales (owner's figures can be checked) */
      fol: FOLLOW_BOOKS.includes(e.families?.[0]) ? { ...(e.cands?.[0]?.detail ?? {}), paid: followRow(e).look?.paid ?? null, fv: followRow(e).look?.fv ?? null } : undefined, /* follow-up books (27 Nov): the look it followed with that look's figures, the trigger, and what it paid against the look's own buy */ /* HIT books (27 Nov): the line, the wait, the hit's cap and second, seconds since migration, volume since the pool opened, lateness of the judgement */
      // older-11: the provider reading the owner's gates were judged on (fractions 0–1; fees in SOL), its verdict and how long it took
      ...(e.gate ? { gate: { v: e.gate.verdict ?? null, ms: e.gate.ms ?? null, late: e.gate.late || undefined, timely: e.gate.timely || undefined, by: e.gate.by ? Object.fromEntries(Object.entries(e.gate.by).map(([f, x]) => [f, x.pass ? 1 : 0])) : undefined, retried: e.gate.retried || undefined, rule: e.gate.rule ?? undefined, err: e.gate.error ?? undefined, fails: e.gate.fails ?? undefined, dropped: e.gate.dropped ? Object.keys(e.gate.dropped) : undefined, opt: e.gate.options ?? undefined,
        ...(e.gate.reading ? { sells: e.gate.reading.sells_1h ?? null, /* GMGN's sells in the last hour — the HIT screen's own figure */ creator: e.gate.reading.creator ?? undefined, devf: e.gate.reading.dev_fields ?? undefined, top10: e.gate.reading.top10, bund: e.gate.reading.bundlers, ins: e.gate.reading.insiders, snip: e.gate.reading.snipers, fees: e.gate.reading.fees_sol, tw: e.gate.reading.twitter == null ? null : !!e.gate.reading.twitter, ath: e.gate.reading.ath_usd == null ? null : Math.round(e.gate.reading.ath_usd), holders: e.gate.reading.holders, phish: e.gate.reading.phishing ?? null, bot: e.gate.reading.bot_degen ?? null, fresh: e.gate.reading.fresh_wallets ?? null, gliq: e.gate.reading.liq_usd == null ? null : Math.round(e.gate.reading.liq_usd) } : {}) } } : {}),
      ...(e.audit && !e.audit.error ? { audit: { ok: e.audit.ok, of: e.audit.of, no_mint: e.audit.no_mint, no_blacklist: e.audit.no_blacklist, burnt: e.audit.burnt, top10_ok: e.audit.top10_ok } } : {}) }; };
  // THE STATUS FILES ARE WRITTEN IN PIECES (26 Nov 2026 13:45 UTC check: written in one go they held the whole program for
  // 1.2–1.9 s every 5 minutes — every buy is read from the database four times — and with positions now valued every 3 s that
  // was a hole of most of a look, at a random moment, in the pricing the paid Jupiter plan was bought for). Each file, and each
  // hundred buys of entries.json, is followed by a short pause in which quotes, sales and the clock run. Same files, same content.
  const breathe = (ms) => new Promise((r) => setTimeout(r, ms)); let dumping = false;
  // …and the buys are read ONCE per dump, fifty at a time (26 Nov 18:06 UTC: with each file reading all of them again the longest
  // hold was still 0.7–1.0 s and growing with the database).
  // MEASURED, 27 Nov 2026: every part of the dump is timed (tm: { part: { ms = total, max = longest single hold, n } }; book_rows includes its own
  // note_counts; state_build includes note_counts, book_rows, overlap, status and disk). The last dump's figures are published as status.dump, and a part
  // that held the program more than half a second is written to the log. Nothing else changes: same files, same content.
  const dump = async () => { if (dumping) return; dumping = true; const tm = {}, t00 = performance.now(), lap = (k, t0) => { const d = performance.now() - t0, r = (tm[k] ||= { ms: 0, max: 0, n: 0 }); r.ms = +(r.ms + d).toFixed(1); r.max = +Math.max(r.max, d).toFixed(1); r.n++; };
    try { const all = []; for (let last = 0; ;) { const tq = performance.now(), part = store.entriesAfter(last, 50); lap("entries_read", tq); if (!part.length) break; for (const e of part) all.push(e); last = part[part.length - 1].id; await breathe(15); }
      for (const pop of ["", "pumpswap-canonical", "solana-wide"]) { const tb = performance.now(), st = web.state(pop, all, tm); lap("state_build", tb); const tw = performance.now(); writeFileSync(`${dir}/state${pop ? "-" + pop : ""}.json`, JSON.stringify(st)); lap("state_write", tw); await breathe(150); }
      { const out = []; for (let i = 0; i < all.length; i += 50) { const tc = performance.now(); for (let k = i; k < Math.min(i + 50, all.length); k++) out.push(compactOne(all[k])); lap("entries_compact", tc); await breathe(15); }
        const tw = performance.now(); writeFileSync(`${dir}/entries.json`, JSON.stringify({ at: Date.now(), commit: COMMIT, run: process.env.OLDER_RUN_NAME || null, entries: out })); lap("entries_write", tw); await breathe(150); }
      const tr = performance.now(), rv = newcoins ? newcoins.runnersView() : null; if (newcoins) lap("runners_view", tr); const tn = performance.now();
      if (newcoins) writeFileSync(`${dir}/runners.json`, JSON.stringify({ commit: COMMIT, run: process.env.OLDER_RUN_NAME || null, note: "new coins the books measured that reached the line on the pool feed within the window of their creation, newest first, each with its checks and any buy; tally = per book and first failed rule: checks made since counting began, and how many of those coins reached the line", ...rv })); if (newcoins) lap("runners_write", tn); await breathe(150); const th = performance.now();
      if (newcoins) writeFileSync(`${dir}/newcoins.json`, JSON.stringify({ at: Date.now(), commit: COMMIT, run: process.env.OLDER_RUN_NAME || null, note: "every measurement of a new coin over the market-cap line, newest last (the last " + newcoins.history.length + "); ok = Jupiter-side rules, fees / top10 = the GMGN reading when one was asked for", records: newcoins.history })); if (newcoins) lap("newcoins_write", th); } catch (e) { log("[pub] " + e.message); }
    finally { dumping = false; lastDump = { at: Math.round(Date.now() / 1000), total_ms: Math.round(performance.now() - t00), parts: tm };
      const worst = Object.entries(tm).sort((a, b) => b[1].max - a[1].max)[0]; if (worst && worst[1].max > 500) log(`[pub] status dump: ${worst[0]} held the program ${Math.round(worst[1].max)} ms — ${Object.entries(tm).map(([k, v]) => `${k} ${Math.round(v.max)}`).join(", ")}`); } };
  setTimeout(dump, 60000); setInterval(dump, 300000);
  setInterval(() => { try { if (flip) writeFileSync(`${dir}/flip.json`, JSON.stringify(flip.view())); } catch (e) { log("[flip] pub: " + e.message); } }, 60000); // the FLIP books for the data branch
}

// ---- bounded validation run: OLDER_RUN_MINUTES=N writes a snapshot every minute to $OLDER_OUT/validation-run.json and exits after N minutes
if (process.env.OLDER_RUN_MINUTES) {
  const { writeFileSync } = await import("node:fs"); const N = Number(process.env.OLDER_RUN_MINUTES), outF = (process.env.OLDER_OUT || ".") + "/validation-run.json", snaps = [];
  let lagMax = 0, lastTick = Date.now(); setInterval(() => { const d = Date.now() - lastTick - 100; if (d > lagMax) lagMax = d; lastTick = Date.now(); }, 100); // event-loop backlog
  const snap = () => { const d = store.disk(), mb = fs.bytes / 1e6; snaps.push({ min: snaps.length, at: new Date().toISOString(), rss_mb: Math.round(process.memoryUsage().rss / 2 ** 20), heap_mb: Math.round(process.memoryUsage().heapUsed / 2 ** 20), db_mb: d.db_mb, wal_mb: d.wal_mb, free_gb: d.free_gb, bars: d.bars,
    feed: { connected: fs.connected, msgs: fs.msgs, mb: +mb.toFixed(1), helius_stream_credits: Math.round((mb / 0.1) * 2), events: fs.events, emitted: fs.emitted, failed_tx: fs.failedTx, dupes: fs.dupes, held: fs.held, replayed: fs.replayed, rejected: fs.rejected, non_canonical: fs.nonCanonical, non_sol: fs.nonSol, non_sol_quote_mints: Object.entries(fs.nonSolQuotes).sort((a, b) => b[1] - a[1]).slice(0, 8), lookup_fail: fs.lookupFail, lookup_errs: fs.lookupErrs, last_lookup_err: fs.lastLookupErr, non_sol_base_is_sol: fs.baseIsSol, discontinuities: fs.discontinuities, multi_event_tx: fs.multiEventTx, reconnects: fs.reconnects, lookup_calls: fs.lookupCalls, lag_ms_avg: fs.lagN ? Math.round(fs.lagMsSum / fs.lagN) : null },
    decoder: { ...dec }, engine: { ...engine.stats, coins: engine.coins.size, feed_gaps: engine.feedCov.gaps.length }, loop_lag_ms_max: lagMax, verify: { ...vf }, gmgn: { calls: gm.calls, limited: gm.limited }, backfill: { ...bf, queue: backfill.size() }, jupiter: { ...J.ju }, poller: poller?.stats ?? null, inventory: inv() }); lagMax = 0;
    writeFileSync(outF, JSON.stringify({ spec: SPEC_VER, minutes_planned: N, res_mode: dec.mode, note: "helius_stream_credits = 2 credits per 0.1 MB of WebSocket data received (Helius billing rule); RPC calls are extra and small", snaps }, null, 1)); };
  snap(); setInterval(snap, 60000); setTimeout(() => { snap(); log(`[older] validation run finished (${N} min) → ${outF}`); process.exit(0); }, N * 60000 + 500);
}
