// newcoin.mjs — THE NEW-COIN BOOKS (spec NEW_COIN; owner 25 Nov 2026 16:07, 16:10, 18:37 UK). PAPER ONLY, like everything here.
// Three jobs, all through providers the bot already uses (no new service, nothing on the Helius stream):
//   1. LOOK      every NEW_LOOK_S seconds the provider's list of the newest coins is read (Jupiter /tokens/v2/recent — it reaches
//                back about a minute). Every coin on it is remembered with its creation time until its last age point has passed.
//   2. MEASURE   when a coin reaches an age point (5 minutes, 10 minutes — counted from creation) it is measured ONCE, in a batch
//                with the others that are due: market cap, holders, volume since creation, top holders (Jupiter token data).
//                EVERY coin is counted against EVERY rule, so the page can say how many coins a day meet each of them — whether
//                or not anything is bought. A coin that could not be measured within NEW_CHECK_LATE_S of its age point is counted
//                "too late" and never judged on later figures.
//   3. BUY       a coin that passes market cap, holders and volume gets ONE GMGN reading (fees, top 10 holders, creation time).
//                If that passes too, and the coin's transfer restrictions are known and allow it, the engine opens an ordinary
//                paper buy priced by routed quotes (engine.openDirect): 0.2 SOL, the five stops, both exit policies, the 24-hour
//                limit, the owner's sell button. Nothing is forced out at 45 minutes.
// What this does NOT see: a coin created while the program was not running, or (if the provider's list ever falls behind) a coin
// that never appeared on it — the second is counted ("looks with no coin in common with the one before").
// The counters live in a small file beside the database so a restart does not empty them; the coins waiting for an age point
// are in it too.
import { readFileSync, writeFileSync, existsSync, renameSync, appendFileSync } from "node:fs";
import { COST, lastSaleT, versionsFor } from "./book.mjs";
import * as S from "./spec.mjs";
import { classifyJupToken, feeKnown } from "./risk.mjs";
import { parseInfo } from "./gates.mjs";
import { validDec } from "./polled.mjs";

const volOf = (st) => (st && (st.buyVolume != null || st.sellVolume != null) ? (st.buyVolume || 0) + (st.sellVolume || 0) : null);
/** what one provider record says about a coin at its age point (figures as given; null = the provider gave none) */
export function measure(tok) {
  const v1 = volOf(tok.stats1h), v5 = volOf(tok.stats5m), vol = v1 != null && v5 != null ? Math.max(v1, v5) : v1 ?? v5; // since creation: the 1-hour figure covers a coin's whole life when it is minutes old; the 5-minute figure is the fallback
  const h = tok.stats1h || tok.stats5m || null; // the same statistics, split: bought, sold, number of buys and sells, organic volume (recorded with every measurement; no rule reads them)
  return { buy_vol: h?.buyVolume ?? null, sell_vol: h?.sellVolume ?? null, n_buys: h?.numBuys ?? null, n_sells: h?.numSells ?? null, net_buyers: h?.numNetBuyers ?? null, organic_vol: h && (h.buyOrganicVolume != null || h.sellOrganicVolume != null) ? (h.buyOrganicVolume || 0) + (h.sellOrganicVolume || 0) : null,
    mc: tok.mcap ?? null, holders: tok.holders ?? null, vol, v1h: v1, v5m: v5, vol_basis: vol == null ? null : vol === v1 ? "1h statistics (whole life)" : "5m statistics", top_jup: tok.top_holders_pct != null ? tok.top_holders_pct / 100 : null, px: tok.px ?? null, liq: tok.liq_usd ?? null, traders: tok.stats1h?.numTraders ?? tok.stats5m?.numTraders ?? null, curve_pct: tok.curve_pct ?? null };
}
/** the provider-side rules of one book on one measurement: each true / false / null (figure missing) */
export function judgeMeasure(m, r) {
  const t = (v, f) => (v == null ? null : f(v));
  return { mc: t(m.mc, (v) => v > r.mc_min_usd && (r.mc_max_usd == null || v <= r.mc_max_usd)), holders: t(m.holders, (v) => v > r.holders_min), vol: t(m.vol, (v) => v >= r.vol_min_usd), top_jup: t(m.top_jup, (v) => v >= r.top10[0] && v <= r.top10[1]) };
}
/** one rule on one check, in words: "pass" | "fail" | "no figure" (the provider answered without it) — and, set where they apply,
 *  "not asked" (the reading was never requested because an earlier rule had failed) and "provider error" (asked, no answer in time) */
/** FARM-90K (spec FARM): does this measurement show the holder pattern inside the book's market-cap range? */
export const isFarm = (m, F = S.FARM) => m.holders != null && m.holders >= F.holders[0] && m.holders <= F.holders[1] && m.vol != null && m.vol < F.vol_max_usd && m.mc != null && m.mc > F.mc[0] && m.mc < F.mc[1];
export const statusOf = (v) => (v == null ? "no figure" : v ? "pass" : "fail");
/** WHY one check did not buy, in one word — the FIRST rule it failed, in the order the rules are judged: market cap, holders,
 *  volume, top holders by Jupiter's figure (the first look), then GMGN's fees and top 10. "bought" = it bought. The runners list
 *  counts every check under exactly one of these, so "rejected by this rule" and "of those, reached $100K" add up. */
export const WHYS = ["bought", "market cap", "holders", "volume", "top holders (Jupiter)", "no GMGN answer", "fees", "top 10 (GMGN)", "not measured", "other"];
export const WHYS2 = ["bought", "market cap", "holders", "volume", "top holders (Jupiter) below 15%", "top holders (Jupiter) above 35%", "no GMGN answer", "fees", "top 10 (GMGN) below 16%", "top 10 (GMGN) below 20%", "top 10 (GMGN) above 30%", "top 10 (GMGN) missing", "not measured", "other"];
export function whyOf(r) { const st = r.st; if (String(r.out || "").startsWith("BOUGHT")) return "bought"; if (!st) return "other";
  if (st.mc === "provider error") return "not measured"; if (st.mc !== "pass") return "market cap"; if (st.holders !== "pass") return "holders"; if (st.vol !== "pass") return "volume"; if (st.top_pre === "fail") return "top holders (Jupiter)";
  if (st.fees === "provider error") return "no GMGN answer"; if (st.fees === "fail" || st.fees === "no figure") return "fees"; if (st.top10 === "fail" || st.top10 === "no figure") return "top 10 (GMGN)"; return "other"; }
/** THE DETAILED REASON (28 Nov 2026, second opinion): the two concentration refusals split by side, each judged by the threshold that APPLIED at
 *  that check (recorded on the check since 28 Nov as thr; before that, the known history: the GMGN top-10 floor was 20% until RULE_CHANGE,
 *  16% after; the Jupiter pre-check 15–35% since it began). A missing Jupiter figure is not a refusal (the pre-check lets GMGN decide). */
export const thrAt = (t) => ({ top10: [t != null && t < S.RULE_CHANGE.t ? S.TOP10_OLD_FLOOR : 0.16, 0.3], pre: S.NEW_TOP_PRE });
export function whyDetail(r) { const w = whyOf(r), th = r.thr || thrAt(r.t);
  if (w === "top holders (Jupiter)") return r.top_jup == null ? "other" : r.top_jup < th.pre[0] ? "top holders (Jupiter) below " + th.pre[0] * 100 + "%" : "top holders (Jupiter) above " + th.pre[1] * 100 + "%";
  if (w === "top 10 (GMGN)") return r.top10 == null ? "top 10 (GMGN) missing" : r.top10 < th.top10[0] ? "top 10 (GMGN) below " + Math.round(th.top10[0] * 100) + "%" : "top 10 (GMGN) above " + Math.round(th.top10[1] * 100) + "%";
  return w; }
const lean = (o) => { const out = {}; for (const [k, v] of Object.entries(o)) if (v != null) out[k] = v; return out; }; // a database row carries no empty fields
const USDK = (v) => (v == null ? "?" : "$" + (v >= 1000 ? Math.round(v / 1000) + "K" : Math.round(v)));
const fresh = () => ({ since: null, looks: 0, look_errors: 0, looks_no_overlap: 0, seen: 0, no_creation: 0, by_launchpad: {}, last_look: null, last_error: null, checks: {}, disc: freshDisc() });
// DISCOVERY BEYOND THE NEWEST-COINS LIST (spec FOUND): coins handed in by the pool feed (any quote token) and by the reconciliation of Jupiter's
// top lists — how many, how many the list had already shown us (known), how many were new to us, and the last misses with how they launched
const freshDisc = () => ({ feed: 0, feed_known: 0, feed_new: 0, rec_passes: 0, rec_errors: 0, rec_seen: 0, rec_known: 0, rec_new: 0, too_old: 0, old: 0, no_creation: 0, not_returned: 0, misses: [] });
const freshCheck = () => ({ reached: 0, too_late: 0, search_failed: 0, not_answered: 0, measured: 0,
  mc: 0, holders: 0, vol: 0, top_jup: 0, mc_holders: 0, mc_vol: 0, candidates: 0, // each rule on its own, two pairs, and all three provider-side rules together
  no_figure: { mc: 0, holders: 0, vol: 0, top_jup: 0 },
  top_pre_skipped: 0, gmgn_asked: 0, gmgn_ok: 0, gmgn_failed: 0, fees: 0, top10: 0, age_ok: 0, passed_all: 0, risk_unknown: 0, risk_blocked: 0, not_opened: 0, bought: 0,
  max: { mc: 0, holders: 0, vol: 0 }, recent: [] });
const timeout = (p, ms, what) => new Promise((res, rej) => { const h = setTimeout(() => rej(new Error(`${what} did not arrive within ${Math.round(ms / 1000)} s`)), ms); h.unref?.(); Promise.resolve(p).then((v) => { clearTimeout(h); res(v); }, (e) => { clearTimeout(h); rej(e); }); });

export class NewCoins {
  /** jup: { recent(), tokens(mints) } · quoter: the Poller that prices routed-quote buys (only its watch list is touched here)
   *  readInfo(mint) → GMGN token info · readRisk(mint) → classifyMintAccount result for the mint (transfer restrictions) */
  constructor({ engine, jup, quoter, readInfo, readRisk = null, readEvidence = null, store = null, now = () => Date.now() / 1000, log = () => {}, file = null, rules = S.NEW_COIN, solUsd = null }) {
    Object.assign(this, { engine, jup, quoter, readInfo, readRisk, readEvidence, store, now, log, file, rules }); this.gen = { look: 0, check: 0, discovery: 0 }; /* watchdog generations (guard) */ /* readEvidence(mint) → GMGN token info in the ordinary lane, for the record of a near miss (spec NEW_EVIDENCE); absent = not read, as before */ this.solUsd = solUsd ?? ((t) => engine.solUsd(t));
    this.history = []; this.logFile = file ? file.replace(/\.json$/, "") + ".log.jsonl" : null; this.runner = { passes: 0, coins: 0, priced: 0, no_price: 0, errors: 0, last: null }; this.lastRunner = 0;
    if (this.logFile && existsSync(this.logFile)) try { const L = readFileSync(this.logFile, "utf8").split("\n").filter(Boolean).slice(-S.NEW_LOG_KEEP); for (const l of L) try { this.history.push(JSON.parse(l)); } catch {} } catch {}
    this.young = new Map(); this.seenAt = new Map(); this.found = new Map(); this.recAt = 0; this.recI = 0; this.looking = false; this.prevIds = null; this.inflight = new Set(); this.maxAt = Math.max(...rules.map((r) => r.at_s)); this.stats = fresh(); this.dirty = false; this.confirmMax = S.NEW_CONFIRM_MAX; this.hits = new Map(); this.hitsLoaded = false; this.pending = new Map(); /* the follow-up books: looks that passed and are still being followed (spec FOLLOW_BOOKS) */ this.dbq = []; this.kept = 0; this.keepErr = null;
    this.load();
  }
  k(family) { return (this.stats.checks[family] ||= freshCheck()); }
  load() { if (!this.file || !existsSync(this.file)) { this.stats.since = this.now(); return; }
    try { const j = JSON.parse(readFileSync(this.file, "utf8")); if (j?.v !== 1) throw new Error("unknown format"); this.stats = { ...fresh(), ...j.stats }; this.stats.disc = { ...freshDisc(), ...(j.stats?.disc || {}) }; if (j.stats?.disc && j.stats.disc.old == null) { const D = this.stats.disc; D.misses = (D.misses || []).filter((m) => m.age_s <= 3 * 3600); D.old = D.too_old - D.misses.filter((m) => m.late).length; D.too_old -= D.old; } // first version (17:14–17:3x) counted old coins as late misses for (const f of Object.keys(this.stats.checks)) this.stats.checks[f] = { ...freshCheck(), ...this.stats.checks[f] };
      for (const [m, t] of j.seen || []) if (m && this.now() - t <= 3 * 3600) this.seenAt.set(m, t);
      for (const c of j.young || []) if (c?.mint && c.created > 0) this.young.set(c.mint, { mint: c.mint, created: c.created, launchpad: c.launchpad ?? null, symbol: c.symbol ?? null, done: c.done || {}, farm: c.farm || undefined, src: c.src || undefined, quote: c.quote || undefined });
      for (const p of j.follow || []) if (p?.id != null && p.mint && Array.isArray(p.left) && p.left.length) this.pending.set(p.id, { ...p, left: new Set(p.left) });
      this.hitq = new Map((j.hitq || []).filter((h) => h?.mint && this.now() - h.t <= S.RUN_WINDOW_S).map((h) => [h.mint, { t: h.t, mc: h.mc, under: h.under ?? null, pk: h.pk ?? h.mc, pk_t: h.pk_t ?? h.t, src: h.src || "pool", ev: h.ev }])); } // crossings seen before the coin's first look (runnerHit)
    catch (e) { this.log("[new coins] counters file unreadable (" + e.message + "): counting starts again"); this.stats = fresh(); this.stats.since = this.now(); } }
  save() { if (!this.file || !this.dirty) return; this.dirty = false; try { const tmp = this.file + ".tmp"; writeFileSync(tmp, JSON.stringify({ v: 1, saved: this.now(), stats: this.stats, young: [...this.young.values()], seen: [...this.seenAt].filter(([, t]) => this.now() - t <= 3 * 3600), follow: [...this.pending.values()].map((p) => ({ ...p, left: [...p.left] })), hitq: [...(this.hitq || new Map())].filter(([, h]) => this.now() - h.t <= S.RUN_WINDOW_S).map(([mint, h]) => ({ mint, ...h })) })); renameSync(tmp, this.file); } catch (e) { this.log("[new coins] counters not saved: " + e.message); } }
  /** after a restart: every unfinished new-coin buy goes back on the quote list (it is priced by its own quotes only) */
  restore() { let n = 0; for (const e of this.engine.entries.values()) { if (e.pop !== S.NEW_POP || e.exec !== "routed-quote") continue; const dec = e.token?.decimals ?? this.engine.coins.get(e.mint)?.info?.decimals;
      if (validDec(dec)) { this.watch(e.mint, dec, null); n++; } else { const f = "new-coin buy restored without the coin's decimals: it cannot be quoted"; if (!e.flags.includes(f)) { e.flags.push(f); e.touched = true; } } } return n; }
  watch(mint, decimals, circ) { if (!this.quoter.watch.has(mint)) this.quoter.watch.set(mint, { decimals, circ: circ ?? null, hot: true, lastT: null, lastReq: 0, miss: 0, mc: null }); }

  /** 1. LOOK */
  async look() {
    const K = this.stats; let list; try { list = await this.jup.recent(); } catch (e) { K.look_errors++; K.last_error = String(e.message).slice(0, 120); this.dirty = true; return 0; }
    const now = this.now(); K.looks++; K.last_look = now; this.dirty = true; let n = 0;
    const ids = new Set(list.map((t) => t.mint)); if (this.prevIds && ids.size && ![...ids].some((i) => this.prevIds.has(i))) K.looks_no_overlap++; if (ids.size) this.prevIds = ids; // no coin in common with the look before: coins were created in between that no look showed
    for (const t of list) if (t.mint) this.seenAt.set(t.mint, now); // every coin the list showed us (the reconciliation and the feed ask this)
    if (this.seenAt.size > 40000) for (const [k, v] of this.seenAt) { if (now - v > 3 * 3600) this.seenAt.delete(k); else break; }
    for (const t of list) { if (!t.mint || this.young.has(t.mint)) continue; const created = t.first_pool?.created ?? null;
      if (!(created > 0)) { K.no_creation++; continue; } if (now - created > this.maxAt + S.NEW_CHECK_LATE_S) continue; // already past its last age point when first seen (the list after a long pause)
      this.young.set(t.mint, { mint: t.mint, created, launchpad: t.launchpad ?? null, symbol: t.symbol ?? null, done: {} }); K.seen++; n++; const lp = t.launchpad || "none"; K.by_launchpad[lp] = (K.by_launchpad[lp] || 0) + 1; }
    return n;
  }
  /** 2. MEASURE every coin that has reached an age point since the last pass. Returns the number of measurements made. */
  async check() {
    const now = this.now(), jobs = [], gen = this.gen.check;
    for (const c of this.young.values()) { const age = now - c.created;
      for (const r of this.rules) { if (c.done[r.key ?? r.family] || age < r.at_s) continue; if (age > r.at_s + S.NEW_CHECK_LATE_S) { c.done[r.key ?? r.family] = 1; const K = this.k(r.family); K.reached++; K.too_late++; this.dirty = true; this.keep({ book: r.family, t: Math.round(now), mint: c.mint, sym: c.symbol ?? null, lp: c.launchpad, age_s: Math.round(age), st: { mc: "provider error", holders: "provider error", vol: "provider error", top_pre: "provider error", fees: "not asked", top10: "not asked" }, out: "not measured: the coin could not be measured within " + S.NEW_CHECK_LATE_S + " s of its age point" }); continue; } jobs.push([c, r]); }
      if (age > this.maxAt + S.NEW_CHECK_LATE_S && this.rules.every((r) => c.done[r.key ?? r.family])) this.young.delete(c.mint); }
    if (!jobs.length) { this.flush(); return 0; }
    const mints = [...new Set(jobs.map((j) => j[0].mint))], rows = new Map(), failed = new Set(); let n = 0;
    for (let i = 0; i < mints.length; i += 100) { const batch = mints.slice(i, i + 100); try { for (const t of await this.jup.tokens(batch)) rows.set(t.mint, t); } catch (e) { for (const m of batch) failed.add(m); this.stats.last_error = "token data: " + String(e.message).slice(0, 100); } }
    if (gen !== this.gen.check) return 0; // this pass was given up by the watchdog while it waited (guard): a later pass measures these coins — never twice
    const t = this.now(), seeds = []; this.dirty = true;
    for (const [c, r0] of jobs) { const r = c.src ? { ...r0, family: S.FOUND.family, look: r0.family } : r0, K = this.k(r.family); // a coin the list did not show us: judged by the same look rules, bought by NEW-FOUND (spec FOUND)
      if (failed.has(c.mint)) { K.search_failed++; continue; } // the request itself failed: asked again at the next pass while the coin is still inside its window (then "too late")
      c.done[r0.key ?? r0.family] = 1; K.reached++; const tok = rows.get(c.mint); if (!tok) { K.not_answered++; this.keep({ book: r.family, t: Math.round(t), mint: c.mint, sym: c.symbol ?? null, lp: c.launchpad, age_s: Math.round(t - c.created), st: { mc: "provider error", holders: "provider error", vol: "provider error", top_pre: "provider error", fees: "not asked", top10: "not asked" }, out: "not measured: the provider returned no record of this coin" }); continue; }
      const m = measure(tok), j = judgeMeasure(m, r), age = t - c.created; K.measured++; n++;
      for (const k of ["mc", "holders", "vol", "top_jup"]) { if (j[k] == null) K.no_figure[k]++; else if (j[k]) K[k]++; }
      for (const k of ["mc", "holders", "vol"]) if (m[k] > K.max[k]) K.max[k] = Math.round(m[k]);
      if (m.vol_basis && m.vol_basis.startsWith("5m")) K.vol_from_5m = (K.vol_from_5m || 0) + 1; // the provider gave no 1-hour statistics: the volume is the last 5 minutes only
      if (j.mc && j.holders) K.mc_holders++; if (j.mc && j.vol) K.mc_vol++;
      const rec = { t: Math.round(t), mint: c.mint, sym: tok.symbol ?? c.symbol ?? null, lp: c.launchpad, age_s: Math.round(age), mc: m.mc == null ? null : Math.round(m.mc), holders: m.holders, vol: m.vol == null ? null : Math.round(m.vol), top_jup: m.top_jup == null ? null : +m.top_jup.toFixed(4), nb: m.buy_vol != null && m.sell_vol != null ? Math.round(m.buy_vol - m.sell_vol) : null, tx: m.n_buys != null || m.n_sells != null ? (m.n_buys || 0) + (m.n_sells || 0) : null, buys: m.n_buys, traders: m.traders, org: m.organic_vol == null ? null : Math.round(m.organic_vol), ok: { mc: j.mc, holders: j.holders, vol: j.vol } };
      if (c.src) Object.assign(rec, { src: c.src, quote: c.quote ?? null, look: r0.family }); // found beyond the list (spec FOUND)
      const pre = r.no_pre || m.top_jup == null || (m.top_jup >= S.NEW_TOP_PRE[0] && m.top_jup <= S.NEW_TOP_PRE[1]); // MID15-30 (alert only) skips it // could it still pass the top-10 rule? (spec NEW_TOP_PRE)
      // RECORDED WITH EVERY CHECK (owner 26 Nov 2026 04:49–05:27 UK, second opinion the same morning): the two volume windows
      // separately, sells, liquidity, price, the provider's own update time and when this batch was asked and answered — and a
      // status in words for every rule, so "failed", "never asked" and "the provider did not answer" can never be confused.
      Object.assign(rec, { v1h: m.v1h == null ? null : Math.round(m.v1h), v5m: m.v5m == null ? null : Math.round(m.v5m), sells: m.n_sells, liq: m.liq == null ? null : Math.round(m.liq), px: m.px, curve: m.curve_pct, upd: tok.updated ?? null, req: tok.req == null ? null : +tok.req.toFixed(2), resp: tok.resp == null ? null : +tok.resp.toFixed(2),
        st: { mc: statusOf(j.mc), holders: statusOf(j.holders), vol: statusOf(j.vol), top_pre: m.top_jup == null ? "no figure" : pre ? "pass" : "fail", fees: "not asked", top10: "not asked" } });
      rec.thr = { top10: r.top10, pre: S.NEW_TOP_PRE }; // the thresholds that applied at this check (the runners count judges old checks by their own day's rules)
      if (j.mc) this.watcher?.add({ mint: c.mint, created: c.created, lp: c.launchpad, t, mc: m.mc, px: m.px, circ: tok.circ_supply }); // the runners watcher (runwatch.mjs): coins over the market-cap line, for six hours
      if (m.mc != null && m.mc >= S.RUN_LINE_USD) seeds.push([c.mint, m.mc, t]); // already over the line at this look: "first observed above", the crossing time unknown
      for (const F of [S.FARM, S.FARM_LOW]) { const fk = F === S.FARM ? "farm" : "farm_" + F.family; if (!c[fk] && !this.engine.inactive.has(F.family) && isFarm(m, F)) { c[fk] = 1; this.farm(c, r, tok, m, rec, F); } } // FARM-90K: the holder pattern, first look that shows it (independent of what this look's own book decides)
      if (j.mc && j.holders && j.vol && !pre) { K.candidates++; K.top_pre_skipped++; rec.out = `not bought: top holders ${(m.top_jup * 100).toFixed(1)}% by Jupiter's figure (needs ${r.top10[0] * 100}–${r.top10[1] * 100}%; GMGN not asked)`; this.nearMiss(c, r, K, rec); }
      else if (j.mc && j.holders && j.vol) { K.candidates++; const p = this.candidate(c, r, tok, m, rec).catch((e) => { rec.out = "error: " + String(e.message).slice(0, 100); this.note(K, rec, r.family); }).finally(() => { this.inflight.delete(p); this.dirty = true; this.flush(); }); this.inflight.add(p); }
      else if (j.mc) { rec.out = "not bought: " + [j.holders ? null : `holders ${m.holders ?? "?"} (needs over ${r.holders_min})`, j.vol ? null : `volume $${m.vol == null ? "?" : Math.round(m.vol / 1000) + "K"} (needs $${r.vol_min_usd / 1000}K)`, pre ? null : `top holders ${(m.top_jup * 100).toFixed(1)}% by Jupiter's figure (the first look needs ${S.NEW_TOP_PRE[0] * 100}–${S.NEW_TOP_PRE[1] * 100}%)`].filter(Boolean).join(", "); this.nearMiss(c, r, K, rec); } // the near misses are kept: a coin over the market-cap line that failed another rule
      else { rec.out = "not bought: " + [`market cap ${m.mc == null ? "?" : USDK(m.mc)} (needs ${r.mc_max_usd != null ? USDK(r.mc_min_usd + 0.01) + "–" + USDK(r.mc_max_usd) : "over " + USDK(r.mc_min_usd)})`, j.holders ? null : `holders ${m.holders ?? "?"} (needs over ${r.holders_min})`, j.vol ? null : `volume ${USDK(m.vol)} (needs ${USDK(r.vol_min_usd)})`].filter(Boolean).join(", "); this.keep({ book: r.family, ...rec }); } } // under the market-cap line: in the database only (the lookup), never on the card or in the published file
    this.flush(); for (const [mint, mc, ts] of seeds) this.runnerHit(mint, mc, ts, false, "look", { mc: Math.round(mc) });
    return n;
  }
  /** every measurement of a coin over the market-cap line, with what happened to it: the last 25 per book on the card, the last
   *  NEW_LOG_KEEP in memory for the published file, and ALL of them as one line each in the log file beside the database */
  note(K, rec, family = null) { if (rec.farm != null || rec.farmx) this.farmReading(rec); K.recent.push(rec); if (K.recent.length > 25) K.recent.shift(); this.dirty = true; const row = { book: family ?? rec.book ?? null, ...rec }; this.history.push(row); if (this.history.length > S.NEW_LOG_KEEP) this.history.shift(); this.keep(row);
    if (this.logFile) try { appendFileSync(this.logFile, JSON.stringify(row) + "\n"); } catch (e) { if (!this.logErr) { this.logErr = true; this.log("[new coins] log not written: " + e.message); } } }
  /** EVERY check goes to the database (table nc_checks) — also coins under the market-cap line and checks the provider did not
   *  answer — so the page's coin lookup can say at once what happened to any coin. Written in one transaction per pass. */
  keep(row) { const { ok, ...r } = row; this.dbq.push(lean(r.st ? r : row));
    if (row.book && row.st) { const W = (this.k(row.book).why ||= {}), w = whyOf(row); W[w] = (W[w] || 0) + 1; if (!this.stats.why_since) this.stats.why_since = row.t;
      // THE MATURE COUNT (28 Nov 2026, second opinion): every check, by its detailed reason, filed under the hour its coin's six hours end, and apart if
      // the coin was already over the line at the look — so the share can be taken over coins whose window is over, and only checks made under the line
      if (row.age_s != null) { const M = (this.stats.mat ||= {}), B = (M[row.book] ||= { h: {}, done: {} }), hk = Math.floor((row.t - row.age_s + S.RUN_WINDOW_S) / 3600), key = (row.mc != null && row.mc >= S.RUN_LINE_USD ? "^" : "") + whyDetail(row);
        const H = (B.h[hk] ||= {}); H[key] = (H[key] || 0) + 1; this.stats.mat_since ??= row.t; } }
    if (this.hits.get(row.mint) === null) this.hits.delete(row.mint); // a coin first thought "not measured" now is: it is looked up again at its next crossing
    const ph = this.hitq?.get(row.mint); if (ph) { this.hitq.delete(row.mint); const created = row.age_s != null ? row.t - row.age_s : null; // a crossing seen BEFORE the coin's first look (kept, with its original time)
      if (created != null && ph.t - created <= S.RUN_WINDOW_S) { const src = ph.src || "pool", rr = this.addRunner(row.mint, ph.mc, ph.t, ph.under, src, lean({ mc: Math.round(ph.mc), under: ph.under ?? undefined, ...(ph.ev || {}), before_first_look: src === "pool" ? true : undefined }), [row]); if (src === "pool") rr.before_first_look = true; if (ph.pk > rr.peak) { rr.peak = ph.pk; rr.peak_t = ph.pk_t; } try { this.store?.saveRunner?.(rr); } catch {} } } }
  /** the mature hour-buckets folded into their book's totals (they never change once the window is over) */
  foldMat(now = this.now()) { const nh = Math.floor(now / 3600); for (const [m, h] of this.hitq || []) if (now - h.t > S.RUN_WINDOW_S) { this.hitq.delete(m); this.stats.hitq_expired = (this.stats.hitq_expired || 0) + 1; this.dirty = true; } for (const B of Object.values(this.stats.mat || {})) for (const [hk, H] of Object.entries(B.h)) if (+hk < nh) { for (const [k, v] of Object.entries(H)) B.done[k] = (B.done[k] || 0) + v; delete B.h[hk]; this.dirty = true; } } // each check counted once under the first rule it failed (the runners list sets these beside the coins that reached $100K) // the true/false trio is the same information as the statuses: not stored twice
  flush() { if (!this.dbq.length) return 0; const rows = this.dbq; this.dbq = []; if (!this.store?.saveChecks) return 0; try { this.kept += this.store.saveChecks(rows); return rows.length; } catch (e) { this.keepErr = String(e.message).slice(0, 120); if (!this.keepLogged) { this.keepLogged = true; this.log("[new coins] checks not written to the database: " + e.message); } return 0; } }
  /** THE RUNNERS LIST (spec RUN_LINE_USD). The engine says when a coin's pool price first reaches the line (and at each new high
   *  a step above). If the new-coin books ever measured that coin it is written down once — when it got there, how old it was —
   *  and its highest value is kept. A coin they never measured (created before the bot ran, or never listed) is not theirs: skipped.
   *  sawUnder = false: the coin was already at the line when this process first saw it trade (a restart, or a deploy): the true
   *  moment is unknown and the record says so. No provider is asked; nothing here buys, sells or changes a rule. */
  loadHits() { if (this.hitsLoaded) return; this.hitsLoaded = true; try { for (const r of this.store?.runners?.() || []) this.hits.set(r.mint, r); } catch {} }
  /** src = "pool" (the pool feed: exact, the chain's supply), "price" (the runners watcher: a reading once a minute, circulating supply —
   *  runwatch.mjs) or "look" (the look itself already showed the coin over the line). One record per coin: the EARLIEST source sets its time; the
   *  evidence of every source is kept beside it (src). 28 Nov 2026 (second opinion): a crossing of a coin still waiting for its first look is
   *  kept as PENDING (with its own time, saved with the counters) and written down when the look comes — it used to be dropped for good. */
  runnerHit(mint, mc, t, sawUnder = null, src = "pool", ev = null) { this.loadHits(); const had = this.hits.get(mint);
    if (had === null) return null; // looked up before: not a coin the new-coin books measured
    if (had) { let ch = false; if (mc > had.peak) { had.peak = Math.round(mc); had.peak_t = Math.round(t); ch = true; }
      const sr = (had.src ||= {}); if (!sr[src]) { sr[src] = lean({ t: Math.round(t), mc: Math.round(mc), under: sawUnder ?? undefined, ...(ev || {}) }); ch = true; if (t < had.t) { Object.assign(had, { t: Math.round(t), mc: Math.round(mc), age_s: had.created == null ? null : Math.round(t - had.created) }); } }
      else if (ev?.update) { Object.assign(sr[src], lean({ ...ev, update: undefined })); ch = true; }
      if (ch) try { this.store?.saveRunner?.(had); } catch {} return had; }
    const checks = this.checksOfCoin(mint);
    if (!checks.length) { if (this.young.has(mint)) { this.hitq ||= new Map(); const q0 = this.hitq.get(mint); if (q0) { if (mc > (q0.pk || 0)) { q0.pk = Math.round(mc); q0.pk_t = Math.round(t); this.dirty = true; } } else { if (this.hitq.size >= 2000) { this.hitq.delete(this.hitq.keys().next().value); this.stats.hitq_evicted = (this.stats.hitq_evicted || 0) + 1; } this.hitq.set(mint, { t: Math.round(t), mc: Math.round(mc), under: sawUnder, pk: Math.round(mc), pk_t: Math.round(t), src, ev: ev || undefined }); this.dirty = true; } return null; }
      this.hits.set(mint, null); return null; }
    return this.addRunner(mint, mc, t, sawUnder, src, lean({ mc: Math.round(mc), under: sawUnder ?? undefined, ...(ev || {}) }), checks); }
  addRunner(mint, mc, t, sawUnder, src, ev, checks) { const c0 = checks.find((c) => c.age_s != null) || null, created = c0 ? c0.t - c0.age_s : this.young.get(mint)?.created ?? null;
    const rec = { mint, t: Math.round(t), mc: Math.round(mc), created: created == null ? null : Math.round(created), peak: Math.round(mc), peak_t: Math.round(t), sym: checks.find((c) => c.sym)?.sym ?? null, lp: checks.find((c) => c.lp)?.lp ?? null, age_s: created == null ? null : Math.round(t - created), unseen_before: src === "pool" && sawUnder === false ? true : undefined, src: { [src]: { t: Math.round(t), ...ev } } };
    if (src === "look") rec.first_observed_above = true;
    this.hits.set(mint, rec); try { this.store?.saveRunner?.(rec); } catch (e) { this.log("[new coins] runner not written: " + e.message); } this.stats.runners = (this.stats.runners || 0) + 1; this.dirty = true; return rec; }
  /** for the page and the published file: the coins that reached the line within RUN_WINDOW_S of their creation (newest first),
   *  each with its checks and any buy, and the both-sides count — per book and rule: checks rejected, and how many of those coins got there */
  runnersView(now = this.now()) { this.loadHits(); const all = [...this.hits.values()].filter(Boolean), since = this.stats.why_since ?? null;
    const inWin = (r) => r.age_s != null && r.age_s <= S.RUN_WINDOW_S, list = all.filter(inWin).sort((a, b) => b.t - a.t), tally = {};
    for (const r of this.rules) tally[r.family] = Object.fromEntries(WHYS.map((w) => [w, { checks: this.k(r.family).why?.[w] || 0, reached: 0 }]));
    // WHO BOUGHT IT (owner 28 Nov 2026 10:33 UK: Robinhood "says missed, but it was still picked up by my other books… say what books picked it up"):
    // bought = buys by the new-coin books (the looks, FARM-90K, the follow-up books); other = buys by every other book (HIT, FAST, RUG, the volume
    // books). A coin only the other books bought is "picked up", not "missed"; missed = no book bought it at all. sold = the owner sold that buy by hand.
    this.foldMat(now); const out = []; let missed = 0, picked = 0, unknownT = 0, onlyAfter = 0; const bySrc = { pool: 0, price: 0, look: 0 }, matSince = this.stats.mat_since ?? null, hitn = {}, aftn = {};
    const mk = (e) => ({ id: e.id, book: (e.families || []).join("+"), t: e.decisionT, fill_t: e.fill?.t ?? null, mc: Math.round(e.signalMc || 0), max: e.runner?.maxX != null ? +e.runner.maxX.toFixed(2) : null, sold: e.manual?.closed && !e.manual.closed.written_off && e.manual.closed.ret != null ? +e.manual.closed.ret.toFixed(4) : undefined });
    for (const r of list) { let checks = []; try { checks = this.checksOfCoin(r.mint); } catch {}
      // BEFORE OR AFTER (28 Nov 2026, second opinion): a buy counts for the coin only if it was FILLED before the coin reached the line; one filled at or
      // after it is listed apart ("bought after it got there"); one with no fill time on record has an unknown timing — never assumed to be before
      let buys = [], other = [], after = [], unk = []; try { const E = (this.store?.entriesOf?.(r.mint) || []).filter((e) => e.status === "filled"); for (const e of E) { const ft = e.fill?.t ?? null, b = mk(e); if (ft == null) unk.push(b); else if (ft >= r.t) after.push(b); else (e.pop === S.NEW_POP ? buys : other).push(b); } } catch {}
      const cs = checks.map((c) => ({ book: c.book, t: c.t, age_s: c.age_s ?? null, mc: c.mc ?? null, holders: c.holders ?? null, vol: c.vol ?? null, top_jup: c.top_jup ?? null, fees: c.fees ?? null, top10: c.top10 ?? null, g: c.g ? lean({ bundlers: c.g.bundlers, snipers: c.g.snipers, insiders: c.g.insiders, phishing: c.g.phishing, dev_hold: c.g.dev_hold }) : undefined, ev: c.ev ?? undefined, why: whyOf(c), why_d: c.st ? whyDetail(c) : null, ga: c.g?.answered ?? undefined, counted: !!c.st && since != null && c.t >= since, out: c.out ?? null }));
      for (const c of cs) if (c.counted && tally[c.book]?.[c.why]) tally[c.book][c.why].reached++; // (the old count, kept for the record: it also counts checks made after the coin got there)
      // THE NEW COUNT: a check of a coin whose six hours are over, made UNDER the line and BEFORE the coin reached it (a GMGN-judged check at the moment
      // GMGN answered) "was followed by a hit"; one made at or after it is taken out of that rule's eligible checks
      const mature = r.created != null && r.created + S.RUN_WINDOW_S <= now;
      for (const c of cs) { if (!mature || matSince == null || c.t < matSince || c.why_d == null || (c.mc != null && c.mc >= S.RUN_LINE_USD)) continue; const H = (c.ga ?? c.t) < r.t ? hitn : aftn, B = (H[c.book] ||= {}); B[c.why_d] = (B[c.why_d] || 0) + 1; }
      const first = Object.entries(r.src || { pool: { t: r.t } }).sort((a, b) => (a[1].t ?? 0) - (b[1].t ?? 0))[0]?.[0] || "pool"; if (bySrc[first] != null) bySrc[first]++;
      if (!buys.length) { if (other.length) picked++; else if (unk.length) unknownT++; else missed++; if (after.length && !other.length) onlyAfter++; } if (out.length < S.RUN_LIST) out.push({ ...r, src_first: first, bought: buys, other, after, timing_unknown: unk, checks: cs }); }
    const t2 = {}; for (const [book, B] of Object.entries(this.stats.mat || {})) { const T = (t2[book] ||= {}), add = (k, f, v) => { const above = k.startsWith("^"), key = above ? k.slice(1) : k, o = (T[key] ||= { all: 0, mature: 0, eligible: 0, hit: 0, after: 0, pending: 0, above: 0 }); if (above) o.above += v; else { o[f] += v; o.all += v; } };
      for (const [k, v] of Object.entries(B.done)) add(k, "mature", v); for (const H of Object.values(B.h)) for (const [k, v] of Object.entries(H)) add(k, "pending", v);
      for (const [key, o] of Object.entries(T)) { o.hit = hitn[book]?.[key] || 0; o.after = aftn[book]?.[key] || 0; o.eligible = Math.max(0, o.mature - o.after); } }
    return { on: true, at: now, line: S.RUN_LINE_USD, window_s: S.RUN_WINDOW_S, top_pre: S.NEW_TOP_PRE, rules: Object.fromEntries(this.rules.map((r) => [r.family, { mc: r.mc_min_usd, holders: r.holders_min, vol: r.vol_min_usd, fees: r.fees_min_sol, top10: r.top10 }])), counting_since: since, reached: list.length, missed, picked, bought: list.length - missed - picked - unknownT, timing_unknown: unknownT, only_after: onlyAfter, by_source: bySrc, tally2: t2, whys2: WHYS2, mat_since: matSince, pending_hits: this.hitq?.size || 0, watch: this.watcher?.view?.(now) ?? null, later: all.length - list.length, unknown_time: list.filter((r) => r.unseen_before).length, whys: WHYS, tally, list: out }; }
  /** THE COIN LOOKUP (owner 26 Nov 2026 04:49 UK: "when I paste the contract, we need to know immediately why the coin was rejected
   *  or not"). Read-only, from the bot's own records — no provider is asked. Returns what the new-coin books know about one coin:
   *  whether it is on the waiting list and when its next checks fall due, and every check made of it with its figures and reason. */
  /** one coin's checks, oldest first — the part of the lookup the runners list needs (it must not pay for the rest once per coin: see store.checksSince) */
  checksOfCoin(mint) {
    const seen = new Set(), checks = [];
    const add = (r) => { const k = r.book + "|" + r.t; if (seen.has(k)) return; seen.add(k); checks.push(r); };
    if (this.store?.checksOf) try { for (const r of this.store.checksOf(mint)) add(r); } catch {}
    for (const r of this.dbq) if (r.mint === mint) add(r); // measured a moment ago, not yet written
    for (const r of this.history) if (r.mint === mint) add(r); // checks made before every check was kept in the database (coins over the market-cap line only)
    return checks.sort((a, b) => a.t - b.t);
  }
  lookup(mint) {
    const now = this.now(), y = this.young.get(mint) || null, checks = this.checksOfCoin(mint);
    const waiting = y ? { created: y.created, symbol: y.symbol, launchpad: y.launchpad, age_s: Math.round(now - y.created), next: this.rules.filter((r) => !y.done[r.family]).map((r) => ({ book: r.family, at: y.created + r.at_s, in_s: Math.round(y.created + r.at_s - now) })) } : null;
    return { on: true, now, since: this.stats.since, kept_since: (() => { try { return this.store?.checksSince ? this.store.checksSince() : null; } catch { return null; } })(), rules: this.rules.map((r) => ({ book: r.family, at_s: r.at_s, mc: r.mc_min_usd, holders: r.holders_min, vol: r.vol_min_usd, fees: r.fees_min_sol, top10: r.top10 })), waiting, checks };
  }
  /** COMEBACK (spec COMEBACK, owner 3 Dec 00:58 UK): the paper wallet's NEW-book buy of this coin is sold; its estimated worth fell to low_x or
   *  lower since the sale and is now back at back_x → one paper buy (research, never the wallet), opened like every new-coin buy */
  comeback(e, x, t, pxUsd) { const C = S.COMEBACK, E = this.engine; if (!C || E.inactive.has(C.family) || e.research || !e.families?.some((f) => S.NEW_BOOKS.includes(f))) return false;
    const row = (e.versions || []).find((v) => v.policy === "mode") || (e.versions || []).find((v) => v.policy === "scale" && v.stop === S.MODE_STOP), ls = e.manual?.closed?.t ?? (row && row.status === "closed" ? row.exit?.t ?? null : null); // SOLD = the wallet row closed, or his hand sale of all of it
    if (ls == null || t - ls > C.within_s) return false; const r = (e.runner ||= {}); if (r.cb) return false;
    if (r.cbLow == null || x < r.cbLow) { r.cbLow = +x.toFixed(4); E.dirty.add(e.id); } if (!(r.cbLow <= C.low_x) || !(x >= C.back_x)) return false;
    const first = [...E.entries.values()].filter((o) => o.mint === e.mint && !o.research && o.fill && o.status !== "cancelled").sort((a, b) => a.fill.t - b.fill.t)[0]; if (first && first.id !== e.id) return false; // the wallet's own (first) buy only
    r.cb = { t: +t.toFixed(1), x: +x.toFixed(4), low: r.cbLow }; E.dirty.add(e.id); const K = this.fk(C.family); K.started = (K.started || 0) + 1;
    const dec = e.token?.decimals ?? E.coins.get(e.mint)?.info?.decimals; this.watch(e.mint, dec, null); const mc = e.signalMc != null ? e.signalMc * x : null, out = {};
    const n = E.openDirect({ mint: e.mint, family: C.family, t, mc, px: pxUsd, features: { age_s: Math.round(t - (E.coins.get(e.mint)?.created ?? e.t)), mc, figures_from: "the first buy (" + e.families[0] + ") and its after-sale follow" },
      detail: { first: e.id, first_book: e.families[0], first_mc: e.signalMc != null ? Math.round(e.signalMc) : null, sold_t: +ls.toFixed(1), low_x: r.cbLow, back_x: +x.toFixed(4), since_sale_s: Math.round(t - ls) },
      trigger: { px_usd: pxUsd, src: `sold, fell to ${r.cbLow.toFixed(2)}× its cost, back to ${x.toFixed(2)}×`, coverage: "the after-sale follow, once a minute" }, tags: { valuation: "ESTIMATED: the first buy's market cap × what that buy would be worth now (price × tokens)" }, token: { decimals: dec } }, out);
    if (!n) { K.not_opened = (K.not_opened || 0) + 1; return false; } if (e.gate) n.gate = { ...e.gate, kind: "the first buy's reading (not asked again)" }; this.store?.saveEntry(n); K.bought = (K.bought || 0) + 1; return true; }
  /** COMEBACK's look at every sold NEW-book buy once a minute: its worth now from an open row that has sold nothing (its own price), or else
   *  the after-sale estimate (runnerPass, when every row is sold) */
  comebackPass() { const C = S.COMEBACK, E = this.engine; if (!C || E.inactive.has(C.family)) return 0; const t = this.now(); let n = 0;
    for (const e of E.entries.values()) { if (e.pop !== S.NEW_POP || e.status !== "filled" || e.research || e.runner?.cb || !e.families?.some((f) => S.NEW_BOOKS.includes(f))) continue;
      const v = (e.versions || []).find((x) => (x.status === "open" || x.status === "scaling" || x.status === "selling") && !(x.got > 0) && x.lastX != null && t - (x.lastT ?? 0) < 120);
      const x = v ? v.lastX : e.runner?.estT != null && t - e.runner.estT < 120 ? e.runner.lastX : null; if (x == null) continue;
      if (this.comeback(e, x, t, null)) n++; } return n; }
  /** AFTER THE SALE (spec NEW_FOLLOW_S, owner 26 Nov 2026 06:07 UK "2 hours is fine"): every buy whose rows are all sold is looked
   *  at every NEW_RUNNER_S seconds for two hours after its last sale — one token-data request for all of them, the value an
   *  estimate (price × tokens − one transaction cost). At the two-hour mark a buy worth less than it cost is finished; one still
   *  worth more is looked at every NEW_FOLLOW_LONG_EVERY_S up to NEW_FOLLOW_LONG_S. A new estimated high of NEW_CONFIRM_X or more
   *  gets one real sell quote (what it would actually have fetched). */
  async runnerPass() { const now = this.now(), E = this.engine, R = this.runner, need = [];
    for (const n of E.quoteNeeds(now)) { if (!n.runner_only) continue; const e = E.entries.get(n.id); if (e?.pop !== S.NEW_POP) continue;
      const since = now - (lastSaleT(e) ?? e.fill.t);
      if (since > S.NEW_FOLLOW_S) { if (e.runner.long == null) { e.runner.long = (e.runner.lastX ?? 0) >= 1; E.dirty.add(e.id); } // decided once, at the two-hour mark: is it still worth more than it cost?
        if (!e.runner.long || since > S.NEW_FOLLOW_LONG_S) { const mint = e.mint; if (E.runnerClose(e.id, now, e.runner.long ? "six hours after the last sale" : "six hours after the last sale, worth less than it cost")) { R.finished = (R.finished || 0) + 1; if (!E.byMint.get(mint)?.size) this.quoter.watch.delete(mint); } continue; }
        if (now - (e.runner.estT || 0) < S.NEW_FOLLOW_LONG_EVERY_S - 1) continue; }
      need.push(e); }
    R.following = need.length; if (!need.length) return 0; R.passes++; R.coins = need.length; const mints = [...new Set(need.map((e) => e.mint))], px = new Map(); let n = 0;
    for (let i = 0; i < mints.length; i += 100) try { for (const t of await this.jup.tokens(mints.slice(i, i + 100))) if (t.px > 0) px.set(t.mint, t.px); } catch (e) { R.errors++; this.stats.last_error = "token data (after the sale): " + String(e.message).slice(0, 80); }
    const t = this.now(), su = this.solUsd(t); if (!(su > 0)) { R.no_sol_usd = (R.no_sol_usd || 0) + 1; return 0; }
    const confirm = [];
    for (const e of need) { const p = px.get(e.mint); if (!(p > 0)) { R.no_price++; continue; } const x = Math.max(0, (p * e.fill.tok) / su - S.TX_COST_SOL) / COST, hi = e.runner.maxX; // price × tokens bought, in SOL, less one transaction cost — no fees or price impact: an upper estimate
      if (this.comeback(e, x, t, p)) n++; // COMEBACK (spec): sold, fell, back to its cost — a paper buy
      if (E.runnerEstimate(e.id, x, t)) { n++; R.priced++; if (x >= S.NEW_CONFIRM_X && x > (hi ?? 0) && x >= (e.runner.lastConfirm?.est_x ?? 0) * S.NEW_CONFIRM_STEP) confirm.push([e, x]); } }
    // a new estimated high worth confirming: ONE real sell quote for the whole original holding, the biggest first, a few per look at most
    confirm.sort((a, b) => b[1] - a[1]);
    for (const [e, x] of confirm.slice(0, this.confirmMax)) { const dec = e.token?.decimals ?? E.coins.get(e.mint)?.info?.decimals; if (!validDec(dec) || !this.jup.quote) continue;
      try { const q = await this.jup.quote(e.mint, "sell", e.fill.tok * 10 ** dec, {}); if (!q?.ok) { R.confirm_failed = (R.confirm_failed || 0) + 1; continue; }
        const xfer = E.coins.get(e.mint)?.info?.risk?.fee_bps || 0, keep = this.quoter?.feeInQuote === false ? 1 - xfer / 10_000 : 1, real = Math.max(0, (q.out / 1e9) * keep - S.TX_COST_SOL) / COST;
        if (E.runnerConfirm(e.id, real, q.t ?? this.now(), x)) R.confirmed = (R.confirmed || 0) + 1; } catch (err) { R.confirm_failed = (R.confirm_failed || 0) + 1; } }
    R.last = t; return n; }
  /** every candidate still waiting for its GMGN reading or its buy (tests; a clean stop) */
  idle() { return Promise.all([...this.inflight]); }
  /** A NEAR MISS — over the market-cap line, refused by another Jupiter-side rule (spec NEW_EVIDENCE): GMGN is read once for the
   *  record, then the check is written down with EVERY rule it failed. Nothing is bought here, whatever the reading says. */
  nearMiss(c, r, K, rec) {
    if (!S.NEW_EVIDENCE || !this.readEvidence) return this.note(K, rec, r.family);
    K.evidence_asked = (K.evidence_asked || 0) + 1; const t0 = this.now();
    const p = (async () => {
      let info; try { info = await timeout(this.readEvidence(c.mint), S.NEW_EVIDENCE_WAIT_S * 1000, "the GMGN reading"); } catch (e) { K.evidence_failed = (K.evidence_failed || 0) + 1; rec.ev = "no answer: " + String(e.message).slice(0, 60); return; } // the check stays as it was: fees and top 10 "not asked"
      const t1 = this.now(), g = parseInfo(info, null, false); K.evidence_ok = (K.evidence_ok || 0) + 1;
      const feesOk = g.fees_sol != null && g.fees_sol >= r.fees_min_sol, topOk = g.top10 != null && g.top10 >= r.top10[0] && g.top10 <= r.top10[1];
      Object.assign(rec, { fees: g.fees_sol, top10: g.top10, gmgn_ms: Math.round((t1 - t0) * 1000), ev: "read for the record" }); // ev: this reading decided nothing — the coin had already been refused
      rec.st.fees = g.fees_sol == null ? "no figure" : feesOk ? "pass" : "fail"; rec.st.top10 = g.top10 == null ? "no figure" : topOk ? "pass" : "fail";
      rec.g = lean({ vol_5m: g.vol_5m, vol_1h: g.vol_1h, buy_vol_1h: g.buy_vol_1h, sell_vol_1h: g.sell_vol_1h, buys_1h: g.buys_1h, sells_1h: g.sells_1h, swaps_5m: g.swaps_5m, swaps_1h: g.swaps_1h, holders: g.holders, bundlers: g.bundlers, insiders: g.insiders, snipers: g.snipers, phishing: g.phishing, dev_hold: g.dev_hold, creator_hold: g.creator_hold, sniper_wallets: g.sniper_wallets, insider_wallets: g.insider_wallets, bundler_wallets: g.bundler_wallets, liq: g.liq_usd == null ? null : Math.round(g.liq_usd), asked: +t0.toFixed(2), answered: +t1.toFixed(2) });
      const more = [feesOk ? null : `fees ${g.fees_sol == null ? "?" : +g.fees_sol.toFixed(2)} SOL (needs ${r.fees_min_sol})`, topOk ? null : `top 10 holders ${g.top10 == null ? "?" : (g.top10 * 100).toFixed(1) + "%"} (needs ${r.top10[0] * 100}–${r.top10[1] * 100}%)`].filter(Boolean);
      rec.out = String(rec.out).replace("; GMGN not asked)", ")") + (more.length ? ", " + more.join(", ") : "");
    })().catch((e) => { rec.ev = "error: " + String(e.message).slice(0, 60); }).finally(() => { this.note(K, rec, r.family); this.inflight.delete(p); this.dirty = true; this.flush(); });
    this.inflight.add(p);
  }
  /** 3. BUY — a coin that passed market cap, holders and volume at its age point */
  async candidate(c, r, tok, m, rec) {
    if (r.tweet_min) { // TWEET-20K (owner 4 Dec 2026 18:58 UK): a big Twitter account linked to the coin — checked once per coin, kept 10 minutes
      const K0 = this.k(r.family); this.tw ||= new Map(); const srch = (m.mc ?? 0) >= 10_000; let tw = this.tw.get(c.mint); if (!tw || this.now() - tw.at > 600 || (srch && !tw.searched)) { const { tweetCheck } = await import("./tweet.mjs"); tw = { at: this.now(), searched: srch, v: await tweetCheck(c.mint, tok.twitter, { search: srch }).catch((e) => ({ ok: false, why: String(e.message).slice(0, 60) })) }; /* the X search for the contract address only once the coin is over $10K (cost) */ this.tw.set(c.mint, tw); if (this.tw.size > 5000) this.tw.delete(this.tw.keys().next().value); }
      const v = tw.v; rec.tweet = v?.ok ? { link: v.link, best: v.best, accounts: v.accounts?.slice(0, 4) } : { why: v?.why };
      if (!v?.ok || !(v.best?.followers >= r.tweet_min)) { K0.tweet_small = (K0.tweet_small || 0) + 1; rec.out = !v?.ok ? `not bought: Twitter not read (${v?.why || "?"})` : `not bought: no linked account over ${r.tweet_min / 1000}K followers${v.best ? ` (biggest @${v.best.user} ${v.best.followers ?? "?"}, ${v.best.how})` : " (no Twitter link, contract not tweeted)"}`; return this.note(K0, rec, r.family); }
    }
    const K = this.k(r.family), E = this.engine, t0 = this.now(); K.gmgn_asked++;
    let info; try { info = await timeout(this.readInfo(c.mint), S.NEW_GMGN_WAIT_S * 1000, "the GMGN reading"); } catch (e0) { K.gmgn_retry = (K.gmgn_retry || 0) + 1; rec.gmgn_retry = String(e0.message).slice(0, 60); } // ONE RETRY (owner 4 Dec 00:06 UK: "if it misses the first 30 seconds, try again" — Poop 23:47 was lost to one late answer)
    if (info === undefined) try { info = await timeout(this.readInfo(c.mint), S.NEW_GMGN_WAIT_S * 1000, "the GMGN reading (second try)"); if (rec.gmgn_retry) K.gmgn_retry_ok = (K.gmgn_retry_ok || 0) + 1; } catch (e) { K.gmgn_failed++; if (rec.st) { rec.st.fees = "provider error"; rec.st.top10 = "provider error"; } rec.out = "not bought: no GMGN reading (" + String(e.message).slice(0, 80) + ")"; return this.note(K, rec, r.family); }
    let g0 = parseInfo(info, null, false);
    // EMPTY GMGN READING (owner 4 Dec 2026 20:25 UK: "definitely fees need to be done"): GMGN often answers a young coin with fees 0 / top 10 0 before it has
    // read it — on a coin Jupiter shows trading ($5K+ volume) that is "not read yet": read again after 5 s, once, and judge the second answer.
    if ((m.vol ?? 0) >= 5_000 && (!(g0.fees_sol > 0.05) || !(g0.top10 > 0))) { K.gmgn_empty = (K.gmgn_empty || 0) + 1; rec.gmgn_empty = { fees: g0.fees_sol ?? null, top10: g0.top10 ?? null };
      await new Promise((ok) => setTimeout(ok, 5000).unref?.()); try { const i2 = await timeout(this.readInfo(c.mint), S.NEW_GMGN_WAIT_S * 1000, "the GMGN re-read"); const g2 = parseInfo(i2, null, false); if (g2.fees_sol > 0.05 || g2.top10 > 0) { info = i2; g0 = g2; K.gmgn_empty_fixed = (K.gmgn_empty_fixed || 0) + 1; rec.gmgn_empty.fixed = true; } } catch {} }
    const t1 = this.now(), g = g0; K.gmgn_ok++;
    const created = g.created > 1e12 ? g.created / 1000 : g.created, gAge = created > 0 ? t1 - created : null;
    const feesOk = r.any_gmgn || (g.fees_sol != null && g.fees_sol >= r.fees_min_sol), topOk = r.any_gmgn || (g.top10 != null && g.top10 >= r.top10[0] && g.top10 <= r.top10[1]), ageOk = r.any_gmgn || gAge == null || gAge <= r.at_s + S.NEW_AGE_SLACK_S;
    if (feesOk) K.fees++; if (topOk) K.top10++; if (ageOk) K.age_ok++;
    Object.assign(rec, { fees: g.fees_sol, top10: g.top10, gmgn_ms: Math.round((t1 - t0) * 1000), gmgn_age_s: gAge == null ? null : Math.round(gAge) });
    if (rec.st) { rec.st.fees = g.fees_sol == null ? "no figure" : feesOk ? "pass" : "fail"; rec.st.top10 = g.top10 == null ? "no figure" : topOk ? "pass" : "fail"; if (!ageOk) rec.st.age = "fail"; }
    // GMGN's own figures from the SAME answer (no extra request): its volume windows beside Jupiter's, and the wallet shares — recorded, no rule reads them
    rec.g = lean({ vol_5m: g.vol_5m, vol_1h: g.vol_1h, buy_vol_1h: g.buy_vol_1h, sell_vol_1h: g.sell_vol_1h, buys_1h: g.buys_1h, sells_1h: g.sells_1h, swaps_5m: g.swaps_5m, swaps_1h: g.swaps_1h, holders: g.holders, bundlers: g.bundlers, insiders: g.insiders, snipers: g.snipers, phishing: g.phishing, liq: g.liq_usd == null ? null : Math.round(g.liq_usd), asked: +t0.toFixed(2), answered: +t1.toFixed(2) });
    // MID15-30 EXTRA RANGES (owner 4 Dec 2026 13:56 UK: "top holders between 14% and 30%, bundles below 30%, insiders 0 to 3%, holder count below 2,500 - a lot of alerts")
    const xr = [r.bund_max != null && !(g.bundlers != null && g.bundlers < r.bund_max) ? `bundlers ${g.bundlers == null ? "?" : (g.bundlers * 100).toFixed(1) + "%"} (needs under ${r.bund_max * 100}%)` : null,
      r.ins != null && !(g.insiders != null && g.insiders >= r.ins[0] && g.insiders <= r.ins[1]) ? `insiders ${g.insiders == null ? "?" : (g.insiders * 100).toFixed(1) + "%"} (needs ${r.ins[0] * 100}-${r.ins[1] * 100}%)` : null,
      r.holders_max != null && !(g.holders != null ? g.holders < r.holders_max : rec.holders != null && rec.holders < r.holders_max) ? `holders ${g.holders ?? rec.holders ?? "?"} (needs under ${r.holders_max})` : null].filter(Boolean);
    if (xr.length && feesOk && topOk && ageOk) { rec.out = "not bought: " + xr.join(", "); return this.note(K, rec, r.family); }
    if (!feesOk || !topOk || !ageOk) { rec.out = "not bought: " + [feesOk ? null : `fees ${g.fees_sol == null ? "?" : +g.fees_sol.toFixed(2)} SOL (needs ${r.fees_min_sol})`, topOk ? null : `top 10 holders ${g.top10 == null ? "?" : (g.top10 * 100).toFixed(1) + "%"} (needs ${r.top10[0] * 100}–${r.top10[1] * 100}%)`, ageOk ? null : `GMGN says the coin is ${Math.round(gAge / 60)} minutes old`].filter(Boolean).join(", "); return this.note(K, rec, r.family); }
    K.passed_all++;
    // the coin itself: an ordinary coin of the engine that simply has no pool yet (if it migrates, the pool books see it like any other)
    if (!validDec(tok.decimals)) { K.not_opened++; rec.out = "not bought: the provider gave no decimals for the coin (it cannot be quoted)"; return this.note(K, rec, r.family); }
    const had = E.coins.get(c.mint), origin = tok.launchpad || c.launchpad || "unknown";
    const coin = E.coin(c.mint, { createTs: c.created, info: had ? null : { twitter: tok.twitter ?? null, symbol: tok.symbol ?? null, decimals: tok.decimals, circ_supply: tok.circ_supply ?? null, origin, origin_evidence: tok.launchpad ? "provider launchpad field" : "none", token_program: tok.token_program ?? null, discovery_source: c.src ? "found: " + c.src : "jupiter recent (first pool)", risk: classifyJupToken(tok), create_src: "jupiter firstPool.createdAt (for a launchpad coin its launch curve, created with the coin)" } });
    if (had && coin.info.decimals == null) coin.info.decimals = tok.decimals; if (tok.twitter && coin.info.twitter == null) coin.info.twitter = tok.twitter;
    if (!feeKnown(coin.info) && this.readRisk) { try { const k = await timeout(this.readRisk(c.mint), 8000, "the mint account"); if (k && k.status !== "missing") { k.read_at = Math.round(this.now()); coin.info.risk = k; if (k.program) coin.info.token_program = k.program; coin.riskRead = true; coin.riskAt = this.now(); } } catch (e) { rec.risk_err = String(e.message).slice(0, 80); } }
    this.store?.saveCoin(c.mint, { createTs: c.created, createSrc: "jupiter firstPool", pumpOrigin: origin, firstSeen: Math.floor(t1), info: coin.info });
    if (!feeKnown(coin.info)) { K.risk_unknown++; rec.out = "not bought: the coin's transfer restrictions could not be read from the chain"; return this.note(K, rec, r.family); }
    if (coin.info.risk?.status === "restricted") { K.risk_blocked++; rec.out = "not bought: the coin restricts transfers (" + ((coin.info.risk.blocking || []).join(", ") || "restriction") + ")"; return this.note(K, rec, r.family); }
    const t = this.now(), age = t - c.created, out = {};
    const detail = { rule: { ...r }, age_s: +age.toFixed(1), measured_at: rec.t, jupiter: { mc: m.mc, holders: m.holders, vol_usd: m.vol, vol_basis: m.vol_basis, buy_vol: m.buy_vol, sell_vol: m.sell_vol, n_buys: m.n_buys, n_sells: m.n_sells, net_buyers: m.net_buyers, organic_vol: m.organic_vol, top_holders: m.top_jup, liq_usd: m.liq, traders: m.traders, curve_pct: m.curve_pct, updated: tok.updated ?? null }, gmgn: { fees_sol: g.fees_sol, top10: g.top10, created: created ?? null, age_s: gAge == null ? null : +gAge.toFixed(1), asked: t0, answered: t1 } };
    this.watch(c.mint, tok.decimals, tok.circ_supply);
    const e = E.openDirect({ mint: c.mint, family: r.family, t, mc: m.mc, px: m.px, features: { age_s: Math.round(age), mc: m.mc, holders: m.holders, vol_usd: m.vol, fees_sol: g.fees_sol, top10: g.top10, liq_usd: m.liq }, detail, trigger: { px_usd: m.px, src: "jupiter token data + gmgn token info", age_s: Math.round(age), supply: tok.circ_supply ?? tok.total_supply ?? null }, token: { decimals: tok.decimals } }, out);
    if (!e) { K.not_opened++; rec.out = "not bought: " + (out.why || "the buy could not be opened"); if (!E.byMint.get(c.mint)?.size) this.quoter.watch.delete(c.mint); return this.note(K, rec, r.family); }
    // the reading the rule was judged on, kept on the buy in the same shape as the other books' GMGN reading (so the page shows it)
    if (rec.tweet) e.tweet = rec.tweet; // TWEET-20K: the accounts behind it, shown on the card
    e.gate = { kind: "new-coin rule", req_t: t0, resp_t: t1, ms: Math.round((t1 - t0) * 1000), reading: g, verdict: "pass", timely: true, at_buy: "reading", by: { [r.family]: { pass: true } } };
    this.store?.saveEntry(e); K.bought++; rec.out = "BOUGHT (paper), entry " + e.id; rec.entry = e.id; this.note(K, rec, r.family);
    this.follow(c, r, e, m, g, tok, t0, t1);
  }
  // ───────── FARM-90K (spec FARM; owner 27 Nov 2026 14:36 and 16:18 UK) ─────────
  // The coin showed the holder pattern at this look (isFarm): it is paper-bought at once on Jupiter's figures alone — no GMGN
  // rule — with a target sale at target_usd ÷ its cap (entry.tp, book.mjs). The look's own GMGN reading (asked by the look's
  // book, or read for the record) is put on the buy when it arrives: recorded, never part of the decision.
  farm(c, r, tok, m, rec, F = S.FARM) { const K = F === S.FARM ? (this.stats.farm ||= { started: 0, bought: 0, not_opened: 0 }) : ((this.stats.farms ||= {})[F.family] ||= { started: 0, bought: 0, not_opened: 0 }); K.started++; this.dirty = true;
    const p = this.farmBuy(c, r, tok, m, rec, K, F).catch((e) => { K.errors = (K.errors || 0) + 1; K.last_error = String(e.message).slice(0, 100); }).finally(() => { this.inflight.delete(p); this.dirty = true; }); this.inflight.add(p); }
  async farmBuy(c, r, tok, m, rec, K, F = S.FARM) { const E = this.engine;
    const no = (why) => { K.not_opened++; (K.why ||= {})[why] = (K.why[why] || 0) + 1; try { this.store?.saveNote?.(c.mint, { ag: "A0", family: F.family, t: this.now(), reason: "not bought: " + why, detail: { look: r.family } }); } catch {} };
    if (!validDec(tok.decimals)) return no("the provider gave no decimals for the coin (it cannot be quoted)");
    const had = E.coins.get(c.mint), origin = tok.launchpad || c.launchpad || "unknown";
    const coin = E.coin(c.mint, { createTs: c.created, info: had ? null : { twitter: tok.twitter ?? null, symbol: tok.symbol ?? null, decimals: tok.decimals, circ_supply: tok.circ_supply ?? null, origin, origin_evidence: tok.launchpad ? "provider launchpad field" : "none", token_program: tok.token_program ?? null, discovery_source: c.src ? "found: " + c.src : "jupiter recent (first pool)", risk: classifyJupToken(tok), create_src: "jupiter firstPool.createdAt (for a launchpad coin its launch curve, created with the coin)" } });
    if (had && coin.info.decimals == null) coin.info.decimals = tok.decimals; if (tok.twitter && coin.info.twitter == null) coin.info.twitter = tok.twitter;
    if (!feeKnown(coin.info) && this.readRisk) { try { const k = await timeout(this.readRisk(c.mint), 8000, "the mint account"); if (k && k.status !== "missing") { k.read_at = Math.round(this.now()); coin.info.risk = k; if (k.program) coin.info.token_program = k.program; coin.riskRead = true; coin.riskAt = this.now(); } } catch {} }
    this.store?.saveCoin(c.mint, { createTs: c.created, createSrc: "jupiter firstPool", pumpOrigin: origin, firstSeen: Math.floor(this.now()), info: coin.info });
    if (!feeKnown(coin.info)) return no("the coin's transfer restrictions could not be read from the chain");
    if (coin.info.risk?.status === "restricted") return no("the coin restricts transfers");
    const t = this.now(), age = t - c.created, out = {}, tp = F.target_usd / m.mc; this.watch(c.mint, tok.decimals, tok.circ_supply);
    const e = E.openDirect({ mint: c.mint, family: F.family, t, mc: m.mc, px: m.px, features: { age_s: Math.round(age), mc: m.mc, holders: m.holders, vol_usd: m.vol, liq_usd: m.liq, top_holders: m.top_jup },
      detail: { rule: { ...F }, look: r.family, age_s: +age.toFixed(1), measured_at: rec.t, target_x: +tp.toFixed(4), jupiter: { mc: m.mc, holders: m.holders, vol_usd: m.vol, vol_basis: m.vol_basis, n_buys: m.n_buys, n_sells: m.n_sells, top_holders: m.top_jup, liq_usd: m.liq, traders: m.traders, curve_pct: m.curve_pct } },
      trigger: { px_usd: m.px, src: "jupiter token data (the holder pattern)", age_s: Math.round(age), supply: tok.circ_supply ?? tok.total_supply ?? null }, tags: { tp: +tp.toFixed(4) }, token: { decimals: tok.decimals } }, out);
    if (!e) { no(out.why || "the buy could not be opened"); if (!E.byMint.get(c.mint)?.size) this.quoter.watch.delete(c.mint); return; }
    K.bought++; if (F === S.FARM) rec.farm = e.id; else (rec.farmx ||= []).push(e.id); this.store?.saveEntry(e); if (rec.fees != null || rec.g) this.farmReading(rec);
  }
  /** the look's GMGN reading, put on the FARM-90K buy once it has arrived (recorded only) */
  farmReading(rec) { for (const id of [rec.farm, ...(rec.farmx || [])]) if (id != null) this.farmReadingOf(rec, id); }
  farmReadingOf(rec, id) { const e = this.engine.entries.get(id); if (!e || e.gate || (rec.fees == null && rec.top10 == null && !rec.g)) return; const g = rec.g || {};
    e.gate = { kind: "read for the record (FARM-90K buys on the provider's holders and volume alone)", req_t: g.asked ?? null, resp_t: g.answered ?? null, ms: rec.gmgn_ms ?? null, reading: { fees_sol: rec.fees ?? null, top10: rec.top10 ?? null, bundlers: g.bundlers ?? null, insiders: g.insiders ?? null, snipers: g.snipers ?? null, phishing: g.phishing ?? null, holders: g.holders ?? null, dev_hold: g.dev_hold ?? null }, verdict: "pass", timely: false, at_buy: "reading", after_buy: true, by: { [S.FARM.family]: { pass: true } } };
    e.touched = true; this.store?.saveEntry(e); }
  // ───────── THE FOLLOW-UP BOOKS (spec CONFIRM, WAIT_UP; owner 27 Nov 2026 12:37 and 14:15 UK) ─────────
  // A look that passed (its own buy `e` was just opened) starts every follow-up book that is active in this run and has not yet
  // bought this coin. What is kept is small and survives a restart (the counters file): the look's own buy, its figures and its
  // GMGN reading. followPass() then decides each book once — see the spec for the rules. Nothing here asks GMGN again.
  fk(f) { return ((this.stats.follow ||= {})[f] ||= { started: 0, bought: 0, not_opened: 0 }); }
  follow(c, r, e, m, g, tok, t0, t1) {
    const E = this.engine, done = E.coins.get(c.mint)?.groups?.A0?.done || {}, books = S.FOLLOW_BOOKS.filter((f) => !E.inactive.has(f) && !done[f] && (f !== S.FEE_PER_10K.book || r.family === S.FEE_PER_10K.look)); if (!books.length) return;
    const look = lean({ book: r.family, entry: e.id, t: +e.decisionT.toFixed(2), age_s: Math.round(e.decisionT - c.created), mc: m.mc == null ? null : Math.round(m.mc), px: m.px, holders: m.holders, vol_usd: m.vol == null ? null : Math.round(m.vol), liq_usd: m.liq == null ? null : Math.round(m.liq), n_buys: m.n_buys, n_sells: m.n_sells, top_holders: m.top_jup, fees_sol: g.fees_sol, top10: g.top10, bundlers: g.bundlers, snipers: g.snipers, insiders: g.insiders, phishing: g.phishing, dev_hold: g.dev_hold });
    this.pending.set(e.id, { id: e.id, mint: c.mint, created: c.created, sym: tok.symbol ?? c.symbol ?? null, decimals: tok.decimals, circ: tok.circ_supply ?? null, t: e.decisionT, look, reading: g, req_t: t0, resp_t: t1, left: new Set(books) });
    for (const f of books) this.fk(f).started++; this.dirty = true;
  }
  /** one follow-up book is finished with one look without a buy: counted under `key`, and written down as a note (why not) */
  followEnd(p, f, key, reason, detail = {}) { p.left.delete(f); const K = this.fk(f); K[key] = (K[key] || 0) + 1; this.dirty = true;
    try { this.store?.saveNote?.(p.mint, { ag: "A0", family: f, t: this.now(), reason, detail: { look: p.look.book, look_entry: p.id, ...detail } }); } catch {} }
  /** the paper buy of a follow-up book: opened like every new-coin buy (a routed quote for the exact size, a second later) */
  followBuy(p, f, { mc, px, why, extra }) {
    const E = this.engine, t = this.now(), out = {}, K = this.fk(f), age = t - p.created; p.left.delete(f); this.dirty = true;
    this.watch(p.mint, p.decimals, p.circ);
    const detail = { look: p.look, since_look_s: +(t - p.t).toFixed(1), ...extra };
    const e = E.openDirect({ mint: p.mint, family: f, t, mc, px, features: { age_s: Math.round(age), mc, holders: p.look.holders ?? null, vol_usd: p.look.vol_usd ?? null, fees_sol: p.look.fees_sol ?? null, top10: p.look.top10 ?? null, liq_usd: p.look.liq_usd ?? null, figures_from: "the look (" + p.look.book + ")" }, detail,
      trigger: { px_usd: px, src: why, age_s: Math.round(age), supply: p.circ ?? null, coverage: "followed from a look that passed" }, tags: extra.mc_estimated ? { valuation: "ESTIMATED: the look's market cap × what the look's own buy was worth at the trigger (the provider's own figure a second after the buy is on the buy)" } : {}, token: { decimals: p.decimals } }, out);
    if (!e) { K.not_opened++; (K.not_opened_why ||= {})[out.why || "?"] = (K.not_opened_why[out.why || "?"] || 0) + 1; if (!E.byMint.get(p.mint)?.size) this.quoter.watch.delete(p.mint); return null; }
    // the reading on the buy is the LOOK's (GMGN is not asked again): shown like every new-coin buy's reading, with its age
    e.gate = { kind: "new-coin rule (the reading taken at the look)", req_t: p.req_t, resp_t: p.resp_t, ms: Math.round((p.resp_t - p.req_t) * 1000), reading: p.reading, verdict: "pass", timely: true, at_buy: "reading", age_s: Math.round(t - p.resp_t), by: { [f]: { pass: true } } };
    this.store?.saveEntry(e); K.bought++; return e;
  }
  /** decide what can be decided now. Called every FOLLOW_EVERY_S seconds; returns the number of buys opened. */
  async followPass() {
    if (!this.pending.size) return 0; const E = this.engine, now = this.now(), due = []; let n = 0;
    for (const p of [...this.pending.values()]) {
      const cb = S.CONFIRM.filter(([f]) => p.left.has(f));
      if (cb.length) { let par = E.entries.get(p.id) ?? null; if (!par) try { par = this.store?.entriesOf?.(p.mint)?.find((x) => x.id === p.id) ?? null; } catch {} // no longer in memory: finished or never priced — the database says which
        const v = par?.status === "filled" ? versionsFor(par, par.families[0], "trail").find((x) => x.stop === S.CONFIRM_STOP) : null;
        if (!par || par.status === "cancelled" || par.status === "failed" || (par.status === "filled" && !v)) { for (const [f] of cb) this.followEnd(p, f, "look_unpriced", "the look's own buy was never priced, so its rise could not be measured (not bought)"); }
        else if (v) { const open = v.status === "open", x = open ? v.lastX : null, peak = v.peak != null ? v.peak / COST : null;
          for (const [f, rise] of cb) {
            if (open && x >= rise) { const e = this.followBuy(p, f, { mc: (p.look.mc ?? par.signalMc) * x, px: p.look.px != null ? p.look.px * x : null, why: "the look's own buy worth " + rise + "× its cost", extra: { rise, x_seen: +x.toFixed(4), x_high: peak == null ? null : +peak.toFixed(4), seen_t: v.lastT == null ? null : +v.lastT.toFixed(2), noticed_s: v.lastT == null ? null : +(now - v.lastT).toFixed(2), look_px_sol: par.fill?.px_sol ?? null, look_fill_t: par.fill?.t ?? null, mc_estimated: true } }); if (e) n++; }
            else if (!open) this.followEnd(p, f, "fell_first", `fell ${S.CONFIRM_STOP * 100}% from its high before the look's own buy was worth ${rise}× its cost (not bought)`, { x_high: peak == null ? null : +peak.toFixed(4) }); } } }
      // NEW5M-FEE (spec FEE_PER_10K): decided once Jupiter's snapshot of the look's own buy has arrived — fees per $10K of the 1-hour volume
      { const F = S.FEE_PER_10K; if (p.left.has(F.book)) { let par = E.entries.get(p.id) ?? null; if (!par) try { par = this.store?.entriesOf?.(p.mint)?.find((x) => x.id === p.id) ?? null; } catch {}
        const sn = par?.snap, h = sn?.ok ? sn.stats1h : null, vol = h ? (Number(h.buyVolume) || 0) + (Number(h.sellVolume) || 0) : null, fees = p.reading?.fees_sol ?? null;
        if (sn && (!sn.ok || !(vol > 0) || fees == null)) this.followEnd(p, F.book, "no_reading", "no 1-hour volume or no fees figure to judge fees per $10K (not bought)", { snap_ok: !!sn.ok, vol, fees });
        else if (!sn && now - p.t > F.wait_s) this.followEnd(p, F.book, "too_late", `Jupiter's 1-hour statistics did not arrive within ${F.wait_s} s (not bought)`);
        else if (sn) { const ratio = (1e4 * fees) / vol, timing = { snap_req: sn.req ?? null, snap_resp: sn.t ?? null, snap_delay_s: sn.delay_s ?? null, decided: +now.toFixed(2), since_look_s: +(now - p.t).toFixed(2) };
          if (ratio < F.min) this.followEnd(p, F.book, "low_ratio", `fees ${(+fees).toFixed(2)} SOL per $${Math.round(vol).toLocaleString("en-GB")} of 1-hour volume = ${ratio.toFixed(2)} per $10K (needs ${F.min}) (not bought)`, { ratio: +ratio.toFixed(3), fees, vol: Math.round(vol), ...timing });
          else { const mc = sn.mcap > 0 ? sn.mcap : (p.look.mc ?? par?.signalMc ?? 0), px = p.look.px != null && p.look.mc > 0 && sn.mcap > 0 ? p.look.px * (sn.mcap / p.look.mc) : p.look.px;
            if (this.followBuy(p, F.book, { mc, px, why: `fees ${ratio.toFixed(2)} SOL per $10K of the 1-hour volume (needs ${F.min})`, extra: { ratio: +ratio.toFixed(3), fees, vol_1h: Math.round(vol), ...timing } })) n++; } } } }
      for (const [f, wait] of S.WAIT_UP) if (p.left.has(f) && now >= p.t + wait) due.push([p, f, wait]);
      if (!p.left.size) { this.pending.delete(p.id); this.dirty = true; }
    }
    if (due.length) { const rows = new Map(); let failed = null; try { for (const t of await this.jup.tokens([...new Set(due.map((d) => d[0].mint))])) rows.set(t.mint, t); } catch (e) { failed = String(e.message).slice(0, 80); this.stats.last_error = "token data (follow-up books): " + failed; }
      const t = this.now();
      for (const [p, f, wait] of due) { if (!p.left.has(f)) continue; const late = t - (p.t + wait), tok = rows.get(p.mint);
        if (late > S.NEW_CHECK_LATE_S) this.followEnd(p, f, "too_late", `could not be judged within ${S.NEW_CHECK_LATE_S} s of the end of its wait (not bought)`, { late_s: Math.round(late) });
        else if (failed) continue; // the request itself failed: asked again at the next pass while still inside the window
        else if (!tok || !(tok.px > 0) || !(p.look.px > 0)) this.followEnd(p, f, "no_price", "the provider gave no price at the end of the wait (not bought)");
        else { const m = measure(tok), ratio = m.px / p.look.px, at = lean({ mc: m.mc == null ? null : Math.round(m.mc), px: m.px, holders: m.holders, vol_usd: m.vol == null ? null : Math.round(m.vol), liq_usd: m.liq == null ? null : Math.round(m.liq), top_holders: m.top_jup, n_buys: m.n_buys, n_sells: m.n_sells });
          if (!(ratio > 1)) this.followEnd(p, f, "not_up", `price not above the look's price ${wait / 60} minutes later (not bought)`, { ratio: +ratio.toFixed(4), at });
          else if (this.followBuy(p, f, { mc: m.mc ?? (p.look.mc ?? 0) * ratio, px: m.px, why: `price above the look's price ${wait / 60} minutes later`, extra: { wait_s: wait, late_s: +late.toFixed(1), ratio: +ratio.toFixed(4), at } })) n++; }
        if (!p.left.size) { this.pending.delete(p.id); this.dirty = true; } } }
    return n;
  }
  /** for the status report and the page */
  // ───────── DISCOVERY BEYOND THE NEWEST-COINS LIST (spec FOUND; owner 30 Nov 2026 17:10 UK) ─────────
  /** a coin handed in by another source (the pool feed: a canonical pump.fun pool in any quote token). Known to the list = counted only. */
  discover(mint, src = "feed", extra = {}) { const D = this.stats.disc; if (!mint) return; if (src === "feed") D.feed++;
    if (this.seenAt.has(mint) || this.young.has(mint)) { if (src === "feed") D.feed_known++; return; }
    if (!this.found.has(mint)) this.found.set(mint, { src, t: this.now(), ...extra }); if (this.found.size > 5000) this.found.delete(this.found.keys().next().value); this.dirty = true; }
  /** take a found coin into the age-point queue if it is still young enough (its age from Jupiter's first pool, never the pool time) */
  admit(tok, src, extra = {}) { const D = this.stats.disc, now = this.now(), created = tok.first_pool?.created ?? null;
    if (!(created > 0)) { D.no_creation++; return false; } const age = now - created;
    if (age > 3 * 3600) { D.old = (D.old || 0) + 1; this.seenAt.set(tok.mint, now); return false; } // an old coin whose pool the feed met again (a trade on a pool it had not seen yet): not a miss, counted only
    const miss = { t: Math.round(now), mint: tok.mint, sym: tok.symbol ?? null, lp: tok.launchpad ?? null, src, age_s: Math.round(age), mc: tok.mcap == null ? null : Math.round(tok.mcap), quote: extra.quote ?? null, grad_s: tok.graduated_at && created ? Math.round(tok.graduated_at - created) : null };
    if (age > this.maxAt + S.NEW_CHECK_LATE_S) { D.too_old++; miss.late = true; } else { this.young.set(tok.mint, { mint: tok.mint, created, launchpad: tok.launchpad ?? null, symbol: tok.symbol ?? null, done: {}, src, quote: extra.quote ?? undefined }); if (src === "feed") D.feed_new++; else D.rec_new++; }
    this.seenAt.set(tok.mint, now); D.misses.push(miss); if (D.misses.length > S.FOUND.keep_misses) D.misses.shift(); this.keep({ book: S.FOUND.family, kind: "discovered", ...miss }); this.dirty = true; return !miss.late; }
  /** the coins the feed handed in: one batched Jupiter search for their first-pool time, then admit() */
  async foundPass() { if (!this.found.size) return 0; const batch = [...this.found.entries()].slice(0, 100); for (const [m] of batch) this.found.delete(m);
    let rows; try { rows = await this.jup.tokens(batch.map(([m]) => m)); } catch (e) { for (const [m, v] of batch) this.found.set(m, v); this.stats.last_error = "found coins: " + String(e.message).slice(0, 100); return 0; }
    const by = new Map(rows.map((t) => [t.mint, t])); let n = 0;
    for (const [m, v] of batch) { if (this.seenAt.has(m) || this.young.has(m)) { this.stats.disc.feed_known++; continue; } const tok = by.get(m); if (!tok) { this.stats.disc.not_returned++; if ((v.tries = (v.tries || 0) + 1) < 36) this.found.set(m, v); else this.stats.disc.not_returned_gave_up = (this.stats.disc.not_returned_gave_up || 0) + 1; continue; } /* NOT YET IN JUPITER: asked again every pass for ~6 min (5 Dec 01:55 UK, P=NIS: its pool was met at 00:35 but it reached the looks only at 01:31) — before, it was dropped for good */ if (this.admit(tok, v.src, v)) n++; }
    return n; }
  /** reconciliation: Jupiter's top-traded / top-trending 5-minute lists, one each in turn — every young coin there we have not seen is a miss */
  async reconcile() { const F = S.FOUND, D = this.stats.disc, list = F.lists[this.recI++ % F.lists.length]; let rows;
    try { rows = await this.jup.category(list, F.interval, F.limit); } catch (e) { D.rec_errors++; this.stats.last_error = "reconcile: " + String(e.message).slice(0, 100); return 0; }
    D.rec_passes++; let n = 0; const now = this.now();
    for (const tok of rows) { const created = tok.first_pool?.created ?? null; if (!tok.mint || !(created > 0) || now - created > 3 * 3600) continue; D.rec_seen++;
      if (this.seenAt.has(tok.mint) || this.young.has(tok.mint)) { D.rec_known++; continue; } if (this.admit(tok, "rec:" + list)) n++; }
    this.dirty = true; return n; }
  status() { const q = this.quoter?.stats || {}; return { on: true, rules: this.rules, top_pre: S.NEW_TOP_PRE, look_s: S.NEW_LOOK_S, waiting: this.young.size, in_flight: this.inflight.size, liquidity: q.liq ? { ...q.liq, every_s: S.LIQ_EVERY_S, held: this.quoter?.liqAsked?.size ?? 0 } : null, quotes: { ok: q.quotesOk || 0, no_route: q.noRoute || 0, errors: q.quoteErr || 0, watched: this.quoter?.watch.size ?? 0, sizes: q.quoteSizes ?? 0, young: q.quoteYoung ?? 0, young_every_s: q.quoteYoungEvery ?? this.quoter?.quoteYoung ?? null, old_every_s: q.quoteOldEvery ?? null, old_every_max_s: q.quoteOldEveryMax ?? null, budget: this.quoter?.quoteBudget ?? null, at_a_time: this.quoter?.quotePar ?? 1, slow: q.quoteSlowN ?? 0, slow_every_s: q.quoteSlowEvery ?? null }, runner: { ...this.runner }, logged: this.history.length, follow_waiting: this.pending.size, follow_books: S.FOLLOW_BOOKS.filter((f) => !this.engine.inactive.has(f)), runners_known: [...this.hits.values()].filter(Boolean).length, kept: this.kept, keep_error: this.keepErr, ...this.stats }; }
  /** WATCHDOG (owner 5 Dec 2026 16:00 UK: "go + watchdog too"). On 5 Dec the look and measuring loops stopped at 12:10 UK — one
   *  newest-coins request timed out, the next never returned — and no new coin was looked at or measured for 2 h 22 min, while
   *  every other part of the bot ran on. A pass that has not finished within S.NEW_LOOP_GUARD_S[name] seconds is now given up:
   *  its loop goes on to the next pass (the abandoned one is left to finish or fail on its own), and the give-up is counted
   *  (stats.hung[name]) and logged, so a stall costs one guard period instead of hours. */
  guard(name, p) { const s = this.guardS?.[name] ?? S.NEW_LOOP_GUARD_S[name] ?? 180; /* guardS: a test hook */ return timeout(p, s * 1000, `the ${name} pass`).catch((e) => {
    if (!/did not arrive within/.test(e.message)) throw e;
    this.gen[name] = (this.gen[name] || 0) + 1; const K = this.stats; K.hung ||= {}; K.hung[name] = (K.hung[name] || 0) + 1; K.last_hung = { what: name, t: Math.round(this.now()) }; this.dirty = true;
    this.log(`[new coins] ${name} pass still running after ${s} s — given up, the loop goes on`); return 0; }); }
  start() { // three clocks since 30 Nov 2026 (spec NEW_LOOK_S, NEW_CHECK_S, FOUND): the list read alone (one request in flight), the measurements, the discovery
    const look = async () => { while (!this.stopped) { const t0 = Date.now(); try { await this.guard("look", this.look()); } catch (e) { this.log("[new coins] look: " + e.message); } await new Promise((r) => setTimeout(r, Math.max(500, S.NEW_LOOK_S * 1000 - (Date.now() - t0)))); } }; look();
    const loop = async () => { while (!this.stopped) { const t0 = Date.now(); try { await this.guard("check", this.check()); this.save(); } catch (e) { this.log("[new coins] " + e.message); } await new Promise((r) => setTimeout(r, Math.max(1000, S.NEW_CHECK_S * 1000 - (Date.now() - t0)))); } }; loop();
    const disc = async () => { while (!this.stopped) { const t0 = Date.now(); try { await this.guard("discovery", this.foundPass()); if (Date.now() / 1000 - this.recAt >= S.FOUND.recon_every_s / S.FOUND.lists.length) { this.recAt = Date.now() / 1000; await this.reconcile(); } } catch (e) { this.log("[new coins] discovery: " + e.message); } await new Promise((r) => setTimeout(r, Math.max(1000, S.FOUND.pending_every_s * 1000 - (Date.now() - t0)))); } }; disc();
    const fol = async () => { while (!this.stopped) { const t0 = Date.now(); try { await this.followPass(); } catch (e) { this.log("[new coins] follow-up books: " + e.message); } await new Promise((r) => setTimeout(r, Math.max(200, S.FOLLOW_EVERY_S * 1000 - (Date.now() - t0)))); } }; fol(); // the follow-up books' own clock (spec FOLLOW_EVERY_S)
    const follow = async () => { while (!this.stopped) { const t0 = Date.now(); try { this.lastRunner = this.now(); await this.runnerPass(); try { this.comebackPass(); } catch (e) { this.stats.last_error = "comeback: " + String(e.message).slice(0, 80); } } catch (e) { this.log("[new coins] after the sale: " + e.message); } await new Promise((r) => setTimeout(r, Math.max(1000, S.NEW_RUNNER_S * 1000 - (Date.now() - t0)))); } }; follow(); } // its own clock: every NEW_RUNNER_S seconds whatever the looks and checks are doing
}
