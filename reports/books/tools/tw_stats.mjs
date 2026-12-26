// READ-ONLY (5 Dec 2026): TWEET-20K readings — per coin the biggest linked Twitter account, and how many of each follower band
// went on to $100K within 6 h (nc_runners). Optional 3rd arg: a mint, to print that coin's Twitter readings.
// usage: node tw_stats.mjs <database> [mint]
import Database from "better-sqlite3";
const db = new Database(process.argv[2], { readonly: true, fileMustExist: true }), one = process.argv[3];
const rows = db.prepare("SELECT t, mint, j FROM nc_checks WHERE book = 'TWEET-20K'").all();
const run = new Map(db.prepare("SELECT mint, peak FROM nc_runners").all().map((r) => [r.mint, r.peak]));
const by = new Map(); let t0 = Infinity, t1 = 0;
for (const r of rows) { let j; try { j = JSON.parse(r.j); } catch { continue; } t0 = Math.min(t0, r.t); t1 = Math.max(t1, r.t);
  const c = by.get(r.mint) || { read: false, link: false, f: -1, user: null, how: null, mc: 0, n: 0 }; c.n++; c.mc = Math.max(c.mc, j.mc || 0);
  const tw = j.tweet; if (tw && !tw.why) { c.read = true; if (tw.link) c.link = true; const f = tw.best?.followers ?? -1; if (f > c.f) { c.f = f; c.user = tw.best.user; c.how = tw.best.how; } }
  by.set(r.mint, c);
  if (one && r.mint === one) console.log("ONE", new Date(r.t * 1000).toISOString().slice(11, 16), "mc", Math.round(j.mc || 0), "age", j.age_s, JSON.stringify(tw || null).slice(0, 400), "|", (j.out || "").slice(0, 160)); }
const band = (f) => f < 0 ? "no account found" : f < 1000 ? "<1K" : f < 5000 ? "1K-5K" : f < 20000 ? "5K-20K" : f < 100000 ? "20K-100K" : "100K+";
const B = new Map(); let unread = 0;
const LO = Number(process.argv[4] || 0), HI = Number(process.argv[5] || 1e12);
for (const [m, c] of by) { if (!c.read) { unread++; continue; } if (c.mc < LO || c.mc >= HI) continue; const k = band(c.f); const b = B.get(k) || { n: 0, link: 0, r100: 0, r500: 0, r1m: 0 }; b.n++; if (c.link) b.link++; const p = run.get(m); if (p >= 1e5) b.r100++; if (p >= 5e5) b.r500++; if (p >= 1e6) b.r1m++; B.set(k, b); }
const tot = [...B.values()].reduce((a, b) => ({ n: a.n + b.n, link: a.link + b.link, r100: a.r100 + b.r100 }), { n: 0, link: 0, r100: 0 });
console.log(`TWEET-20K readings ${new Date(t0 * 1000).toISOString().slice(0, 16)} to ${new Date(t1 * 1000).toISOString().slice(0, 16)} UTC; coins ${by.size}; read ${tot.n}; not read ${unread}; with a Twitter link ${tot.link}; reached $100K ${tot.r100}`);
console.log("band | coins | with link | $100K+ | % | $500K+ | $1M+");
for (const k of ["no account found", "<1K", "1K-5K", "5K-20K", "20K-100K", "100K+"]) { const b = B.get(k); if (!b) continue; console.log(`${k} | ${b.n} | ${b.link} | ${b.r100} | ${(100 * b.r100 / b.n).toFixed(1)}% | ${b.r500} | ${b.r1m}`); }
if (process.argv[4]) process.exit(0);
console.log("RUNNERS ($100K+) by band:"); for (const [m, c] of by) { const p = run.get(m); if (p >= 1e5) console.log(m.slice(0, 8), Math.round(p), band(c.f), c.user ? "@" + c.user + " " + c.f + " " + c.how : "", "mcSeen", Math.round(c.mc)); }
// how many runners in the period never had a TWEET reading at all (did not reach the TWEET checks)
const allRun = db.prepare("SELECT mint, peak, created FROM nc_runners WHERE created >= ?").all(t0 - 1200);
console.log(`runners created since TWEET-20K started: ${allRun.length}; with a TWEET reading ${allRun.filter((r) => by.has(r.mint)).length}`);
