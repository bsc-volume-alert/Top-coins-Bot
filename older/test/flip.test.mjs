import { test } from "node:test"; import assert from "node:assert/strict";
import { Flip, FLIPSKI, F, buyOut, sellOut } from "../src/flip/flip.mjs";
import { ALL_BOOKS, F as FF } from "../src/flip/flip.mjs"; FF.books = ALL_BOOKS.filter((b) => b !== "DEMAND-60"); // these tests check the old books (off on the live page since 8 Dec)

F.epoch = 0; F.copyBook = true; // the accurate-data epoch is a real date; tests run on a fake clock
const mk = () => { let T = 1_000_000; const f = new Flip({ timers: false, now: () => T, fetchImpl: async () => ({ json: async () => ({ twitter: "https://x.com/coin" }) }) }); f.apiKey = "k"; return { f, adv: (ms) => { T += ms; f.runQueue(); f.tick(); }, now: () => T }; };
const create = (f, mint, dev = 2) => { const net = dev * (1 - 0.0125), tok = (1.073e9 * net) / (30 + net); f.onMsg({ txType: "create", mint, traderPublicKey: "DEV", solAmount: dev, initialBuy: tok, vSolInBondingCurve: 30 + net, vTokensInBondingCurve: 1.073e9 - tok, symbol: "TST", uri: "https://ipfs.io/ipfs/abc" }); };
const trade = (f, mint, who, buy, sol) => { const c = f.coins.get(mint); const net = sol * (1 - 0.0125); let tok, vS, vT;
  if (buy) { tok = (c.vT * net) / (c.vS + net); vS = c.vS + net; vT = c.vT - tok; } else { tok = (c.vT * sol) / (c.vS - sol); vS = c.vS - sol; vT = c.vT + tok; }
  f.onMsg({ txType: buy ? "buy" : "sell", mint, traderPublicKey: who, tokenAmount: tok, solAmount: sol, vSolInBondingCurve: vS, vTokensInBondingCurve: vT }); return tok; };
const tick0 = () => new Promise((r) => setImmediate(r));

test("curve maths: buy then sell back loses only the fees", () => { const t = buyOut(30, 1.073e9, 1, 0); const s = sellOut(30 + 1, 1.073e9 - t, t, 0); assert.ok(Math.abs(s - 1) < 1e-9); });

test("DEV-ONLY and EARLY-FLOW decide inside 20 s, fill 1/2/3.5 s later at the curve then; half at 1.5× then 30% trail", async () => {
  const { f, adv } = mk(); create(f, "M1"); await tick0(); // twitter read
  assert.ok(f.coins.get("M1").tw); assert.ok(f.pos.some((p) => p.book === "DEV-ONLY"));
  for (let i = 0; i < 6; i++) { adv(500); trade(f, "M1", "B" + i, true, 0.6); }
  assert.ok(f.pos.some((p) => p.book === "EF-ANYTIME"), "the old rule signals at once"); assert.ok(!f.pos.some((p) => p.book === "EARLY-FLOW"), "EARLY-FLOW waits for 5 s");
  adv(2500); assert.ok(f.pos.some((p) => p.book === "EARLY-FLOW"), "EARLY-FLOW signalled at 5 s");
  adv(4000); const p = f.pos.find((p) => p.book === "EARLY-FLOW" && p.delay === 2 && p.pol === "P"); assert.equal(p.state, "open");
  for (let i = 0; i < 12; i++) { adv(300); trade(f, "M1", "C" + i, true, 1); } // price up well over 1.5×
  adv(2500); assert.ok(p.half, "half sold"); assert.equal(p.exits[0].why, "half at 1.5×"); assert.ok(Math.abs(p.tok - p.tok0 / 2) < 1);
  for (let i = 0; i < 12; i++) { adv(300); trade(f, "M1", "C" + i, false, 1.2); }
  adv(2500); assert.equal(p.state, "closed"); assert.equal(p.exits.at(-1).why, "30% trail"); assert.ok(p.res > 0, "the run paid: " + p.res);
});

test("a fill whose price ran ≥1.3× is MISSED, not filled", async () => {
  const { f, adv } = mk(); create(f, "M2"); await tick0(); const n = f.pos.length; assert.ok(n > 0);
  for (let i = 0; i < 10; i++) trade(f, "M2", "X" + i, true, 2); adv(4000);
  assert.ok(f.pos.filter((p) => p.mint === "M2" && p.book === "DEV-ONLY").every((p) => p.state === "missed"));
});

test("180 s rule sells a flat position; P0 keeps it", async () => {
  const { f, adv } = mk(); create(f, "M3"); await tick0(); adv(4000);
  const P = f.pos.find((p) => p.book === "DEV-ONLY" && p.delay === 2 && p.pol === "P"), P0 = f.pos.find((p) => p.book === "DEV-ONLY" && p.delay === 2 && p.pol === "P0");
  for (let i = 0; i < 190; i++) adv(1000);
  assert.equal(P.state, "closed"); assert.equal(P.exits[0].why, "180 s, ≤1.10×"); assert.equal(P0.state, "open");
});

test("floor: a dump sells all once (no second sale while one is pending)", async () => {
  const { f, adv } = mk(); create(f, "M4", 3); await tick0(); adv(4000); const P = f.pos.find((p) => p.book === "DEV-ONLY" && p.delay === 2 && p.pol === "P");
  trade(f, "M4", "DEV", false, 2.5); trade(f, "M4", "DEV", false, 0.45); adv(3000);
  assert.equal(P.state, "closed"); assert.equal(P.exits.length, 1); assert.equal(P.exits[0].why, "floor 0.8×");
});

test("COPY-FIRST copies flipski's sell FRACTIONS; zero-delay benchmark recorded", async () => {
  const { f, adv } = mk(); create(f, "M5", 0.5); // dev under 1 SOL: not tracked by the dev books, but COPY follows flipski anyway
  assert.equal(f.coins.has("M5"), false);
  adv(3000); const c0 = f.recent.get("M5").m; f.onMsg({ txType: "buy", mint: "M5", traderPublicKey: FLIPSKI, tokenAmount: 1e8, solAmount: 5, newTokenBalance: 1e8, vSolInBondingCurve: c0.vSolInBondingCurve + 5, vTokensInBondingCurve: c0.vTokensInBondingCurve - 1e8 });
  assert.ok(f.coins.has("M5")); const bench = f.pos.find((p) => p.bench); assert.equal(bench.state, "open");
  adv(4000); const S = f.pos.find((p) => p.book === "COPY-FIRST" && p.pol === "SRC" && p.delay === 2); assert.equal(S.state, "open");
  const tok0 = S.tok; f.onMsg({ txType: "sell", mint: "M5", traderPublicKey: FLIPSKI, tokenAmount: 4e7, solAmount: 2, newTokenBalance: 6e7, vSolInBondingCurve: 33, vTokensInBondingCurve: 1.0e9 });
  adv(2500); assert.ok(Math.abs(S.tok - tok0 * 0.6) / tok0 < 1e-9, "40% sold");
  f.onMsg({ txType: "sell", mint: "M5", traderPublicKey: FLIPSKI, tokenAmount: 6e7, solAmount: 3, newTokenBalance: 0, vSolInBondingCurve: 31, vTokensInBondingCurve: 1.04e9 });
  adv(2500); assert.equal(S.state, "closed"); assert.equal(bench.state, "closed");
});

test("EARLY-FLOW skips a dev holding over 30% of supply", async () => {
  const { f, adv } = mk(); create(f, "M7", 40); await tick0(); for (let i = 0; i < 6; i++) { adv(500); trade(f, "M7", "B" + i, true, 0.6); } adv(3000);
  assert.ok(!f.pos.some((p) => p.book === "EARLY-FLOW")); assert.ok(f.coins.get("M7").devTok / 1e9 > 0.3);
});

test("view: per-book rows, one-at-a-time and data cost", async () => {
  const { f, adv } = mk(); create(f, "M6"); await tick0(); adv(4000); const v = f.view();
  assert.equal(v.prim.length, 10); assert.ok(v.prim.find((r) => r.book === "DEV-ONLY").filled >= 1); assert.ok(v.prim[0].one); assert.ok(v.data_sol >= 0);
});

test("COPY on a coin first seen through flipski (Helius, no curve in the message) waits for a curve reading; the same trade twice counts once", async () => {
  const { f, adv } = mk(); f.onMsg({ signature: "S1", txType: "buy", mint: "M8", traderPublicKey: FLIPSKI, tokenAmount: 1e8, solAmount: 5, newTokenBalance: 1e8, via: "helius" });
  f.onMsg({ signature: "S1", txType: "buy", mint: "M8", traderPublicKey: FLIPSKI, tokenAmount: 1e8, solAmount: 5, newTokenBalance: 1e8 }); assert.equal(f.st.flipMsgs, 1);
  const B = f.pos.find((p) => p.bench); assert.equal(B.state, "pending", "no curve yet");
  adv(1500); f.onMsg({ txType: "buy", mint: "M8", traderPublicKey: "Z", tokenAmount: 1e6, solAmount: 0.05, vSolInBondingCurve: 40, vTokensInBondingCurve: 0.8e9 }); adv(600);
  assert.equal(B.state, "open"); const S = f.pos.find((p) => p.book === "COPY-FIRST" && p.delay === 2 && p.pol === "SRC"); adv(3000); assert.equal(S.state, "open");
  const N = f.pos.find((p) => p.book === "COPY-FIRST" && p.delay === 1); assert.ok(N.state === "open");
});

test("ChatGPT's reproductions: a repeated trade counts once; a Helius flipski trade does not mark the coin migrated", async () => {
  const { f } = mk(); create(f, "M9"); const c = f.coins.get("M9");
  const m = { signature: "X1", txType: "buy", mint: "M9", traderPublicKey: "B", tokenAmount: 1e6, solAmount: 0.1, vSolInBondingCurve: c.vS + 0.1, vTokensInBondingCurve: c.vT - 1e6 };
  f.onMsg(m); f.onMsg({ ...m }); assert.ok(Math.abs(c.sol.get("B") - 0.1) < 1e-12); assert.equal(f.st.dupes, 1);
  f.onMsg({ signature: "H1", txType: "buy", mint: "M9", traderPublicKey: FLIPSKI, tokenAmount: 1e7, solAmount: 0.25, via: "helius" });
  assert.equal(c.migrated, null); assert.equal(c.pxTrade ?? null, null);
});

test("chain check runs once per coin ~40 s after launch and records the comparison", async () => {
  let T = 1_000_000, calls = 0; const f = new Flip({ timers: false, now: () => T, rpcUrl: "http://rpc", fetchImpl: async (u) => { if (u === "http://rpc") { calls++; return { text: async () => JSON.stringify({ result: { data: [] } }) }; } return { json: async () => ({}) }; } }); f.apiKey = "k";
  f.onMsg({ txType: "create", mint: "MC", traderPublicKey: "DEV", solAmount: 2, initialBuy: 6e7, vSolInBondingCurve: 32, vTokensInBondingCurve: 1.0e9, bondingCurveKey: "CURVE", symbol: "C" });
  for (let i = 0; i < 125; i++) { T += 1000; f.tick(); } await new Promise((r) => setImmediate(r)); await new Promise((r) => setImmediate(r));
  assert.equal(calls, 1); assert.equal(f.valSt.incomplete, 1, "no creation in an empty answer: left out"); assert.equal(f.view().val.n, 0);
});

test("ledger mode: no decision before the chain record is ready; the dev's launch figures come from the chain; not ready by 20 s = NOT_DECIDABLE", async () => {
  let T = 1_000_000; const watched = []; const ledger = { watch(x) { watched.push(x); this.coins.set(x.mint, { ready: true, broken: false }); }, unwatch() {}, coins: new Map(), view: () => ({}) };
  const f = new Flip({ timers: false, now: () => T, ledger, fetchImpl: async () => ({ json: async () => ({ twitter: "https://x.com/c" }) }) }); f.apiKey = "k";
  f.onMsg({ txType: "create", mint: "L1", signature: "C1", traderPublicKey: "DEV", solAmount: 2, initialBuy: 6e7, vSolInBondingCurve: 32, vTokensInBondingCurve: 1.0e9, bondingCurveKey: "CV", symbol: "L", uri: "https://ipfs.io/ipfs/abc" });
  await new Promise((r) => setImmediate(r)); assert.equal(watched[0].createSig, "C1"); assert.equal(f.pos.length, 0, "not ready: no decision");
  f.onLedger("L1", { sig: "C1", slot: 50, buy: true, user: "DEV", sol: 2.1, tok: 6.3e7, vS: 32.1, vT: 1.0e9, inCreate: true }); assert.equal(f.coins.get("L1").devTok, 6.3e7);
  f.onLedgerReady("L1", { slot: 51 }); assert.ok(f.pos.some((p) => p.book === "DEV-ONLY"), "decides once ready");
  f.onMsg({ txType: "create", mint: "L2", signature: "C2", traderPublicKey: "DEV", solAmount: 2, initialBuy: 6e7, vSolInBondingCurve: 32, vTokensInBondingCurve: 1.0e9, bondingCurveKey: "CV2", symbol: "M" });
  for (let i = 0; i < 22; i++) { T += 1000; f.tick(); } assert.equal(f.st.notDecidable, 1);
  // fail closed: a broken ledger blocks a new decision and a pending fill; a break interrupts open positions of that coin
  f.onMsg({ txType: "create", mint: "L3", signature: "C3", traderPublicKey: "DEV", solAmount: 2, initialBuy: 6e7, vSolInBondingCurve: 32, vTokensInBondingCurve: 1.0e9, bondingCurveKey: "CV3", symbol: "N", uri: "https://ipfs.io/ipfs/abc" });
  await new Promise((r) => setImmediate(r)); ledger.coins.get("L3").broken = true; const n0 = f.pos.length; f.onLedgerReady("L3", {}); assert.equal(f.pos.length, n0, "broken ledger: no signal");
  ledger.coins.get("L3").broken = false; f.onLedgerReady("L3", {}); const P = f.pos.filter((p) => p.mint === "L3"); assert.ok(P.length > 0); ledger.coins.delete("L3"); T += 4000; f.runQueue(); assert.ok(P.every((p) => p.state === "missed"), "no ledger at the fill: not filled");
  const open = f.pos.filter((p) => p.mint === "L1" && p.state === "pending").length; f.onLedgerBreak("L1", "x"); assert.ok(f.pos.filter((p) => p.mint === "L1").every((p) => p.state !== "open" && p.state !== "pending"));
});

test("flipski label: snapshots at 5/10/20 s, a row at 21 s with whether, when and how much flipski bought", async () => {
  const { f, adv } = mk(); create(f, "LB"); await tick0();
  adv(3000); f.onMsg({ txType: "buy", mint: "LB", traderPublicKey: FLIPSKI, tokenAmount: 1e7, solAmount: 0.2475, newTokenBalance: 1e7 });
  for (let i = 0; i < 20; i++) adv(1000);
  const v = f.view().labels; assert.equal(v.flip.n, 1); assert.equal(v.rest.n, 0); assert.ok(f.labels[0].s5 && f.labels[0].s10 && f.labels[0].s20); assert.ok(Math.abs(f.labels[0].flip.first_sol - 0.2475) < 0.001);
  create(f, "LC"); await tick0(); for (let i = 0; i < 22; i++) adv(1000); assert.equal(f.view().labels.rest.n, 1);
});

test("late books: a quiet coin (dev kept, no buyers, Twitter) is watched by curve readings and bought on a 1.3× rise; sold by readings too", async () => {
  let T = 1_000_000, vS = 32, vT = 1.0e9; const acc = () => { const b = Buffer.alloc(49); b.writeBigUInt64LE(BigInt(Math.round(vT * 1e6)), 8); b.writeBigUInt64LE(BigInt(Math.round(vS * 1e9)), 16); return { data: [b.toString("base64"), "base64"] }; };
  const ledger = { watch(x) { this.coins.set(x.mint, { ready: true, broken: false }); }, unwatch(m) { this.coins.delete(m); }, coins: new Map(), view: () => ({}) };
  const f = new Flip({ timers: false, now: () => T, ledger, rpcUrl: "r", checkMax: 0, fetchImpl: async (u) => (u === "r" ? { json: async () => ({ result: { value: [acc()] } }) } : { json: async () => ({ twitter: "https://x.com/c" }) }) }); f.apiKey = "k";
  f.onMsg({ txType: "create", mint: "Q1", signature: "C", traderPublicKey: "DEV", solAmount: 2, initialBuy: 6e7, vSolInBondingCurve: 32, vTokensInBondingCurve: 1.0e9, bondingCurveKey: "CV", symbol: "Q", uri: "https://ipfs.io/ipfs/abc" });
  await new Promise((r) => setImmediate(r)); f.onLedgerReady("Q1", {}); const step = async (n) => { for (let i = 0; i < n; i++) { T += 1000; f.runQueue(); f.tick(); await new Promise((r) => setImmediate(r)); } };
  await step(40); const c = f.coins.get("Q1"); assert.equal(c.watchBook, "QUIET-START"); assert.ok(!f.pos.some((p) => p.book === "QUIET-START"), "flat price: no buy");
  vS = 37; vT = 32 * 1.0e9 / 37; await step(20); const P = f.pos.filter((p) => p.book === "QUIET-START" && p.delay === 2 && p.pol === "P"); assert.equal(P.length, 1); assert.equal(P[0].state, "open"); assert.ok(P[0].sampled);
  vS = 31; vT = 32 * 1.0e9 / 31; await step(20); assert.equal(P[0].state, "closed"); assert.equal(P[0].exits[0].why, "floor 0.8×");
});
