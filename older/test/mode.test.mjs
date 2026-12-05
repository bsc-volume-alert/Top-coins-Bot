// SAFE / DEGEN (spec MODES, owner 29 Nov 2026 07:27 UK): SAFE stops the later / follow-up books' new buys and lets HIT50-NOW buy NORMAL coins only;
// DEGEN is the run as before. Paused books stay paused in both.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkEngine, swap, T0 } from "./helpers.mjs";
import * as S from "../src/spec.mjs";
const M = "MintAAApump", tick = () => new Promise((r) => setImmediate(r));
const info = (sells, top10, phish, bund = 0.2) => ({ ath_price: 0.0001, total_supply: "1000000000", total_fee: "20", link: { twitter_username: "x" }, price: { sells_1h: sells }, stat: { top_10_holder_rate: String(top10), ...(bund != null ? { top_bundler_trader_percentage: String(bund) } : {}), ...(phish != null ? { top_entrapment_trader_percentage: String(phish) } : {}) } });
const mk = (reading, mode) => { const e = mkEngine(); e.feedUp(T0 - 60); e.rebuy = false; e.setBooks(S.HIT_BOOKS); e.pause(["FARM-90K"]); if (mode) e.setMode(mode);
  e.gates = S.GATES_11; e.gateMode = "label"; let now = T0; e.clock = () => now; e.at = async (t) => { now = t; await tick(); }; e.readGate = () => Promise.resolve(reading);
  e.coin(M, { pool: "PoolA" }); e.historyFrom(M, T0); e.migrated(M, T0); return e; };
const run = async (e) => { swap(e, T0 + 2, 30_000); swap(e, T0 + 10, 42_000); swap(e, T0 + 20, 61_000, { sol: 50 }); await e.at(T0 + 20.3); swap(e, T0 + 22, 61_000); swap(e, T0 + 23, 61_000);
  return [...e.entries.values()].filter((x) => x.families.includes("HIT50-NOW") || (x.flags || []).some((f) => /SAFE mode/.test(f))); };

test("SAFE adds the later books to the no-new-buy list; DEGEN gives back exactly the run's list; paused books stay paused", () => {
  const e = mkEngine(); e.setBooks(S.HIT_BOOKS); e.pause(["FARM-90K"]); const base = new Set(e.inactive);
  assert.equal(e.setMode("safe").ok, true); for (const f of S.MODES.safe_off) assert.ok(e.inactive.has(f), f); assert.ok(!e.inactive.has("HIT50-NOW")); assert.ok(e.inactive.has("FARM-90K"));
  assert.equal(e.setMode("degen").ok, true); assert.deepEqual([...e.inactive].sort(), [...base].sort()); assert.ok(e.inactive.has("FARM-90K"));
  assert.equal(e.setMode("yolo").ok, false);
});
test("SAFE: HIT50-NOW buys a NORMAL coin (sells < 2,500 and top 10 < 35%)", async () => {
  const e = mk(info(1200, 0.22), "safe"), a = await run(e); assert.equal(a.length, 1); assert.equal(a[0].status, "filled", a[0].flags.join("; "));
});
test("SAFE: HIT50-NOW skips a DANGER / RISKY coin, with the reason written on the buy", async () => {
  for (const [s, t] of [[6000, 0.2], [3000, 0.2], [1200, 0.4], [1200, 0.10]]) { const e = mk(info(s, t), "safe"); let seen = null; const after = e._after.bind(e); e._after = (en, ...r) => { seen = en; return after(en, ...r); };
    const a = await run(e); assert.equal(a.filter((x) => x.status === "filled").length, 0, `${s} sells, top 10 ${t}: not bought`); assert.equal(e.stats.safeSkipped, 1);
    assert.ok(seen && seen.status === "cancelled" && seen.flags.some((f) => /SLEEP screen: HIT50-NOW not bought/.test(f)), "the reason is written on the cancelled buy"); }
});
test("SURF (the HIT screen, 29 Nov 23:36 UK): HIT50-NOW skips DANGER, top 10 under 14%, and top 10 35%+ with phishing 9%+", async () => {
  for (const [s, t, p] of [[6000, 0.2, 0.01], [1200, 0.10, 0.01], [1200, 0.4, 0.12], [1200, 0.4, null]]) { const a = await run(mk(info(s, t, p), "surf")); assert.equal(a.filter((x) => x.status === "filled").length, 0, `${s} sells, top 10 ${t}, phishing ${p}: not bought`); }
});
test("SURF: HIT50-NOW buys a NORMAL coin with top 10 from 14% to under 35%; a concentrated one is skipped even with phishing under 9% (exception removed 1 Dec 00:33 UK)", async () => {
  for (const [s, t, p] of [[1200, 0.22, null]]) { const a = await run(mk(info(s, t, p), "surf")); assert.equal(a.filter((x) => x.status === "filled").length, 1, `${s} sells, top 10 ${t}, phishing ${p}: bought`); }
  for (const m of ["surf", "trench"]) { const a = await run(mk(info(1200, 0.45, 0.02), m)); assert.equal(a.filter((x) => x.status === "filled").length, 0, `${m}: top 10 45% with phishing 2%: not bought`); }
});
test("BUNDLERS 10% to under 35% (owner 2 Dec 19:21 UK; 35% since 5 Dec 01:34 UK): HIT50-NOW buys 10%, 29% and 34%; skips 5%, 35%, 45% and no reading — in every mode, the reason written", async () => {
  for (const m of ["sleep", "surf", "trench"]) {
    for (const u of [0.10, 0.29, 0.34]) { const a = await run(mk(info(1200, 0.22, null, u), m)); assert.equal(a.filter((x) => x.status === "filled").length, 1, `${m}: bundlers ${u}: bought`); }
    for (const u of [0.05, 0.35, 0.45, null]) { const e = mk(info(1200, 0.22, null, u), m); let seen = null; const after = e._after.bind(e); e._after = (en, ...r) => { seen = en; return after(en, ...r); };
      const a = await run(e); assert.equal(a.filter((x) => x.status === "filled").length, 0, `${m}: bundlers ${u}: not bought`);
      assert.ok(seen && seen.flags.some((f) => /HIT50-NOW not bought — (bundlers|no bundlers)/.test(f)), `${m}: bundlers ${u}: the reason is written`); } }
});
test("SLEEP: a concentrated coin with low phishing is still skipped (SLEEP is NORMAL + 14% only)", async () => {
  const a = await run(mk(info(1200, 0.45, 0.02), "sleep")); assert.equal(a.filter((x) => x.status === "filled").length, 0);
});

// TRENCH (owner 29 Nov 2026 16:12–16:15 UK): the wallet row (policy "mode") does not sell on the 20% stop nor half at 2× while he is trenching —
// only the rug guard (60% under its high); leaving TRENCH, the 20% stop and half at 2× take over from that moment.
import { BOOK_MODE } from "../src/book.mjs";
import { path, H } from "./helpers.mjs";
const pool = (mode) => { BOOK_MODE.row = true; const M = "MintAAApump", e = mkEngine(); e.feedUp(T0); e.coin(M, { pool: "PoolA", createTs: T0 - 2 * H }); e.setBooks(S.booksOf("older-11")); e.setMode(mode);
  path(e, T0, T0 + 600, () => 100_000, 60, { sol: 10 }); for (let k = 0; k < 4; k++) swap(e, T0 + 600 + k * 30, 100_000, { sol: 300 }); swap(e, T0 + 760, 100_000); swap(e, T0 + 762, 100_000);
  const en = [...e.entries.values()].find((x) => x.families.includes("VOL100K")); BOOK_MODE.row = false; return { e, en, row: () => en.versions.find((v) => v.policy === "mode"), t20: () => en.versions.find((v) => v.policy === "trail" && v.stop === 0.2) }; };
test("TRENCH (owner 2 Dec 14:01 UK): the wallet row sells NOTHING automatically — it holds through a 30% fall and through a 67% fall; no rug guard", () => {
  const { e, en, row, t20 } = pool("trench"); assert.ok(en && en.status === "filled"); assert.ok(row(), "a new buy carries the wallet row");
  let t = T0 + 800; for (const mc of [150_000, 180_000, 125_000, 125_000]) { swap(e, t, mc); t += 5; }
  assert.equal(t20().status === "open", false, "the 20% research row has sold"); assert.equal(row().status, "open", "the wallet row holds in TRENCH");
  for (const mc of [60_000, 60_000, 60_000]) { swap(e, t, mc); t += 5; } assert.equal(row().status, "open", "a fall of more than 60% from the high: still held — no rug guard");
  for (const mc of [250_000, 250_000, 250_000]) { swap(e, t, mc); t += 5; } assert.ok(row().status === "open" && !row().half, "2.5x in TRENCH: no half sold");
});
test("leaving TRENCH: the 20% stop takes over from that moment (its high starts again), and SURF sells on it", () => {
  const { e, en, row } = pool("trench"); let t = T0 + 800; for (const mc of [150_000, 180_000, 125_000, 125_000]) { swap(e, t, mc); t += 5; } assert.equal(row().status, "open");
  e.setMode("sleep", t); assert.equal(row().peak, null, "the high starts again"); /* SURF now trails 50% (1 Dec 16:02 UK): the 20% check runs in SLEEP */ swap(e, t, 125_000); t += 5; swap(e, t, 120_000); t += 5; assert.equal(row().status, "open", "4% under the new high: held");
  for (const mc of [95_000, 95_000, 95_000]) { swap(e, t, mc); t += 5; } assert.notEqual(row().status, "open", "24% under the new high: the 20% stop sells");
});
test("SURF and SLEEP: the wallet row is half at 2× + 20% — it sells half at 2×", () => {
  const { e, row } = pool("surf"); let t = T0 + 800; for (const mc of [150_000, 210_000, 230_000, 230_000, 230_000]) { swap(e, t, mc); t += 5; } assert.ok(row().half || row().status === "scaling", "half sold (or being sold) at 2×");
});
test("SURF 60% (owner 2 Dec 14:01 UK; was 50%): in SURF every wallet buy trails 60%; SLEEP stays 20%", async () => {
  const { modeStop } = await import("../src/book.mjs"); const v = { stop: 0.2 };
  for (const f of [["HIT50-NOW"], ["HIT100-NOW"], ["NEW-5M"], ["NEW-5M", "HIT50-NOW"], ["BACK50"]]) assert.equal(modeStop({ families: f }, v, "surf"), 0.6, f.join("+"));
  assert.equal(modeStop({ families: ["HIT50-NOW"] }, v, "sleep"), 0.2); assert.equal(modeStop({ families: ["NEW-5M"] }, v, "sleep"), 0.2);
  assert.equal(modeStop({ families: ["HIT50-NOW"] }, v, "trench"), S.TRENCH_GUARD);
});

test("TRENCH ONLY (owner 30 Nov 2026 12:49 and 13:19 UK): FARM-21K, FAST-3M and FAST-5M buy only while the mode is TRENCH; FAST-1M stays paused and is off the page", () => {
  const e = mkEngine(); e.feedUp(T0); e.setBooks([...S.booksOf("older-11"), "FARM-21K"]); e.pause(S.PAUSED.books);
  for (const m of ["sleep", "surf", "trench"]) { e.setMode(m); for (const f of S.TRENCH_ONLY) assert.equal(e.inactive.has(f), m !== "trench", m + " " + f); assert.ok(e.inactive.has("FAST-1M"), m + " FAST-1M paused"); }
  assert.ok(S.REMOVED.cards.includes("FAST-1M") && !S.REMOVED.cards.includes("FAST-3M") && !S.REMOVED.cards.includes("FAST-5M"));
});
test("owner 2 Dec 14:30 UK: every remaining book buys in every mode (HIT100-NOW, FAST-3M, FAST-5M in SLEEP too); one HIT screen in every mode; a FARM-21K-only buy is paper only", async () => {
  const e = mkEngine(); e.setBooks(S.booksOf("older-11"));
  const on = (m) => { e.setMode(m); return ["FAST-3M", "FAST-5M", "HIT50-NOW", "HIT100-NOW", "NEW-5M", "BACK50"].filter((f) => e.books.includes(f) && !e.inactive.has(f)).sort().join(","); };
  assert.equal(on("sleep"), on("trench")); assert.equal(on("surf"), on("trench")); for (const f of ["HIT100-NOW", "FAST-3M", "FAST-5M"]) { e.setMode("sleep"); if (e.books.includes(f)) assert.ok(!e.inactive.has(f), "SLEEP buys " + f); }
  assert.deepEqual(S.HITSCREEN.sleep_books, S.HITSCREEN.trade_books);
  const { newEntry } = await import("../src/book.mjs"); const a = newEntry({ mint: "M1", families: ["FARM-21K"], t: 1, mc: 1, px: 1 }), b = newEntry({ mint: "M2", families: ["FARM-21K", "NEW-5M"], t: 1, mc: 1, px: 1 });
  assert.ok(a.research, "FARM-21K alone: research (paper only)"); assert.ok(!b.research, "shared with a wallet book: that book's wallet buy");
});
