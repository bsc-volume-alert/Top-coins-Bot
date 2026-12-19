// READ-ONLY (14 Dec 12:33 owner: "do everything on a 50% stop? check the statistics"). Replays every real trade on GMGN 5-min candle CLOSES
// from our buy, with a trailing stop of 25/35/50/65%, for up to 12 h (still held at 12 h → valued at that close). Same method for every stop,
// so the comparison is fair; 5-min closes miss dips inside a candle, so real stops fire a little earlier and lower than shown.
import { readFileSync } from "node:fs"; import { randomUUID } from "node:crypto"; const say = console.log;
const key = (readFileSync("/root/older/.env", "utf8").match(/^GMGN_API_KEY=(.*)$/m) || [])[1]?.trim().replace(/^["']|["']$/g, "");
const T = readFileSync("/root/burst/data/trades.jsonl", "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((t) => t && !t.paper && t.exitT && Number.isFinite(Number(t.pnl)));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const STOPS = [0.25, 0.35, 0.5, 0.65], res = [];
for (const t of T) { const buy = t.fillT || t.t, end = Math.min(Date.now(), buy + 12 * 3600e3);
  const q = new URLSearchParams({ chain: "sol", address: t.mint, resolution: "5m", from: String(buy - 300e3), to: String(end), timestamp: String(Math.floor(Date.now() / 1000)), client_id: randomUUID() });
  let L = null; for (let k = 0; k < 3 && !L; k++) { try { const r = await fetch("https://openapi.gmgn.ai/v1/market/token_kline?" + q, { headers: { "X-APIKEY": key }, signal: AbortSignal.timeout(8000) }); if (r.status === 429) { await sleep(5000); continue; } L = (await r.json())?.data?.list; } catch {} } await sleep(1300);
  if (!Array.isArray(L) || L.length < 2) continue; const c = L.map((x) => ({ t: x.time, c: +x.close })).filter((x) => x.c > 0).sort((a, b) => a.t - b.t);
  const start = c.filter((x) => x.t <= buy).at(-1) || c[0], after = c.filter((x) => x.t > start.t), p0 = start.c; const out = {};
  for (const s of STOPS) { let hi = p0, x = null; for (const k of after) { hi = Math.max(hi, k.c); if (k.c <= hi * (1 - s)) { x = k.c / p0; break; } } out[s] = x ?? (after.at(-1)?.c ?? p0) / p0; }
  res.push({ sym: t.sym, ageH: (buy - t.created) / 3600e3, book: t.signal?.book || "classic", real: 1 + Number(t.pct) / 100, out }); }
say(`trades replayed: ${res.length} of ${T.length} (method: 5-min closes, 12 h max)`);
const sum = (a, s) => a.reduce((z, r) => z + 0.05 * (r.out[s] - 1), 0), won = (a, s) => a.filter((r) => r.out[s] > 1).length;
const tab = (n, a) => { say(`\n${n} · ${a.length} trades · actual result ${a.reduce((z, r) => z + 0.05 * (r.real - 1), 0).toFixed(3)} SOL`); for (const s of STOPS) say(`  stop ${String(s * 100).padStart(2)}% → won ${String(won(a, s)).padStart(3)} · net ${sum(a, s) >= 0 ? "+" : ""}${sum(a, s).toFixed(3)} SOL · avg ${(a.reduce((z, r) => z + r.out[s], 0) / (a.length || 1)).toFixed(2)}x · 2x+ ${a.filter((r) => r.out[s] >= 2).length}`); };
tab("ALL", res); tab("coins under 24 h", res.filter((r) => r.ageH < 24)); tab("coins 24 h+", res.filter((r) => r.ageH >= 24)); for (const b of ["momentum", "classic", "independent", "slow", "momentum5"]) { const a = res.filter((r) => r.book === b); if (a.length) tab("book " + b, a); }
say("\nBIGGEST DIFFERENCES 50% vs 35%:"); for (const r of [...res].sort((a, b) => Math.abs(b.out[0.5] - b.out[0.35]) - Math.abs(a.out[0.5] - a.out[0.35])).slice(0, 12)) say(`  ${String(r.sym).padEnd(12)} age ${r.ageH.toFixed(0).padStart(5)} h · 35% → ${r.out[0.35].toFixed(2)}x · 50% → ${r.out[0.5].toFixed(2)}x · actual ${r.real.toFixed(2)}x`);
