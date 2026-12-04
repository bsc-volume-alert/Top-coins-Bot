// READ-ONLY (4 Dec 2026, owner 08:46 UK: "check how many late migrations have happened and how high they've become market cap wise").
// A pump.fun coin's canonical PumpSwap pool is first seen by the bot at its migration (coins.first_seen). LATE = created more than 1 h
// before that. For each migration in the last D days (default 3): curve age, market cap at migration, +2/+5/+10 min, and the highest
// market cap within 6 h after migration (one-minute bars, price × supply). Compared with ordinary (under 1 h) migrations.
// usage: node late_mig.mjs <database> [days]   — opens the database read-only; prints no key.
import Database from "better-sqlite3";
const a = process.argv.slice(2), dbp = a.find((x) => /\//.test(x) || /\.db$/.test(x)), D = Number(a.find((x) => /^\d+(\.\d+)?$/.test(x)) || 3);
const db = new Database(dbp, { readonly: true, fileMustExist: true }), now = Date.now() / 1000, since = now - D * 86400;
const sec = (t) => (t == null ? null : t > 1e12 ? t / 1000 : t);
const uk = (t) => new Date(t * 1000).toLocaleString("en-GB", { timeZone: "Europe/London", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const K = (x) => (x == null ? "-" : x >= 1e6 ? "$" + (x / 1e6).toFixed(2) + "M" : "$" + (x / 1000).toFixed(1) + "K");
const cols = db.prepare("PRAGMA table_info(bars)").all().map((c) => c.name); console.log("bars columns:", cols.join(","));
const s1 = db.prepare("SELECT mint, create_ts, first_seen, pump_origin, create_src, substr(info,1,300) i FROM coins WHERE pump_origin IS NOT NULL ORDER BY first_seen DESC LIMIT 2").all();
console.log("sample coins:", JSON.stringify(s1).slice(0, 900));
const b1 = db.prepare("SELECT * FROM bars ORDER BY m DESC LIMIT 2").all(); console.log("sample bars:", JSON.stringify(b1));
const bars = db.prepare("SELECT m, h, l, c FROM bars WHERE mint = ? AND m >= ? AND m <= ? AND src != 'backfill-rejected' ORDER BY m");
const rows = [];
for (const r of db.prepare("SELECT mint, create_ts, first_seen, info FROM coins WHERE pump_origin IS NOT NULL AND first_seen IS NOT NULL").iterate()) {
  const fs = sec(r.first_seen), ct = sec(r.create_ts); if (fs == null || fs < since || ct == null) continue;
  let info = {}; try { info = JSON.parse(r.info || "{}") || {}; } catch {}
  const sup = Number(info.total_supply || info.supply || 1e9) || 1e9; const mOf = (t) => Math.floor(t / 60); // bars keyed by epoch minute (checked in the sample)
  let B = bars.all(r.mint, mOf(fs), mOf(fs + 6 * 3600)); if (!B.length) B = bars.all(r.mint, mOf(fs) * 60, mOf(fs + 6 * 3600) * 60); // or by epoch second
  if (!B.length) { rows.push({ mint: r.mint, sym: info.symbol, age_h: (fs - ct) / 3600, fs, nobars: true }); continue; }
  const m0 = B[0].m, step = m0 > 1e8 ? 60 : 1, at = (min) => { const x = B.filter((b) => b.m <= m0 + min * step).pop(); return x ? x.c * sup : null; };
  let pk = 0, pkm = m0; for (const b of B) if (b.h * sup > pk) { pk = b.h * sup; pkm = b.m; }
  // OWNER 08:59 UK: "10-20k is the price we need to come in at": first time the coin trades at $10K–$20K after migration, and its best
  // market cap AFTER that moment (within the 6 h) — the most a $10–20K entry could have reached.
  let dipm = null, dipmc = null, after = 0; for (const b of B) { if (dipm == null && b.l * sup <= 20_000 && b.h * sup >= 10_000) { dipm = b.m; dipmc = Math.min(20_000, Math.max(b.l * sup, 10_000)); } else if (dipm != null && b.h * sup > after) after = b.h * sup; }
  // OWNER 11:05 UK: "a 30% increase in market cap on an old coin between 10 and 40k, we should buy in": first one-minute close at ≥ 1.3× the lowest
  // low of the 5 minutes before it, market cap $10K–$40K → entry at that close; best and worst within 6 h after it, and the trail-free outcomes.
  let s30 = null; for (let i = 5; i < B.length && !s30; i++) { const c = B[i].c * sup, lo = Math.min(...B.slice(i - 5, i).map((b) => b.l)) * sup; if (c >= 1.3 * lo && c >= 10_000 && c <= 40_000) { let hi = 0, lw = 1e18, hiT = null; for (const b of B.slice(i + 1)) { if (b.h * sup > hi) { hi = b.h * sup; hiT = b.m; } } let lwB = 1e18; for (const b of B.slice(i + 1)) { if (hiT != null && b.m >= hiT) break; lwB = Math.min(lwB, b.l * sup); } for (const b of B.slice(i + 1)) lw = Math.min(lw, b.l * sup); s30 = { mc: c, min: (B[i].m - B[0].m) / (B[0].m > 1e8 ? 60 : 1), x: hi / c, low_before_high: lwB === 1e18 ? 1 : lwB / c, low: lw === 1e18 ? 1 : lw / c }; } }
  rows.push({ mint: r.mint, sym: info.symbol, age_h: (fs - ct) / 3600, fs, s30, dip: dipm != null ? { mc: dipmc, min: (dipm - B[0].m) / (B[0].m > 1e8 ? 60 : 1), best: after, x: after / dipmc } : null, mc0: B[0].c * sup, mc2: at(2), mc5: at(5), mc10: at(10), peak: pk, peak_min: (pkm - m0) / step });
}
const late = rows.filter((x) => x.age_h > 1), early = rows.filter((x) => x.age_h <= 1);
const band = (S, lab) => { const W = S.filter((x) => !x.nobars), c = (v) => W.filter((x) => x.peak >= v).length;
  console.log(`${lab}: ${S.length} migrations (${(S.length / D).toFixed(0)} a day), with price bars ${W.length} · peak within 6 h ≥$50K ${c(5e4)} · ≥$100K ${c(1e5)} · ≥$250K ${c(2.5e5)} · ≥$1M ${c(1e6)} · rate ≥$100K ${(100 * c(1e5) / Math.max(1, W.length)).toFixed(1)}%`); };
{ let n = 0, lo = 1e12; for (const x of rows) if (!x.nobars && x.mc0) { n++; } const all = db.prepare("SELECT MIN(l) l FROM bars WHERE mint = ?"); const mins = rows.filter((x) => !x.nobars).slice(0, 400).map((x) => (all.get(x.mint).l || 0) * 1e9).sort((p, q) => p - q); console.log("lowest bar MC of tracked migrations, median", mins.length ? Math.round(mins[mins.length >> 1]) : "-", "· 10th pct", mins.length ? Math.round(mins[Math.floor(mins.length / 10)]) : "-"); }
console.log(`== MIGRATIONS, last ${D} days (${uk(since)} → ${uk(now)} UK) ==`);
band(late, "LATE (curve > 1 h)"); band(late.filter((x) => x.age_h > 24), "  of which curve > 24 h"); band(early, "ORDINARY (curve ≤ 1 h)");
console.log("\n== LATE MIGRATIONS that peaked ≥ $50K (highest first) ==\ncoin | mint | migrated UK | curve age | MC at migration | +2m | +5m | +10m | 6-h peak | peak after");
for (const x of late.filter((x) => x.peak >= 5e4).sort((p, q) => q.peak - p.peak).slice(0, 80))
  console.log(`${x.sym || "?"} | ${x.mint} | ${uk(x.fs)} | ${x.age_h < 48 ? x.age_h.toFixed(1) + " h" : (x.age_h / 24).toFixed(1) + " d"} | ${K(x.mc0)} | ${K(x.mc2)} | ${K(x.mc5)} | ${K(x.mc10)} | ${K(x.peak)} | ${Math.round(x.peak_min)} min`);
for (const [lab, S] of [["LATE", late], ["ORDINARY", early]]) { const W = S.filter((x) => x.dip), c = (v) => W.filter((x) => x.dip.x >= v).length;
  console.log(`\n${lab}: traded at $10–20K after migration: ${W.length} of ${S.length} · after that dip reached 2× ${c(2)} · 5× ${c(5)} · 10× ${c(10)} · $100K+ ${W.filter((x) => x.dip.best >= 1e5).length}`); }
console.log("\nLATE coins that dipped to $10–20K then went 3×+: coin | mint | dip MC | minutes after migration | best after | ×");
for (const x of late.filter((x) => x.dip && x.dip.x >= 3).sort((p, q) => q.dip.x - p.dip.x).slice(0, 40)) console.log(`${x.sym || "?"} | ${x.mint} | ${K(x.dip.mc)} | ${Math.round(x.dip.min)} | ${K(x.dip.best)} | ${x.dip.x.toFixed(1)}×`);
{ const W = late.filter((x) => x.s30), c = (f) => W.filter(f).length;
  console.log(`\n== OWNER'S RULE: +30% over the 5-min low, MC $10–40K (late migrations) ==\ntriggers ${W.length} of ${late.length} (${(W.length / D).toFixed(0)} a day) · went 2× after ${c((x) => x.s30.x >= 2)} · 3× ${c((x) => x.s30.x >= 3)} · 5× ${c((x) => x.s30.x >= 5)} · never above 1.3× ${c((x) => x.s30.x < 1.3)} · fell to half or less before its high ${c((x) => x.s30.low_before_high <= 0.5)} · ended 6 h at a quarter or less ${c((x) => x.s30.low <= 0.25)}`);
  console.log("coin | mint | entry MC | min after migration | best × | low before the high ×");
  for (const x of W.sort((p, q) => q.s30.x - p.s30.x).slice(0, 30)) console.log(`${x.sym || "?"} | ${x.mint} | ${K(x.s30.mc)} | ${Math.round(x.s30.min)} | ${x.s30.x.toFixed(1)}× | ${x.s30.low_before_high.toFixed(2)}`); }
const ages = late.map((x) => x.age_h).sort((p, q) => p - q); console.log("\nlate curve-age median", ages.length ? ages[ages.length >> 1].toFixed(1) + " h" : "-");
for (const m of ["CraShGkiqiR58Dp6gmth7kbsxXV8D9E1myfZFenipump", "3hNCDPZN5mGQEfy4Tt8bWrxzkQz4QimExdYf6hxkpump"]) console.log("check", m.slice(0, 6), JSON.stringify(rows.find((x) => x.mint === m) || "not in coins"));
