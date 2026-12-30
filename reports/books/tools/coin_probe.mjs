// READ-ONLY (30 Nov 2026, owner 15:45 UK: "why did we miss it… top 10, snipers, bundlers… find out"): everything about ONE coin the bot
// may never have seen — GMGN's reading now (top 10, bundlers, snipers, insiders, fees, holders, creation, launchpad), Jupiter's record
// (launchpad, first pool, holders, organic, 5-min / 1-hour stats), its 1-minute price path from creation (when it crossed $10K / $30K /
// $50K / $100K), and what the bot itself was doing at that moment (new-coin measurements around its creation; any note, buy or pool bar).
// Calls: GMGN token info once + up to 3 candle pages; Jupiter search once (10 credits). Opens the database read-only; changes nothing.
// API keys are read from the server's .env into this process only and are never printed.
// usage: node coin_probe.mjs <database> <mint>
import Database from "better-sqlite3";
import { readFileSync } from "node:fs";
try { for (const l of readFileSync("/root/older/.env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && process.env[m[1]] == null) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ""); } } catch {}
const { gcall } = await import("../src/gmgn.mjs");
const { parseInfo } = await import("../src/gates.mjs");
const db = new Database(process.argv[2], { readonly: true, fileMustExist: true }), mint = process.argv[3];
const uk = (t) => (t ? new Date(t * 1000).toISOString().replace("T", " ").slice(0, 19) + " UTC" : "-"), K = (x) => (x == null ? "-" : "$" + Math.round(x / 100) / 10 + "K");
const pc = (x) => (x == null ? "-" : (x * 100).toFixed(2) + "%");
let info = null; try { info = await gcall("/v1/token/info", { chain: "sol", address: mint }); } catch (e) { console.log("GMGN info error:", String(e.message).slice(0, 120)); }
const g = info ? parseInfo(info, null, /pump$/.test(mint)) : null;
console.log("== GMGN NOW ==");
if (g) {
  console.log(`symbol ${info.symbol ?? "-"} · name ${info.name ?? "-"} · launchpad ${g.launchpad ?? "-"} · created ${uk(g.created)} · pool opened ${uk(g.pool_opened)}`);
  console.log(`price $${g.price_usd ?? "-"} · market cap ${K(g.price_usd != null ? g.price_usd * (g.total_supply || 1e9) : null)} · ATH ${K(g.ath_usd)} · holders ${g.holders ?? "-"} · liquidity ${K(g.liq_usd)}`);
  console.log(`top 10 ${pc(g.top10)} · bundlers ${pc(g.bundlers)} · snipers ${pc(g.snipers)} · insiders ${pc(g.insiders)} · phishing ${pc(g.phishing)} · bots ${pc(g.bot_degen)} · fresh ${pc(g.fresh_wallets)} · dev holds ${pc(g.dev_hold)} · creator holds ${pc(g.creator_hold)} · creator status ${g.creator_status ?? "-"}`);
  console.log(`fees ${g.fees_sol ?? "-"} SOL · twitter ${g.twitter === null ? "unknown" : g.twitter || "none"} · vol 1h ${K(g.vol_1h)} · buys 1h ${g.buys_1h ?? "-"} · sells 1h ${g.sells_1h ?? "-"} · sniper wallets ${g.sniper_wallets ?? "-"} · bundler wallets ${g.bundler_wallets ?? "-"} · insider wallets ${g.insider_wallets ?? "-"}`);
} else console.log("no GMGN answer");
console.log("\n== JUPITER NOW ==");
try {
  const B = process.env.JUP_BASE || "https://api.jup.ag", r = await fetch(B + "/tokens/v2/search?query=" + mint, { headers: process.env.JUP_API_KEY ? { "x-api-key": process.env.JUP_API_KEY } : {}, signal: AbortSignal.timeout(10000) });
  const x = ((await r.json()) || []).find((y) => y.id === mint);
  if (!x) console.log("Jupiter does not return this coin (HTTP " + r.status + ")");
  else { const a = x.audit || {}, s5 = x.stats5m || {}, s1 = x.stats1h || {}, s24 = x.stats24h || {};
    console.log(`symbol ${x.symbol} · launchpad ${x.launchpad ?? "-"} · created ${x.createdAt ?? "-"} · first pool ${x.firstPool?.id ?? "-"} at ${x.firstPool?.createdAt ?? "-"} · graduated ${x.graduatedAt ?? "-"} (pool ${x.graduatedPool ?? "-"})`);
    console.log(`market cap ${K(x.mcap)} · holders ${x.holderCount ?? "-"} · liquidity ${K(x.liquidity)} · organic ${x.organicScore ?? "-"} (${x.organicScoreLabel ?? "-"}) · top holders ${a.topHoldersPercentage ?? "-"}% · dev ${x.dev ?? "-"} · dev mints ${x.devMints ?? "-"} · mint/freeze off ${a.mintAuthorityDisabled}/${a.freezeAuthorityDisabled} · suspicious ${a.isSus ?? "-"}`);
    for (const [n, s] of [["5 min", s5], ["1 hour", s1], ["24 h", s24]]) console.log(`  ${n}: price change ${s.priceChange ?? "-"}% · buy vol ${K(s.buyVolume)} · sell vol ${K(s.sellVolume)} · buys ${s.numBuys ?? "-"} · sells ${s.numSells ?? "-"} · traders ${s.numTraders ?? "-"} · net buyers ${s.numNetBuyers ?? "-"} · organic buyers ${s.numOrganicBuyers ?? "-"}`); }
} catch (e) { console.log("Jupiter error:", String(e.message).slice(0, 120)); }
const created = g?.created ? (g.created > 1e12 ? Math.floor(g.created / 1000) : g.created) : null;
if (created) {
  console.log("\n== PRICE PATH FROM CREATION (GMGN 1-minute candles; market cap = price × 1,000,000,000) ==");
  const bars = [];
  for (let a = created - 60; a < Math.min(created + 300 * 60, Date.now() / 1000); a += 100 * 60) {
    try { const d = await gcall("/v1/market/token_kline", { chain: "sol", address: mint, resolution: "1m", from: String(a * 1000), to: String((a + 6000) * 1000) });
      for (const c of d?.list || (Array.isArray(d) ? d : [])) bars.push({ t: Math.floor(Number(c.time) / 1000), h: Number(c.high), c: Number(c.close), v: Number(c.volume) || 0 }); } catch (e) { console.log("candles error:", String(e.message).slice(0, 100)); break; }
  }
  bars.sort((x, y) => x.t - y.t); const sup = g.total_supply || 1e9;
  for (const line of [10e3, 20e3, 30e3, 50e3, 100e3, 200e3, 500e3, 1e6]) { const b = bars.find((x) => x.h * sup >= line); console.log(`  first above ${K(line)}: ${b ? uk(b.t) + " (" + Math.round((b.t - created) / 60) + " min after creation)" : "not in the first " + Math.round(bars.length) + " minutes"}`); }
  for (const m of [5, 10, 15, 20, 30, 60]) { const b = bars.filter((x) => x.t <= created + m * 60).at(-1), v = bars.filter((x) => x.t <= created + m * 60).reduce((s, x) => s + x.v * x.c, 0);
    console.log(`  at ${m} min: market cap ${b ? K(b.c * sup) : "-"} · volume so far ~${K(v)} (candle volume × price; approximate)`); }
  const pk = bars.reduce((a, b) => (b.h > (a?.h ?? 0) ? b : a), null); if (pk) console.log(`  peak in the window: ${K(pk.h * sup)} at ${uk(pk.t)} (${Math.round((pk.t - created) / 60)} min after creation)`);
  console.log("\n== WHAT THE BOT WAS DOING AT ITS CREATION ==");
  const near = db.prepare("SELECT COUNT(*) n, COUNT(DISTINCT mint) c, MIN(t) a, MAX(t) z FROM nc_checks WHERE t BETWEEN ? AND ?").get(created, created + 25 * 60);
  console.log(`  new-coin measurements in the 25 min after its creation: ${near.n} of ${near.c} other coins (${uk(near.a)} → ${uk(near.z)}) — the new-coin poll ${near.n ? "WAS running" : "was NOT measuring anything"}`);
  const born = db.prepare("SELECT j FROM nc_checks WHERE t BETWEEN ? AND ? ORDER BY t").all(created + 4 * 60, created + 6 * 60).map((r) => { try { return JSON.parse(r.j); } catch { return null; } }).filter(Boolean);
  const cr = born.map((j) => j.created ?? j.c?.created ?? null).filter((x) => x != null).sort();
  console.log(`  coins the bot measured at their 5-minute look in that slot: ${born.length}${cr.length ? ", created " + uk(cr[0]) + " → " + uk(cr.at(-1)) : ""}`);
  const fd = db.prepare("SELECT t, ev, detail FROM feed WHERE t BETWEEN ? AND ? ORDER BY t").all(created - 600, created + 1800);
  console.log(`  feed events (outages, reconnects) from 10 min before to 30 min after: ${fd.length ? fd.map((f) => uk(f.t).slice(11, 19) + " " + f.ev).join(" · ") : "none"}`);
}
const n = db.prepare("SELECT COUNT(*) n FROM nc_checks WHERE mint = ?").get(mint).n, nn = db.prepare("SELECT COUNT(*) n FROM notes WHERE mint = ?").get(mint).n, ne = db.prepare("SELECT COUNT(*) n FROM entries WHERE mint = ?").get(mint).n, nb = db.prepare("SELECT COUNT(*) n FROM bars WHERE mint = ?").get(mint).n, nc = db.prepare("SELECT create_ts, first_seen FROM coins WHERE mint = ?").get(mint);
console.log(`\n== THE BOT'S OWN RECORD OF THIS COIN == new-coin measurements ${n} · notes ${nn} · buys ${ne} · pool bars ${nb} · coin row ${nc ? "yes (first seen " + uk(nc.first_seen) + ")" : "none"}`);
