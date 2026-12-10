import test from "node:test"; import assert from "node:assert/strict";
import { Flip } from "../src/flip/flip.mjs";
test("story × flip: a coin under 1 SOL with a tweet is adopted for the story paper books only; STORY-60 passes on the demand rule; nothing reaches the live wallet", async () => {
  let t = Date.UTC(2026, 11, 9, 20, 0, 0); const live = []; const lcoins = new Map(), decs = [];
  const ledger = { coins: lcoins, watch: (o) => lcoins.set(o.mint, { ready: true, broken: false }), unwatch: (m) => lcoins.delete(m) };
  const story = { has: (m) => m === "S1", onLaunch: (m, t0, adopt) => adopt("https://x.com/a/status/123456789"), candidate: () => ({}), qualified: () => ({ ok: true, how: "AI strong" }), basket: () => true, decision: (m, d) => decs.push(d), tick: () => {}, view: () => ({}) };
  const F = new Flip({ now: () => t, timers: false, ledger, story, solUsd: () => 60, fetchImpl: async () => ({ ok: false, json: async () => ({}) }) }); F.live = { onSignal: async (o) => { live.push(o.book); return {}; }, tick: async () => {}, holds: () => false, manage: async () => {}, view: () => ({}) };
  F.onMsg({ txType: "create", mint: "S1", symbol: "OTTER", name: "Otter", traderPublicKey: "DEV", solAmount: 0.2, initialBuy: 7e6, vSolInBondingCurve: 30.2, vTokensInBondingCurve: 1.066e9, uri: "https://ipfs.io/ipfs/x", bondingCurveKey: "CUR", signature: "sig" });
  const c = F.coins.get("S1"); assert.ok(c && c.storyOnly); F.onLedgerReady("S1", {}); assert.equal(c.ready, true);
  let vS = 30.2, vT = 1.066e9; const buy = (w, sol) => { const k = vS * vT; vS += sol; const nT = k / vS, tok = vT - nT; vT = nT; F.onLedger("S1", { buy: true, user: w, sol, tok, vS, vT, slot: 5, idx: 0, sig: "s" + w }); };
  t += 5000; buy("W0", 20); t += 13000; for (let i = 1; i <= 8; i++) { t += 4000; buy("W" + i, 0.3); } // 8 new buyers and 2.4 SOL between 20 and 60 s; market cap ≈ $5–15K at SOL $60
  F.storyGrade("S1"); assert.equal(c.decided["STORY-NOW"] > 0, true); t = c.t0 + 60500; F.tick();
  const d = decs.find((x) => x.book === "STORY-60"); assert.ok(d, "decided at 60 s"); assert.deepEqual(d.why, null, JSON.stringify(d)); assert.equal(d.ok, true); assert.ok(d.f.mc >= 5000 && d.f.mc < 15000); assert.ok(d.f.nb2060 >= 7);
  assert.equal(live.length, 0, "the story books never call the live wallet"); assert.ok(F.pos.some((p) => p.book === "STORY-60")); assert.ok(!F.pos.some((p) => p.book === "DEMAND-60"), "a story-only coin is never a DEMAND-60 coin"); assert.equal(c.d60, undefined);
});

import { stdCurve, F as FF } from "../src/flip/flip.mjs";
const mk4 = ({ views = 500, budget = {} } = {}) => { let t = Date.UTC(2026, 11, 10, 17, 0, 0); const live = [], lcoins = new Map(), decs = [], took = [];
  const ledger = { coins: lcoins, watch: (o) => lcoins.set(o.mint, { ready: true, broken: false }), unwatch: (m) => lcoins.delete(m), view: () => ({}) };
  const story = { has: () => true, onLaunch: (m, t0, adopt) => adopt("https://x.com/a/status/123456789"), candidate: () => ({}), qualified: () => ({ ok: true, how: "AI plausible" }), decision: (m, d) => decs.push({ m, ...d }), tick: () => {}, view: () => ({}),
    basket: (m, take, book) => { const n = budget[book] || 0; if (n >= 3) return false; if (take) { budget[book] = n + 1; took.push(book); } return true; }, entry: () => ({ grade: "plausible", cat: "animal", src: "independent", views, author: "zoo", followers: 20000, link: "https://x.com/i/status/1" }) };
  const F = new Flip({ now: () => t, timers: false, ledger, story, solUsd: () => 60, fetchImpl: async () => ({ ok: false, json: async () => ({}) }) }); F.live = { onSignal: async (o) => { live.push(o.book); return {}; }, tick: async () => {}, holds: () => false, manage: async () => {}, view: () => ({}) }; F.tick(); // the clean start of the four-book page
  const launch = (mint, extra = {}) => { F.onMsg({ txType: "create", mint, symbol: mint, name: mint, traderPublicKey: "DEV", solAmount: 0.2, initialBuy: 7e6, vSolInBondingCurve: 30.2, vTokensInBondingCurve: 1.066e9, uri: "https://ipfs.io/ipfs/x", bondingCurveKey: "CUR" + mint, signature: "sig", ...extra }); const c = F.coins.get(mint); F.onLedgerReady(mint, {}); return c; };
  const move = (c, x) => { const k = c.vS * c.vT, vS = Math.sqrt(x) * 30.2 * Math.sqrt(k / (30.2 * 1.066e9)); F.onLedger(c.mint, { buy: true, user: "W" + Math.random(), sol: 0.0001, tok: 1, vS, vT: k / vS, slot: 9, idx: 0, sig: "m" + Math.random() }); };
  return { F, live, decs, took, launch, move, adv: (ms) => { t += ms; }, budget }; };

test("standard curve: only a pump.fun SOL curve is priced; a story coin on another curve is refused, not bought", () => {
  assert.equal(stdCurve({ vSolInBondingCurve: 30.2, vTokensInBondingCurve: 1.066e9 }), true); assert.equal(stdCurve({ vSolInBondingCurve: 30.2, vTokensInBondingCurve: 1.066e9, pool: "bonk" }), false); assert.equal(stdCurve({ vSolInBondingCurve: 640, vTokensInBondingCurve: 4e8 }), false); assert.equal(stdCurve({ vSolInBondingCurve: 20, vTokensInBondingCurve: 1.6e9 }), false); assert.equal(stdCurve({}), false);
  const s = mk4(); const c = s.launch("ODD", { vSolInBondingCurve: 28, vTokensInBondingCurve: 7.9e8 }); assert.equal(c.std, false); s.adv(3000); s.F.storyGrade("ODD"); assert.equal(s.F.pos.length, 0); assert.match(s.decs[0].why, /not a standard pump.fun curve/); assert.equal(s.F.st.storyOtherCurve, 1);
});

test("books 1–3: STORY-NOW buys once with exits A and RUN and the verdict saved at entry; STORY-VIEWS only with 100–9,999 views; each book has its own 3-a-story budget", () => {
  let s = mk4({ views: 500 }); let c = s.launch("AAA"); s.adv(3000); s.F.storyGrade("AAA"); s.F.storyGrade("AAA");
  const P = s.F.pos.filter((p) => p.delay === FF.primaryDelay); assert.deepEqual(P.map((p) => p.book + "/" + p.pol).sort(), ["STORY-NOW/A", "STORY-NOW/RUN", "STORY-VIEWS/A"]); assert.equal(P[0].f.E.grade, "plausible"); assert.equal(P[0].f.E.views, 500); assert.equal(P[0].f.E.src, "independent"); assert.deepEqual(s.took, ["STORY-NOW", "STORY-VIEWS"]); assert.equal(s.live.length, 0);
  s = mk4({ views: 40 }); s.launch("BBB"); s.adv(3000); s.F.storyGrade("BBB"); assert.ok(s.F.pos.some((p) => p.book === "STORY-NOW")); assert.ok(!s.F.pos.some((p) => p.book === "STORY-VIEWS")); assert.match(s.decs.find((d) => d.book === "STORY-VIEWS").why, /outside 100–9,999/);
  s = mk4({ views: 10000 }); s.launch("CCC"); s.adv(3000); s.F.storyGrade("CCC"); assert.ok(!s.F.pos.some((p) => p.book === "STORY-VIEWS"));
  s = mk4({ views: 500, budget: { "STORY-NOW": 3 } }); s.launch("DDD"); s.adv(3000); s.F.storyGrade("DDD"); assert.ok(!s.F.pos.some((p) => p.book === "STORY-NOW"), "the 4th copy of a story is not bought by STORY-NOW"); assert.ok(s.F.pos.some((p) => p.book === "STORY-VIEWS"), "the other book has its own budget"); assert.match(s.decs.find((d) => d.book === "STORY-NOW").why, /3 coins of this story/);
});

test("book 3 runner exit: half is sold at 2×, the rest trails 30% below its high; before any sale the 0.70× stop sells all; the four-book view counts it apart from book 1", () => {
  const s = mk4({ views: 50 }); const c = s.launch("RUN"); s.adv(3000); s.F.storyGrade("RUN"); s.adv(2100); s.F.tick(); const A = s.F.pos.find((p) => p.pol === "A" && p.delay === FF.primaryDelay), R = s.F.pos.find((p) => p.pol === "RUN" && p.delay === FF.primaryDelay); assert.equal(A.state, "open"); assert.equal(R.state, "open");
  s.move(c, 2.1); s.adv(1000); s.F.tick(); s.adv(3000); s.F.tick(); assert.equal(A.state, "closed"); assert.equal(R.state, "open"); assert.equal(R.half, true); assert.equal(R.exits[0].why, "half at 2×");
  s.move(c, 6); s.adv(1000); s.F.tick(); assert.equal(R.state, "open"); s.move(c, 4.1); s.adv(1000); s.F.tick(); s.adv(3000); s.F.tick(); assert.equal(R.state, "closed"); assert.equal(R.exits.at(-1).why, "30% trail"); assert.ok(R.res > A.res * 1.5, R.res + " vs " + A.res);
  const s2 = mk4({ views: 50 }); const c2 = s2.launch("STP"); s2.adv(3000); s2.F.storyGrade("STP"); s2.adv(2100); s2.F.tick(); s2.move(c2, 0.65); s2.adv(1000); s2.F.tick(); s2.adv(3000); s2.F.tick(); const R2 = s2.F.pos.find((p) => p.pol === "RUN" && p.delay === FF.primaryDelay); assert.equal(R2.state, "closed"); assert.equal(R2.exits[0].why, "stop 0.70×");
  const v = s.F.view().books4; assert.deepEqual(v.books.map((b) => b.n + " " + b.name), ["1 STORY-NOW", "2 STORY-VIEWS", "3 STORY-RUN", "4 TOP-5"]); assert.equal(v.books[0].all.n, 1); assert.equal(v.books[2].all.n, 1); assert.ok(v.books[2].all.net > v.books[0].all.net); assert.equal(v.books[1].all.n, 0); assert.equal(v.books[0].closed[0].E.grade, "plausible"); assert.ok(v.books[0].rules.length >= 5); assert.ok(v.books[0].exit && v.books[0].short && v.books[0].h6 && v.books[0].h24);
});
