// node --test reports/books/burst/aftermath.test.mjs — per-buy price measurement (owner 15 Dec 14:49; ChatGPT's review P0/P1 items)
import test from "node:test"; import assert from "node:assert/strict"; import { mkdtempSync, readFileSync, existsSync } from "node:fs"; import { tmpdir } from "node:os";
import { Aftermath } from "./aftermath.mjs";

const mk = (extra = {}) => { const out = []; let clock = 1_000_000; const A = new Aftermath({ rec: (f, o) => out.push({ f, o }), now: () => clock, usd: () => 55, ...extra }); return { A, out, at: (t) => (clock = t) }; };
let n = 0; const tr = (mint, t, price, { buy = n % 2 === 0, owner = "W" + (n % 4), slot = 1000 + n, sol = 0.2, sig = "S" + n } = {}) => { n++; return { mint, t, price, buy, owner, slot, sol, sig, idx: 0 }; };
// three trades a second apart from different wallets incl. a sale → a confirmed price
const burst = (A, mint, t, p) => { A.print(tr(mint, t, p, { buy: true })); A.print(tr(mint, t + 400, p, { buy: false })); A.print(tr(mint, t + 800, p, { buy: true })); };

test("two buys of the same coin get two separate records — the second never overwrites the first", () => { const { A } = mk();
  A.open({ id: "B1", mint: "M", fillT: 0, entry: 100 }); burst(A, "M", 1000, 120); A.sold({ mint: "M", t: 2000, exitRef: 110 });
  burst(A, "M", 3000, 150); A.open({ id: "B2", mint: "M", fillT: 4000, entry: 150 }); burst(A, "M", 5000, 160); A.sold({ mint: "M", t: 6000, exitRef: 140 }); burst(A, "M", 7000, 130);
  const r1 = A.R.get("B1"), r2 = A.R.get("B2"); assert.ok(r1 && r2 && r1 !== r2); assert.equal(r1.after.confHigh, 160); assert.equal(r2.after.confHigh, 130); assert.equal(r2.hold.confHigh, 160); });

test("the high WHILE HELD never counts as the high AFTER the sale (ChatGPT's $100K / $70K example)", () => { const { A } = mk();
  A.open({ id: "B", mint: "M", fillT: 0, entry: 20 }); burst(A, "M", 1000, 20); burst(A, "M", 5000, 100); burst(A, "M", 9000, 65); A.sold({ mint: "M", t: 10_000, exitRef: 65 }); burst(A, "M", 12_000, 70); burst(A, "M", 20_000, 60);
  const r = A.R.get("B"); assert.equal(r.hold.confHigh, 100); assert.equal(r.after.confHigh, 70); });

test("one absurd trade (Poppy's 41,758,016,600,000) never becomes the confirmed price — it stays in the raw high only", () => { const { A } = mk();
  A.open({ id: "B", mint: "M", fillT: 0, entry: 3000 }); A.sold({ mint: "M", t: 100, exitRef: 3600 }); burst(A, "M", 1000, 3600);
  A.print(tr("M", 2000, 41_758_016_600_000)); A.print(tr("M", 2400, 3700)); A.print(tr("M", 2800, 3650)); burst(A, "M", 4000, 3800);
  const a = A.R.get("B").after; assert.equal(a.rawHigh, 41_758_016_600_000); assert.ok(a.confHigh <= 3800, "confirmed high " + a.confHigh); });

test("confirmation needs 2 wallets, 2 slots, within 5 s and at least one sale", () => { const one = mk().A; one.open({ id: "B", mint: "M", fillT: 0, entry: 1 }); one.sold({ mint: "M", t: 1, exitRef: 1 });
  for (let i = 0; i < 3; i++) one.print(tr("M", 1000 + i * 100, 9, { owner: "SAME", buy: i !== 1 })); assert.equal(one.R.get("B").after.confHigh, null, "one wallet");
  const slow = mk().A; slow.open({ id: "B", mint: "M", fillT: 0, entry: 1 }); slow.sold({ mint: "M", t: 1, exitRef: 1 }); for (let i = 0; i < 3; i++) slow.print(tr("M", 1000 + i * 4000, 9, { buy: i !== 1 })); assert.equal(slow.R.get("B").after.confHigh, null, "spread over 8 s");
  const buys = mk().A; buys.open({ id: "B", mint: "M", fillT: 0, entry: 1 }); buys.sold({ mint: "M", t: 1, exitRef: 1 }); for (let i = 0; i < 3; i++) buys.print(tr("M", 1000 + i * 100, 9, { buy: true })); assert.equal(buys.R.get("B").after.confHigh, null, "no sale among them");
  const slot = mk().A; slot.open({ id: "B", mint: "M", fillT: 0, entry: 1 }); slot.sold({ mint: "M", t: 1, exitRef: 1 }); for (let i = 0; i < 3; i++) slot.print(tr("M", 1000 + i * 100, 9, { slot: 5, buy: i !== 1 })); assert.equal(slot.R.get("B").after.confHigh, null, "one slot"); });

test("checkpoints take the last confirmed price AT OR BEFORE the checkpoint, not the first trade after it", () => { const { A } = mk();
  A.open({ id: "B", mint: "M", fillT: 0, entry: 10 }); A.sold({ mint: "M", t: 10_000, exitRef: 10 }); burst(A, "M", 12_000, 11); burst(A, "M", 15_000, 12);
  burst(A, "M", 400_000, 50); /* first trade after the 5-minute mark is much later and much higher */
  const c = A.R.get("B").after.checks; assert.equal(c["10s"].p, 12); assert.equal(c["5m"].p, 12); assert.ok(c["5m"].age > 200, "age of that price is shown"); });

test("drawdown and the deepest dip before the high (a trailing stop needs the whole path)", () => { const { A } = mk();
  A.open({ id: "B", mint: "M", fillT: 0, entry: 20 }); A.sold({ mint: "M", t: 1000, exitRef: 26 }); burst(A, "M", 2000, 40); burst(A, "M", 6000, 8); burst(A, "M", 12_000, 200);
  const a = A.R.get("B").after; assert.equal(a.confHigh, 200); assert.equal(a.lowBeforeHigh, 8); assert.ok(Math.abs(a.maxDD - 0.8) < 1e-9, "40 → 8 = 80% running drawdown"); });

test("trades already seen after the sale decision (before the bot recorded it) move to the after-sale figures", () => { const { A } = mk();
  A.open({ id: "B", mint: "M", fillT: 0, entry: 10 }); burst(A, "M", 1000, 30); burst(A, "M", 5000, 18); A.sold({ mint: "M", t: 4000, exitRef: 20 });
  const r = A.R.get("B"); assert.equal(r.after.confHigh, 18); assert.equal(r.hold.confHigh, 30); });

test("restart keeps every record and counts the bot's own downtime as a hole", () => { const dir = mkdtempSync(tmpdir() + "/am-"), file = dir + "/am.json"; let clock = 1000;
  const A = new Aftermath({ file, now: () => clock }); A.open({ id: "B", mint: "M", fillT: 0, entry: 10 }); A.sold({ mint: "M", t: 500, exitRef: 10 }); burst(A, "M", 800, 12); A.save();
  clock = 1000 + 120_000; const B = new Aftermath({ file, now: () => clock }); const r = B.R.get("B"); assert.ok(r && r.after.confHigh === 12 && r.exitT === 500); assert.equal(r.gapsMs, 120_000); });

test("a feed gap inside the window marks the figure incomplete; a clean 6 h window is verified and saved", () => { const { A, out } = mk();
  A.open({ id: "G", mint: "M", fillT: 0, entry: 10 }); A.sold({ mint: "M", t: 1000, exitRef: 10 }); burst(A, "M", 2000, 12); A.tick(3000, false); A.tick(100_000, true); A.tick(1000 + 6 * 3600e3, true);
  A.open({ id: "V", mint: "N", fillT: 0, entry: 10 }); A.sold({ mint: "N", t: 1000, exitRef: 10 }); burst(A, "N", 2000, 12); A.tick(1000 + 6 * 3600e3, true);
  const g = out.find((x) => x.o.id === "G").o, v = out.find((x) => x.o.id === "V").o; assert.equal(g.quality, "incomplete"); assert.equal(v.quality, "verified"); assert.equal(v.usdAtSale, 55); assert.ok(!("pts" in v)); assert.equal(A.R.size, 0); });

test("opening the same buy twice (restart, repeat call) never resets it", () => { const { A } = mk(); A.open({ id: "B", mint: "M", fillT: 0, entry: 10 }); burst(A, "M", 1000, 30); A.open({ id: "B", mint: "M", fillT: 0, entry: 10 }); assert.equal(A.R.get("B").hold.confHigh, 30); });
