// One five-minute tape per mint shared by all live slots. Timestamps are milliseconds.
// Only use facts available at the decision. No network requests or trading in this file.
import { BCFG } from "./engine.mjs";
import { WalletEvidence, HISTORY_RULE } from "./evidence.mjs";

export const CRITERIA = Object.freeze({ buyers3s: 3, minGroups: 0.80, maxShare: 0.25,
  retained: 0.60, netGrowth: 0.50, establishedGroups: 3, ...HISTORY_RULE });
export const WINDOWS = [3, 10, 30, 60, 300].map(seconds => ({
  seconds, buyers: BCFG.buyers, netSol: BCFG.netSol, move: BCFG.move
}));
export const EXIT = { stop: BCFG.stop, trail: BCFG.trail, quietMs: BCFG.quietMs };
export const LEVELS = [1.5, 2, 3, 4];
const MAX_MS = 300_000, MAX_MINTS = 15_000, MAX_ROWS = 100_000, MAX_PER_MINT = 6000;

// The same real order can satisfy both books. Assign it once, at entry.
export function levelCounts(trades) {
  return ["momentum", "independent", "classic"].flatMap(book => {
    const rows = trades.filter(r => r.signal?.book === book && r.entry > 0 && r.entryFromPrint !== false && Number.isFinite(r.high));
    return LEVELS.map(multiple => ({ book, multiple, total: rows.length,
      reached: rows.filter(r => r.high >= r.entry * multiple).length }));
  });
}

const compare = (a, b) => a.t - b.t || a.slot - b.slot || a.index - b.index;
const passes = (w, rule) => w.buyers >= rule.buyers && w.net >= rule.netSol && w.move >= rule.move;

// Use one pass over trades in descending event time. A sale down to zero, even
// a dust sale, can invalidate a qualifying entry. Do not infer a global holder
// count. Zero transitions refer only to accounts observed on these transactions.
function scan(rows, now, readyFrom) {
  const windows = [], buys = new Map(), changes = new Map(), nextBefore = new Map(), unknown = new Set();
  let idx = rows.length, net = 0, first, fast = false;
  const last = rows.at(-1);
  for (const rule of WINDOWS) {
    const from = now - 1000 * rule.seconds;
    if (from < readyFrom) break;
    while (idx && rows[idx - 1].t >= from) {
      const row = rows[--idx];
      if (row.change == null) unknown.add(row.owner);
      else {
        // For consecutive prints, a post-balance must agree with the later
        // pre-balance. Multiple touched accounts or unseen transfers are ambiguous.
        if (nextBefore.has(row.owner) && nextBefore.get(row.owner) !== (row.change !== -1)) unknown.add(row.owner);
        nextBefore.set(row.owner, row.change !== 1);
        if (row.change) changes.set(row.owner, (changes.get(row.owner) || 0) + row.change);
      }
      if (row.sol < BCFG.minSol) continue;
      first = row;
      net += row.buy ? row.sol : -row.sol;
      if (row.buy) buys.set(row.owner, (buys.get(row.owner) || 0) + row.sol);
    }
    const w = { seconds: rule.seconds, buyers: buys.size, net, move: last.price / first.price - 1 };
    // Classic is evaluated independently on the same clean feed. A quiet
    // three-second window cannot block its original ten-second rule.
    if (rule.seconds === 3) fast = buys.size >= CRITERIA.buyers3s && net > 0 && w.move > 0;
    const classic = rule.seconds * 1000 === BCFG.windowMs && passes(w, BCFG);
    if (!fast && rule.seconds >= BCFG.windowMs / 1000 && !classic) break;
    if (!classic && !(fast && passes(w, rule))) continue;
    w.classic = classic;
    w.fast = fast && passes(w, rule);
    const retained = new Set();
    let exits = 0;
    for (const [owner, change] of changes) {
      if (change === 1 && buys.has(owner) && !unknown.has(owner)) retained.add(owner);
      if (change < 0) exits++;
    }
    windows.push({ ...w, buys: new Map(buys), retained, holderNet: retained.size - exits, unknown: unknown.size });
    if (!fast) break;
  }
  return windows;
}

function assess(wallets, window, s) {
  const e = wallets.assess(window.buys, s.recv, s.mint, window.retained);
  const evidence = { ...e, holderNet: window.holderNet, retained: window.retained.size,
    holderUnknown: window.unknown };
  // These are tunable hypotheses. A group is NOT a verified person. Require
  // positive history in addition to the absence of known links.
  const reasons = [];
  if (e.truncated || e.groups < Math.ceil(window.buyers * CRITERIA.minGroups)) reasons.push("linked buyers or insufficient coverage");
  if (e.largestShare > CRITERIA.maxShare) reasons.push("concentrated buying");
  if (!(e.establishedRetainedGroups >= CRITERIA.establishedGroups)) reasons.push("too few established groups entering and holding");
  if (window.unknown || window.holderNet < Math.ceil(window.buyers * CRITERIA.netGrowth)
    || window.retained.size < Math.ceil(window.buyers * CRITERIA.retained)) reasons.push("insufficient observed holder growth");
  return { evidence, reasons };
}

export class LiveBooks {
  constructor({ mode = "all", wallets = new WalletEvidence() } = {}) {
    this.mode = ["all", "classic", "both", "independent", "momentum"].includes(mode) ? mode : "off";
    this.wallets = wallets;
    this.coins = new Map();
    this.seen = new Map();
    this.rows = this.dup = this.resets = 0;
    this.since = null;
  }

  status(trades) {
    return { mode: this.mode, criteria: CRITERIA, windows: WINDOWS, exit: EXIT, levels: levelCounts(trades),
      since: this.since, resets: this.resets, duplicate: this.dup, rows: this.rows };
  }

  // Keep identity history and duplicate protection across a reconnect. No
  // decision may use a window that spans a gap in transaction/clock coverage.
  reset() {
    if (this.since != null) this.resets++;
    this.since = null;
    this.coins.clear();
    this.rows = 0;
  }

  ready(now) { this.since ??= now; }

  prune(now) {
    for (const [id, at] of this.seen) {
      if (at >= now - MAX_MS - BCFG.lateMs) break;
      this.seen.delete(id);
    }
    for (const [mint, c] of this.coins) {
      if (c.rows.at(-1).t >= now - MAX_MS - BCFG.lateMs) continue;
      this.rows -= c.rows.length;
      this.coins.delete(mint);
    }
  }

  // Called once per fresh non-self swap, including subminimum exits. Returns
  // null for duplicates. Reading evidence and recording happens before decide().
  add(s) {
    const id = s.sig + ":" + s.idx + ":" + s.mint;
    if (this.seen.has(id)) { this.dup++; return null; }
    this.seen.set(id, s.recv);
    if (this.seen.size > MAX_ROWS) this.seen.delete(this.seen.keys().next().value);
    this.wallets.observe(s);
    let c = this.coins.get(s.mint);
    if (this.rows >= MAX_ROWS || (!c && this.coins.size >= MAX_MINTS)) {
      this.reset();
      this.ready(s.recv);
      c = undefined;
    }
    if (!c) this.coins.set(s.mint, c = { rows: [], from: this.since });
    const rows = c.rows;
    const max = Math.max(s.t, rows.at(-1)?.t ?? 0);
    let count = 0;
    while (count < rows.length && rows[count].t < max - MAX_MS) count++;
    if (count) { rows.splice(0, count); this.rows -= count; }
    if (s.t < max - MAX_MS) return null;
    const newer = !c.slot || s.slot > c.slot || (s.slot === c.slot && s.index >= c.index);
    if (newer) { c.slot = s.slot; c.index = s.index; }
    const latest = !rows.length || compare(s, rows.at(-1)) >= 0;
    const row = { t: s.t, slot: s.slot, index: s.index, owner: s.owner, buy: s.buy,
      price: s.price, sol: s.sol, change: s.change };
    if (latest) rows.push(row);
    else {
      let i = rows.length;
      while (i && compare(s, rows[i - 1]) < 0) i--;
      rows.splice(i, 0, row);
    }
    this.rows++;
    if (rows.length > MAX_PER_MINT) {
      c.from = Math.max(c.from, rows.shift().t + 1);
      this.rows--;
    }
    return { id, latest: latest && newer, c };
  }

  // Request creation time as soon as three different qualifying buyers appear.
  building(c, t) {
    const buyers = new Set();
    for (let i = c.rows.length - 1; i >= 0; i--) {
      const row = c.rows[i];
      if (row.t < t - BCFG.windowMs) break;
      if (row.buy && row.sol >= BCFG.minSol && buyers.add(row.owner).size >= 3) return true;
    }
    return false;
  }

  decide(s, accepted) {
    if (this.mode === "off" || this.since == null || !accepted?.latest || !s.buy || s.sol < BCFG.minSol) return null;
    const options = scan(accepted.c.rows, s.t, accepted.c.from);
    if (!options.length) return null;
    const classic = options.find(w => w.classic);
    const fast = options.filter(w => w.fast);
    if (this.mode === "classic" ? !classic : !fast.length && this.mode !== "all") return null;
    const matches = [];
    if (classic) matches.push("classic");
    if (fast.length) matches.push("momentum");
    let choice;
    for (const w of fast) {
      const check = assess(this.wallets, w, s);
      choice ??= { w, ...check };
      if (!check.reasons.length) {
        matches.push("independent");
        choice = { w, ...check };
        break;
      }
    }
    if (!choice || this.mode === "classic") choice = { w: classic, ...assess(this.wallets, classic, s) };
    const { w, evidence, reasons } = choice;
    const book = this.mode === "classic" || !fast.length ? "classic"
      : this.mode === "independent" || (this.mode !== "momentum" && matches.includes("independent"))
        ? "independent" : "momentum";
    const classicStats = classic ? { buyers: classic.buyers, net: classic.net, move: classic.move } : null;
    return { book, matches, classicStats, ruleId: this.release?.ruleId, releaseId: this.release?.id,
      independentReasons: reasons, evidence, windowS: w.seconds, qualifyingWindows: options.map(x => x.seconds),
      exit: { ...EXIT }, mint: s.mint, t: s.t, recv: s.recv, slot: s.slot, index: s.index,
      price: s.price, buyers: w.buyers, net: w.net, move: w.move, trigger: accepted.id };
  }
}
