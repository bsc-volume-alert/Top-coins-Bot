import test from "node:test"; import assert from "node:assert/strict";
import { Flip, F } from "../src/flip/flip.mjs";

const T0 = 1_000_000;
function setup({ creatorSellAt = null, buyers = 7, each = 0.1, usd = 150, tw = true } = {}) {
  let t = T0; const evals = []; const f = new Flip({ timers: false, now: () => t, solUsd: () => usd }); f.logEval = (o) => evals.push(o);
  const at = (s) => { t = T0 + s * 1000; }, tick = () => f.tick();
  f.onMsg({ txType: "create", mint: "M", traderPublicKey: "DEV", solAmount: 2, initialBuy: 6e7, signature: "S0", bondingCurveKey: "C", vSolInBondingCurve: 32, vTokensInBondingCurve: 1.006e9, symbol: "X" });
  const c = f.coins.get("M"); if (tw) c.tw = { link: "https://x.com/a/status/1", t: T0 + 3000 };
  let vS = 32, vT = 1.006e9; const trade = (s, who, buy, sol) => { at(s); const tok = (vT * sol) / (vS + sol); if (buy) { vS += sol; vT -= tok; } else { vS -= sol; vT += tok; } f.onMsg({ txType: buy ? "buy" : "sell", mint: "M", traderPublicKey: who, solAmount: sol, tokenAmount: tok, vSolInBondingCurve: vS, vTokensInBondingCurve: vT, signature: "s" + s + who }); };
  trade(5, "EARLY", true, 10); // brings the market cap into the $5–15K band (≈$7K at $150/SOL)
  if (creatorSellAt != null) trade(creatorSellAt, "DEV", false, 0.2);
  for (let i = 0; i < buyers; i++) trade(22 + i * 4, "B" + i, true, each);
  return { f, c, evals, at, tick, trade, get vS() { return vS; } };
}

test("DEMAND-60: passes at 60 s (link, creator kept, 7 new buyers, ≥0.35 SOL net 20–60 s, MC $5–15K) → paper buys filled, sold at 2×", () => {
  const s = setup(); s.at(59); s.tick(); assert.equal(s.c.d60, undefined, "no decision before 60 s");
  s.at(60.4); s.tick(); const ev = s.evals.find((e) => e.rule === "DEMAND-60"); assert.equal(ev.kind, "pass", JSON.stringify(ev.why)); assert.equal(ev.f.nb2060, 7); assert.ok(ev.f.mc >= 5000 && ev.f.mc < 15000, "mc " + ev.f.mc);
  assert.equal(s.f.pos.filter((p) => p.book === "DEMAND-60").length, 3, "fills at +1 / +2 / +3.5 s, policy A only");
  s.at(64); s.tick(); const open = s.f.pos.filter((p) => p.state === "open"); assert.equal(open.length, 3);
  s.trade(70, "BIG", true, 60); s.at(73); s.tick(); s.at(75); s.tick(); // price well over 2× → all sold 2 s after the trigger
  for (const p of s.f.pos) { assert.equal(p.state, "closed"); assert.equal(p.exits[0].why, "2×"); assert.ok(p.res > 0); }
  assert.equal(s.f.st.d60.passed, 1);
});

test("DEMAND-60: refused when the creator sold before 20 s, with too few new buyers, or without a Twitter link; one decision per coin", () => {
  let s = setup({ creatorSellAt: 12 }); s.at(60.2); s.tick(); let ev = s.evals.find((e) => e.rule === "DEMAND-60"); assert.equal(ev.kind, "d60_no"); assert.ok(ev.why.includes("creator sold before 20 s"));
  s.at(62); s.tick(); assert.equal(s.evals.filter((e) => e.rule === "DEMAND-60").length, 1, "decided once");
  s = setup({ buyers: 6 }); s.at(60.2); s.tick(); ev = s.evals.find((e) => e.rule === "DEMAND-60"); assert.ok(ev.why.includes("new buyers 20–60 s < 7"));
  s = setup({ each: 0.04 }); s.at(60.2); s.tick(); ev = s.evals.find((e) => e.rule === "DEMAND-60"); assert.ok(ev.why.includes("net buying 20–60 s < 0.35 SOL"));
  s = setup({ tw: false }); s.at(60.2); s.tick(); ev = s.evals.find((e) => e.rule === "DEMAND-60"); assert.ok(ev.why.includes("no Twitter link by 60 s"));
  s = setup({ usd: 500 }); s.at(60.2); s.tick(); ev = s.evals.find((e) => e.rule === "DEMAND-60"); assert.ok(ev.why.includes("market cap outside $5–15K"));
  assert.equal(s.f.pos.length, 0);
});

test("DEMAND-60: stop at 0.70× and the 30-minute exit; the old books no longer decide", () => {
  let s = setup(); s.at(60.4); s.tick(); s.at(64); s.tick();
  assert.equal(s.f.pos.filter((p) => p.book !== "DEMAND-60").length, 0, "no other book signalled (EARLY-FLOW etc. are off)");
  s.trade(66, "EARLY", false, 12); s.at(80); s.tick(); s.at(83); s.tick();
  for (const p of s.f.pos) { assert.equal(p.state, "closed"); assert.equal(p.exits[0].why, "stop 0.70×"); }
  s = setup(); s.at(60.4); s.tick(); s.at(64); s.tick(); s.at(64 + F.d60.hold_s); s.tick(); s.at(64 + F.d60.hold_s + 3); s.tick();
  for (const p of s.f.pos) { assert.equal(p.state, "closed"); assert.equal(p.exits[0].why, "30 min"); }
});
