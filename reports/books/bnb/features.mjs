// Read-only: what did the young-coin RUNNERS look like at the moment of their buy signal, compared with the RUGS? (owner 16 Dec 09:43)
// Coins whose signal was refused only for being under 30 min old. Label: RUNNER = highest ≥ 3x within 6 h of the signal; RUG = never above 1.3x
// and now below 0.5x; the rest = MIDDLE. Features use ONLY trades up to the signal time (what the bot could have known then).
import { readFileSync } from "node:fs"; import { DatabaseSync } from "node:sqlite"; import { DATA } from "./config.mjs";
const db = new DatabaseSync(DATA + "/bnb.db", { readOnly: true });
const eng = readFileSync(DATA + "/engine.jsonl", "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
const first = new Map(); for (const e of eng) if (e.kind === "signal-skipped" && /under 30 min old/.test(e.why || "") && e.mint && e.price > 0 && !first.has(e.mint)) first.set(e.mint, e);
const tok = db.prepare("SELECT * FROM tokens WHERE token=?"), trd = db.prepare("SELECT * FROM trades WHERE token=? AND ts_ms<=? ORDER BY ts_ms");
const hi = db.prepare("SELECT MAX(price_usd) p FROM trades WHERE token=? AND ts_ms>=? AND ts_ms<=? AND price_usd>0 AND usd>=2.85"), last = db.prepare("SELECT price_usd p FROM trades WHERE token=? AND price_usd>0 ORDER BY ts_ms DESC LIMIT 1");
const THEME = /币安|binance|bnb|\bcz\b|赵长鹏|何一|羊/i;
const rows = [];
for (const e of first.values()) { const t = e.recv || e.t, k = tok.get(e.mint); if (!k?.created_ts) continue; const h = hi.get(e.mint, t, t + 6 * 3600e3)?.p, l = last.get(e.mint)?.p; if (!h) continue;
  const tr = trd.all(e.mint, t), buys = tr.filter((x) => x.side === "buy"), sells = tr.filter((x) => x.side === "sell");
  const bv = buys.reduce((a, x) => a + (x.usd || 0), 0), sv = sells.reduce((a, x) => a + (x.usd || 0), 0), byW = new Map(); for (const x of buys) byW.set(x.trader, (byW.get(x.trader) || 0) + (x.usd || 0));
  const top = Math.max(0, ...byW.values()), creatorSold = sells.some((x) => x.trader === k.creator), creatorBuy = buys.filter((x) => x.trader === k.creator).reduce((a, x) => a + (x.usd || 0), 0);
  const firstMin = buys.filter((x) => x.ts_ms <= k.created_ts * 1000 + 60e3);
  const f = { sym: k.symbol, hiX: h / e.price, nowX: l / e.price, ageMin: (t - k.created_ts * 1000) / 60e3, mcK: e.price * 1e6, buyers: byW.size, sellers: new Set(sells.map((x) => x.trader)).size, trades: tr.length,
    buyUsd: bv, sellPct: bv ? (100 * sv) / bv : 0, topBuyerPct: bv ? (100 * top) / bv : 0, creatorBuyUsd: creatorBuy, creatorSold, firstMinBuyers: new Set(firstMin.map((x) => x.trader)).size,
    tax: k.tax_bps, theme: THEME.test((k.name || "") + " " + (k.symbol || "")), book: e.book, sigBuyers: e.buyers, sigNetUsd: (e.net || 0) * 57, sigMove: (e.move || 0) * 100, win: e.windowS };
  f.label = f.hiX >= 3 ? "RUNNER" : f.hiX < 1.3 && f.nowX < 0.5 ? "RUG" : "MIDDLE"; rows.push(f); }
const med = (a) => { const s = a.filter((v) => Number.isFinite(v)).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
const pct = (a, f) => (a.length ? Math.round((100 * a.filter(f).length) / a.length) + "%" : "–");
const keys = [["ageMin", "age at signal (min)"], ["mcK", "market cap at signal ($K)"], ["buyers", "different buyers so far"], ["sellers", "different sellers so far"], ["trades", "trades so far"], ["buyUsd", "buy volume so far ($)"],
  ["sellPct", "sell volume as % of buy"], ["topBuyerPct", "biggest single buyer % of buying"], ["creatorBuyUsd", "creator's own buys ($)"], ["firstMinBuyers", "buyers in the first minute"], ["tax", "tax (bps)"], ["sigBuyers", "buyers in the signal window"], ["sigNetUsd", "net buying in signal window ($)"], ["sigMove", "price rise in signal window (%)"]];
const groups = ["RUNNER", "MIDDLE", "RUG"].map((g) => [g, rows.filter((r) => r.label === g)]);
console.log(`coins: ${rows.length} · ` + groups.map(([g, a]) => `${g} ${a.length}`).join(" · "));
console.log("MEDIANS        " + groups.map(([g]) => g.padStart(10)).join(""));
for (const [k, lab] of keys) console.log(lab.padEnd(40).slice(0, 40) + groups.map(([, a]) => String(med(a.map((r) => r[k]))?.toFixed?.(1) ?? "–").padStart(10)).join(""));
for (const [lab, fn] of [["creator sold before signal", (r) => r.creatorSold], ["Binance/CZ/羊 name", (r) => r.theme], ["book momentum5", (r) => r.book === "momentum5"], ["book classic", (r) => r.book === "classic"], ["book slow", (r) => r.book === "slow"], ["book momentum", (r) => r.book === "momentum"]])
  console.log(lab.padEnd(40) + groups.map(([, a]) => pct(a, fn).padStart(10)).join(""));
console.log("RUNNERS: " + groups[0][1].sort((a, b) => b.hiX - a.hiX).map((r) => `${r.sym} ${r.hiX.toFixed(1)}x age${r.ageMin.toFixed(0)}m b${r.buyers} top${r.topBuyerPct.toFixed(0)}% sell${r.sellPct.toFixed(0)}%`).join(" | "));
// candidate young-coin filters: how many runners / middles / rugs each would have let through
const F = { "no seller yet": (r) => r.sellers === 0, "creator bought under $150": (r) => r.creatorBuyUsd < 150, "10+ buyers in signal window": (r) => r.sigBuyers >= 10,
  "all three": (r) => r.sellers === 0 && r.creatorBuyUsd < 150 && r.sigBuyers >= 10, "no seller + creator < $150": (r) => r.sellers === 0 && r.creatorBuyUsd < 150, "no seller + 10 buyers": (r) => r.sellers === 0 && r.sigBuyers >= 10 };
console.log("FILTER (passes: RUNNER / MIDDLE / RUG)");
for (const [lab, fn] of Object.entries(F)) console.log(lab.padEnd(32) + groups.map(([, a]) => `${a.filter(fn).length}/${a.length}`.padStart(9)).join(""));
