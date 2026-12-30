// READ-ONLY (14 Dec 12:05 owner: "analyse how high the coin went after we sold, and whether the 35% stop / 60 s exit were right").
// For every real trade: GMGN 5-min candles from the buy to 6 h after the sale. All figures are ratios on GMGN's own price, so units match.
import { readFileSync } from "node:fs"; import { randomUUID } from "node:crypto"; const say = console.log;
const key = (readFileSync("/root/older/.env", "utf8").match(/^GMGN_API_KEY=(.*)$/m) || [])[1]?.trim().replace(/^["']|["']$/g, "");
const T = readFileSync("/root/burst/data/trades.jsonl", "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((t) => t && !t.paper && t.exitT && Number.isFinite(Number(t.pnl)));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const rows = [];
for (const t of T) { const buy = t.fillT || t.t, sold = t.exitT, end = Math.min(Date.now(), sold + 6 * 3600e3);
  const q = new URLSearchParams({ chain: "sol", address: t.mint, resolution: "5m", from: String(buy - 600e3), to: String(end), timestamp: String(Math.floor(Date.now() / 1000)), client_id: randomUUID() });
  let L = null; for (let k = 0; k < 3 && !L; k++) { try { const r = await fetch("https://openapi.gmgn.ai/v1/market/token_kline?" + q, { headers: { "X-APIKEY": key }, signal: AbortSignal.timeout(8000) }); if (r.status === 429) { await sleep(5000); continue; } const j = await r.json(); L = j?.data?.list; } catch {} } await sleep(1300);
  if (!Array.isArray(L) || !L.length) { rows.push({ t, ok: false }); continue; }
  const c = L.map((x) => ({ t: x.time, h: +x.high, o: +x.open, c: +x.close })).sort((a, b) => a.t - b.t);
  const at = (ts) => (c.filter((x) => x.t <= ts).at(-1) || c[0]); const pBuy = at(buy).c || at(buy).o, pSold = at(sold).c;
  const hi = (a, b) => Math.max(0, ...c.filter((x) => x.t + 300e3 > a && x.t <= b).map((x) => (process.argv[3] === "close" ? x.c : x.h)));
  rows.push({ t, ok: true, why: String(t.why || "").replace(/\d+%/, "35%"), book: t.signal?.book || "classic", ageH: (buy - t.created) / 3600e3, xHold: hi(buy, sold) / pBuy, x30: hi(sold, sold + 1800e3) / pSold, x6h: hi(sold, end) / pSold, xBuy6h: hi(sold, end) / pBuy, pnl: Number(t.pnl) }); }
const ok = rows.filter((r) => r.ok); say(`trades ${rows.length} · with GMGN candles ${ok.length}`);
const grp = (n, a) => { if (!a.length) return say(`${n}: none`); const f = (k, x) => a.filter((r) => r[k] >= x).length; say(`${n.padEnd(30)} ${String(a.length).padStart(3)} · after sale went 1.5x+ of sale price: 30 min ${f("x30", 1.5)}, 6 h ${f("x6h", 1.5)} · 2x+: 30 min ${f("x30", 2)}, 6 h ${f("x6h", 2)} · later beat 2x our BUY ${f("xBuy6h", 2)} · net ${a.reduce((s, r) => s + r.pnl, 0).toFixed(4)}`); };
say("\nBY WHY SOLD"); for (const w of [...new Set(ok.map((r) => r.why))]) grp(w, ok.filter((r) => r.why === w));
say("\nBY BOOK"); for (const b of [...new Set(ok.map((r) => r.book))]) grp(b, ok.filter((r) => r.book === b));
say("\nMOMENTUM by why sold"); for (const w of [...new Set(ok.map((r) => r.why))]) grp("momentum · " + w, ok.filter((r) => r.book === "momentum" && r.why === w));
say("\nBIGGEST RUNS AFTER WE SOLD (6 h high vs our BUY price)"); for (const r of [...ok].sort((a, b) => b.xBuy6h - a.xBuy6h).slice(0, 15)) say(`  ${String(r.t.sym).padEnd(12)} ${r.book.padEnd(11)} ${r.why.padEnd(22)} age ${r.ageH.toFixed(0).padStart(5)} h · high while held ${r.xHold.toFixed(2)}x · we got ${(1 + Number(r.t.pct) / 100).toFixed(2)}x · after sale 30 min ${r.x30.toFixed(2)}x / 6 h ${r.x6h.toFixed(2)}x of sale · 6 h high = ${r.xBuy6h.toFixed(2)}x our buy`);
say("\nWHAT-IF (rough, 5-min candles): if every losing trade had been held and the 6 h high reached, how many would have touched 1.0x (break-even) / 1.5x of our buy?"); const los = ok.filter((r) => r.pnl < 0); say(`  losers ${los.length} · later touched break-even ${los.filter((r) => r.xBuy6h >= 1).length} · touched 1.5x ${los.filter((r) => r.xBuy6h >= 1.5).length} · touched 2x ${los.filter((r) => r.xBuy6h >= 2).length}`);
for (const w of [...new Set(los.map((r) => r.why))]) { const a = los.filter((r) => r.why === w); say(`  losers sold by "${w}": ${a.length} · later reached break-even ${a.filter((r) => r.xBuy6h >= 1).length} · 1.5x ${a.filter((r) => r.xBuy6h >= 1.5).length} · 2x ${a.filter((r) => r.xBuy6h >= 2).length}`); }
