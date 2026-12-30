// READ-ONLY (29 Nov 2026): one book's buys with EVERY reading at the buy (GMGN gate reading incl. dev / creator / wallet counts, market stats,
// holders, liquidity) and the owner's hand sales on each buy (when, how much, at what multiple). Prints CSV. Changes nothing.
// usage: node book_export.mjs <database> <BOOK>
import Database from "better-sqlite3";
const db = new Database(process.argv[2], { readonly: true, fileMustExist: true }), BOOKS = new Set(process.argv[3].split(".")); // one book or several, joined by dots (the job channel allows only letters, digits, . _ -)
const G = ["top10", "bundlers", "insiders", "snipers", "fees_sol", "trade_fee_sol", "holders", "dev_hold", "creator_hold", "sniper_wallets", "insider_wallets", "bundler_wallets", "phishing", "bot_degen", "fresh_wallets", "liq_usd", "vol_1m", "vol_5m", "vol_1h", "buys_1h", "sells_1h", "swaps_5m", "swaps_1h", "created", "pool_opened"];
const r4 = (x) => (x == null || !isFinite(x) ? "" : Math.abs(x) >= 1000 ? Math.round(x) : +(+x).toPrecision(4));
console.log(["book", "id", "t", "mint", "sym", "mc", "max", "t20", "h20", "peak_held_t20", "hold_s_t20", "delay", "liq_buy", "twitter", "creator_status", "launchpad", ...G.map((g) => "g_" + g), "mk_vol", "mk_buys", "mk_sells", "mk_traders", "mk_netbuyers", "mk_org", "mk_holders", "mk_liq", "hand_sales", "hand_first_min", "hand_mult_avg", "hand_closed", "hand_net_sol"].join(","));
for (const row of db.prepare("SELECT json FROM entries WHERE status = 'filled' ORDER BY id").all()) { const e = JSON.parse(row.json); if (!BOOKS.has(e.families?.[0]) || !e.fill) continue;
  const g = e.gate?.reading || {}, s = e.snap || {}, h = s.stats1h || {}, v = (p, st) => (e.versions || []).find((x) => x.policy === p && x.stop === st), v20 = v("trail", 0.2), h20 = v("scale", 0.2);
  const m = e.manual, sales = m?.sales || [], mult = sales.length ? sales.reduce((a, x) => a + (x.share ? x.sol / (0.2 * x.share) : 0), 0) / sales.length : null;
  const ret = (x) => (x?.exit ? x.exit.ret : null);
  console.log([e.families[0], e.id, Math.round(e.fill.t), e.mint.slice(0, 8), (e.token?.symbol || "").replace(/[,\n]/g, " ").slice(0, 14), Math.round(e.signalMc || 0), r4(e.runner?.maxX), r4(ret(v20)), r4(ret(h20)), r4(v20?.maxX), r4(v20?.exit?.hold_s), r4(e.fill.delay_s), r4(e.features?.liq_usd),
    g.twitter == null ? "" : g.twitter ? 1 : 0, g.creator_status ?? "", g.launchpad ?? "", ...G.map((k) => r4(g[k])),
    r4((h.buyVolume || 0) + (h.sellVolume || 0)), r4(h.numBuys), r4(h.numSells), r4(h.numTraders), r4(h.numNetBuyers), r4((h.buyOrganicVolume || 0) + (h.sellOrganicVolume || 0)), r4(s.holders), r4(s.liq_usd),
    sales.length, sales.length ? r4((sales[0].t - e.fill.t) / 60) : "", r4(mult), m?.closed ? 1 : 0, m ? r4(m.net) : ""].join(",")); }
