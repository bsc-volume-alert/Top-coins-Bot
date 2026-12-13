// READ-ONLY STUDY (13 Dec 2026, owner: "sell at 2x, trailing stop, sell at 3x — what are the statistics showing… analyse all the coins we could
// have bought and didn't"). Every coin the news-burst bot BOUGHT or SKIPPED (no free slot) under the current rules (30-min age filter, from
// 03:31:49 UTC 13 Dec), one entry per coin per 30 minutes. Price path = GeckoTerminal 1-minute candles of the coin's top pool, for 3 hours after
// the signal. Every sell rule is run on the SAME coins:
//   entry = close of the signal's minute + 2% (our buys land ~0.2 s later, at a slightly higher price)
//   trailing stops: a candle's LOW is tested against the highest HIGH of EARLIER candles (so one candle can't make a new high and stop itself)
//   take-profit: a candle's HIGH reaching the target sells there; if the same candle also hits the stop, the stop is assumed first (cautious)
//   a sale fills 8% under the line it was decided at (today's real sales landed 2–16% under it; Uni −96% is a rug and is NOT modelled)
//   "no trades for 60 s" → a gap of 2+ minutes with no candle sells at the last close
//   each trade 0.05 SOL, minus 0.0016 SOL fees
// Minute candles are coarser than the bot's own prints: treat results as a COMPARISON between rules, not exact profits.
// usage: node burst_exits.mjs <database (unused)> [maxCoins=60] [skipFirst=0]   (GeckoTerminal allows ~30 calls a minute: ~25 coins per job)
import { readFileSync } from "node:fs"; const D = "/root/burst/data", MAX = Number(process.argv[3] || 60), OFF = Number(process.argv[4] || 0), FROM = Date.parse("2026-12-13T03:31:49Z"), say = console.log;
const rows = (f) => { try { return readFileSync(D + "/" + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
const uk = (t) => new Date(t).toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour12: false }).slice(0, 5);
const trades = rows("trades.jsonl").filter((t) => t.t >= FROM), eng = rows("engine.jsonl").filter((e) => e.t >= FROM && e.kind === "signal-skipped" && /position open|slots full/.test(e.why || "") && e.created && e.t - e.created >= 1800e3);
const cand = []; for (const t of trades) cand.push({ mint: t.mint, sym: t.sym, t: t.signal?.recv || t.t, bought: true, real: t.pct, why: t.why, age: t.created ? (t.t - t.created) / 60000 : null });
for (const e of eng.sort((a, b) => a.t - b.t)) { if (cand.some((c) => c.mint === e.mint && Math.abs(c.t - e.t) < 1800e3)) continue; cand.push({ mint: e.mint, sym: null, t: e.t, bought: false, age: (e.t - e.created) / 60000 }); }
cand.sort((a, b) => a.t - b.t); say(`coins: ${cand.length} (${cand.filter((c) => c.bought).length} bought, ${cand.filter((c) => !c.bought).length} skipped for lack of a slot) · studying up to ${MAX}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); let calls = 0; const gt = async (path) => { for (let k = 0; k < 4; k++) { await sleep(calls++ ? 2300 : 0); const r = await fetch("https://api.geckoterminal.com/api/v2" + path, { headers: { accept: "application/json" } }).catch(() => null); if (r?.status === 429) { await sleep(15000); continue; } if (!r || r.status !== 200) return null; return r.json().catch(() => null); } return null; };
const RULES = { "trail 35% (now)": { trail: 0.35 }, "trail 25%": { trail: 0.25 }, "trail 50%": { trail: 0.5 }, "sell at 2x, else trail 35%": { trail: 0.35, tp: 2 }, "sell at 3x, else trail 35%": { trail: 0.35, tp: 3 }, "half at 2x, rest trail 35%": { trail: 0.35, half: 2 }, "hold 30 min, no stop": { hold: 30 } };
function run(c, rule, entry) { // c: candles ascending [ts(s), o, h, l, c]; entry price; returns multiple (sale/entry before fees)
  let hi = entry, got = 0, left = 1, lastT = c[0]?.[0], lastC = entry; const slip = 0.92;
  for (const [ts, o, h, l, cl] of c) { const minsIn = (ts - c[0][0]) / 60;
    if (rule.hold != null) { if (minsIn >= rule.hold) return got + left * cl * slip / entry; continue; }
    if (ts - lastT >= 180) return got + left * lastC * slip / entry; // 2+ minutes with no trades
    const stop = hi * (1 - rule.trail); if (l <= stop) return got + left * stop * slip / entry;
    if (rule.tp && h >= entry * rule.tp) return got + left * entry * rule.tp * 0.97 / entry;
    if (rule.half && left === 1 && h >= entry * rule.half) { got += 0.5 * rule.half * 0.97; left = 0.5; }
    hi = Math.max(hi, h); lastT = ts; lastC = cl; }
  return got + left * lastC * slip / entry; } // still held at 3 h: valued at the last close
const tot = {}; for (const k of Object.keys(RULES)) tot[k] = { sol: 0, n: 0, won: 0, sB: 0, sS: 0 }; let done = 0;
for (const c0 of cand.slice(OFF, OFF + MAX)) {
  const pools = await gt(`/networks/solana/tokens/${c0.mint}/pools?page=1`); const pool = pools?.data?.[0]?.attributes?.address; if (!pool) { say(`${c0.mint.slice(0, 6)} no pool found`); continue; }
  if (!c0.sym) c0.sym = pools?.data?.[0]?.attributes?.name?.split(" / ")[0] || null;
  const t0 = Math.floor(c0.t / 1000), j = await gt(`/networks/solana/pools/${pool}/ohlcv/minute?aggregate=1&before_timestamp=${t0 + 3 * 3600}&limit=200&currency=usd&token=${c0.mint}`); const list = (j?.data?.attributes?.ohlcv_list || []).map((x) => x.map(Number)).sort((a, b) => a[0] - b[0]);
  const at = list.filter((x) => x[0] <= t0).at(-1), after = list.filter((x) => x[0] > t0); if (!at || after.length < 2) { say(`${c0.sym || c0.mint.slice(0, 6)} not enough candles`); continue; }
  const entry = at[4] * 1.02, peak = Math.max(...after.map((x) => x[2])) / entry, cells = []; done++;
  for (const [k, rule] of Object.entries(RULES)) { const m = run(after, rule, entry), sol = 0.05 * (m - 1) - 0.0016; tot[k].sol += sol; tot[k].n++; if (sol > 0) tot[k].won++; c0.bought ? (tot[k].sB += sol) : (tot[k].sS += sol); cells.push(`${(100 * (m - 1)).toFixed(0)}%`); }
  say([uk(c0.t), (c0.sym || c0.mint.slice(0, 6)).slice(0, 12).padEnd(12), c0.bought ? "BOUGHT" : "skipped", `age ${c0.age != null ? (c0.age >= 120 ? (c0.age / 60).toFixed(1) + " h" : Math.round(c0.age) + " min") : "?"}`, `peak in 3 h ${peak.toFixed(2)}x`, c0.bought ? `real ${(+c0.real).toFixed(0)}%` : "", "| " + cells.join(" · ")].join(" "));
}
say("\nrules, in order: " + Object.keys(RULES).join(" · "));
say(`\nTOTALS over ${done} coins (0.05 SOL each, after 0.0016 fees):`); for (const [k, v] of Object.entries(tot)) say(`  ${k.padEnd(28)} ${v.sol >= 0 ? "+" : ""}${v.sol.toFixed(4)} SOL · ${v.won}/${v.n} up · on coins bought ${v.sB >= 0 ? "+" : ""}${v.sB.toFixed(4)} · on coins skipped ${v.sS >= 0 ? "+" : ""}${v.sS.toFixed(4)}`);
say(`GeckoTerminal calls ${calls}`);
