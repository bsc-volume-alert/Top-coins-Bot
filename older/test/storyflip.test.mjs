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
