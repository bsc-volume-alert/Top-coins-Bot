// READ-ONLY (6 Dec 2026, owner: "can you link the 100K to the amount of investment the dev made in the early stages of the coin?").
// For the last H hours (default 72): every new coin measured by the new-coin looks (nc_checks), whether it reached $100K within 6 h
// (nc_runners), joined with the launch-block reading the bot stored in `tokens`: dev_buy_sol (creator's SOL bought in the launch slots),
// bundle_pct / bundle_sol / bundle_wallets (all buyers in those slots), creator_funded_sol / creator_age_s (creator wallet funding) when present.
// Prints coverage first (how many coins have a dev reading, by launchpad), then runner rate by dev-buy band — all coins, and catchable
// coins only (MC $8K–$100K at the 5-minute look, not yet at $100K) — then one CSV line per runner.
// usage: node devbuy100k.mjs <database> [hours]   — opens the database read-only; no network; prints no key.
import Database from "better-sqlite3";
const a = process.argv.slice(2), dbp = a.find((x) => /\//.test(x) || /\.db$/.test(x)), H = Number(a.find((x) => /^\d+(\.\d+)?$/.test(x)) || 72);
const db = new Database(dbp, { readonly: true, fileMustExist: true }), now = Date.now() / 1000, since = now - H * 3600;
const uk = (t) => new Date(t * 1000).toLocaleString("en-GB", { timeZone: "Europe/London", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const cols = (t) => { try { return db.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name); } catch { return []; } };
const tc = cols("tokens");
console.log(`== DEV BUY vs $100K — last ${H} h (${uk(since)} → ${uk(now)} UK) ==`);
if (!tc.includes("dev_buy_sol")) {
  console.log("tokens.dev_buy_sol NOT in this database. Tables/columns mentioning dev/creator/bundle:");
  for (const { name } of db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all()) { const c = cols(name).filter((x) => /dev|creator|bundle/i.test(x)); if (c.length) console.log(`  ${name}: ${c.join(", ")}`); }
  process.exit(0);
}
const extra = ["creator_funded_sol", "creator_age_s", "factory", "finalized"].filter((c) => tc.includes(c));
const tokQ = db.prepare(`SELECT dev_buy_sol, bundle_pct, bundle_sol, bundle_wallets, create_ts${extra.map((c) => ", " + c).join("")} FROM tokens WHERE mint = ?`);
const runners = new Map(db.prepare("SELECT mint, t, created, peak FROM nc_runners WHERE t >= ? AND created IS NOT NULL AND t - created <= 21600").all(since).map((r) => [r.mint, r]));
const coins = new Map();
for (const row of db.prepare("SELECT t, mint, book, j FROM nc_checks WHERE t >= ?").iterate(since - 1800)) {
  let c = coins.get(row.mint); if (!c) { let j = {}; try { j = JSON.parse(row.j); } catch {} c = { sym: j.sym, lp: j.lp || "?", l5: null }; coins.set(row.mint, c); }
  if (!c.l5 && /^NEW-5M/.test(row.book)) { try { const j = JSON.parse(row.j); c.l5 = { t: row.t, mc: j.mc }; } catch {} }
}
for (const [m, c] of coins) { const r = tokQ.get(m); c.tok = r && r.create_ts ? r : null; c.run = runners.has(m); }
const all = [...coins.entries()];
// coverage
const byLp = {}; for (const [, c] of all) { const b = (byLp[c.lp] ||= { n: 0, tok: 0, fin: 0, r: 0, rtok: 0 }); b.n++; if (c.tok) { b.tok++; if (c.tok.finalized !== 0) b.fin++; } if (c.run) { b.r++; if (c.tok) b.rtok++; } }
console.log(`coins measured: ${all.length} · runners: ${all.filter(([, c]) => c.run).length} · with a launch-block row in tokens: ${all.filter(([, c]) => c.tok).length}`);
console.log("coverage by launchpad (coins / with dev reading · runners / with dev reading):");
for (const [lp, b] of Object.entries(byLp).sort((x, y) => y[1].n - x[1].n).slice(0, 10)) console.log(`  ${lp.padEnd(12)} ${b.n} / ${b.tok} · runners ${b.r} / ${b.rtok}`);
const W = all.filter(([, c]) => c.tok);
if (!W.length) { console.log("no coin in this window has a dev reading — stop."); process.exit(0); }
const med = (v) => { v = v.filter((x) => x != null).sort((p, q) => p - q); return v.length ? v[Math.floor(v.length / 2)] : null; };
const catchable = (m, c) => c.l5 && c.l5.mc != null && c.l5.mc >= 8000 && c.l5.mc < 100000 && !(c.run && runners.get(m).t <= c.l5.t);
const bands = (label, f, B, fmt) => {
  for (const [scope, S] of [["all coins with a reading", W], ["catchable at 5 min", W.filter(([m, c]) => catchable(m, c))]]) {
    const cells = []; let none = [0, 0];
    for (const [, c] of S) { const v = f(c); if (v == null) { none[1]++; if (c.run) none[0]++; } }
    for (let i = 0; i < B.length - 1; i++) { const inB = S.filter(([, c]) => { const v = f(c); return v != null && v >= B[i] && v < B[i + 1]; }); const nr = inB.filter(([, c]) => c.run).length;
      if (inB.length) cells.push(`${B[i + 1] === 0.000001 ? "0 (no buy)" : `${fmt(B[i])}–${fmt(B[i + 1])}`}:${nr}/${inB.length} (${(100 * nr / inB.length).toFixed(1)}%)`); }
    const base = S.filter(([, c]) => c.run).length;
    console.log(`  ${label} — ${scope} (base ${base}/${S.length} = ${(100 * base / Math.max(1, S.length)).toFixed(1)}%${none[1] ? `; no value ${none[0]}/${none[1]}` : ""}):\n    ${cells.join(" · ")}`);
  } };
console.log("\n== RUNNER RATE BY BAND (runners/coins in band) ==");
const sol = (x) => (x >= 1e8 ? "∞" : String(x)), pc = (x) => (x >= 1e8 ? "∞" : x + "%");
bands("dev buy SOL (launch slots)", (c) => c.tok.dev_buy_sol, [0, 0.000001, 0.5, 1, 2, 3, 5, 10, 20, 1e9], (x) => (x === 0.000001 ? ">0" : sol(x)));
bands("launch-block bundle % of supply", (c) => c.tok.bundle_pct, [0, 1, 5, 10, 20, 30, 45, 1e9], pc);
bands("launch-block SOL (all buyers)", (c) => c.tok.bundle_sol, [0, 1, 3, 5, 10, 20, 50, 1e9], sol);
if (extra.includes("creator_funded_sol")) bands("creator wallet funded with SOL", (c) => c.tok.creator_funded_sol, [0, 1, 2, 5, 10, 50, 1e9], sol);
if (extra.includes("creator_age_s")) bands("creator wallet age (min)", (c) => (c.tok.creator_age_s == null ? null : c.tok.creator_age_s / 60), [0, 5, 60, 1440, 10080, 1e9], (x) => (x >= 1e8 ? "∞" : String(x)));
console.log("\n== MEDIANS (coins with a reading) ==");
for (const [k, f] of [["dev buy SOL", (c) => c.tok.dev_buy_sol], ["dev buy SOL (dev bought >0)", (c) => (c.tok.dev_buy_sol > 0 ? c.tok.dev_buy_sol : null)], ["bundle %", (c) => c.tok.bundle_pct], ["launch-block SOL", (c) => c.tok.bundle_sol]]) {
  const r = W.filter(([, c]) => c.run).map(([, c]) => f(c)), o = W.filter(([, c]) => !c.run).map(([, c]) => f(c));
  console.log(`  ${k}: runners ${med(r)?.toFixed(2) ?? "-"} (${r.filter((x) => x != null).length}) · rest ${med(o)?.toFixed(2) ?? "-"} (${o.filter((x) => x != null).length})`); }
const devZero = (S) => { const z = S.filter(([, c]) => !(c.tok.dev_buy_sol > 0)); return `${z.filter(([, c]) => c.run).length}/${z.length}`; };
console.log(`  dev bought nothing in the launch slots: runners/coins ${devZero(W)}`);
console.log("\n== EVERY RUNNER WITH A READING (CSV) ==");
console.log("symbol,mint,launchpad,created_uk,min_to_100k,peak_usd,dev_buy_sol,bundle_pct,bundle_sol,bundle_wallets" + extra.filter((c) => c.startsWith("creator")).map((c) => "," + c).join(""));
for (const [m, c] of W.filter(([, c]) => c.run).sort((x, y) => runners.get(y[0]).peak - runners.get(x[0]).peak)) { const r = runners.get(m), t = c.tok;
  console.log([String(c.sym || "").replace(/[,\n]/g, " "), m, c.lp, uk(r.created).replace(",", ""), Math.round((r.t - r.created) / 60), Math.round(r.peak || 0), t.dev_buy_sol?.toFixed(3), t.bundle_pct?.toFixed(2), t.bundle_sol?.toFixed(2), t.bundle_wallets, ...extra.filter((x) => x.startsWith("creator")).map((x) => t[x] ?? "")].join(",")); }
