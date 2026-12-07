// READ-ONLY (7 Dec 2026, owner: "early coin behaviour in the first 60–180 seconds → the coin migrating; dev holdings, number of buys, fresh wallets").
// STEP 1 of the early-migration study — NO network, NO key. Maps what data exists before any Helius reading:
//  (a) pump.fun launches the old bot measured (nc_checks, lp = pump.fun) per UK day, and how many of them migrated (coins.first_seen = the
//      PumpSwap pool first seen; pump_origin set) — rate, minutes from creation to migration, MC at the 5-minute look of migrated vs not;
//  (b) launch-block fields in `tokens` (dev_buy_sol, bundle_*, creator_*) — coverage for those coins;
//  (c) FLIP's flip-labels.jsonl (the new bot's Helius snapshots): span, rows, keys, whether a migration outcome is recorded.
// usage: node mig_universe.mjs <database>
import Database from "better-sqlite3"; import { readFileSync, existsSync, statSync } from "node:fs";
const dbp = process.argv.slice(2).find((x) => /\//.test(x) || /\.db$/.test(x));
const db = new Database(dbp, { readonly: true, fileMustExist: true });
const sec = (t) => (t == null ? null : t > 1e12 ? t / 1000 : t);
const uk = (t) => new Date(t * 1000).toLocaleString("en-GB", { timeZone: "Europe/London", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const day = (t) => new Date(t * 1000).toLocaleDateString("en-GB", { timeZone: "Europe/London", day: "2-digit", month: "short" });
const cols = (t) => { try { return db.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name); } catch { return []; } };
const med = (v) => { v = v.filter((x) => x != null && isFinite(x)).sort((p, q) => p - q); return v.length ? v[Math.floor(v.length / 2)] : null; };
const pct = (v, p) => { v = v.filter((x) => x != null).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length * p)] : null; };
console.log("tables:", db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((x) => x.name).join(", "));
for (const t of ["coins", "tokens", "nc_checks", "nc_runners"]) console.log(`${t} columns:`, cols(t).join(","));

// (a) universe from nc_checks
const coins = new Map();
for (const r of db.prepare("SELECT t, mint, book, j FROM nc_checks").iterate()) {
  let c = coins.get(r.mint);
  if (!c) { let j = {}; try { j = JSON.parse(r.j); } catch {} c = { lp: j.lp || "?", sym: j.sym, created: sec(j.created ?? j.create_ts ?? null), first: r.t, l5: null }; coins.set(r.mint, c); }
  if (r.t < c.first) c.first = r.t;
  if (!c.l5 && /^NEW-5M/.test(r.book)) { try { const j = JSON.parse(r.j); c.l5 = { mc: j.mc, holders: j.holders, vol: j.vol }; } catch {} }
}
const lpCount = {}; for (const c of coins.values()) lpCount[c.lp] = (lpCount[c.lp] || 0) + 1;
console.log(`\n== (a) coins measured by the looks: ${coins.size} · by launchpad:`, JSON.stringify(Object.entries(lpCount).sort((a, b) => b[1] - a[1]).slice(0, 8)));
const cc = cols("coins"), mig = new Map();
if (cc.includes("first_seen")) for (const r of db.prepare("SELECT mint, create_ts, first_seen FROM coins WHERE pump_origin IS NOT NULL AND first_seen IS NOT NULL").iterate()) mig.set(r.mint, { ct: sec(r.create_ts), fs: sec(r.first_seen) });
console.log(`pump.fun migrations in coins table (all time): ${mig.size}`);
if (mig.size) { const fs = [...mig.values()].map((x) => x.fs).sort((a, b) => a - b); console.log(`  first ${uk(fs[0])} · last ${uk(fs[fs.length - 1])} UK`); }
const P = [...coins.entries()].filter(([, c]) => c.lp === "pump.fun");
const byDay = {};
for (const [m, c] of P) { const d = day(c.first); const b = (byDay[d] ||= { n: 0, mig: 0, mig1h: 0, mins: [] }); b.n++; const g = mig.get(m); if (g) { b.mig++; const ct = g.ct ?? c.created; if (ct != null) { const mn = (g.fs - ct) / 60; b.mins.push(mn); if (mn <= 60) b.mig1h++; } } }
console.log("pump.fun coins measured, per UK day (first look): coins · migrated (any time) · migrated within 1 h of creation · minutes to migrate median/p25/p75");
for (const [d, b] of Object.entries(byDay)) console.log(`  ${d}: ${b.n} · ${b.mig} (${(100 * b.mig / b.n).toFixed(2)}%) · ${b.mig1h} · ${med(b.mins)?.toFixed(1) ?? "-"} / ${pct(b.mins, .25)?.toFixed(1) ?? "-"} / ${pct(b.mins, .75)?.toFixed(1) ?? "-"}`);
const M = P.filter(([m]) => mig.has(m)), N = P.filter(([m]) => !mig.has(m));
const f5 = (S, k) => med(S.map(([, c]) => c.l5?.[k]));
console.log(`5-min look medians — migrated (${M.length}): MC ${f5(M, "mc")} holders ${f5(M, "holders")} vol ${f5(M, "vol")} · not (${N.length}): MC ${f5(N, "mc")} holders ${f5(N, "holders")} vol ${f5(N, "vol")}`);
const migBefore5 = M.filter(([m, c]) => { const g = mig.get(m), ct = g.ct ?? c.created; return ct != null && g.fs - ct <= 300; }).length;
console.log(`migrated within 5 min of creation (before the first look): ${migBefore5} of ${M.length}`);
// is every pump.fun launch measured, or only some? compare with coins.create_ts counts if coins holds curve coins too
if (cc.includes("create_ts")) { const r = db.prepare("SELECT count(*) n, sum(pump_origin IS NOT NULL) p, min(create_ts) a, max(create_ts) b FROM coins").get(); console.log("coins table rows:", JSON.stringify({ n: r.n, pump_origin: r.p, from: r.a && uk(sec(r.a)), to: r.b && uk(sec(r.b)) })); }

// (b) launch-block fields
const tc = cols("tokens");
if (tc.length) {
  const want = tc.filter((x) => /dev|bundle|creator|create_ts|snip|buyer|fresh|fund/i.test(x)); console.log(`\n== (b) tokens launch fields: ${want.join(",")}`);
  const q = db.prepare(`SELECT ${want.join(",")} FROM tokens WHERE mint = ?`); let have = 0, haveM = 0, nn = {}; const sample = [];
  for (const [m] of P) { const r = q.get(m); if (!r) continue; have++; if (mig.has(m)) haveM++; for (const k of want) if (r[k] != null) nn[k] = (nn[k] || 0) + 1; if (sample.length < 2) sample.push(r); }
  console.log(`pump.fun coins with a tokens row: ${have} of ${P.length} (migrated ${haveM} of ${M.length}) · non-null per field:`, JSON.stringify(nn)); console.log("sample:", JSON.stringify(sample).slice(0, 600));
} else console.log("\n== (b) no tokens table");

// (c) FLIP labels
const f = ["/root/older/out/flip-labels.jsonl", "/root/older/flip-labels.jsonl", "/root/older-out/flip-labels.jsonl"].find(existsSync);
if (!f) console.log("\n== (c) flip-labels.jsonl not found at the usual paths");
else {
  const txt = readFileSync(f, "utf8").split("\n").filter(Boolean); const kinds = {}, keys = {}, outKeys = {}; let t0 = Infinity, t1 = 0; const mints = new Set(); let ex = null, exo = null;
  for (const l of txt) { let j; try { j = JSON.parse(l); } catch { continue; } const k = j.kind || "launch"; kinds[k] = (kinds[k] || 0) + 1; if (j.mint) mints.add(j.mint);
    const t = sec(j.t ?? j.ts ?? j.created ?? null); if (t) { t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
    for (const x of Object.keys(j)) (k === "launch" ? keys : outKeys)[x] = 1; if (k === "launch" && !ex) ex = j; if (k !== "launch" && !exo) exo = j; }
  console.log(`\n== (c) ${f}: ${(statSync(f).size / 1e6).toFixed(1)} MB, ${txt.length} lines, ${mints.size} coins, ${isFinite(t0) ? uk(t0) + " → " + uk(t1) : "?"} UK · kinds ${JSON.stringify(kinds)}`);
  console.log("launch-row keys:", Object.keys(keys).join(",")); console.log("outcome-row keys:", Object.keys(outKeys).join(","));
  console.log("example launch row:", JSON.stringify(ex).slice(0, 1500)); console.log("example outcome row:", JSON.stringify(exo).slice(0, 600));
}
