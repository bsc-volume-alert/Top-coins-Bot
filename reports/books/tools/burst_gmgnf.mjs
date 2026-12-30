// READ-ONLY (13 Dec 2026): shows the GMGN fields the new 6–24 h filter will read (top 10, bundles, fees) on recent recorder snapshots.
import { readFileSync } from "node:fs"; const say = console.log;
const R = readFileSync("/root/burst/data/record.jsonl", "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((r) => r && r.kind === "gmgn" && !r.err && r.at === 0).slice(-6);
for (const g of R) { const i = g.info || {}, s = g.sec || {};
  say(JSON.stringify({ sym: i.symbol, total_fee: i.total_fee, trade_fee: i.trade_fee, top10_sec: s.top_10_holder_rate, hold: g.hold && { top10: g.hold.top10, bundler: g.hold.bundler, err: g.hold._err }, stat: i.stat, tags: i.wallet_tags_stat, fee_dist: i.fee_distribution, price: i.price && { price: i.price.price, mc: i.price.market_cap } }).slice(0, 1500)); }
