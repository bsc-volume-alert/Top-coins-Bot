// READ-ONLY (owner 16 Dec 17:44): one CSV row per real news-burst trade with the wallet evidence at the buy — for outside review (ChatGPT).
// No keys, no signatures, no wallet addresses: coin address, times, signal figures, result.
import { readFileSync } from "node:fs";
const T = readFileSync("/root/burst/data/trades.jsonl", "utf8").split("\n").map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((t) => t && !t.paper && Number.isFinite(t.pnl) && t.signal);
const H = ["buy_time_utc", "ticker", "mint", "book", "signal_window_s", "coin_age_min", "mcap_usd_at_buy", "buyers", "first_time_holders", "holder_unknown", "topping_up_est", "connected", "shared_funding", "repeat_cobuy", "established_wallets", "newly_seen_wallets", "unknown_wallets", "groups", "largest_group_share", "net_sol", "price_move", "evidence_truncated", "pnl_sol", "pct", "best_x_while_held", "held_s", "exit_reason", "buy_no_of_day"];
const q = (v) => v == null || (typeof v === "number" && !Number.isFinite(v)) ? "" : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
console.log("CSV_START"); console.log(H.join(","));
for (const t of T) { const s = t.signal, e = s.evidence || {}, b = e.buyers ?? s.buyers;
  console.log([new Date(t.fillT || t.t).toISOString().slice(0, 19), t.sym, t.mint, s.book, s.windowS, t.created ? Math.round((t.fillT - t.created) / 60e3) : "", Math.round(t.entry * 55), b, e.retained, e.holderUnknown, Number.isFinite(e.retained) ? b - e.retained - (e.holderUnknown || 0) : "", e.linked, e.fundingLinked, e.coBuyLinked, e.established, e.newlySeen, e.unknown, e.groups, e.largestShare?.toFixed(3), (+s.net).toFixed(2), (+s.move).toFixed(3), e.truncated ? 1 : 0, t.pnl.toFixed(5), t.pct?.toFixed?.(3), t.high && t.entry ? (t.high / t.entry).toFixed(2) : "", Math.round((t.heldMs ?? (t.exitT - t.fillT)) / 1e3), t.why, s.buyNo].map(q).join(",")); }
console.log("CSV_END");
