// Run with node --test reports/books/burst/page.test.mjs. No wallet or network.
import test from "node:test";
import assert from "node:assert/strict";
import { render } from "./page.mjs";

const now = Date.parse("2026-12-13T12:00:00Z");
const exit = { trail: true, stop: 0.35, quietMs: 60000 };
const strategy = {
  mode: "both", exit, windows: [3, 10, 30, 60, 300].map(seconds => ({ seconds, buyers: 10, netSol: 15, move: 0.1 })),
  levels: [{ book: "momentum", multiple: 1.5, reached: 1, total: 1 },
    { book: "independent", multiple: 2, reached: 0, total: 1 }]
};
const sample = { now, strategy, status: { armed: false, bal: 0.55, dayPnl: -0.014 }, cfg: { stake: 0.05 },
  feed: { up: true, lastMsgAgo: 100 }, trades: [] };
const row = (book, pnl, mint) => ({ t: now - 1000, exitT: now, sym: mint, mint, pnl, signal: { book, exit } });

test("the real strategy view never displays simulated fills or counts them", () => {
  const paper = { ...row("momentum", 999, "FAKE"), paper: true };
  const html = render({ ...sample, trades: [paper], paper: [paper], opens: [paper], paperOpen: paper });
  assert.match(html, /DISARMED · NO NEW BUYS/);
  assert.doesNotMatch(html, /FAKE|PAPER TEST|999\.00|NaN|undefined/);
  assert.match(html, /35% trailing stop · 60 s quiet exit/);
  assert.match(html, /300 s/);
});

test("overlapping matches count once and classic outcomes stay separate", () => {
  const m = row("momentum", 0.012, "M1");
  const i = row("independent", -0.004, "I1");
  i.signal.matches = ["momentum", "independent"];
  i.signal.evidence = { groups: 4, retained: 8, establishedRetainedGroups: 3, largestShare: 0.2, holderNet: -2 };
  const html = render({ ...sample, trades: [m, i, row(null, 0.5, "OLD")],
    archived: { n: 2, net: -0.13, won: 0, from: now - 5000, to: now - 4000 } });
  const momentum = html.split('id="momentum-summary"')[1].split("</article>")[0];
  const independent = html.split('id="independent-summary"')[1].split("</article>")[0];
  assert.match(momentum, /\+0\.01200 SOL/);
  assert.match(momentum, /1\.5×<\/b> 1\/1/);
  assert.doesNotMatch(momentum, /−0\.00400|2×/);
  assert.match(independent, /−0\.00400 SOL/);
  assert.match(independent, /2×<\/b> 0\/1/);
  assert.match(html, /\+0\.00800 SOL/);
  assert.match(html, /Both rules matched/);
  assert.match(html, /Retained 8 · Retained established groups 3/);
  assert.match(html, /Net holders -2/);
  assert.match(html, /Largest share 20%/);
  assert.match(html, /Archived.*2 trades.*−0\.13000 SOL/);
  assert.match(html, /Classic and unattributed.*\+0\.50000 SOL/);
  assert.match(html, /OLD/);
});

test("all open orders keep their own risk settings and book when selection changes", () => {
  const opens = [{ mint: "first", sym: "FirstToken", entry: 100, high: 200, book: "momentum", exit },
    { mint: "next", sym: "OtherToken", entry: 90, high: 110, book: "independent", exit: { ...exit, stop: 0.2 } }];
  const html = render({ ...sample, strategy: { ...strategy, mode: "off" }, status: { armed: true }, opens });
  assert.match(html, /STRATEGIES OFF · NO NEW BUYS/);
  assert.match(html, /FirstToken.*Momentum.*130 SOL.*35% trailing stop/);
  assert.match(html, /OtherToken.*Independent Growth.*88 SOL.*20% trailing stop/);
  assert.doesNotMatch(html, /ARMED · REAL ORDERS/);
});

test("symbols, reasons, and links cannot inject active content", () => {
  const x = { mint: "mint", sym: "<script>", skipped: "<b>danger</b>", twitter: "javascript:alert(0)",
    independentReasons: ["<i>linked</i>"], book: "independent" };
  const html = render({ ...sample, signals: [x], status: { armed: true, paused: "<img>" } });
  assert.match(html, /PAUSED · NO NEW BUYS/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /&lt;b&gt;danger/);
  assert.match(html, /&lt;i&gt;linked/);
  assert.doesNotMatch(html, /javascript:|<script>|<b>danger|<img>|<i>linked/);
});

test("GMGN conditions, confirmed settlement and in-place refresh are shown together", () => {
  const html = render({ ...sample, cfg: { f624: { top10: 0.14, bundle: 0.05, fees: 10 } },
    trades: [{ ...row("independent", 0.012, "A"), pnlFrom: "confirmed receipts", created: now - 8 * 3600e3 }] });
  assert.match(html, /6–24 h.*GMGN.*14%.*5%/);
  assert.match(html, /6–24 H · 1/);
  assert.match(html, /Confirmed receipts/);
  assert.doesNotMatch(html, /http-equiv="refresh"/);
  assert.match(html, /1500\);/);
});

const cfg = { stake: 0.05, slots: 10, minAgeMin: 30, minSol: 0.05, minBalance: 0.2,
  windowS: 10, buyers: 10, move: 0.1, netSol: 15, maxPerHour: 20, perCoinDay: 2, dayLoss: 0.1,
  cooldownMs: 1800000, lateMs: 2000, staleMs: 1000, entryDeadlineMs: 1500, retrySellMs: 20000,
  buySlip: 25, sellSlips: [15, 25, 40], retrySlips: [40, 60], f06: {top10:.14, bundle:.05, fees:5}, f624: { top10: 0.14, bundle: 0.05, fees: 3 } };
const criteria = { buyers3s: 3, minGroups: 0.8, maxShare: 0.25, retained: 0.6, netGrowth: 0.5,
  establishedGroups: 3, establishedMinutes: 30, otherMints: 2, priorMinutes: 5 };
const release = { id: "r3", ruleId: "B", sha: "123456", at: now - 2000, usd: 64.73, usdAt: now - 1900,
  rules: { ...cfg, trail: true, extra: false }, changes: ["Added Classic", "Test <script>"] };
const live = { ...sample, cfg, release, strategy: { ...strategy, mode: "all", criteria } };
const article = (html, key) => html.split('id="' + key + '-summary"')[1].split("</article>")[0];
const section = (html, key) => html.split('id="' + key + '"')[1].split("</section>")[0];
const assigned = (book, pnl, mint, releaseId = "r3", ruleId = "B") => ({
  ...row(book, pnl, mint), buySig: "sig" + mint, created: now - 36e6,
  signal: { book, releaseId, ruleId, price: 12000 }, entry: 13000, entryFromPrint: true, sellPrice: 15000
});

test("all three selected books show their own entry, exit and wallet settings", () => {
  const html = render(live);
  for (const book of ["momentum", "independent", "classic"]) {
    const card = article(html, book);
    assert.match(card, /SELECTED/);
    assert.match(card, /10 s.*10 buyers.*15 SOL net.*10%/);
    assert.match(card, /Under 6 h.*GMGN.*14%.*5%.*total fees ≥ 5 SOL/);
    assert.match(card, /GMGN.*14%.*5%.*total fees ≥ 3 SOL/);
    assert.match(card, /0.05 SOL per buy.*10 slots.*20 submissions.*2 per coin.*30 min cooldown/);
    assert.match(card, /35% trailing stop · 60 s quiet exit/);
    assert.match(card, /15% → 25% → 40%.*40% → 60%.*20 s.*60 s.*120 s/);
    if (book !== "classic") {
      assert.match(card, /300 s/);
      assert.match(card, /Last 3 s.*3 buyers/);
    }
  }
  assert.doesNotMatch(article(html, "classic"), /300 s|Last 3 s/);
  assert.match(article(html, "independent"), /80%.*25%/);
  assert.match(article(html, "independent"), /60%.*50%/);
  assert.match(article(html, "independent"), /3 groups.*30 min.*2 other coins.*5 min/);
  assert.match(html, /Independent Growth → Momentum → Classic/);
  assert.match(article(render(sample), "classic"), /OFF/);
  assert.doesNotMatch(html, /NaN|undefined|<script>|http-equiv="refresh"/);
});

test("current rule groups across deployments, never across rule changes or legacy age bands", () => {
  const earlier = assigned("momentum", 0.52, "Earlier", "r1", "A");
  const unversioned = row("momentum", 0.11, "NoVersion");
  const same = assigned("momentum", 0.02, "Same", "r2", "B");
  const current = assigned("momentum", -0.006, "Current");
  const classic = assigned("classic", -0.003, "ClassicFill");
  const old = { ...row(null, 0.7, "Historic"), created: now - 36e6 };
  const html = render({ ...live, trades: [earlier, unversioned, same, current, classic, old] });
  const momentum = article(html, "momentum");
  assert.match(momentum, /2 closed/);
  assert.match(momentum, /\+0\.01400 SOL/);
  assert.doesNotMatch(momentum, /0\.52000 SOL|0\.11000 SOL|0\.70000 SOL/);
  assert.match(section(html, "versions"), /r1.*A.*0\.52000 SOL/);
  assert.match(article(html, "classic"), /−0\.00300 SOL/);
  assert.match(section(html, "classic-age"), /Classic combined.*\+0\.69700 SOL/);
  assert.match(section(html, "legacy-1"), /Historic/);
  assert.match(section(html, "legacy-1"), /\+0\.70000 SOL/);
  assert.doesNotMatch(section(html, "legacy-1"), /Earlier|Same|ClassicFill/);
});

test("activation metadata, version differences and quote time survive missing quotes and hostile text", () => {
  const previous = { id: "r<old>", ruleId: "A", at: now - 9000, rules: { buyers: 9, extra: null } };
  const html = render({ ...live, releases: [previous, release] });
  assert.match(html, /2026-12-13 11:59:58 UTC/);
  assert.match(html, /Deployment SOL\/USD · \$64\.73 per SOL · quoted/);
  assert.match(html, /Added Classic.*Test &lt;script&gt;/);
  assert.match(html, /Previous vs current parameters.*r&lt;old&gt; → r3/);
  assert.match(html, /buyers<\/td><td>9<\/td><td>10<\/td><td>Changed/);
  assert.match(html, /extra<\/td><td>null<\/td><td>false<\/td><td>Changed/);
  assert.match(render({ ...live, usd: 101, release: { ...release, usd: null } }), /Deployment SOL\/USD · Quote unavailable/);
  assert.doesNotMatch(html, /<script>|r<old>/);
});

test("recorded prices convert to SOL per token and a fallback never becomes a fill or milestone", () => {
  const a = { ...assigned("momentum", 0.02, "Seen"), high: 25000 };
  const b = { ...assigned("momentum", 0.01, "Missing"), entryFromPrint: false, high: 60000, sellPrice: null };
  const html = render({ ...live, trades: [a, b] });
  const history = section(html, "momentum");
  assert.match(history, /0\.000012<\/td><td>0\.000013<\/td><td>0\.000015/);
  assert.match(history, /0\.000012<\/td><td>— \(signal fallback\)<\/td><td>—/);
  assert.match(article(html, "momentum"), /1\.5×<\/b> 1\/1/);
});

test("shared Classic trigger is marked once per history row, with separate non-additive comparison", () => {
  const t = assigned("independent", -0.03, "Shared");
  t.signal.matches = ["momentum", "independent", "classic"];
  const comparison = ["new", "classic", "shared", "newOnly", "classicOnly"].map(key =>
    ({ key, n: 1, pnl: -0.03, coins: 1, wins: 0, crashes: 1, clear: 0, pending: 0, unknown: 0 }));
  const html = render({ ...live, trades: [t], comparison, outcomes: { sigShared: "crash" } });
  assert.match(section(html, "independent"), /Shared.*✓ Classic.*80% drop/);
  assert.doesNotMatch(section(html, "classic"), /Shared/);
  assert.match(article(html, "classic"), /0 closed/);
  assert.match(section(html, "comparison"), /Do not add/);
  assert.match(section(html, "comparison"), /possible rug but cannot establish fraud/);
  assert.match(section(html, "comparison"), /New only.*Classic only/);
});

test("displays active entry gates while leaving open orders visible", () => {
  const armed = { ...live, status: { armed: true, dayPnl: 0 },
    opens: [{ mint: "M", sym: "HeldNow", entry: 13000, book: "momentum", matches: ["classic", "momentum"], signalPrice: 12000, exit }] };
  const html = render({ ...armed, feed: { up: true, lastMsgAgo: 1000 } });
  assert.match(html, /ARMED · FEED BLOCKED · NO NEW BUYS/);
  assert.match(section(html, "active"), /HeldNow.*✓ Classic.*0\.000012.*0\.000013/);
  assert.match(render({ ...armed, status: { armed: true, dayPnl: -0.1 } }), /LOSS LIMIT · NO NEW BUYS/);
  assert.match(render({ ...armed, data: { usd: 50, cap: 50 } }), /DATA LIMIT · NO NEW BUYS/);
  assert.match(render(armed), /ARMED · REAL ORDERS/);
});

const blocked = { mint: "B7pR6DFwJcHdRe9AesPCXR6YyWPump", sym: "MOON", t: now - 310000,
  book: "independent", matches: ["independent", "momentum", "classic"], reason: "GMGN busy (rate limit)",
  price: 12000, peak: 30000, hitT: now - 280000, status: "complete", boughtAt: null, releaseId: "r3", ruleId: "B" };
const gmgn = { rows: [blocked], total: 1, attempts: 1, coins: 1, runners: 1, laterBought: 0, unknown: 0,
  counts: { classic: 0, momentum: 0, independent: 1 }, error: false };

test("each blocked attempt gets its own signal, peak, milestones, book and later-buy status", () => {
  const again = { ...blocked, t: now - 300000, price: 20000, peak: 29999, hitT: null,
    status: "incomplete", boughtAt: now - 200000, reason: "GMGN timed out" };
  const html = render({ ...live, gmgn: { ...gmgn, rows: [again, blocked], total: 2, attempts: 2,
    laterBought: 1, counts: { ...gmgn.counts, independent: 2 } } });
  const panel = section(html, "gmgn-blocked");
  assert.match(panel, /Blocked · GMGN data unavailable/);
  assert.match(panel, /Potential runners · 1.5×.*>1<.*Distinct coins/);
  assert.match(panel, /Unknown or incomplete.*>0</);
  assert.equal(panel.split("/sol/token/" + blocked.mint).length - 1, 2);
  assert.match(panel, /MOON.*✓ Classic.*Independent Growth/);
  assert.match(panel, /GMGN timed out.*11:55:00.*0\.00002.*1\.49×.*Incomplete.*Yes.*11:56:40/);
  assert.match(panel, /rate limit.*11:54:50.*0\.000012.*2\.50×.*Complete.*✓ 1\.5×.*✓ 2×.*– 3×.*– 4×.*11:55:20/);
  assert.doesNotMatch(panel, /1\.50×|NaN|undefined|Infinity/);
  for (const key of ["momentum", "classic", "independent"]) {
    const card = article(html, key);
    assert.match(card, /href="#gmgn-blocked"/);
    assert.match(card, key === "independent" ? /2 blocked · GMGN/ : /0 blocked · GMGN/);
    assert.match(card, /0 closed/);
  }
});

test("missing, incomplete and historical GMGN coverage stays explicit", () => {
  const past = { ...blocked, mint: "historic", historical: true, status: "unknown", peak: null,
    hitT: null, price: null, reason: "<img src=x>", sym: "<script>", book: null, matches: null };
  const watching = { ...blocked, status: "watching", peak: 48000 };
  const html = render({ ...live, gmgn: { ...gmgn, rows: [watching, past], error: true, unknown: 1 } });
  const panel = section(html, "gmgn-blocked");
  assert.match(panel, /Counts and coverage may be incomplete/);
  assert.match(panel, /Historical entries.*unavailable/);
  assert.match(panel, /Watching.*✓ 3×.*✓ 4×/);
  assert.match(panel, /&lt;script&gt;.*&lt;img src=x&gt;.*Unknown.*\? 1\.5×/);
  assert.doesNotMatch(panel, /<script>|<img|NaN|undefined|Infinity/);
  const empty = render({ ...live, gmgn: { error: true } });
  assert.match(section(empty, "gmgn-blocked"), /No records available/);
});

test("recent signals label missing GMGN data separately from threshold failures and non-GMGN decisions", () => {
  const signals = [{ ...blocked, gmgnMissing: "Timeout <b>test</b>", skipped: "buy not sent: filter: GMGN did not answer" },
    ...["top 10 hold 13.1% (needs 14%+)", "bundlers 3.1% (needs 5%+)", "fees 0.1 SOL (needs 5+)"].map(skipped =>
      ({ ...blocked, skipped: "buy not sent: filter: " + skipped })),
    { ...blocked, skipped: "wallet paused" }];
  const panel = section(render({ ...live, gmgn, signals }), "signals");
  assert.equal(panel.split("GMGN missing").length - 1, 1);
  assert.equal(panel.split("GMGN threshold failed").length - 1, 3);
  assert.match(panel, /GMGN missing.*Timeout &lt;b&gt;test&lt;\/b&gt;/);
  assert.match(panel, /wallet paused/);
  assert.doesNotMatch(panel, /<b>test/);
});

test("GMGN table shows the most recent 150 entries without truncating totals", () => {
  const rows = Array.from({ length: 151 }, (_, i) => ({ ...blocked, t: now - i * 1000, sym: "entry-" + i }));
  const panel = section(render({ ...live, gmgn: { ...gmgn, rows, attempts: 151, total: 151 } }), "gmgn-blocked");
  assert.match(panel, /Blocked entries.*>151</);
  assert.match(panel, /entry-0<.*entry-149</);
  assert.doesNotMatch(panel, /entry-150</);
});

test("a later fill cannot turn post-purchase prices into milestones for a blocked entry", () => {
  const earlyHit = { ...blocked, boughtAt: now - 200000, peakT: now - 150000, status: "incomplete" };
  const panel = section(render({ ...live, gmgn: { ...gmgn, rows: [earlyHit] } }), "gmgn-blocked");
  assert.match(panel, /≥1\.5×.*✓ 1\.5×.*\? 2×/);
  assert.doesNotMatch(panel, /2\.50×|✓ 2×/);
  const lateHit = { ...earlyHit, hitT: earlyHit.boughtAt };
  const later = section(render({ ...live, gmgn: { ...gmgn, rows: [lateHit] } }), "gmgn-blocked");
  assert.doesNotMatch(later, /✓ 1\.5×/);
});

test("GMGN download keeps the current query on this origin without embedding a key", () => {
  const html = render({ ...live, gmgn });
  const panel = section(html, "gmgn-blocked");
  assert.match(panel, /<button type="button" id="gmgn-download">Download all entries \(JSON\)<\/button>/);
  assert.match(panel, /up to 150 recent entries/);
  assert.match(html, /location\.assign\("\/gmgn-blocks\.json" \+ location\.search\)/);
  assert.doesNotMatch(panel, /\?k=|gmgn-blocks\.json/);
});
