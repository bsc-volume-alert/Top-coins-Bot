// READ-ONLY (3 Dec 2026, owner 19:53 UK: "every 12 hours, the 100K tokens should be stored and the data written down from fees to bundles to snipers
// to top 10 to holders in the 5, 10, 15, 20 minute range"). For the last H hours (default 12):
//   RUNNERS  = new coins (measured by the new-coin looks) that reached $100K within 6 h of creation (table nc_runners), each with its readings at the
//              5 / 10 / 15 / 20-minute looks (market cap, holders, volume, fees, top 10, bundlers, snipers*, insiders, phishing) and whether a book bought it;
//   CONTROLS = every other coin measured in the same hours that did NOT reach $100K;
//   then, per look and per reading, the share of coins in each band that went on to $100K (runner rate) — the "what made them run" table.
// * snipers come from GMGN's feed, which lags on young coins (known 3 Dec) — shown, not trusted.
// usage: node runners12h.mjs <database> [hours]   — opens the database read-only; prints no key.
import Database from "better-sqlite3";
const a = process.argv.slice(2), dbp = a.find((x) => /\//.test(x) || /\.db$/.test(x)), H = Number(a.find((x) => /^\d+(\.\d+)?$/.test(x)) || 12);
const db = new Database(dbp, { readonly: true, fileMustExist: true }), now = Date.now() / 1000, since = now - H * 3600;
const uk = (t) => new Date(t * 1000).toLocaleString("en-GB", { timeZone: "Europe/London", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const K = (x) => (x == null ? "-" : "$" + (x / 1000).toFixed(1) + "K"), P = (x) => (x == null ? "-" : (x * 100).toFixed(1) + "%"), N = (x) => (x == null ? "-" : Math.round(x).toLocaleString("en-GB")), F = (x) => (x == null ? "-" : (+x).toFixed(1));
const LOOK = { "NEW-5M": 5, "NEW-10M": 10, "NEW-15M": 15, "NEW-20M": 20 }; // NEW-5M-EASY reads the same 5-minute look
const runners = new Map(db.prepare("SELECT mint, t, mc, created, peak, peak_t FROM nc_runners WHERE t >= ? AND created IS NOT NULL AND t - created <= 21600").all(since).map((r) => [r.mint, r]));
const coins = new Map(); // mint -> {sym, lp, looks: {5: reading, ...}, bought: [books]}
for (const row of db.prepare("SELECT t, mint, book, j FROM nc_checks WHERE t >= ?").iterate(since - 1800)) {
  let j; try { j = JSON.parse(row.j); } catch { continue; }
  const c = coins.get(row.mint) || { sym: j.sym, lp: j.lp, looks: {}, bought: [], tw: null }; coins.set(row.mint, c);
  // 5 Dec (owner: "with the coins that go 100k, see who was the original tweet, the followers"): the TWEET-20K book's stored reading — no API call here.
  // Keep the reading with the biggest account; poster = the account that posted the linked tweet. t/mc = when it was read.
  if (row.book === "TWEET-20K") { const tw = j.tweet; if (tw && !tw.why) { const f = tw.best?.followers ?? -1, post = (tw.accounts || []).find((x) => /posted the linked tweet/.test(x.how || ""));
    if (!c.tw || f > c.tw.f) c.tw = { t: row.t, mc: j.mc ?? null, link: tw.link || "", f, user: tw.best?.user || "", how: tw.best?.how || "", pu: post?.user || "", pf: post?.followers ?? null }; } }
  if (/BOUGHT/.test(j.out || "")) c.bought.push(row.book);
  const m = LOOK[row.book]; if (!m || c.looks[m]) continue; const g = j.g || {};
  c.looks[m] = { t: row.t, mc: j.mc, holders: j.holders, vol: j.vol, fees: j.fees ?? null, top10: j.top10 ?? j.top_jup ?? null, bund: g.bundlers ?? null, snip: g.snipers ?? null, ins: g.insiders ?? null, phish: g.phishing ?? null, out: j.out };
}
const R = [...coins.entries()].filter(([m]) => runners.has(m)), C = [...coins.entries()].filter(([m]) => !runners.has(m));
console.log(`== $100K RUNNERS — last ${H} h (${uk(since)} → ${uk(now)} UK) ==`);
console.log(`new coins measured: ${coins.size} · reached $100K within 6 h of creation: ${R.length} (${(100 * R.length / Math.max(1, coins.size)).toFixed(1)}%) · of them bought by a NEW book: ${R.filter(([, c]) => c.bought.length).length}`);
console.log(`(runners recorded in this window, incl. coins not measured by the looks: ${runners.size})`);
const med = (v) => { v = v.filter((x) => x != null).sort((p, q) => p - q); return v.length ? v[Math.floor(v.length / 2)] : null; };
// "Catchable" at a look = market cap $8K–$100K at that look AND the coin had not yet reached $100K (a runner that was already past the line
// is not a prediction). Medians and band rates below use catchable coins only.
const catchable = (m, x) => x && x.mc != null && x.mc >= 8000 && x.mc < 100000 && !(runners.has(m) && runners.get(m).t <= x.t);
console.log(`\nalready at/over $100K by the 5-minute look: ${R.filter(([m, c]) => c.looks[5] && (c.looks[5].mc >= 100000 || runners.get(m).t <= c.looks[5].t)).length} of ${R.length} runners (too fast for any look)`);
console.log("\n== MEDIANS: runners vs the rest, per look (catchable coins only: MC $8K–$100K, not yet at $100K) ==");
for (const k of [5, 10, 15, 20]) { const r = R.filter(([m, c]) => catchable(m, c.looks[k])).map(([, c]) => c.looks[k]), o = C.filter(([m, c]) => catchable(m, c.looks[k])).map(([, c]) => c.looks[k]);
  const row = (S) => `MC ${K(med(S.map((x) => x.mc)))} · holders ${N(med(S.map((x) => x.holders)))} · vol ${K(med(S.map((x) => x.vol)))} · fees ${F(med(S.map((x) => x.fees)))} · top 10 ${P(med(S.map((x) => x.top10)))} · bund ${P(med(S.map((x) => x.bund)))} · snip* ${P(med(S.map((x) => x.snip)))} · ins ${P(med(S.map((x) => x.ins)))}`;
  console.log(`${k} min — runners (${r.length}): ${row(r)}\n${" ".repeat(String(k).length)}       rest (${o.length}): ${row(o)}`); }
console.log("\n== RUNNER RATE BY BAND (catchable coins only; runners/coins in band) ==");
const BANDS = { mc: [8e3, 15e3, 30e3, 60e3, 1e5], holders: [0, 50, 100, 200, 400, 1e9], vol: [0, 10e3, 30e3, 60e3, 120e3, 1e12], fees: [0, 1, 2, 5, 10, 1e9], top10: [0, .10, .16, .23, .30, .35, 2], bund: [0, .05, .10, .20, .30, .45, 2], snip: [0, .001, .02, .05, .15, 2], ins: [0, .001, .01, 2], phish: [0, .01, .05, .09, 2] };
const fmt = (k, x) => (["top10", "bund", "snip", "ins", "phish"].includes(k) ? (x >= 2 ? "∞" : (x * 100).toFixed(1).replace(/\.0$/, "") + "%") : k === "mc" || k === "vol" ? (x >= 1e11 ? "∞" : "$" + x / 1000 + "K") : x >= 1e8 ? "∞" : String(x));
for (const k of [5, 10, 15, 20]) { console.log(`\n-- ${k}-minute look --`);
  for (const [f, b] of Object.entries(BANDS)) { const cells = [];
    for (let i = 0; i < b.length - 1; i++) { const inB = (m, x) => catchable(m, x) && x[f] != null && x[f] >= b[i] && x[f] < b[i + 1]; const nr = R.filter(([m, c]) => inB(m, c.looks[k])).length, nc = C.filter(([m, c]) => inB(m, c.looks[k])).length;
      if (nr + nc) cells.push(`${fmt(f, b[i])}–${fmt(f, b[i + 1])}: ${nr}/${nr + nc} (${(100 * nr / (nr + nc)).toFixed(0)}%)`); }
    console.log(`  ${f.padEnd(7)} ${cells.join(" · ")}`); } }
// Twitter: runner rate by the biggest linked account's followers, among coins whose TWEET-20K reading was taken while catchable (MC $8K–$100K, before $100K)
{ const band = (f) => (f < 0 ? "no account" : f < 1e3 ? "<1K" : f < 5e3 ? "1K–5K" : f < 2e4 ? "5K–20K" : f < 1e5 ? "20K–100K" : "100K+"), B = {};
  for (const [m, c] of coins) { const w = c.tw; if (!w || !catchable(m, w)) continue; const b = (B[band(w.f)] ||= [0, 0]); b[1]++; if (runners.has(m)) b[0]++; }
  const R2 = R.filter(([, c]) => c.tw).length;
  console.log(`\n== TWITTER (TWEET-20K's stored reading, biggest linked account; catchable coins only) — runners with a reading: ${R2} of ${R.length} ==`);
  console.log("  followers " + ["no account", "<1K", "1K–5K", "5K–20K", "20K–100K", "100K+"].filter((k) => B[k]).map((k) => `${k}: ${B[k][0]}/${B[k][1]} (${(100 * B[k][0] / B[k][1]).toFixed(0)}%)`).join(" · ")); }
console.log("\n== EVERY RUNNER (CSV: one line each; looks 5/10/15/20 → mc|holders|vol|fees|top10|bund|snip|ins) ==");
console.log("symbol,mint,launchpad,created_uk,min_to_100k,peak_usd,bought_by,L5,L10,L15,L20,tw_poster,tw_poster_followers,tw_biggest,tw_biggest_followers,tw_biggest_how,tw_read_mc,tw_link");
const q = (v) => String(v ?? "").replace(/[,\n]/g, " ");
const cell = (x) => (x ? [x.mc, x.holders, x.vol, x.fees, x.top10, x.bund, x.snip, x.ins].map((v) => (v == null ? "" : typeof v === "number" ? +v.toFixed(v < 10 ? 4 : 0) : v)).join("|") : "");
for (const [m, c] of R.sort((x, y) => runners.get(y[0]).t - runners.get(x[0]).t)) { const r = runners.get(m);
  console.log([String(c.sym || "").replace(/[,\n]/g, " "), m, c.lp || "", uk(r.created).replace(",", ""), Math.round((r.t - r.created) / 60), Math.round(r.peak || r.mc), [...new Set(c.bought)].join("+"), ...[5, 10, 15, 20].map((k) => cell(c.looks[k])), ...(c.tw ? [c.tw.pu, c.tw.pf, c.tw.user, c.tw.f < 0 ? "" : c.tw.f, c.tw.how, c.tw.mc == null ? "" : Math.round(c.tw.mc), c.tw.link] : ["", "", "", "", "", "", ""]).map(q)].join(",")); }
