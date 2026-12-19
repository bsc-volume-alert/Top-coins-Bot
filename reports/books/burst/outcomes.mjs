// Observed prices for five minutes after a real fill, independent of when we sell.
// A drop cannot establish fraud and an uneventful sample cannot establish safety.
import { appendFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { BCFG } from "./engine.mjs";

const MINUTE = 60_000, WINDOW = 5 * MINUTE, MAX_PRINTS = 100_000;
const statuses = new Set(["pending", "crash", "clear", "unknown"]);
const validId = id => typeof id === "string" && id.length > 0;
const validTime = t => Number.isSafeInteger(t) && t >= 0;
const validSlot = slot => Number.isSafeInteger(slot) && slot > 0;
const validPrice = price => Number.isFinite(price) && price > 0;

export class Outcomes {
  constructor({ dir }) {
    this.file = join(dir, "collapses.jsonl");
    this.byId = new Map();
    this.byMint = new Map();
    this.lastGap = -Infinity;
    let text;
    try { text = readFileSync(this.file, "utf8"); }
    catch (e) {
      if (e.code !== "ENOENT") this.error = e.message;
      return;
    }
    // Separate the next record from a torn final append. A pending start with
    // no readable final record has lost continuity, even if its sale was logged.
    this.separator = text && !text.endsWith("\n") ? "\n" : "";
    for (const line of text.split("\n")) {
      if (!line) continue;
      let row;
      try { row = JSON.parse(line); } catch { continue; }
      if (!validId(row?.id) || !statuses.has(row.outcome)) continue;
      this.byId.set(row.id, { mint: row.mint, outcome: row.outcome });
    }
    for (const [id, row] of this.byId) {
      if (row.outcome === "pending") this.record({ id, mint: row.mint, outcome: "unknown", reason: "restart" });
    }
  }

  record(row) {
    this.byId.set(row.id, { mint: row.mint, outcome: row.outcome });
    // Analytics must never throw into order handling. A failed final write
    // leaves an unknown outcome on the next restart.
    try {
      appendFileSync(this.file, (this.separator || "") + JSON.stringify(row) + "\n");
      this.separator = "";
    } catch (e) {
      this.error = e.message;
      this.separator = "\n";
    }
  }

  start({ id, mint, entry, fillT, buySlot, entryFromPrint, restored, fillSeenLate }) {
    if (!validId(id) || this.byId.has(id)) return;
    const fill = { id, mint, entry, fillT, buySlot, entryFromPrint };
    const reason = !validId(mint) || !validPrice(entry) || entryFromPrint !== true ||
      !validSlot(buySlot) || !validTime(fillT) ? "unverified fill"
      : restored || fillSeenLate || this.lastGap >= fillT ? "missing coverage at fill" : null;
    if (reason) return this.record({ ...fill, outcome: "unknown", reason });
    this.record({ ...fill, outcome: "pending" });
    if (!this.byMint.has(mint)) this.byMint.set(mint, new Set());
    this.byMint.get(mint).add({ fill, prices: [], seen: new Set(), counts: [0, 0, 0, 0, 0] });
  }

  finish(w, outcome, details) {
    const watches = this.byMint.get(w.fill.mint);
    watches.delete(w);
    if (!watches.size) this.byMint.delete(w.fill.mint);
    this.record({ ...w.fill, outcome, counts: w.counts, ...details });
  }

  trade(s) {
    const watches = this.byMint.get(s.mint);
    if (!watches || !validId(s.sig) || !validSlot(s.slot) || !validPrice(s.price) ||
        !validTime(s.t) || !validTime(s.recv) || s.late || s.recv < s.t || s.recv - s.t >= BCFG.lateMs ||
        !Number.isFinite(s.sol) || s.sol < BCFG.minSol) return;
    for (const w of watches) {
      const age = s.t - w.fill.fillT;
      if (age < 0 || age > WINDOW || s.slot <= w.fill.buySlot || s.sig === w.fill.id || w.seen.has(s.sig)) continue;
      // The receiver supplies ordered, deduplicated, non-self swaps. One
      // transaction contributes at most one observation per mint.
      const index = s.index ?? 0;
      if (!validTime(index) || s.t < w.lastT || s.slot < w.slot || (s.slot === w.slot && index < w.index)) continue;
      if (w.seen.size >= MAX_PRINTS) {
        this.finish(w, "unknown", { reason: "print limit" });
        continue;
      }
      w.lastT = s.t;
      w.slot = s.slot;
      w.index = index;
      w.seen.add(s.sig);
      w.counts[Math.min(4, Math.floor(age / MINUTE))]++;
      w.prices.push(s.price);
      if (w.prices.length > 5) w.prices.shift();
      if (w.prices.length < 3) continue;
      // Same upper middle convention as the live stop for four prints.
      const sorted = [...w.prices].sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)];
      if (median <= w.fill.entry * 0.2) this.finish(w, "crash", { t: s.t, sig: s.sig, median });
    }
  }

  gap(now) {
    if (!validTime(now)) return;
    this.lastGap = Math.max(this.lastGap, now);
    for (const watches of this.byMint.values()) for (const w of watches) {
      if (now >= w.fill.fillT) this.finish(w, "unknown", { t: now, reason: "feed gap" });
    }
  }

  tick(now) {
    if (!validTime(now)) return;
    for (const watches of this.byMint.values()) for (const w of watches) {
      // Allow an in-window trade the full receiver freshness allowance to arrive.
      if (now < w.fill.fillT + WINDOW + BCFG.lateMs) continue;
      if (w.counts.every(n => n >= 3)) this.finish(w, "clear", { t: now });
      else this.finish(w, "unknown", { t: now, reason: "insufficient trades" });
    }
  }

  report(trades, ruleId) {
    const outcomes = new Map();
    const groups = new Map(["new", "classic", "shared", "newOnly", "classicOnly"].map(key =>
      [key, { key, n: 0, coins: new Set(), wins: 0, pnl: 0, crashes: 0, clear: 0, unknown: 0, pending: 0 }]));
    // trades.jsonl contains only closed positions. Match on the signal's rule
    // ID at entry and use the actual realized result once per matched group.
    for (const r of trades) {
      const id = r?.buySig ?? r?.id, signal = r?.signal;
      if (!validId(id) || outcomes.has(id) || !validId(r.mint) || r.paper || signal?.paper ||
          !Number.isFinite(r.pnl) || r.exitT === null || ruleId == null || signal?.ruleId !== ruleId ||
          !Array.isArray(signal.matches)) continue;
      const classic = signal.matches.includes("classic");
      const current = signal.matches.includes("momentum") || signal.matches.includes("independent");
      if (!classic && !current) continue;
      const saved = this.byId.get(id);
      const result = saved?.mint === r.mint ? saved.outcome : "unknown";
      outcomes.set(id, result);
      const keys = classic && current ? ["new", "classic", "shared"] :
        classic ? ["classic", "classicOnly"] : ["new", "newOnly"];
      for (const key of keys) {
        const bucket = groups.get(key);
        bucket.n++;
        bucket.coins.add(r.mint);
        if (r.pnl > 0) bucket.wins++;
        bucket.pnl += Math.round(r.pnl * 1e9);
        bucket[result === "crash" ? "crashes" : result]++;
      }
    }
    const comparison = [...groups.values()].map(g => ({ ...g, coins: g.coins.size, pnl: g.pnl / 1e9 }));
    return { outcomes: Object.fromEntries(outcomes), comparison };
  }
}
