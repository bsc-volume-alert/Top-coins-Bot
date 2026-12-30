// Observation only. A blocked signal is neither a trade nor a hypothetical fill.
// Prices are lamports/token. Windows start when the signal reached the receiver.
import { appendFileSync, readFileSync } from "node:fs";
import { BCFG } from "./engine.mjs";

const WINDOW = 300_000;
const validTime = n => Number.isSafeInteger(n) && n > 0;
const price = n => Number.isFinite(n) && n > 0;
const books = ["classic","independent","momentum"];
const key = s => [s.releaseId,s.book,s.mint,s.recv,s.trigger].join("|");

// Only documented refusals by the live filter qualify. The delayed recorder
// snapshots, generic GMGN errors elsewhere, and numerical rejections do not.
export function legacyReason(why) {
  if (typeof why !== "string") return null;
  if (why === "filter: no GMGN key") return "GMGN key unavailable";
  if (why === "filter: GMGN busy (rate limit)" || why.startsWith("filter: GMGN did not answer (rate limited")) return "GMGN rate limit";
  if (why === "filter: GMGN gave no top 10 / bundle / fee figure") return "Missing holder, bundler or fee data";
  if (why === "filter: GMGN did not answer (GMGN took over 1.5 s)") return "GMGN timed out after 1.5 s";
  if (why.startsWith("filter: GMGN did not answer (")) return "GMGN request failed";
  return null;
}

function describe(s) {
  return { id:key(s), mint:s.mint, book:s.book, matches:s.matches ?? [s.book], releaseId:s.releaseId, ruleId:s.ruleId,
    trigger:s.trigger, slot:s.slot, index:s.index, t:s.recv, price:price(s.price) ? s.price : null,
    peak:null, peakT:null, hitT:null, boughtAt:null, status:"watching", historical:false };
}

export class Missed {
  constructor({dir,ruleId,now = Date.now()}) {
    this.dir = dir;
    this.ruleId = ruleId;
    this.rows = new Map();
    this.active = new Map();
    this.unbought = new Map();
    this.error = false;
    this.dirty = new Set();
    this.checkpoint = now;
    if (!ruleId) return;
    try { this.restore(now); } catch { this.error = true; }
  }
  read(name, fn) {
    let text;
    try { text = readFileSync(this.dir + "/" + name + ".jsonl","utf8"); }
    catch (e) { if (e.code !== "ENOENT") this.error = true; return; }
    if (name === "blocked_gmgn" && text && !text.endsWith("\n")) this.separator = "\n";
    for (const line of text.split("\n")) {
      if (!line) continue;
      try { const row = JSON.parse(line); if (row && typeof row === "object") fn(row); }
      catch { this.error = true; }
    }
  }
  save(row) {
    this.dirty.delete(row);
    try {
      appendFileSync(this.dir + "/blocked_gmgn.jsonl",(this.separator || "") + JSON.stringify(row) + "\n");
      this.separator = "";
    } catch {
      this.error = true;
      this.separator = "\n";
      this.dirty.add(row);
    }
  }
  restore(now) {
    this.read("blocked_gmgn", r => {
      if (r.ruleId === this.ruleId && r.id && r.mint && validTime(r.t) && books.includes(r.book)) this.rows.set(r.id,r);
    });
    const orders = [], fills = [];
    this.read("orders", o => {
      if (o.action !== "buy" || !validTime(o.t) || !o.mint) return;
      if (o.result === "confirmed" && o.sig) fills.push(o);
      if (o.ruleId !== this.ruleId || !books.includes(o.book) || !o.releaseId || o.result !== "not sent") return;
      const reason = o.gmgnMissing?.reason || legacyReason(o.why);
      if (reason && !this.rows.has(o.gmgnMissing?.id)) orders.push({o,reason});
    });
    if (orders.length) {
      const candidates = new Map();
      const join = s => [s.mint,s.book,s.releaseId].join("|");
      this.read("signals", s => {
        if (s.ruleId !== this.ruleId || s.armed !== true || s.paper || !s.trigger || !validTime(s.recv) || !validTime(s.t)) return;
        const k = join(s);
        if (!candidates.has(k)) candidates.set(k,[]);
        candidates.get(k).push(s);
      });
      for (const {o,reason} of orders) {
        const options = (candidates.get(join(o)) || []).filter(s => s.t <= s.recv && o.t >= s.recv &&
          o.t - s.recv <= 1500 && o.t - s.t < BCFG.lateMs && (!o.gmgnMissing?.id || key(s) === o.gmgnMissing.id));
        const s = options.length === 1 ? options[0] : { ...o, recv:o.t, trigger:"unmatched" };
        const row = { ...describe(s), id:o.gmgnMissing?.id || key(s), reason, code:o.gmgnMissing?.code || "historical",
          status:"unknown", historical:true, blockedT:o.t };
        if (!this.rows.has(row.id)) { this.rows.set(row.id,row); this.save(row); }
      }
    }
    for (const row of this.rows.values()) {
      if (!row.boughtAt) this.remember(row);
      if (row.status !== "watching") continue;
      // The tape is not replayable over a restart. Preserve observed highs and
      // continue any remaining observation with an explicit gap.
      row.gap = true;
      if (now < row.t + WINDOW && !row.boughtAt) this.start(row);
      else { row.status = row.peak ? "incomplete" : "unknown"; this.save(row); }
    }
    for (const o of fills.sort((a,b) => a.t-b.t)) this.bought(o.mint,o.t);
  }
  remember(row) {
    if (!this.unbought.has(row.mint)) this.unbought.set(row.mint,new Set());
    this.unbought.get(row.mint).add(row);
  }
  start(row) {
    const w = { row, prices:[], counts:[0,0,0,0,0], lastSlot:row.slot, lastIndex:row.index, lastT:row.t };
    if (!this.active.has(row.mint)) this.active.set(row.mint,new Set());
    this.active.get(row.mint).add(w);
    return w;
  }
  // Start before waiting for GMGN. A fast move during the timeout must count.
  begin(signal) {
    if (signal.ruleId !== this.ruleId || !this.ruleId || !signal.trigger || !signal.mint ||
        !validTime(signal.recv) || !price(signal.price) || !books.includes(signal.book) || this.rows.has(key(signal))) return null;
    return this.start(describe(signal));
  }
  label(signal,sym) {
    const row = this.rows.get(key(signal));
    if (!row || row.sym || typeof sym !== "string" || !sym.trim()) return;
    row.sym = sym.trim().slice(0,64);
    this.save(row);
  }
  remove(w) {
    const list = this.active.get(w.row.mint);
    list?.delete(w);
    if (!list?.size) this.active.delete(w.row.mint);
  }
  decision(w, missing, now) {
    if (!w) return;
    if (!missing) { this.remove(w); return; }
    const row = w.row;
    Object.assign(row,{ code:missing.code, reason:missing.reason, blockedT:now });
    this.rows.set(row.id,row);
    this.remember(row);
    this.save(row);
  }
  trade(s) {
    const watches = this.active.get(s.mint);
    // run.follow already supplies deduplicated, ordered, non-self trades.
    if (!watches || !price(s.price) || !validTime(s.t) || !validTime(s.recv) || !validTime(s.slot) ||
        s.t > s.recv || s.recv - s.t >= BCFG.lateMs || s.late || !(s.sol >= BCFG.minSol)) return;
    for (const w of watches) {
      const r = w.row, age = s.t - r.t;
      if (age < 0 || age > WINDOW || s.t < w.lastT || s.slot < w.lastSlot ||
          (s.slot === w.lastSlot && (s.index ?? 0) <= (w.lastIndex ?? 0))) continue;
      w.lastSlot = s.slot;
      w.lastIndex = s.index ?? 0;
      w.lastT = s.t;
      w.counts[Math.min(4,Math.floor(age / 60000))]++;
      w.prices.push(s.price);
      if (w.prices.length > 5) w.prices.shift();
      if (w.prices.length < 3) continue;
      const median = [...w.prices].sort((a,b) => a-b)[Math.floor(w.prices.length/2)];
      if (r.peak != null && r.peak >= median) continue;
      r.peak = median;
      r.peakT = s.t;
      const hit = !r.hitT && median >= r.price * 1.5;
      if (hit) r.hitT = s.t;
      if (r.reason) { if (hit) this.save(r); else this.dirty.add(r); }
    }
  }
  bought(mint,t) {
    const rows = this.unbought.get(mint);
    if (!rows || !validTime(t)) return;
    for (const row of rows) {
      if (t <= row.t || t < (row.blockedT || 0)) continue;
      row.boughtAt = t;
      // Late confirmations cannot justify counting observations after the fill.
      if (row.peakT >= t) { row.peak = row.peakT = null; if (row.hitT >= t) row.hitT = null; }
      if (row.status === "watching") {
        for (const w of this.active.get(mint) || []) if (w.row === row) this.remove(w);
        row.status = row.peak ? "incomplete" : "unknown";
      }
      this.save(row);
      rows.delete(row);
    }
    if (!rows.size) this.unbought.delete(mint);
  }
  gap() {
    for (const watches of this.active.values()) for (const w of watches) {
      w.row.gap = true;
      w.prices.length = 0;
    }
  }
  tick(now) {
    for (const watches of this.active.values()) for (const w of watches) {
      const r = w.row;
      if (now < r.t + WINDOW + BCFG.lateMs || !r.reason) continue;
      r.status = !r.gap && w.counts.every(n => n >= 3) ? "complete" : r.peak ? "incomplete" : "unknown";
      this.remove(w);
      this.save(r);
    }
    if (now >= this.checkpoint + 10_000) {
      this.checkpoint = now;
      for (const r of [...this.dirty]) this.save(r);
    }
  }
  report(facts,limit = 150) {
    const all = [...this.rows.values()];
    if (limit > 0) all.sort((a,b) => b.t-a.t);
    const counts = Object.fromEntries(books.map(k => [k,0]));
    const coins = new Set(), runners = new Set(), later = new Set();
    let unknown = 0, historical = 0;
    for (const row of all) {
      counts[row.book]++;
      coins.add(row.mint);
      if (row.hitT) runners.add(row.mint);
      if (row.boughtAt) later.add(row.mint);
      if (row.status === "unknown" || row.status === "incomplete") unknown++;
      if (row.historical) historical++;
    }
    return { total:all.length, attempts:all.length, coins:coins.size, runners:runners.size, laterBought:later.size,
      unknown, historical, counts, error:this.error, rows:all.slice(0,limit).map(r => ({ ...r, sym:r.sym || facts?.get(r.mint)?.sym || null })) };
  }
}
