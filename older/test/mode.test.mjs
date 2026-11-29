// SAFE / DEGEN (spec MODES, owner 29 Nov 2026 07:27 UK): SAFE stops the later / follow-up books' new buys and lets HIT50-NOW buy NORMAL coins only;
// DEGEN is the run as before. Paused books stay paused in both.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkEngine, swap, T0 } from "./helpers.mjs";
import * as S from "../src/spec.mjs";
const M = "MintAAApump", tick = () => new Promise((r) => setImmediate(r));
const info = (sells, top10) => ({ ath_price: 0.0001, total_supply: "1000000000", total_fee: "20", link: { twitter_username: "x" }, price: { sells_1h: sells }, stat: { top_10_holder_rate: String(top10) } });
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
  for (const [s, t] of [[6000, 0.2], [3000, 0.2], [1200, 0.4]]) { const e = mk(info(s, t), "safe"); let seen = null; const after = e._after.bind(e); e._after = (en, ...r) => { seen = en; return after(en, ...r); };
    const a = await run(e); assert.equal(a.filter((x) => x.status === "filled").length, 0, `${s} sells, top 10 ${t}: not bought`); assert.equal(e.stats.safeSkipped, 1);
    assert.ok(seen && seen.status === "cancelled" && seen.flags.some((f) => /SAFE mode: HIT50-NOW buys NORMAL coins only/.test(f)), "the reason is written on the cancelled buy"); }
});
test("DEGEN: the same DANGER coin is bought as before", async () => {
  const e = mk(info(6000, 0.4), "degen"), a = await run(e); assert.equal(a.length, 1); assert.equal(a[0].status, "filled", a[0].flags.join("; "));
});
