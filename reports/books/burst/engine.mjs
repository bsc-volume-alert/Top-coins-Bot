// The runner uses shared LiveBooks detections via Pool and consider(). Standalone
// swap() retains the historical 10 s rule for comparisons and replay.
// REVISED 13 Dec 2026 03:05 UK after 11 minutes live (7 trades, −0.182 SOL: six were coins in their first minute) and the GPT-6.3 Astra review:
//  · AGE FILTER (owner: "we can't do new coins… the first 30 minutes"): no buy on a coin under 30 minutes old (minAgeMs). ageOf(mint) comes from the
//    runner: a creation time it knows, null = known to be older, undefined = not known yet → no buy.
//  · QUIET EXIT: sell if no qualifying trade on the coin for 60 s (a coin nobody trades can no longer be held forever).
//  · RE-BUY: the 30-minute quiet period restarts at the SALE; at most 2 buys of one coin per UTC day. Day-loss stop 0.1 SOL while testing.
//  · A sale that failed is asked again after 20 s, then 60 s, then every 120 s.
// EXIT RULE REVISED 13 Dec 2026 02:29 UK (owner: "we don't need to sell immediately… remove the sell thing" (00:26) and "35% stop loss. Just keep it
// like that"): NO timed sale (holdMs 0 = off). The only exit is a TRAILING 35% stop: sell when the five-print middle price is 35% or more under the
// HIGHEST five-print middle seen since the fill (the entry counts as the first high). Until the coin rises, that is simply −35% from the entry; once it
// rises, the line rises with it, so a winner is sold 35% off its top instead of being held all the way back down. trail:false = fixed −35% from entry.
// The text below describes the first version (30 s sale, 12% stop); the five-print middle and the three-print wait are unchanged.
// NEWS-BURST ENGINE (owner 12 Dec 2026 16:36 UK). Pure logic, no network, no wallet: the receiver feeds it executed swaps, it says when to buy and sell.
// RULE (frozen): per coin, inside a rolling 10 seconds — 10 or more different buyer addresses, +15 SOL net buying (SOL/WSOL legs only), and price up
// 10% or more from the first print in that window → BUY once. One position at a time. SELL the whole position 30 s after the buy fills, or as soon
// as the price is 12% or more under the actual entry price, whichever comes first. "Price" for the stop is the MIDDLE of the last five prints, and at
// least three prints after the fill — single trade prints are unreliable (tips, routed trades): on Punch one odd print would have stopped us out
// 1 s after the buy at +25% instead of holding to +128% (replay 12 Dec 2026).
// THE STOP'S PRICE: prints on the position's coin, on either venue, buys and sells alike, that (a) the decoder accepts as a swap — one signer,
// one coin, SOL/WSOL the other way (so no USDC-paid or coin-for-coin trades), (b) have a SOL leg of minSol (0.05) or more, and (c) are not our own
// orders. The stop compares the MIDDLE of the last five such prints (fewer if fewer exist) with the entry, and waits for three such prints after the
// fill. So one or two bad prints cannot fire it, and a real fall needs three of the last five prints under the line.
// MEMORY (12 Dec 2026, measured): everything here is kept only as long as the rule needs it — trade windows 10 s, the duplicate check 2 minutes
// (it was a 400,000-entry list, about 500 MB on a simulated day at 58 trades a second), cooldowns 30 minutes. Nothing grows with time.
// SAFETY (revised 12 Dec 2026 after the GPT-6.3 Astra review): no new buys for the first 10 s after start, while the TRANSACTION stream has been
// silent 1 s or more, for 10 s after it returns or reconnects, or while the runner says the feed cannot be trusted (gate). A swap the runner marks
// late (2 s or more behind the chain head) rebuilds windows but can never trigger and is never used for the stop. Windows are cut by each trade's
// own time, so old trades arriving behind a fresh one cannot be counted. A coin's 30-minute cooldown and the hourly cap count orders actually
// submitted, not signals. The stop uses prints from after the fill only. Open positions are always managed; a failed sale is retried.
/* 15 Dec 15:11 OWNER: universal exit for every book — a FIXED stop 65% below our buy price; once the coin has reached 2x our buy, the 35% TRAILING
   stop from its high takes over. Quiet exit stays 60 s. Applied to the live engines by run.mjs (tests keep their own settings). */
/* 15 Dec 19:15 OWNER (+ ChatGPT, replay v3: −0.422 → +0.205 SOL on 152 trades): fixed stop 65% below our buy; once the coin reaches 1.5x, a 25%
   trailing stop from its high; if it has not reached 2x within 5 minutes of the buy, sell. Quiet exit stays 60 s. HOLD switches all of these off. */
/* 15 Dec 23:18 OWNER ("we cannot miss the big runners"; replay v3 + ChatGPT): fixed stop 65% below our buy · NO time exit · FLOW exit: from 2 min
   after the buy, sell when the last 2 minutes' sell SOL is more than 30% above buy SOL (trades ≥0.05 SOL, not ours) · trailing stop only once the coin
   reaches 3x, then 35% from its high · quiet exit 60 s · ONE buy per coin per UTC day. HOLD switches the stops off; the "35% trailing" button = 35% from now. */
import { XB_CFG, XB_ON } from "./xbook.mjs";
export const CHECKPOINTS_S = Object.freeze([10, 30, 60, 90, 120, 180, 300, 600, 900, 1800, 3600]), STALE_MS = 30e3;
export const LIVE_EXIT = Object.freeze({ floorStop: 0.65, trailFrom: 3, stop: 0.35, timeMs: 0, timeArm: 2, flowRatio: 0 /* 2.0 OWNER 17 Dec 13:17: 3-min selling-over-buying rule OFF */, flowWinMs: 180e3, nb: true, nbWinMs: 180e3, nbWallets: 8, nbSol: 15, nbTrail: 0.2, quietMs: 180e3 /* 2.0: a quiet minute or two is normal */, maxPerCoinDay: 1 /* 2.1 OWNER 17 Dec 19:37 (package B): one buy per coin per day — the 80% stop keeps us in dips */, smallCapSol: 1800, smallFloor: 0.8, rebuyGapMs: 600e3, maxEntrySol: 18000, minEntrySol: 185 /* 1.9.2 OWNER 17 Dec 10:22: no buys under ~$10K market cap (185 SOL x 54) */, minNewWallets: 2, checkMs: 120e3, checkWallets: 10, checkSol: 10, demand: true, demandAgeD: 7, weakN: 5, weakSol: 5, weakShare: 0.3, strongN: 10, strongSol: 10, strongShare: 0.6, demandCov: 0.9, detEveryMs: 60e3 }); /* 17 Dec 03:40 OWNER (1.9.0, "fully live", ChatGPT starting thresholds): at the 2-min check, ESTABLISHED NEWCOMERS = wallets 7+ days old buying this coin for the first time since our buy. WEAK (under 5 wallets AND under 5 SOL AND under 30% of buying) → sell. STRONG (10+ wallets AND 10+ SOL AND 60%+) → runner mode: 3-min selling rule off while demand continues (checked every minute: 2+ of — <3 new established buyers, <3 SOL from them, <30% share, selling ≥1.5x buying — in the last 60 s restores it). Anything else, or under 90% of the newcomers' ages known → the 1.8.0 rules. */ /* 16 Dec 21:51 OWNER (1.8.0): 2-MINUTE CHECK — 2 min after our buy, sell unless 10+ different wallets AND 10+ SOL have bought since our buy (507 trades: keeps 62/66 runners, drops 100/224 dead coins early; Popcat 03:53 at 0.33x had 118 wallets/141 SOL → stays) */ /* 16 Dec 17:08 OWNER (1.7.8): skip a buy when the signal has only 0–1 brand-new wallets (467 trades since 13 Dec: those 105 lost −0.653, 56 died on the 60-s quiet exit; only winner lost KLING +0.037) */ /* 16 Dec 15:21 OWNER (1.7.7): no buys above ~$1M market cap (18,000 SOL ≈ $1M at $55; owner kept room for an old runner like Punch ~$750K); under $100K the 3-min selling rule acts ONLY while the price is below our buy */ /* 16 Dec 14:23 OWNER (1.7.6, replay of 160 first buys): FIRST buys under ~$100K (entry under 1,800 SOL market cap ≈ $100K at $55/SOL) → 80% stop and NO 3-min selling rule (replay +0.307 vs +0.019); $100K+ and RE-BUYS keep 65% + the 3-min selling rule; a re-buy waits 10 min after our last sale of that coin (replay +0.091 vs −0.123) */ /* 16 Dec 10:10 OWNER: "just keep the re-buys, full stop… no loss limit" — up to 3 buys per coin per day (Popcat re-signalled 40+ times after our stop and went 13.6x; replay: 3rd buy +0.178) */ /* 16 Dec 01:42 owner: flow window 2 → 3 min (GOAT: 2-min rule sold a shake-out at 0.84x, it went 2.8x; replay 22 trades: 3 min −0.005 vs 2 min −0.114); 2/4/5 min measured alongside in the replay */
export const BCFG = { windowMs: 10000, buyers: 10, netSol: 15, move: 0.1, holdMs: 0, stop: 0.35, trail: true, minAgeMs: 300e3 /* OWNER 20 Dec 15:25: "after 5 minutes we should be able to buy any coin" (was 30 min) */, paperBuyMs: 500 /* owner 20 Dec 15:29: paper buy = first trade 0.5 s or more after the signal */, quietMs: 60000, maxPerCoinDay: 2, minSol: 0.05, cooldownMs: 1800e3, staleMs: 1000, lateMs: 2000, idleMs: 60000, dayLoss: 1000 /* owner 14 Dec 09:43: "get rid of the daily loss limit" — 1000 SOL = off in practice */, maxPerHour: 20, retrySellMs: 20000, dedupeMs: 120000 };
const med = (v) => { const a = [...v].sort((x, y) => x - y); return a[Math.floor(a.length / 2)]; };
export class Burst {
  constructor({ now = () => Date.now(), cfg = {}, onBuy = () => {}, onSell = () => {}, onLog = () => {}, shared = null } = {}) { Object.assign(this, { now, cfg: { ...BCFG, ...cfg }, onBuy, onSell, onLog }); this.sh = shared || { fired: new Map(), perDay: new Map(), buys: [], tally: { v: 0 }, claims: new Set() }; this.sh.utcDay ??= Math.floor(this.now() / 86400e3); this.m = new Map(); this.seen = new Map(); this.pos = null; this.lastMsg = 0; this.freshFrom = this.now() + this.cfg.windowMs; this.gate = null; this.noted = new Map(); this.ageOf = () => null; this.nSeen = 0; this.st = { swaps: 0, dup: 0, late: 0, signals: 0, eligible: 0, blocked: {} }; }
  /* SLOTS (13 Dec 2026, owner: "we can hold as many coins as possible"): several engines run side by side, one coin each, and SHARE the cooldowns,
     per-coin counts, hourly buys, the real day tally and the set of coins held ("claims") — so a coin is held by one slot at most and every
     limit counts across all slots. With one engine nothing changes. */
  get fired() { return this.sh.fired; } get perDay() { return this.sh.perDay; } get buys() { return this.sh.buys; } set buys(v) { this.sh.buys = v; } get dayPnl() { return this.sh.tally.v; } set dayPnl(v) { this.sh.tally.v = v; }
  /** call on every TRANSACTION message only (block updates and pings do not prove trades are arriving) */
  heartbeat(t = this.now()) { if (this.lastMsg && t - this.lastMsg >= this.cfg.staleMs) { this.freshFrom = Math.max(this.freshFrom, t + this.cfg.windowMs); this.onLog({ kind: "stale", gapMs: t - this.lastMsg, t }); } this.lastMsg = t; }
  /** the runner calls this on every reconnect or restart of the stream: ten clean seconds before any buy */
  recover(t = this.now(), why = "reconnected") { this.freshFrom = Math.max(this.freshFrom, t + this.cfg.windowMs); if (this.pos) { this.pos.flow = []; this.pos.flowFrom = t; this.pos.nbFrom = t; this.pos.dm = []; this.pos.checked = true; /* 1.8.0: a feed gap makes the 2-min count incomplete — skip the check */ } /* 16 Dec (ChatGPT): after a feed gap the 2-min flow window is incomplete — flow exit waits for 2 fresh minutes */ this.onLog({ kind: "recover", why, t }); }
  silent(t = this.now()) { return !this.lastMsg || t - this.lastMsg >= this.cfg.staleMs; }
  // swap: { mint, sig, idx, slot, t (ms the trade happened), late (bool, from the runner; if absent: recv − t ≥ lateMs), owner, buy, sol (SOL/WSOL leg), price }
  swap(s, recv = this.now()) { const id = s.sig + ":" + (s.idx ?? 0); if (this.seen.has(id)) { this.st.dup++; return null; } this.seen.set(id, recv); if (++this.nSeen % 1000 === 0) for (const [k, at] of this.seen) { if (at >= recv - this.cfg.dedupeMs) break; this.seen.delete(k); }
    this.st.swaps++; const late = s.late ?? recv - s.t >= this.cfg.lateMs; if (late) this.st.late++; const c0 = this.cfg;
    if (!late) this.mark(s, recv);
    if (!(s.sol >= c0.minSol)) return null; let c = this.m.get(s.mint); if (!c) this.m.set(s.mint, (c = { w: [] })); c.w.push({ t: s.t, o: s.owner, buy: s.buy, sol: s.sol, p: s.price }); c.touch = recv; const tmax = c.w.reduce((m, x) => (x.t > m ? x.t : m), 0); if (c.w.length > 1 && (c.w[0].t < tmax - c0.windowMs || s.t < tmax)) c.w = c.w.filter((x) => x.t >= tmax - c0.windowMs);
    if (!s.buy || late || s.t < tmax) return null; let net = 0, first = null; const b = new Set(); for (const x of c.w) { if (x.t < s.t - c0.windowMs) continue; net += x.buy ? x.sol : -x.sol; if (x.buy) b.add(x.o); if (!first || x.t < first.t) first = x; } const move = s.price / first.p - 1;
    if (!(b.size >= c0.buyers && net >= c0.netSol && move >= c0.move)) return null;
    return this.consider({ mint: s.mint, t: s.t, recv, slot: s.slot, price: s.price, buyers: b.size, net, move, trigger: id });
  }

  // The decision to exit is independent of the entry gate and book. When we
  // only know the fill slot, a print in that slot cannot prove post-fill order.
  mark(s, recv) {
    const p = this.pos, cfg0 = p?.sig?.exit?.stop && this.cfg.floorStop == null ? { ...this.cfg, stop: p.sig.exit.stop } : this.cfg, cfg = p && p.entry != null && !p.rebuy && cfg0.smallCapSol > 0 && p.entry < cfg0.smallCapSol ? { ...cfg0, floorStop: cfg0.smallFloor ?? 0.8, flowBelowEntry: true } : cfg0; /* 1.7.6: small first buys ride */ /* with the universal exit (floorStop) the book's own stop no longer applies */ /* 14 Dec: each book can carry its own stop (slow climb 50%) */
    if (!p || p.mint !== s.mint || !(s.sol >= cfg.minSol) || s.owner === cfg.self) return;
    if (p.entry == null) {
      p.last = s.price;
      if (p.paper && recv >= (p.paperFrom ?? p.opened) + (this.cfg.paperBuyMs ?? 250)) this.filled(s.price, recv, { paperFillLagMs: recv - p.opened });
      return;
    }
    if (p.exiting || p.retryAt || s.t < p.fillT || (p.sig?.book && p.buySlot != null && !(s.slot > p.buySlot))) return;
    if (p.sig?.book) {
      if (s.slot < p.lastSlot || (s.slot === p.lastSlot && s.index < p.lastIndex)) return;
      p.lastSlot = s.slot;
      p.lastIndex = s.index;
    }
    p.lastPrintT = recv;
    p.lastRaw = s.price;
    if (cfg.flowRatio > 0) { (p.flow ||= []).push({ t: recv, buy: !!s.buy, sol: Number(s.sol) || 0 }); while (p.flow.length && p.flow[0].t < recv - cfg.flowWinMs) p.flow.shift(); } /* rolling 2-min buy/sell SOL for the flow exit */
    if (cfg.checkMs > 0 && !p.checked && s.buy && s.owner && recv - (p.fillT ?? recv) < cfg.checkMs) { const ck = (p.ck ||= { w: new Set(), sol: 0 }); ck.w.add(s.owner); ck.sol += Number(s.sol) || 0; } /* 1.9.1: only trades inside the first 2 min count (sealed at exactly 120 s) */
    if ((cfg.demand || cfg.nb) && s.owner) { const d = (p.dm ||= []); if (d.length >= 20000 && p.checked) d.shift(); if (d.length < 20000) d.push({ t: recv, o: s.owner, buy: !!s.buy, sol: Number(s.sol) || 0, first: s.change === 1, known: s.change === 1 || s.change === 0 }); } /* 1.9.0: who bought since our buy */
    if (this.asOf(p, s.t ?? recv)) return; /* 18 Dec (ChatGPT review): checkpoints and the Book A 2-minute decision use the price AS OF each deadline — taken before this later print can change it */
    p.px.push(s.price);
    if (p.px.length > 5) p.px.shift();
    p.last = med(p.px);
    p.lastS = s.t ?? recv; (p.pT ||= []).push(p.lastS); if (p.pT.length > 50) p.pT.shift(); /* print times (Book A: 3 fresh prints in the last 30 s) */
    if (p.hold) p.postHold = 0; else if (p.postHold != null && p.postHold < 3) p.postHold++; /* 18 Dec (ChatGPT review 2): counted on EVERY print, incl. the first ones */
    if (++p.sinceFill < 3) return;
    p.high = Math.max(p.high ?? p.entry, p.last); if (p.paper && p.high >= (p.savedHigh ?? p.entry) * 1.05) { p.savedHigh = p.high; try { this.onPaperSave?.(p); } catch {} } /* 20 Dec: paper position saved as its high moves, so a restart keeps the trail */
    p.trailHigh = Math.max(p.trailHigh ?? p.high, p.last); /* 14 Dec 17:06 owner: HOLD switches auto-selling off; switching it back on restarts the trail from that moment */
    if (p.hold) return; /* after HOLD is released, Book C waits for 3 fresh prints (counted above) */
    const on = cfg.trail && (p.stopMode === "35" || cfg.floorStop == null || !(cfg.trailFrom > 0) || p.high >= p.entry * (p.xb === "B" ? XB_CFG.bTrailFrom : cfg.trailFrom)), /* 18 Dec EXIT BOOK B: trail arms at 2x */ /* 15 Dec 15:16 owner: per-coin choice — "35" = 35% trailing from the high now; default = 65% below buy, 35% trailing once 2x */ ref = on ? p.trailHigh : p.entry, st = p.stopMode === "35" ? 0.35 : on ? cfg.stop : (cfg.floorStop ?? cfg.stop); /* the "35% trailing" button keeps meaning 35% */
    if (cfg.checkMs > 0 && !p.checked && recv - (p.fillT ?? recv) >= cfg.checkMs) { p.checked = true; const nw = p.ck?.w.size || 0, sol = p.ck?.sol || 0;
      if (nw < cfg.checkWallets || sol < cfg.checkSol) { this.exit(`2-min check: only ${nw} wallets / ${sol.toFixed(1)} SOL bought since our buy (needs ${cfg.checkWallets} and ${cfg.checkSol})`, p.last, recv); return; }
      if (cfg.demand) { const D = this.demandOf(p, p.fillT ?? recv, (p.fillT ?? recv) + cfg.checkMs - 1, cfg); p.demand = D.mode; p.detAt = recv; this.onLog({ kind: "demand", mint: p.mint, t: recv, at: "2min", ...D });
        if (D.mode === "weak") { this.exit(`2-min demand check: weak — ${D.estN} established newcomers / ${D.estSol.toFixed(1)} SOL (${Math.round(D.share * 100)}% of buying)`, p.last, recv); return; }
        if (D.mode === "strong") p.runner = true; } }
    if (p.runner && cfg.demand && recv - (p.detAt ?? 0) >= cfg.detEveryMs && recv - (p.nbFrom ?? -Infinity) >= 60e3) { const D = this.demandOf(p, recv - 60e3, recv, cfg), bad = (D.estN < 3) + (D.estSol < 3) + (D.share < 0.3) + (D.sellSol >= D.buySol * 1.5); p.detAt = recv;
      if (bad >= 2 || D.cov < cfg.demandCov || D.sellSol >= D.buySol * 2 + 1) { /* 1.9.2: only a real collapse (selling 2x+ buying in the minute) on its own */ /* 1.9.1: unsure, or selling clearly outweighing buying in the last minute → normal protection back */ p.runner = false; p.demand = "deteriorated"; this.onLog({ kind: "demand", mint: p.mint, t: recv, at: "runner-off", bad, ...D }); } } /* 1.9.0: runner mode switches off when new demand dries up */
    if (cfg.nb && p.checked && recv - (p.fillT ?? recv) >= cfg.checkMs && recv - (p.nbFrom ?? -Infinity) >= cfg.nbWinMs) { /* 18 Dec (ChatGPT review 3): after a restart or feed gap the buyer history is gone — this exit waits for a full fresh window; price stops stay on */ /* 2.0 OWNER 17 Dec 13:17: judge the coin on NEW BUYERS over a rolling 3 min, irrespective of price dips */
      const a = recv - cfg.nbWinMs, w = new Set(); let sol = 0; for (const d of p.dm || []) if (d.t >= a && d.buy && d.first) { w.add(d.o); sol += d.sol; }
      const alive = w.size >= cfg.nbWallets && sol >= cfg.nbSol, txt = `only ${w.size} new wallets / ${sol.toFixed(1)} SOL in ${Math.round(cfg.nbWinMs / 60000)} min`;
      if (!alive && p.last < p.entry) { this.exit(`new buyers dried up — ${txt}, price below our buy`, p.last, recv); return; }
      if (!alive && p.last <= p.trailHigh * (1 - cfg.nbTrail)) { this.exit(`new buyers dried up — ${txt}, fell ${Math.round(cfg.nbTrail * 100)}% from its high`, p.last, recv); return; } }
    if (cfg.flowRatio > 0 && !p.hold && !p.runner && !(cfg.flowBelowEntry && !(p.last < p.entry)) && recv - Math.max(p.fillT || 0, p.flowFrom || 0) >= cfg.flowWinMs && p.flow?.length) { let b = 0, sv = 0; for (const f of p.flow) f.buy ? (b += f.sol) : (sv += f.sol); if (sv > b * (1 + cfg.flowRatio)) { this.exit(`selling ${b > 0 ? "+" + Math.round((sv / b - 1) * 100) + "%" : "only"} over buying for ${Math.round(cfg.flowWinMs / 60000)} min`, p.last, recv); return; } } /* 15 Dec 23:18 owner: flow exit */
    if (p.last <= ref * (1 - st)) {
      const pct = Math.round(st * 100);
      this.exit(on && ref > p.entry ? `fell ${pct}% from its high` : `stop ${pct}%` + (cfg.floorStop != null ? " below our buy" : ""), p.last, recv);
      return;
    }
    if (p.xb === "C" && XB_ON.C && !p.partReq && !p.exiting && (p.postHold == null || p.postHold >= 3) && p.last >= p.entry * XB_CFG.cAt - 1e-12) { p.partReq = true; this.onLog({ kind: "exit-book", mint: p.mint, t: recv, xb: "C", what: "2x reached — sell 25% of this buy once", x: +(p.last / p.entry).toFixed(3) }); this.onPart?.(p); } /* 18 Dec EXIT BOOK C (fixed after ChatGPT review): only after every exit rule has passed on this print, on the CURRENT confirmed price (never an old peak, e.g. after HOLD) */
  }
  /** 18 Dec (ChatGPT review): deadlines measured from the fill. When time t has passed a deadline that has no reading yet, the price AS OF the
   *  deadline is the current confirmed price before anything later is applied (the next print's own price is never used). Checkpoints are
   *  record-only. Book A decides once at 120 s: below 1.10x our buy → sell everything; fewer than 3 prints since the fill → no evidence,
   *  recorded, normal 2.1 protection. Returns true when an exit was started. */
  asOf(p, t) { if (!p || p.entry == null || p.fillT == null || p.exiting) return false; const dt = t - p.fillT, ratio = p.last / p.entry, cp = (p.cp ||= {}), miss = (p.cpMiss ||= {});
    const fresh = (deadline) => (p.sinceFill || 0) >= 1 && p.lastS != null && deadline - p.lastS <= STALE_MS; /* 18 Dec (ChatGPT review 2): evidence older than 30 s at the deadline, or a silent feed = no evidence */
    for (const k of CHECKPOINTS_S) if (dt >= k * 1000 && cp[k] == null && !miss[k]) { if (fresh(p.fillT + k * 1000)) cp[k] = +ratio.toFixed(4); else miss[k] = true; } /* a missing checkpoint stays missing for good */
    if (p.xb === "A" && !p.aDone && dt >= 120e3) { p.aDone = true; const n = p.sinceFill || 0;
      const dl = p.fillT + 120e3, nF = (p.pT || []).filter((x) => x <= dl && x > dl - STALE_MS).length, feedOK = !(this.lastMsg && (this.silent(t) || dl < this.freshFrom)) && !(p.nbFrom != null && dl - p.nbFrom < STALE_MS); /* 18 Dec (ChatGPT review 3): healthy feed + ≥3 prints in the final 30 s */
      if (n < 3 || nF < 3 || !feedOK) { p.aWhy = n < 3 ? `no Book A decision: only ${n} prints since the buy by 2 minutes — normal 2.1 protection` : !feedOK ? "no Book A decision: feed interrupted or recovering at 2 minutes — normal 2.1 protection" : `no Book A decision: only ${nF} prices in the last 30 s before 2 minutes (stale) — normal 2.1 protection`; this.onLog({ kind: "exit-book", mint: p.mint, t, xb: "A", what: p.aWhy }); return false; }
      p.aX = +ratio.toFixed(4); this.onLog({ kind: "exit-book", mint: p.mint, t, xb: "A", what: "2-minute price check", x: p.aX });
      if (ratio < XB_CFG.aMin - 1e-9 && !p.hold) { this.exit(`Book A 2-min price check: ${ratio.toFixed(3)}x is below ${XB_CFG.aMin.toFixed(2)}x our buy`, p.last, t); return true; } }
    return false; }

  syncDay(t = this.now()) {
    const day = Math.floor(t / 86400e3);
    if (day > this.sh.utcDay) {
      this.sh.utcDay = day;
      this.newDay();
    }
  }

  consider(sig, blocked = null) {
    this.syncDay(sig.recv);
    const { mint, recv } = sig, c = this.cfg;
    const last = this.fired.get(mint);
    if (last != null && recv - last < c.cooldownMs) return null;
    const cr = this.ageOf(mint);
    sig.created = Number.isFinite(cr) ? cr : null;
    const why = this.gate || (recv < this.freshFrom ? "feed just started or recovered"
      : cr === undefined || (cr !== null && (!Number.isFinite(cr) || cr <= 0)) || (sig.book && cr === null) ? "coin's age not known yet"
      : cr != null && recv - cr < c.minAgeMs ? `coin under ${Math.round(c.minAgeMs / 60000)} min old`
      : c.minNewWallets > 0 && Number.isFinite(sig.evidence?.newlySeen) && sig.evidence.newlySeen < c.minNewWallets && !(c.paperNoGate && this.paperOnly?.() === true && (sig.noGate = true)) /* OWNER GO 20 Dec 18:55: second PAPER track without the new-wallets gate — only while not armed */ ? `only ${sig.evidence.newlySeen} new wallets (need ${c.minNewWallets}+)`
      : c.minEntrySol > 0 && Number.isFinite(sig.price) && sig.price < c.minEntrySol ? `market cap under ~$10K (owner 17 Dec: min ${c.minEntrySol} SOL)`
      : c.maxEntrySol > 0 && sig.price > c.maxEntrySol ? `market cap over ~$1M (owner 16 Dec: max ${c.maxEntrySol} SOL)`
      : (this.perDay.get(mint) || 0) >= c.maxPerCoinDay ? `already bought ${c.maxPerCoinDay} times today`
      : (this.perDay.get(mint) || 0) >= 1 && c.rebuyGapMs > 0 && recv - (this.soldAt?.get(mint) ?? -Infinity) < c.rebuyGapMs ? `re-buy waits ${Math.round(c.rebuyGapMs / 60000)} min after our last sale`
      : this.sh.claims.has(mint) && this.pos?.mint !== mint ? "held by another slot"
      : this.pos ? "position open"
      : !this.paperMode && this.dayPnl <= -c.dayLoss ? "day-loss limit"
      : this.buys.filter(t => recv - t < 3600e3).length >= c.maxPerHour ? "hourly trade limit"
      : blocked);
    if (why) {
      const key = mint + "|" + why, previous = this.noted.get(key);
      if (previous != null && recv - previous < 30000) return null;
      this.noted.set(key, recv);
      if (this.noted.size > 5000) this.noted.delete(this.noted.keys().next().value);
      this.st.signals++;
      this.st.blocked[why] = (this.st.blocked[why] || 0) + 1;
      this.onLog({ kind: "signal-skipped", why, ...sig });
      return { ...sig, skipped: why };
    }
    this.st.signals++;
    this.st.eligible++;
    this.sh.claims.add(mint);
    if (sig.noGate) sig.track = sig.track ? sig.track + "+nogate" : "nogate";
    this.pos = { mint, sig, entry: null, last: sig.price, px: [], sinceFill: 0, opened: recv };
    this.onLog({ kind: "signal", ...sig });
    this.onBuy(this.pos);
    return sig;
  }
  /** the trader calls this when an order has actually been SUBMITTED: only then do the hourly cap and the coin's cooldown count it */
  bought(mint, t = this.now()) { this.syncDay(t); this.buys.push(t); this.buys = this.buys.filter((x) => t - x < 3600e3); this.fired.set(mint, t); this.perDay.set(mint, (this.perDay.get(mint) || 0) + 1); }
  demandOf(p, from, to, cfg) { /* 1.9.0: established newcomers (wallet age ≥ demandAgeD days, first-time holders of this coin) between from and to */
    const ev = (p.dm || []).filter((e) => e.t >= from && e.t <= to), buys = ev.filter((e) => e.buy), buySol = buys.reduce((a, e) => a + e.sol, 0), sellSol = ev.filter((e) => !e.buy).reduce((a, e) => a + e.sol, 0);
    const nw = new Map(); for (const e of buys) if (e.first) nw.set(e.o, (nw.get(e.o) || 0) + e.sol);
    let known = 0, knownSol = 0, totSol = 0, estN = 0, estSol = 0, n3 = 0, n30 = 0; const age = this.walletAge || (() => undefined);
    for (const [o, sol] of nw) { totSol += sol; const ft = age(o); if (ft === undefined || ft === null) continue; known++; knownSol += sol; const d = (to - ft) / 864e5; if (d >= cfg.demandAgeD) { estN++; estSol += sol; } if (d >= 3) n3++; if (d >= 30) n30++; }
    /* 1.9.1 (ChatGPT 04:03): coverage by WALLETS and by SOL — buyers the feed could not mark new/existing, and newcomers whose wallet age is not known yet */
    const buyers = new Map(); for (const e of buys) { const o = buyers.get(e.o) || { sol: 0, known: false }; o.sol += e.sol; o.known ||= e.known; buyers.set(e.o, o); }
    let unkN = 0, unkSol = 0; for (const [o, b] of buyers) if (!b.known) { unkN++; unkSol += b.sol; } for (const [o, sol] of nw) { const ft = age(o); if (ft === undefined || ft === null) { unkN++; unkSol += sol; } }
    const covN = buyers.size ? 1 - unkN / buyers.size : 1, covS = buySol ? 1 - unkSol / buySol : 1, cov = Math.max(0, Math.min(covN, covS)), share = buySol ? estSol / buySol : 0;
    const weakIf = (n, sol, sh) => n < cfg.weakN && sol < cfg.weakSol && sh < cfg.weakShare;
    const weak = weakIf(estN, estSol, share) && weakIf(estN + unkN, estSol + unkSol, buySol ? (estSol + unkSol) / buySol : 0); /* weak only if it would STILL be weak with every unknown buyer counted as established */
    const strong = cov >= cfg.demandCov && estN >= cfg.strongN && estSol >= cfg.strongSol && share >= cfg.strongShare && sellSol < buySol * 1.3; /* 1.9.2 OWNER 04:21: expect profit-taking — runners' 5-min selling ÷ buying median 0.97, dead coins 1.53, ordinals 03:55 1.47 → strong only if selling is under 1.3x buying */
    const mode = weak ? "weak" : strong ? "strong" : cov < cfg.demandCov ? "incomplete" : "intermediate";
    return { mode, estN, estSol: Math.round(estSol * 1000) / 1000, share: Math.round(share * 1000) / 1000, newcomers: nw.size, cov: Math.round(cov * 100) / 100, unkN, unkSol: Math.round(unkSol * 1000) / 1000, n3, n30, buySol: Math.round(buySol * 1000) / 1000, sellSol: Math.round(sellSol * 1000) / 1000 }; }
  filled(price, t = this.now(), extra = {}) { if (!this.pos) return; Object.assign(this.pos, { entry: price, fillT: t, sinceFill: 0, px: [], last: price, rebuy: (this.perDay.get(this.pos.mint) || 0) > 1, ...extra }); if (this.pos.paper) { try { this.onPaperSave?.(this.pos); } catch {} } }
  buyFailed(why, t = this.now()) { if (!this.pos) return; this.onLog({ kind: "buy-failed", why, mint: this.pos.mint, t }); if (/not armed|no wallet/.test(why || "")) this.fired.set(this.pos.mint, t); else if (/not sent/.test(why || "")) { const m = this.pos.mint, L = (this.failT ||= new Map()), arr = (L.get(m) || []).filter((x) => t - x < 60e3); arr.push(t); L.set(m, arr); const wait = arr.length >= 3 ? 60e3 : 10e3; this.fired.set(m, Math.max(this.fired.get(m) || 0, t - this.cfg.cooldownMs + wait)); } /* 16 Dec owner + ChatGPT: a refused buy waits 10 s (was 60 s) before the coin can be tried on a NEW signal; after 3 refusals in a minute it waits 60 s */ /* 13 Dec: a buy that could not even be built (router 400, refused check) waits 60 s before that coin is tried again — one coin was retried twice a second */ this.sh.claims.delete(this.pos.mint); this.pos = null; } // watching only: the coin still gets its 30-minute quiet period, so one burst is ONE signal (13 Dec 2026: without this a coin re-signalled on every trade)
  tick(t = this.now()) { const p = this.pos; if (p && p.paper && p.entry == null && p.last > 0 && t >= (p.paperFrom ?? p.opened) + (this.cfg.paperBuyMs ?? 250) + 2500) this.filled(p.last, t, { paperFillLagMs: t - p.opened, paperStale: true }); /* 20 Dec: no trade within 3 s of a paper buy → filled at the last known price (a real order would not wait 20 s) */ if (p && p.entry != null && !p.paper && this.asOf(p, t)) return; /* 18 Dec: Book A decides at 2 minutes even if no trade arrives */ if (p && p.entry != null && !p.exiting && (p.retryAt ? t >= p.retryAt : this.cfg.holdMs > 0 && t - p.fillT >= this.cfg.holdMs)) { const why = p.retryAt ? p.exitWhy || "retry" : Math.round(this.cfg.holdMs / 1000) + " s"; p.retryAt = null; this.exit(why, p.last, t); } if (p && p.entry != null && !p.exiting && !p.retryAt && !p.hold && this.cfg.quietMs > 0 && t - Math.max(p.lastPrintT || 0, p.fillT || 0) >= this.cfg.quietMs) this.exit(`no trades for ${Math.round(this.cfg.quietMs / 1000)} s`, p.last, t); if (p && this.pos === p && p.entry != null && !p.exiting && !p.retryAt && !p.hold && this.cfg.timeMs > 0 && t - (p.fillT || 0) >= this.cfg.timeMs && (p.high ?? p.entry) < p.entry * (this.cfg.timeArm ?? 2)) this.exit(`${Math.round(this.cfg.timeMs / 60000)} min without reaching ${this.cfg.timeArm ?? 2}x`, p.last, t); /* 15 Dec 19:15 owner: time exit */ if (this.pos && !this.pos.sig?.book && this.pos.entry == null && t - this.pos.opened > 300000) this.buyFailed("no fill reported in 5 min", t); for (const [k, c] of this.m) if (t - c.touch > this.cfg.idleMs) this.m.delete(k); if (t - (this.pruned || 0) > 60000) { this.pruned = t; for (const [k, at] of this.fired) if (t - at > this.cfg.cooldownMs) this.fired.delete(k); for (const [k, at] of this.noted) if (t - at > 60000) this.noted.delete(k); } }
  exit(why, price, t = this.now()) { if (!this.pos || this.pos.exiting) return; this.pos.exiting = true; this.pos.exitWhy = why; this.pos.exitRef = price; this.pos.exitT = t; this.onSell(this.pos, why); }
  /** the trader calls this when every sell attempt was lost: the exit is asked again after retrySellMs, for as long as the coin is held */
  exitFailed(t = this.now(), fast = false) { if (!this.pos) return; this.pos.exiting = false; if (fast) { /* a routing wait is not a price failure: it does NOT count toward the higher retry slippage */ const f = (this.pos.fastFails = (this.pos.fastFails || 0) + 1); this.pos.retryAt = t + (f <= 10 ? 2000 : 5000); return; } const n = (this.pos.fails = (this.pos.fails || 0) + 1); this.pos.retryAt = t + this.cfg.retrySellMs * (n <= 1 ? 1 : n === 2 ? 3 : 6); } /* 15 Dec: a verified PumpSwap wait (or a half sale in progress) is retried every 2 s, then every 5 s — not 20 s / 60 s / 120 s */ // 20 s, then 60 s, then every 120 s
  closed(pnlSol, t = this.now(), extra = {}) { this.syncDay(t); if (!this.pos) return; (this.soldAt ||= new Map()).set(this.pos.mint, t); if (!extra.paper) { this.dayPnl += pnlSol; this.fired.delete(this.pos.mint); /* owner 14 Dec 03:12: after a sale the coin can be bought again straight away if the rules fire again (was: 30 min after the sale); the 2-a-day cap per coin stays */ } /* paper results never touch the real tally or the live cooldown */ this.onLog({ kind: "closed", mint: this.pos.mint, why: this.pos.exitWhy, entry: this.pos.entry, exitRef: this.pos.exitRef, pnl: pnlSol, dayPnl: this.dayPnl, t, ...extra }); this.sh.claims.delete(this.pos.mint); this.pos = null; }
  /** a cost with no position attached (a failed order's fees) — counts toward the day-loss limit */
  cost(sol, why, t = this.now()) { this.syncDay(t); this.dayPnl -= Math.abs(sol); this.onLog({ kind: "cost", sol: -Math.abs(sol), why, dayPnl: this.dayPnl, t }); }
  /** after a restart: put back a position that is still held. The 30 s timer keeps running from the ORIGINAL fill; an exit that had already been
   *  decided (a stop, or the timer) is asked again at once instead of being forgotten. */
  setHold(on) { if (!this.pos) return; this.pos.hold = !!on; if (!on) { this.pos.trailHigh = this.pos.last ?? this.pos.entry; this.pos.postHold = 0; } }
  restore(p) { this.sh.claims.add(p.mint); this.pos = { mint: p.mint, sig: p.sig || null, entry: p.entry, fillT: p.fillT, buySlot: p.buySlot, sinceFill: 0, last: p.entry, high: p.high ?? p.entry, hold: !!p.hold, stopMode: p.stopMode ?? null, trailHigh: p.trailHigh ?? undefined, lastPrintT: this.now(), px: [], opened: p.opened || p.fillT, restored: true, nbFrom: this.now(), xb: p.xb ?? null, partReq: !!p.partReq, aDone: true, flow: [], flowFrom: this.now(), checked: true /* 1.8.0: after a restart the 2-min count is unknown — no check */ }; /* 16 Dec (ChatGPT, reproduced): after a restart the flow history is gone — the flow exit waits for 2 minutes of fresh trades (all other stops stay on) */ this.fired.set(p.mint, p.opened || p.fillT); if (p.exitWhy) this.exit(p.exitWhy, p.exitRef ?? p.entry, this.now()); }
  newDay() { this.dayPnl = 0; this.perDay.clear(); }
}
