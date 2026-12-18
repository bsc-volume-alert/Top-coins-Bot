// EXIT BOOKS A/B/C — tests (18 Dec 2026). Run: node xbook.test.mjs
import { Burst, LIVE_EXIT } from "./engine.mjs"; import { Trader } from "./trader.mjs"; import { XBook, XBOOKS } from "./xbook.mjs"; import { Pool } from "./pool.mjs";
import { mkdtempSync, readFileSync } from "node:fs"; import { tmpdir } from "node:os";
let pass = 0, fail = 0; const ok = (c, name) => { if (c) pass++; else fail++; console.log(`${c ? "  ok " : "FAIL"} ${name}`); };
// engine with the live 2.1 exits; demand/new-buyer checks isolated off unless a test turns them on; the 2-minute wallet check passes
const mk = (xb, extra = {}) => { const sells = [], parts = []; const e = new Burst({ cfg: { ...LIVE_EXIT, demand: false, nb: false, smallCapSol: 0, ...extra }, onSell: (p, why) => sells.push(why) });
  e.onPart = (p) => parts.push(p.high / p.entry); e.pos = { mint: "M", sig: { book: "momentum" }, entry: 1, fillT: 0, sinceFill: 0, px: [], last: 1, opened: 0, xb, ck: { w: new Set(Array.from({ length: 12 }, (_, i) => "w" + i)), sol: 20 } };
  let slot = 10, k = 0; const at = (t, price, n = 5) => { for (let i = 0; i < n; i++) e.mark({ mint: "M", sol: 1, price, owner: "o" + k++, buy: true, t, slot: slot++, index: 0 }, t); };
  return { e, sells, parts, at }; };
console.log("\n1. BOOK A — one decision AS OF exactly 2 minutes after the fill");
{ const W = mk("A"); W.at(10e3, 1.05); W.at(119e3, 0.9); ok(W.sells.length === 0, "below 1.10x before 2 minutes → no sale (not a permanent floor)"); W.at(121e3, 1.2); ok(/Book A 2-min price check/.test(W.sells[0] || ""), "0.90x as of 120 s, then a 1.20x print at 121 s → still sells (the later print is never used)"); }
{ const W = mk("A"); W.e.pos.entry = 200; W.at(30e3, 200, 2); W.at(60e3, 200, 2); W.at(119e3, 200, 1); W.at(121e3, 240); ok(/Book A/.test(W.sells[0] || ""), "ChatGPT case: buy 200, 200 at 119/120 s, 240 at 121 s → sells (1.00x as of 2 minutes)"); }
{ const W = mk("A"); W.e.pos.entry = 200; W.at(30e3, 220); W.at(121e3, 220); ok(W.sells.length === 0, "ChatGPT case: buy 200, price exactly 220 → 1.10x passes (no rounding failure)"); }
{ const W = mk("A"); W.at(10e3, 1.2); W.at(121e3, 1.1); W.at(200e3, 1.0); ok(W.sells.length === 0, "1.20x as of 2 minutes → keep; a later dip below 1.10x does not sell (one-time check)"); }
{ const W = mk("A"); W.at(10e3, 0.9); W.e.tick(119e3); ok(W.sells.length === 0, "timer before 2 minutes → nothing"); W.e.tick(120e3); ok(/Book A/.test(W.sells[0] || ""), "no trade after 2 minutes: the engine timer still decides at 120 s (0.90x → sell)"); }
{ const W = mk("A"); W.at(10e3, 0.9, 2); W.e.tick(121e3); ok(W.sells.length === 0 && /no Book A decision/.test(W.e.pos.aWhy || ""), "only 2 prints since the buy by 2 minutes → no decision, recorded, normal 2.1 protection"); }
{ const W = mk("A"); W.at(10e3, 0.9); W.e.pos.hold = true; W.e.tick(121e3); ok(W.sells.length === 0, "HOLD by hand → no Book A sale"); }
{ const W = mk("A"); W.at(121e3, 2.0); ok(W.sells.length === 0, "2.00x at 2 minutes → keep holding"); }
{ const W = mk(null); W.at(10e3, 1.0); W.e.tick(121e3); ok(W.sells.length === 0, "no exit book (hand buy / 2.1) → no price check"); }
{ const W = mk("A"); W.e.pos.restored = true; W.e.pos.aDone = true; W.e.pos.checked = true; W.at(10e3, 1.0); W.e.tick(121e3); ok(W.sells.length === 0, "after a restart the 2-minute evidence is unknown → no Book A sale (2.1 protections stay)"); }
console.log("\n1b. CHECKPOINTS — price as of each deadline");
{ const W = mk(null); W.at(5e3, 1.0, 3); W.at(200e3, 2.0); const cp = W.e.pos.cp; ok([10, 30, 60, 90, 120, 180].every((k) => cp[k] === 1) && cp[300] == null, "a 2.0x print at 200 s never fills the 10 s…180 s checkpoints (they read 1.00x, the price as of each)"); }
console.log("\n2. BOOK B — 35% trail arms at 2x");
{ const W = mk("B"); W.at(30e3, 2.0); W.at(60e3, 1.31); ok(W.sells.length === 0, "peak 2x, at 1.31x → still held (trigger 1.30x)"); W.at(70e3, 1.29); ok(/fell 35% from its high/.test(W.sells[0] || ""), "peak 2x then 1.29x → trailing sale"); }
{ const W = mk(null); W.at(30e3, 2.0); W.at(70e3, 1.29); ok(W.sells.length === 0, "same path under 2.1 (trail from 3x) → still held"); }
{ const W = mk("B"); W.at(30e3, 1.9); W.at(70e3, 1.2); ok(W.sells.length === 0, "peak 1.9x then 1.2x → trail not armed, held"); }
{ const W = mk("B"); W.at(30e3, 10); W.at(60e3, 6.6); ok(W.sells.length === 0, "10x runner: 6.6x still held"); W.at(70e3, 6.4); ok(W.sells.length === 1, "10x runner: sold under 6.5x"); }
console.log("\n3. BOOK C — 25% once at the first 2x");
{ const W = mk("C"); W.at(30e3, 1.9); ok(W.parts.length === 0, "1.9x → no partial"); W.at(40e3, 2.0); ok(W.parts.length === 1 && W.e.pos.partReq, "first confirmed 2x → one partial request"); W.at(50e3, 3.5); W.at(60e3, 2.1); ok(W.parts.length === 1, "higher and lower again → never a second partial"); }
{ const W = mk("C"); W.e.pos.partReq = true; W.at(40e3, 2.5); ok(W.parts.length === 0, "restored position already partly handled → no new partial"); }
{ const W = mk("C"); W.at(30e3, 10); ok(W.parts.length === 1 && W.sells.length === 0, "10x runner: partial once, rest held"); W.at(60e3, 6.6); ok(W.sells.length === 0, "10x runner on C: 2.1 trail from 3x — 6.6x held"); W.at(70e3, 6.4); ok(W.sells.length === 1, "…sold under 6.5x"); }
{ const W = mk("C"); W.e.pos.hold = true; W.at(30e3, 2.5); ok(W.parts.length === 0, "HOLD by hand switches automatic partial off too"); }
{ const W = mk(null); W.at(30e3, 2.5); ok(W.parts.length === 0, "no exit book → no partial"); }
{ const W = mk("C", { checkWallets: 10 }); W.e.pos.ck = { w: new Set(["a", "b", "c"]), sol: 2 }; W.at(10e3, 1.5); W.at(121e3, 2.0); ok(W.sells.length === 1 && W.parts.length === 0, "first 2x on the SAME print as a full exit (2-minute check fails) → full exit only, no 25% request"); }
{ const W = mk("C"); W.e.pos.hold = true; W.at(30e3, 2.3); W.at(35e3, 0.8); W.e.pos.hold = false; W.at(40e3, 0.8); ok(W.parts.length === 0, "ChatGPT case: 2.3x during HOLD, down to 0.8x, HOLD released → no 25% sale (current price, not the old peak)"); }
{ const W = mk("C"); W.e.pos.hold = true; W.at(30e3, 2.3); W.e.pos.hold = false; W.at(40e3, 2.3, 2); ok(W.parts.length === 0, "right after HOLD is released → waits for 3 fresh prints"); W.at(41e3, 2.3, 1); ok(W.parts.length === 1, "…then acts on the current price"); W.at(50e3, 2.05); ok(W.parts.length === 1, "…later back above 2x on the current price → one 25% request"); }
console.log("\n4. COMMON — crash, spike, single bad print");
for (const xb of [null, "A", "B", "C"]) { const W = mk(xb); W.at(30e3, 1.2); W.at(40e3, 0.3); ok(/stop 65%/.test(W.sells[0] || ""), `book ${xb ?? "2.1"}: sudden crash to 0.3x → 65% stop sells`); }
{ const W = mk("B"); W.at(20e3, 2.0); W.at(25e3, 0.9); ok(/fell 35%/.test(W.sells[0] || ""), "B: 2x spike then collapse → trailing sale"); }
{ const W = mk("C"); W.at(20e3, 2.0); W.at(25e3, 0.3); ok(W.parts.length === 1 && W.sells.length === 1, "C: 2x spike (partial asked) then collapse → full stop still fires"); }
{ const W = mk("C"); W.at(20e3, 1.0); W.e.mark({ mint: "M", sol: 1, price: 50, owner: "bad", buy: true, t: 21e3, slot: 999, index: 0 }, 21e3); ok(W.parts.length === 0, "C: one bad 50x print (middle of 5) → no partial"); }
console.log("\n5. ALLOCATION — balanced, saved, restart-safe, given back");
{ const dir = mkdtempSync(tmpdir() + "/xb-"), f = dir + "/xbook.json"; let s = 1; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const X = new XBook(f, rnd), got = Array.from({ length: 30 }, () => X.next()); const n = Object.fromEntries(XBOOKS.map((b) => [b, got.filter((x) => x === b).length]));
  ok(n.A === 10 && n.B === 10 && n.C === 10, "30 buys → exactly 10 A, 10 B, 10 C"); ok([0, 3, 6, 9].every((i) => new Set(got.slice(i, i + 3)).size === 3), "every block of three has one of each");
  const X2 = new XBook(f, rnd); X2.next(); const mid = X2.s.block.slice(); const X3 = new XBook(f, rnd); ok(JSON.stringify(X3.s.block) === JSON.stringify(mid), "allocation state survives a restart (read back from disk)");
  const a = X3.next(); X3.giveBack(a); ok(new XBook(f).next() === a, "a buy that was never sent gives its book back to the next buy");
  ok(JSON.parse(readFileSync(f, "utf8")).n >= 1, "allocation saved to disk"); }
{ const X = new XBook("/nonexistent-dir/x.json"); let threw = false; try { X.next(); } catch { threw = true; } ok(threw, "if the allocation cannot be saved, next() refuses (the buy is not sent)"); }
console.log("\n6. TRADER — the 25% sale");
{ const rec = [], order = []; const p = { state: "open", mint: "M", xb: "C", got: 0, rawBought: "1000000000" }; const me = { p, cfg: { dec: 6, sellSlips: [15], sellWaitMs: 10 }, now: () => 5, wait: async () => {}, rec: (f, o) => rec.push(o), persist: () => { order.push("persist:" + p.partState); return true; }, refreshBal: async () => 1,
    tokens: async () => ({ ui: 1000, raw: "1000000000" }), build: async (a, m, amount, slip, o) => { order.push("build:" + o.expectRaw); return { sig: "S1", raw: "x" }; }, send: () => order.push("send"), confirm: async () => ({ lamports: 12e6, tokensAfter: 750, rawAfter: "750000000" }), engine: { pos: { mint: "M", exiting: false } } };
  me.sellPart = Trader.prototype.sellPart; await Trader.prototype.onPart.call(me, { mint: "M", entry: 1, last: 2 });
  ok(order[0] === "persist:requested" && order.includes("build:250000000") && order.indexOf("persist:requested") < order.indexOf("send"), "request saved BEFORE building/sending; sells exactly 25% of the raw coins");
  ok(p.partState === "done" && p.got === 12e6 && p.tokens === 750 && p.state === "open", "25% sold: proceeds counted, 75% still open");
  const before = order.length; await Trader.prototype.onPart.call(me, { mint: "M", entry: 1, high: 3 }); ok(order.length === before, "a second request is ignored (once only)"); }
{ const p = { state: "open", mint: "M", xb: "C", got: 0, rawBought: "1000000000" }; const me = { p, engine: { pos: { mint: "M", exiting: false } }, cfg: { dec: 6, sellSlips: [15, 25], sellWaitMs: 10 }, now: () => 5, wait: async () => {}, rec: () => {}, persist: () => true, refreshBal: async () => 1,
    tokens: async () => ({ ui: 1000, raw: "1000000000" }), build: async () => { throw new Error("refused: simulation"); }, send: () => {}, confirm: async () => null };
  me.sellPart = Trader.prototype.sellPart; await Trader.prototype.onPart.call(me, { mint: "M", entry: 1, high: 2 });
  ok(p.partState === "failed" && !p.partBusy && p.state === "open", "a failed 25% sale is recorded, never retried, and leaves the position free for a full sale"); }
{ const p = { state: "open", mint: "M", xb: "A" }; let called = false; const me = { p, persist: () => true, rec: () => {}, now: () => 1, sellPart: async () => { called = true; return { ok: true }; } }; await Trader.prototype.onPart.call(me, { mint: "M" }); ok(!called, "only Book C positions ever sell 25%"); }
{ const p = { state: "open", mint: "M", xb: "C", exitWhy: "stop" }; let called = false; const me = { p, persist: () => true, rec: () => {}, now: () => 1, sellPart: async () => { called = true; return { ok: true }; } }; await Trader.prototype.onPart.call(me, { mint: "M" }); ok(!called, "no 25% sale once a full exit has been decided (the full exit has priority)"); }
console.log("\n7. TRADER — 25% of THIS buy, unresolved sales, cancel, busy");
const meC = (over0 = {}) => { const { p: pOver, ...over } = over0, log = []; const p = { state: "open", mint: "M", xb: "C", got: 0, rawBought: "1000000000", sellHashes: {}, ...pOver }; const me = { p, cfg: { dec: 6, sellSlips: [15], sellWaitMs: 10 }, now: () => 5, wait: async () => {}, rec: (f, o) => log.push(o), persist: () => { log.push("persist"); return true; }, refreshBal: async () => 1, engine: { pos: { mint: "M", exiting: false }, exitFailed: () => log.push("exitFailed") },
    tokens: async () => ({ ui: 1200, raw: "1200000000" }), build: async (a, m, amount, slip, o) => { log.push("build:" + o.expectRaw); return { sig: "S1", raw: "x", blockhash: "H" }; }, send: () => log.push("send"), confirm: async () => ({ lamports: 12e6, tokensAfter: 950, rawAfter: "950000000" }), canLand: async () => true, ...over };
  me.sellPart = Trader.prototype.sellPart; me.resolvePart = Trader.prototype.resolvePart; return { me, p, log }; };
{ const { me, p, log } = meC(); await Trader.prototype.onPart.call(me, { mint: "M", entry: 1, last: 2 }); ok(log.includes("build:250000000") && p.partState === "done", "ChatGPT case: bought 1,000 but 1,200 held → sells exactly 250 (25% of THIS buy)"); }
{ const { me, p, log } = meC({ p: { rawBought: null } }); await Trader.prototype.onPart.call(me, { mint: "M", entry: 1, last: 2 }); ok(!log.some((x) => String(x).startsWith("build")) && p.partState === "failed", "amount this buy received unknown → no 25% sale (never sized from the wallet balance)"); }
{ const { me, p, log } = meC({ confirm: async () => null, tokens: async () => ({ ui: 1000, raw: "1000000000" }) }); await Trader.prototype.onPart.call(me, { mint: "M", entry: 1, last: 2 });
  ok(p.partState === "unresolved" && p.partUnresolved === "S1", "a 25% sale with no answer in time stays UNRESOLVED (a timeout is not a failure)");
  const saved = JSON.stringify(p, (k, v) => (k === "partBusy" ? undefined : v)); ok(/partUnresolved/.test(saved), "the unresolved sale is part of the saved position (survives a restart)");
  log.length = 0; await Trader.prototype.onSell.call(me, { mint: "M" }, "stop 65% below our buy"); ok(log.includes("exitFailed") && !log.some((x) => String(x).startsWith("build")), "ChatGPT case: full sale while the 25% is unresolved → NOT built (asked again shortly)");
  me.confirm = async () => ({ lamports: 12e6, tokensAfter: 750, rawAfter: "750000000" }); ok((await Trader.prototype.resolvePart.call(me, p)) === "landed" && !p.partUnresolved && p.raw === "750000000" && p.got === 12e6, "the late 25% landing is found: counted, coins left = 750, full sale can now sell the rest"); }
{ const { me, p } = meC({ confirm: async () => null, canLand: async () => false, p: { partUnresolved: "S9", sellHashes: { S9: "H9" } } }); ok((await Trader.prototype.resolvePart.call(me, p)) === "failed" && !p.partUnresolved, "unresolved 25% whose blockhash expired with no receipt → cannot land → cleared"); }
{ const { me, p } = meC({ confirm: async () => ({ err: "6003" }), p: { partUnresolved: "S8" } }); ok((await Trader.prototype.resolvePart.call(me, p)) === "failed" && !p.partUnresolved, "unresolved 25% that failed on-chain → cleared"); }
{ const { me, p, log } = meC(); me.engine.pos.exiting = true; await Trader.prototype.onPart.call(me, { mint: "M", entry: 1, last: 2, exiting: false }); ok(!log.includes("send") && p.partState === "cancelled", "a full exit decided before the 25% is sent → the 25% sale is cancelled, nothing sent"); }
ok(Pool.prototype.busy.call({ isolated: () => null, traders: [{ p: { state: "open", partUnresolved: "S" } }] }) === true && Pool.prototype.busy.call({ isolated: () => null, traders: [{ p: { state: "open", partBusy: true } }] }) === true, "a 25% sale in flight or unresolved holds new buys (pool busy)");
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
