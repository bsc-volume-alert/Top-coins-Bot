// READ-ONLY (14 Dec 2026 09:52 owner: "are bigger/older coins' top 10 necessarily spread out? quick check").
// 1) every coin the recorder saw (GMGN snapshot at the signal): top 10 share by coin age and by market cap.
// 2) every real trade on a coin 24 h+ old: its top 10 at the buy and the result, split at 14%.
import { readFileSync } from "node:fs"; const say = console.log;
const rd = (f) => { try { return readFileSync("/root/burst/data/" + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
const R = rd("record.jsonl"), snaps = new Map();
for (const r of R) if (r.kind === "gmgn" && !r.err && r.info) { const st = r.info.stat || {}, t10 = Number(st.top_10_holder_rate); if (!Number.isFinite(t10)) continue;
  const created = r.info.creation_timestamp ? r.info.creation_timestamp * 1000 : null, price = Number(r.info.price?.price ?? r.info.price), sup = Number(r.info.circulating_supply ?? r.info.total_supply);
  const mc = Number(r.info.market_cap) || (price && sup ? price * sup : null); const a = snaps.get(r.mint) || []; a.push({ t: r.t, t10, ageH: created ? (r.t - created) / 3600e3 : null, mc, sym: r.info.symbol, holders: st.holder_count }); snaps.set(r.mint, a); }
const first = [...snaps.entries()].map(([m, a]) => ({ mint: m, ...a.sort((x, y) => x.t - y.t)[0] }));
const pct = (x) => (x * 100).toFixed(1) + "%", med = (v) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };
const band = (rows, name) => { const v = rows.map((r) => r.t10); if (!v.length) return say(`${name}: none`); say(`${name}: ${v.length} coins · middle top 10 ${pct(med(v))} · over 14%: ${v.filter((x) => x >= 0.14).length} (${Math.round(100 * v.filter((x) => x >= 0.14).length / v.length)}%) · over 12%: ${v.filter((x) => x >= 0.12).length}`); };
say(`coins with a GMGN top-10 reading at the signal: ${first.length}`);
say("\nBY AGE"); band(first.filter((r) => r.ageH != null && r.ageH < 6), "0–6 h"); band(first.filter((r) => r.ageH >= 6 && r.ageH < 24), "6–24 h"); band(first.filter((r) => r.ageH >= 24 && r.ageH < 168), "1–7 days"); band(first.filter((r) => r.ageH >= 168), "7 days+");
say("\nBY MARKET CAP (USD)"); band(first.filter((r) => r.mc < 100e3), "under $100K"); band(first.filter((r) => r.mc >= 100e3 && r.mc < 1e6), "$100K–1M"); band(first.filter((r) => r.mc >= 1e6 && r.mc < 10e6), "$1M–10M"); band(first.filter((r) => r.mc >= 10e6), "$10M+");
say("\nBY MARKET CAP, coins 24 h+ only"); const old = first.filter((r) => r.ageH >= 24); band(old.filter((r) => r.mc < 1e6), "24h+ under $1M"); band(old.filter((r) => r.mc >= 1e6 && r.mc < 10e6), "24h+ $1M–10M"); band(old.filter((r) => r.mc >= 10e6), "24h+ $10M+");
const T = rd("trades.jsonl").filter((t) => t.created && t.t && (t.fillT || t.t) - t.created >= 24 * 3600e3);
say(`\nREAL TRADES on coins 24 h+ old: ${T.length}`); const rows = [];
for (const t of T) { const a = (snaps.get(t.mint) || []).filter((s) => Math.abs(s.t - t.t) < 3 * 3600e3).sort((x, y) => Math.abs(x.t - t.t) - Math.abs(y.t - t.t))[0]; rows.push({ sym: t.sym, ageH: ((t.fillT || t.t) - t.created) / 3600e3, t10: a?.t10 ?? null, pnl: Number(t.pnl) || 0, x: 1 + (Number(t.pct) || 0) / 100 }); }
for (const r of rows.sort((a, b) => (b.t10 ?? -1) - (a.t10 ?? -1))) say(`  ${String(r.sym).padEnd(12)} age ${r.ageH.toFixed(0).padStart(4)} h · top10 ${r.t10 == null ? "  n/a" : pct(r.t10).padStart(6)} · ${r.x.toFixed(2)}x · ${r.pnl >= 0 ? "+" : ""}${r.pnl.toFixed(4)} SOL`);
const grp = (f, n) => { const g = rows.filter(f); const w = g.filter((r) => r.pnl > 0).length; say(`${n}: ${g.length} trades · ${w} won · net ${g.reduce((s, r) => s + r.pnl, 0).toFixed(4)} SOL`); };
say(""); grp((r) => r.t10 != null && r.t10 >= 0.14, "top 10 ≥ 14%"); grp((r) => r.t10 != null && r.t10 >= 0.12 && r.t10 < 0.14, "top 10 12–14%"); grp((r) => r.t10 != null && r.t10 < 0.12, "top 10 < 12%"); grp((r) => r.t10 == null, "no reading");
