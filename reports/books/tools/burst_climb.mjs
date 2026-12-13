// READ-ONLY STUDY (13 Dec 2026, owner 15:56: "test it out on today's coins and see what kind of statistics we would have got").
// Question: would a STEADY-CLIMB trigger (price up X times its lowest close of the last W minutes, coin 30+ min old) have caught coins like
// Punch earlier than the 10-second burst trigger, and would it have made money?
// Coins: every coin that had a burst signal today while 30+ min old (bought, skipped or refused) — the bot's own universe. Coins that climbed
// without ANY burst are not in it (the feed did not record them), so this is a test on coins the bot saw, not the whole market.
// Data: GeckoTerminal 1-minute candles of the coin's main pool for today, saved to /root/burst/data/candles/day-<mint>-<date>.json.
// Model (same as burst_grid.mjs): entry = trigger-minute close +2%; trailing stop 35% under the highest high since entry, sold 8% under the line;
// a 3-minute gap with no candle sells at the last close; 0.0016 SOL fees; 0.05 SOL a trade; after a sale, 30 min cooldown, max 2 a coin a day.
// The BURST row uses the same model entered at the minute of each real burst signal (30+ min old), so both rows are scored the same way.
// Output: one TRADE line per simulated trade (rule, coin, UK time, entry market cap $, result %, open?), then totals per rule.
// usage: node burst_climb.mjs <database (unused)> [maxCoins=150] [skipFirst=0]
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
const D = "/root/burst/data", C = D + "/candles", MAX = Number(process.argv[3] || 150), OFF = Number(process.argv[4] || 0), say = console.log;
const DAY0 = Date.parse(new Date().toISOString().slice(0, 10) + "T00:00:00Z"), TAG = new Date(DAY0).toISOString().slice(0, 10); mkdirSync(C, { recursive: true });
const rows = (f) => { try { return readFileSync(D + "/" + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
let ages = {}; try { ages = JSON.parse(readFileSync(D + "/ages.json", "utf8")); } catch {}
const created = new Map(), sigT = new Map(), sym = new Map();
for (const e of rows("engine.jsonl")) { if (!e.mint || (e.t || 0) < DAY0) continue; if (e.created) created.set(e.mint, e.created); if (e.kind !== "signal" && e.kind !== "signal-skipped") continue;
  const cr = e.created || created.get(e.mint); if (!cr || e.t - cr < 1800e3) continue; if (!sigT.has(e.mint)) sigT.set(e.mint, []); const L = sigT.get(e.mint); if (!L.length || e.t - L.at(-1) > 60e3) L.push(e.t); }
for (const t of rows("trades.jsonl")) if (t.t >= DAY0) { sym.set(t.mint, t.sym); if (t.created) created.set(t.mint, t.created); }
const mints = [...sigT.keys()].sort((a, b) => sigT.get(a)[0] - sigT.get(b)[0]);
say(`coins with a 30+ min burst today: ${mints.length} · this run ${OFF}–${OFF + MAX - 1}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); let calls = 0;
const gt = async (path) => { for (let k = 0; k < 4; k++) { await sleep(calls++ ? 2300 : 0); const r = await fetch("https://api.geckoterminal.com/api/v2" + path, { headers: { accept: "application/json" } }).catch(() => null); if (r?.status === 429) { await sleep(15000); continue; } if (!r || r.status !== 200) return null; return r.json().catch(() => null); } return null; };
const RULES = [{ name: "BURST (current trigger, same model)", burst: true }];
for (const W of [15, 30]) for (const X of [1.3, 1.5, 2]) RULES.push({ name: `CLIMB +${Math.round((X - 1) * 100)}% in ${W} min`, W, X });
const tot = RULES.map(() => ({ n: 0, up: 0, sol: 0, open: 0, coins: new Set() }));
const uk = (s) => new Date(s * 1000).toISOString().slice(11, 16);
function sell(c, i0, entry) { let hi = entry, lastT = c[i0][0], lastC = c[i0][4];
  for (let i = i0 + 1; i < c.length; i++) { const [ts, , h, l, cl] = c[i]; if (ts - lastT >= 180) return { x: lastC * 0.92 / entry, t: lastT };
    const stop = hi * 0.65; if (l <= stop) return { x: stop * 0.92 / entry, t: ts }; hi = Math.max(hi, h); lastT = ts; lastC = cl; }
  return { x: lastC * 0.92 / entry, t: lastT, open: true }; }
for (const mint of mints.slice(OFF, OFF + MAX)) {
  const f = `${C}/day-${mint}-${TAG}.json`; let d = null;
  if (existsSync(f)) { d = JSON.parse(readFileSync(f, "utf8")); }
  if (!d || Date.now() / 1000 - d.at > 10800) {
    const pools = await gt(`/networks/solana/tokens/${mint}/pools?page=1`), pool = pools?.data?.[0]?.attributes?.address; if (!pool) { say(`ROW ${mint.slice(0, 6)} nopool`); continue; }
    const j = await gt(`/networks/solana/pools/${pool}/ohlcv/minute?aggregate=1&limit=1000&currency=usd&before_timestamp=${Math.floor(Date.now() / 1000)}`);
    const list = (j?.data?.attributes?.ohlcv_list || []).filter((x) => x[0] * 1000 >= DAY0).sort((a, b) => a[0] - b[0]);
    d = { at: Math.floor(Date.now() / 1000), sym: pools.data[0].attributes.name?.split(" / ")[0], c: list }; writeFileSync(f, JSON.stringify(d)); }
  const c = d.c, name = (sym.get(mint) || d.sym || mint.slice(0, 6)).replace(/\s/g, "_").slice(0, 14);
  const cr = (ages[mint] && typeof ages[mint] === "number" ? ages[mint] : null) || created.get(mint) || null;
  if (c.length < 5) { say(`ROW ${name} nocandles`); continue; }
  RULES.forEach((r, ri) => { let free = 0, taken = 0;
    for (let i = 1; i < c.length && taken < 2; i++) { const ts = c[i][0]; if (ts * 1000 < free) continue; if (cr && ts * 1000 - cr < 1800e3) continue;
      let hit = false;
      if (r.burst) hit = sigT.get(mint).some((t) => t >= ts * 1000 && t < ts * 1000 + 60e3);
      else { let lo = Infinity, vol = 0; for (let k = i - 1; k >= 0 && c[k][0] >= ts - r.W * 60; k--) { lo = Math.min(lo, c[k][4]); vol += c[k][5] || 0; } hit = lo < Infinity && c[i][4] >= lo * r.X && vol >= 10000; }
      if (!hit) continue;
      const entry = c[i][4] * 1.02, out = sell(c, i, entry), pct = (out.x - 1) * 100, sol = 0.05 * (out.x - 1) - 0.0016;
      say(`TRADE ${ri} ${name} ${uk(ts)} $${Math.round(entry * 1e9 / 1000)}K ${pct.toFixed(1)}%${out.open ? " open" : ""} sold ${uk(out.t)}`);
      const T = tot[ri]; T.n++; T.sol += sol; if (sol > 0) T.up++; if (out.open) T.open++; T.coins.add(mint); taken++; free = out.t * 1000 + 1800e3; } });
}
say("TOTALS (0.05 SOL a trade, after fees)"); RULES.forEach((r, i) => say(`RULE ${i} ${r.name}: ${tot[i].n} trades on ${tot[i].coins.size} coins · ${tot[i].up} up · ${tot[i].sol.toFixed(3)} SOL · ${tot[i].open} still open`));
say(`GeckoTerminal calls ${calls}`);
