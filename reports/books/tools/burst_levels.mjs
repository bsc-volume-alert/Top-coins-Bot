// Offline only. No trading imports, keys, network requests or writes.
import { createReadStream } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual, parseArgs } from "node:util";

const HELP = `node tools/burst_levels.mjs [--dir data] [--since UTC] [--until UTC] [--rule ID] [--release ID] [--daily] [--lag-ms 300] [--json]
Read trades.jsonl, orders.jsonl, path.jsonl and optional releases.jsonl locally. The default is ./data.
Use YYYY-MM-DD or ISO UTC (e.g. 2026-12-13T03:31:49Z). Select by actual exit or failed-buy time
from --since inclusive to --until exclusive. --daily also groups results by UTC day.
--rule and --release require exact recorded IDs. When both are given both must match.
--lag-ms sets the assumed minimum delay from a threshold crossing to a sell observation.
No live rules are changed.`;
const LEVELS = [1.5, 2, 3, 4];
// Use the assigned book, never the list of overlapping signal matches.
const BOOKS = ["momentum", "independent", "classic"];
const WAIT_MS = 2000;
const positive = v => Number.isFinite(v) && v > 0;
const integer = v => Number.isSafeInteger(v) && v >= 0;
const timestamp = v => integer(v) && v <= 8.64e15;
const present = v => typeof v === "string" && v.trim().length > 0;
const iso = t => new Date(t).toISOString();
const label = v => present(v) ? v : null;

function utc(input) {
  if (input == null) return null;
  const t = Date.parse(input);
  if (!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?Z)?$/.test(input)
      || !Number.isFinite(t) || iso(t).slice(0, 10) !== input.slice(0, 10)) {
    throw new Error("Expected a UTC date or timestamp ending in Z");
  }
  return t;
}

async function readRows(file, counts, accept) {
  const lines = createInterface({ input: createReadStream(file), crlfDelay: Infinity });
  for await (const line of lines) {
    if (!line.trim()) continue;
    let r;
    try { r = JSON.parse(line); } catch { counts.invalid++; continue; }
    if (!r || typeof r !== "object" || Array.isArray(r)) { counts.invalid++; continue; }
    accept(r);
  }
}

// A deployment can precede --since. Never infer one from the first order
// or use a deployment date to assign an untagged historical trade.
async function deployments(dir, counts, selected) {
  const ids = new Map();
  try {
    await readRows(join(dir, "releases.jsonl"), counts, r => {
      if (!present(r.id) || !present(r.ruleId) || !timestamp(r.at)) { counts.invalid++; return; }
      if (!ids.has(r.id)) ids.set(r.id, r);
      else if (isDeepStrictEqual(ids.get(r.id), r)) counts.duplicates++;
      else if (ids.get(r.id)) { counts.conflictingIds++; ids.set(r.id, null); }
    });
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
    counts.missingFile = true;
  }
  return [...ids.values()].filter(r => r && selected({ ruleId: r.ruleId, releaseId: r.id }))
    .sort((a, b) => a.at - b.at)
    .map(({ id, ruleId, at, sha, usd, usdAt, changes, rules }) =>
      ({ id, ruleId, at, deployedUtc: iso(at), sha, usd, usdAt, changes, rules }));
}

function position(r) {
  const book = BOOKS.includes(r.signal?.book) ? r.signal.book :
    r.signal?.book === "baseline" ? "baseline" : "unlabelled";
  const entry = positive(r.entry) && r.entryFromPrint !== false ? r.entry : null;
  const decision = timestamp(r.fillT) && integer(r.exitDecidedMs) ? r.fillT + r.exitDecidedMs : null;
  return {
    r, book, entry, decision,
    canReplay: entry != null && decision != null && decision <= r.exitT &&
      (r.buySlot == null || integer(r.buySlot)),
    recorded: entry != null && positive(r.high) && r.high >= entry ? r.high : null,
    peak: entry, prices: [], count: 0, seen: new Map(), hits: new Map()
  };
}

// Retain a five-print window and the first crossing and first eligible later sale
// for each level. Receipt order is the order in which the strategy could act.
function observe(s, p, lagMs, stats) {
  if (!s) { stats.unmatched++; return; }
  if (!s.canReplay) { stats.noTimingOrEntry++; return; }
  const r = s.r;
  if (p.mint !== r.mint || (p.book != null && p.book !== r.signal?.book) ||
      !timestamp(p.t)) { stats.invalid++; return; }
  if (p.t > r.exitT) { s.seen = null; stats.afterExit++; return; }
  if (!timestamp(p.ev) || p.ev > p.t || !positive(p.price) || !positive(p.sol) ||
      !integer(p.slot) || !p.slot || !present(p.sig) || !integer(p.idx) || typeof p.buy !== "boolean") {
    stats.invalid++; s.badPath = true; return;
  }
  if (p.ev < r.fillT || (r.buySlot != null && p.slot <= r.buySlot) ||
      p.sol < 0.05 || p.late || p.t - p.ev >= 2000 || p.sig === r.id ||
      p.sig === r.sellSig || (Array.isArray(r.sellSigs) && r.sellSigs.includes(p.sig))) {
    stats.filtered++; return;
  }
  const key = p.sig + ":" + p.idx;
  const fingerprint = [p.slot, p.price, p.sol, p.buy].join("/");
  if (s.seen?.has(key)) {
    stats.duplicates++;
    if (s.seen.get(key) !== fingerprint) { s.badPath = true; stats.conflicts++; }
    return;
  }
  if (!s.seen || p.t < s.lastT) { stats.outOfOrder++; s.badPath = true; return; }
  s.seen.set(key, fingerprint);
  s.lastT = p.t;
  if (p.t <= s.decision) {
    s.count++;
    s.prices.push(p.price);
    if (s.prices.length > 5) s.prices.shift();
    if (s.count >= 3) {
      // Burst uses the upper middle when there are four prints.
      const median = [...s.prices].sort((a, b) => a - b)[Math.floor(s.prices.length / 2)];
      s.peak = Math.max(s.peak, median);
      for (const x of LEVELS) if (!s.hits.has(x) && median >= x * s.entry) {
        s.hits.set(x, { t: p.t, slot: p.slot });
      }
    }
  }
  if (!p.buy) for (const h of s.hits.values()) {
    const due = h.t + lagMs;
    if (h.price == null && p.ev >= due && p.t <= due + WAIT_MS && p.slot > h.slot) {
      h.price = p.price;
    }
  }
}

function coverage(s) {
  if (!s.canReplay) return "missingEntryOrTiming";
  if (s.badPath) return "invalidPath";
  if (s.count === 0) return "noPrints";
  if (s.count < 3) return "tooFewPrints";
  // Older path logs round prices to the nearest 0.001.
  if (s.recorded != null && Math.abs(s.peak - s.recorded) > 0.000501) return "highMismatch";
  return "replayed";
}

// Failed sales already affect the close record. Never debit a buy signature
// that also appears in trades, even if the close is outside the selected day.
async function failedBuys(dir, trades, stats, from, to) {
  const fees = new Map();
  try {
    await readRows(join(dir, "orders.jsonl"), stats, o => {
      if (o.paper || o.action !== "buy" || !/^buy (failed on-chain|never landed)\b/.test(o.result)) return;
      if (o.cost === 0) return;
      if (!present(o.sig) || !timestamp(o.t) || !positive(o.cost)) { stats.invalid++; return; }
      if (trades.has(o.sig)) { stats.alsoClosed++; return; }
      const book = BOOKS.includes(o.book) ? o.book : null;
      const ruleId = label(o.ruleId), releaseId = label(o.releaseId);
      if (!fees.has(o.sig)) fees.set(o.sig, { t: o.t, book, cost: o.cost, ruleId, releaseId });
      else {
        const f = fees.get(o.sig);
        if (!f) return;
        if (f.cost !== o.cost || (book && f.book && f.book !== book) ||
            f.ruleId !== ruleId || f.releaseId !== releaseId) {
          stats.conflictingIds++;
          fees.set(o.sig, null);
        } else {
          f.t = Math.min(f.t, o.t);
          f.book ??= book;
          stats.duplicates++;
        }
      }
    });
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
    stats.missingFile = true;
  }
  return [...fees.values()].filter(f => f && (from == null || f.t >= from) && (to == null || f.t < to));
}

function span(items, time) {
  let first = Infinity, last = -Infinity;
  for (const item of items) {
    const t = time(item);
    if (!timestamp(t)) continue;
    first = Math.min(first, t);
    last = Math.max(last, t);
  }
  return first === Infinity ? null : { first: iso(first), last: iso(last) };
}

function summarize(book, rows, fees) {
  const actual = { closed: rows.length, wins: 0, losses: 0, flat: 0, missingPnl: 0, walletBased: 0, pnlSol: null };
  const paths = { replayed: 0, noPrints: 0, tooFewPrints: 0, missingEntryOrTiming: 0, invalidPath: 0, highMismatch: 0 };
  let withHigh = 0, biggestWinSol = null, winsSol = 0;
  for (const s of rows) {
    const { pnl, pnlFrom } = s.r;
    if (Number.isFinite(pnl)) {
      actual[pnl > 0 ? "wins" : pnl < 0 ? "losses" : "flat"]++;
      actual.pnlSol = (actual.pnlSol ?? 0) + pnl;
      if (pnl > 0) { winsSol += pnl; biggestWinSol = Math.max(biggestWinSol ?? 0, pnl); }
      if (pnlFrom === "wallet") actual.walletBased++;
    } else actual.missingPnl++;
    if (s.recorded != null) withHigh++;
    paths[coverage(s)]++;
  }
  const levels = LEVELS.map(x => {
    let recordedHits = 0, replayHits = 0, missingProxy = 0, paired = 0, changed = 0;
    let original = 0, alternate = 0, crossingMismatch = 0, missingSale = 0;
    for (const s of rows) {
      const hit = s.hits.get(x);
      const recordedHit = s.recorded != null && s.recorded >= x * s.entry;
      if (recordedHit) recordedHits++;
      if (coverage(s) !== "replayed") continue;
      if (hit) replayHits++;
      // A rounded price can straddle the threshold. Never infer a crossing time.
      if (s.recorded != null && !!hit !== recordedHit) { crossingMismatch++; continue; }
      if (hit && hit.price == null) { missingProxy++; continue; }
      if (!positive(s.r.sellPrice)) { missingSale++; continue; }
      paired++;
      if (hit) changed++;
      original += s.r.sellPrice / s.entry - 1;
      alternate += (hit?.price ?? s.r.sellPrice) / s.entry - 1;
    }
    return {
      x, recordedHits, replayHits, crossingMismatch, missingProxy, missingSale, paired, changed,
      unmatched: rows.length - paired,
      actualGrossPct: paired ? 100 * original / paired : null,
      proxyGrossPct: paired ? 100 * alternate / paired : null,
      deltaPp: paired ? 100 * (alternate - original) / paired : null
    };
  });
  const win = {
    biggestWinSol, shareOfWinsPct: winsSol ? 100 * biggestWinSol / winsSol : null,
    tradePnlWithoutBiggestWinSol: actual.pnlSol == null ? null : actual.pnlSol - (biggestWinSol ?? 0)
  };
  let adjusted = null;
  if (BOOKS.includes(book) && fees != null) {
    const costSol = fees.reduce((sum, f) => sum + f.cost, 0);
    const pnlSol = actual.missingPnl || (!actual.closed && !fees.length) ? null : (actual.pnlSol ?? 0) - costSol;
    adjusted = {
      failedBuys: fees.length, costSol, pnlSol,
      withoutBiggestWinSol: pnlSol == null ? null : pnlSol - (biggestWinSol ?? 0),
      biggestWinShareOfNetPct: pnlSol > 0 ? 100 * biggestWinSol / pnlSol : null
    };
  }
  const times = {
    starts: span(rows, ({ r }) => r.t <= r.exitT ? r.t : null),
    fills: span(rows, ({ r }) => r.fillT <= r.exitT ? r.fillT : null),
    exits: span(rows, ({ r }) => r.exitT),
    failedBuys: span(fees ?? [], f => f.t)
  };
  return { book, times, actual, win, adjusted, withHigh, paths, levels };
}

function groups(rows, fees, missingFile) {
  const books = [...BOOKS, "baseline", "unlabelled"]
    .filter(b => b === "momentum" || b === "independent" || rows.some(s => s.book === b) || fees.some(f => f.book === b))
    .map(b => summarize(b, rows.filter(s => s.book === b), missingFile ? null : fees.filter(f => f.book === b)));
  const unknown = fees.filter(f => !f.book);
  const unattributed = missingFile ? null : { failedBuys: unknown.length, costSol: unknown.reduce((sum, f) => sum + f.cost, 0) };
  return { books, unattributed };
}

function breakdown(rows, fees, missingFile) {
  const versions = new Map();
  function bucket(tags) {
    const id = label(tags?.ruleId);
    if (!versions.has(id)) versions.set(id, { rows: [], fees: [], releases: new Set() });
    const group = versions.get(id);
    group.releases.add(label(tags?.releaseId));
    return group;
  }
  for (const s of rows) bucket(s.r.signal).rows.push(s);
  for (const f of fees) bucket(f).fees.push(f);
  const rules = [...versions].map(([ruleId, g]) => ({
    ruleId, releaseIds: [...g.releases], ...groups(g.rows, g.fees, missingFile)
  }));
  return { ...groups(rows, fees, missingFile), rules };
}

export async function analyze({ dir = "data", since, until, rule = null, release = null, lagMs = 300, daily = false } = {}) {
  const from = utc(since), to = utc(until);
  if (rule != null && !present(rule)) throw new Error("--rule requires a non-empty ID");
  if (release != null && !present(release)) throw new Error("--release requires a non-empty ID");
  const selected = tags => (rule == null || tags?.ruleId === rule) && (release == null || tags?.releaseId === release);
  if (from != null && to != null && to <= from) throw new Error("--until must be later than --since");
  if (!integer(lagMs) || lagMs < 1) throw new Error("--lag-ms must be a positive integer");
  const trades = { invalid: 0, paper: 0, outside: 0, duplicates: 0, conflictingIds: 0, versionExcluded: 0 };
  const orders = { missingFile: false, invalid: 0, duplicates: 0, conflictingIds: 0, alsoClosed: 0, versionExcluded: 0 };
  const releases = { missingFile: false, invalid: 0, duplicates: 0, conflictingIds: 0 };
  const paths = { missingFile: false, invalid: 0, unmatched: 0, noTimingOrEntry: 0, afterExit: 0, filtered: 0, duplicates: 0, conflicts: 0, outOfOrder: 0 };
  const byId = new Map();
  await readRows(join(dir, "trades.jsonl"), trades, r => {
    if (r.paper) { trades.paper++; return; }
    r.id ??= r.buySig;
    if (!present(r.id) || (r.buySig != null && r.buySig !== r.id) || !present(r.mint) || !timestamp(r.exitT)) {
      trades.invalid++; return;
    }
    if (!byId.has(r.id)) byId.set(r.id, r);
    else if (isDeepStrictEqual(byId.get(r.id), r)) trades.duplicates++;
    else if (byId.get(r.id)) { trades.conflictingIds++; byId.set(r.id, null); }
  });
  const fees = (await failedBuys(dir, byId, orders, from, to)).filter(f => {
    if (selected(f)) return true;
    orders.versionExcluded++;
    return false;
  });
  // Resolve conflicting identities before selecting a date range. A disputed
  // record cannot become a clean trade just by changing the report window.
  for (const [id, r] of byId) {
    if (!r) byId.delete(id);
    else if ((from != null && r.exitT < from) || (to != null && r.exitT >= to)) {
      trades.outside++;
      byId.delete(id);
    } else if (!selected(r.signal)) {
      trades.versionExcluded++;
      byId.delete(id);
    } else byId.set(id, position(r));
  }
  try {
    await readRows(join(dir, "path.jsonl"), paths, p => observe(byId.get(p.id), p, lagMs, paths));
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
    paths.missingFile = true;
  }
  const rows = [...byId.values()];
  const report = {
    since: from == null ? null : iso(from), until: to == null ? null : iso(to),
    rule, release, releases: await deployments(dir, releases, selected),
    lagMs, waitMs: WAIT_MS, input: { trades, orders, paths, releases }, ...breakdown(rows, fees, orders.missingFile),
    notes: [
      "Only closed real trades by UTC exit. Recorded P&L includes losses and may use wallet estimates. It excludes open positions and standalone order costs.",
      "Adjusted P&L deducts recorded failed buys once per signature on the UTC order date. Unattributed costs stay separate. Missing orders.jsonl leaves adjusted results unavailable.",
      "Largest win removes one positive trade. Its share of positive net can exceed 100% when other trades and fees lose money.",
      "Each book is separate. Baseline and unlabelled trades are historical diagnostics only.",
      "Rule groups split the totals. Untagged records stay separate. Start is the recorded buy decision. Deployments come only from releases.jsonl and can precede the selected period.",
      "Recorded hits use the high saved at the exit decision. Replay uses the upper median of the last five qualifying prints, starting with three, through that decision.",
      `Proxy uses the first later-slot sell with event time at least ${lagMs} ms after the crossing, received within another ${WAIT_MS} ms and by the actual exit. Delay is assumed.`,
      "Pairs require usable replay and actual sell price. Non-hits retain that price. Missing proxies and conflicting data are excluded. Samples can differ by level.",
      "Gross figures are equal-weight mean price returns on each matched sample. The proxy cannot establish a fill. Fees, slippage and size are unmodelled. Gaps and rounded prices can bias replay."
    ]
  };
  if (daily) {
    const days = new Map();
    function bucket(t) {
      const day = iso(t).slice(0, 10);
      if (!days.has(day)) days.set(day, { rows: [], fees: [] });
      return days.get(day);
    }
    for (const s of rows) bucket(s.r.exitT).rows.push(s);
    for (const f of fees) bucket(f.t).fees.push(f);
    report.daily = [...days.keys()].sort().map(day => {
      const d = days.get(day);
      return { day, ...breakdown(d.rows, d.fees, orders.missingFile) };
    });
  }
  return report;
}

const fmt = (x, decimals = 2) => x == null ? "—" : x.toFixed(decimals);
const showId = id => id == null ? "(untagged)" : JSON.stringify(id);
const showSpan = period => !period ? "—" : period.first === period.last ? period.first : period.first + " to " + period.last;
function printBooks(title, { books, unattributed, rules }) {
  console.log("\n" + title);
  if (unattributed == null) console.log("orders.jsonl missing. Failed-buy fees and adjusted P&L unavailable.");
  else if (unattributed.failedBuys) console.log(`Unattributed failed buys   ${unattributed.failedBuys}   ${fmt(unattributed.costSol, 9)} SOL excluded`);
  for (const b of books) {
    const a = b.actual, w = b.win, z = b.adjusted;
    console.log(`\n${b.book}   ${a.closed} closed   ${a.wins} wins   ${a.losses} losses   ${a.flat} flat   ${a.missingPnl} missing P&L   ${fmt(a.pnlSol, 9)} SOL   ${a.walletBased} wallet estimates`);
    if (w.biggestWinSol != null) console.log(`Largest win ${fmt(w.biggestWinSol, 9)} SOL   ${fmt(w.shareOfWinsPct)}% of wins   Trade P&L without it ${fmt(w.tradePnlWithoutBiggestWinSol, 9)} SOL`);
    if (z) console.log(`Failed buys ${z.failedBuys} costing ${fmt(z.costSol, 9)} SOL   Adjusted P&L ${fmt(z.pnlSol, 9)} SOL   Without largest win ${fmt(z.withoutBiggestWinSol, 9)} SOL` +
      (z.biggestWinShareOfNetPct == null ? "" : `   Largest win ${fmt(z.biggestWinShareOfNetPct)}% of adjusted net`));
    if (!a.closed) continue;
    console.log("Path coverage", b.paths);
    console.log("Level  Recorded  Replay  No proxy  Paired  Changed  Unmatched  Actual %  Proxy %  Delta pp");
    for (const l of b.levels) {
      console.log([l.x + "x", l.recordedHits + "/" + b.withHigh, l.replayHits + "/" + b.paths.replayed,
        l.missingProxy, l.paired, l.changed, l.unmatched, fmt(l.actualGrossPct), fmt(l.proxyGrossPct), fmt(l.deltaPp)]
        .map((cell, i) => String(cell).padStart([5, 9, 7, 9, 7, 8, 10, 9, 8, 9][i])).join(" "));
    }
  }
  for (const g of rules) {
    console.log(`\nRule ${showId(g.ruleId)}   Releases ${g.releaseIds.map(showId).join(", ")}`);
    if (g.unattributed?.failedBuys) console.log(`Unattributed failed buys   ${fmt(g.unattributed.costSol, 9)} SOL excluded`);
    for (const b of g.books) {
      if (!b.actual.closed && !b.adjusted?.failedBuys) continue;
      console.log(`${b.book}   ${b.actual.closed} closed   Trade P&L ${fmt(b.actual.pnlSol, 9)} SOL   Failed buys ${fmt(b.adjusted?.costSol, 9)} SOL   Adjusted P&L ${fmt(b.adjusted?.pnlSol, 9)} SOL`);
      if (b.actual.closed) console.log(`  UTC starts ${showSpan(b.times.starts)}   Fills ${showSpan(b.times.fills)}   Exits ${showSpan(b.times.exits)}`);
      if (b.times.failedBuys) console.log("  UTC failed buys " + showSpan(b.times.failedBuys));
    }
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const { values } = parseArgs({ options: {
      dir: { type: "string" }, since: { type: "string" }, until: { type: "string" }, "lag-ms": { type: "string" },
      rule: { type: "string" }, release: { type: "string" },
      daily: { type: "boolean" }, json: { type: "boolean" }, help: { type: "boolean", short: "h" }
    } });
    if (values.help) console.log(HELP);
    else {
      const r = await analyze({ ...values, lagMs: Number(values["lag-ms"] ?? 300) });
      if (values.json) console.log(JSON.stringify(r, null, 2));
      else {
        console.log(`UTC exits from ${r.since ?? "start"} inclusive to ${r.until ?? "end"} exclusive`);
        if (r.rule || r.release) console.log(`Rule filter ${r.rule ? showId(r.rule) : "all"}   Release filter ${r.release ? showId(r.release) : "all"}`);
        if (!r.releases.length) console.log("No matching deployment timestamp recorded.");
        for (const d of r.releases) console.log(`Deployed ${d.deployedUtc}   Release ${showId(d.id)}   Rule ${showId(d.ruleId)}   Revision ${showId(d.sha)}`);
        console.log("Input checks", r.input);
        printBooks("Full period", r);
        for (const d of r.daily ?? []) printBooks(d.day, d);
        console.log("\n" + r.notes.join("\n"));
      }
    }
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
