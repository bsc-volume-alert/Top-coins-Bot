// BNB NEWS-BURST BOT — main process (pm2 "bnb-burst" on the BNB droplet only). STEP 1 = WATCH-ONLY: feed + decoder + token state + prices.
// No wallet, no orders. Status → /root/bnb-burst/data/status.json every 5 s (read by the website and the hourly update).
// usage: node run.mjs            (pm2)        node run.mjs status   (print the status file, redacted)
import { writeFileSync, renameSync, readFileSync, mkdirSync } from "node:fs";
import { VERSION, DATA } from "./config.mjs"; import { meter, redact } from "./rpc.mjs"; import { startFeed } from "./feed.mjs"; import { decode, dstats } from "./flap.mjs";
import { apply, ss, fastCoins, db } from "./state.mjs"; import { refreshBnb, px } from "./prices.mjs";
mkdirSync(DATA, { recursive: true }); const STATUS = DATA + "/status.json";
if (process.argv[2] === "status") { try { const s = JSON.parse(readFileSync(STATUS, "utf8")); console.log(redact(JSON.stringify(s, null, 1)).slice(0, 6000)); } catch (e) { console.log("no status yet: " + e.message); } process.exit(0); }
if (typeof WebSocket === "undefined") { console.error("needs Node 22+"); process.exit(1); }
const T0 = Date.now(); await refreshBnb(); console.log(`${VERSION} starting · BNB $${px.bnb.toFixed(2)}`);
let queue = Promise.resolve(), reorgs = [];
const feed = startFeed((blk) => { queue = queue.then(async () => { for (const l of blk.logs) { const ev = decode(l); if (ev) await apply(ev, blk); } }).catch((e) => console.error("[apply]", e.message)); },
  (n) => { reorgs.push({ n, at: Date.now() }); if (reorgs.length > 50) reorgs.shift(); });
function status() { const f = feed.stats(), tok = db.prepare("SELECT COUNT(*) c, SUM(graduated) g, SUM(quote_known) q, SUM(created_n IS NOT NULL) seen FROM tokens").get();
  return { version: VERSION, mode: "WATCH-ONLY (no wallet)", at: new Date().toISOString(), upMin: +((Date.now() - T0) / 60000).toFixed(1), bnbUsd: +px.bnb.toFixed(2),
    feed: { blocks: f.blocks, live: f.live, history: f.history, liveAgeMs: { p50: f.p50, p95: f.p95, p99: f.p99 }, behind: f.behind, reorgs: f.reorgs, retries: f.retries, errors: f.errors, csHealthy: f.csHealthy, csDrops: f.csDrops, csStalls: f.csStalls, alcBlocks: f.alcBlocks, fallbackOn: f.fallbackOn, fallbackMs: f.fallbackMs, lastBlock: f.lastBlock, lastEmitAgoMs: Date.now() - f.lastEmit },
    usage: { chainstackRequests: meter.cs, alchemyCU: Math.round(meter.alc), publicnode: meter.pub, errors: meter.errors }, decoded: dstats, trades: ss,
    tokens: { known: Number(tok.c), seenCreated: Number(tok.seen), quoteKnown: Number(tok.q), graduated: Number(tok.g) }, fastCoins: fastCoins(5), reorgs: reorgs.slice(-5) }; }
setInterval(() => { try { const tmp = STATUS + ".tmp"; writeFileSync(tmp, JSON.stringify(status())); renameSync(tmp, STATUS); } catch (e) { console.error("[status]", e.message); } }, 5000);
setInterval(() => { const f = feed.stats(); console.log(`[1m] blocks ${f.blocks} live ${f.live} hist ${f.history} p95 ${f.p95}ms behind ${f.behind} trades ${ss.trades} usd ${Math.round(ss.usd)} creates ${ss.creates} grads ${ss.grads}`); }, 60000);
process.on("unhandledRejection", (e) => console.error("[unhandled]", redact(e?.message || e)));
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => { feed.saveCursor(); setTimeout(() => process.exit(0), 200); });
