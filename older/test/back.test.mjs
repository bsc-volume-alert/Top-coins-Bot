// BACK50 / BACK100 (spec BACK, owner 29 Nov 2026 17:29 UK): a coin a NEW book bought and that position is sold is bought back the moment it reaches $50K / $100K.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkEngine, swap, T0 } from "./helpers.mjs";
import { newVersion } from "../src/book.mjs";
import { booksApi } from "../src/page.mjs";
import * as S from "../src/spec.mjs";
const M = "MintAAApump";
const earlier = (closed, hand = false) => ({ id: 900001, mint: M, status: "filled", families: ["NEW-10M"], signalMc: 16_665, fill: { t: T0 - 600, tok: 1 }, flags: [], runner: {},
  versions: [Object.assign(newVersion(0.2, "scale", false), { status: closed ? "closed" : "open" })], manual: hand ? { closed: { t: T0 - 300 } } : undefined });
const mk = (prev) => { const e = mkEngine(); e.feedUp(T0 - 60); e.rebuy = false; e.setBooks([...S.HIT_BOOKS, ...S.BACK_BOOKS]); if (prev) e.entries.set(prev.id, prev); e.coin(M, { pool: "PoolA" }); e.historyFrom(M, T0); e.migrated(M, T0); return e; };
const run = (e) => { swap(e, T0 + 2, 30_000); swap(e, T0 + 10, 42_000); swap(e, T0 + 20, 61_000, { sol: 50 }); swap(e, T0 + 30, 95_000); swap(e, T0 + 40, 130_000); swap(e, T0 + 41, 130_000); swap(e, T0 + 42, 130_000);
  return [...e.entries.values()].filter((x) => x.id !== 900001); };
const of = (L, f) => L.filter((x) => x.families.includes(f));
test("bought back at $50K and $100K when a NEW book's earlier buy has been sold by the 20% stop — with where it came from on the buy", () => {
  const L = run(mk(earlier(true))); const a = of(L, "BACK50"), b = of(L, "BACK100"); assert.equal(a.length, 1); assert.equal(b.length, 0, "BACK100 never adds while BACK50 still holds the coin (29 Nov 23:36 UK)");
  const d = a[0].cands.find((c) => c.family === "BACK50").detail; assert.equal(d.back.id, 900001); assert.equal(d.back.family, "NEW-10M"); assert.equal(d.back.how, "the 20% stop sold it"); assert.equal(d.line_usd, 50_000);
  assert.ok(of(L, "HIT50-NOW").length >= 1, "HIT50-NOW still buys as before");
});
test("…or sold by hand", () => { const L = run(mk(earlier(false, true))); assert.equal(of(L, "BACK50").length, 1); assert.equal(of(L, "BACK50")[0].cands.find((c) => c.family === "BACK50").detail.back.how, "you sold it"); });
test("not bought back while the earlier buy is still held, nor a coin no NEW book bought", () => {
  assert.equal(of(run(mk(earlier(false))), "BACK50").length, 0, "still held: nothing is bought back"); assert.equal(of(run(mk(null)), "BACK50").length, 0, "never a NEW-book coin");
});
test("the page: a BACK buy is a position of the wallet of its own (the earlier buy is sold)", () => {
  const e = mk(earlier(true)); const L = run(e); const j = booksApi([earlier(true), ...L], { stop: 0.2, policy: "scale", now: T0 + 60 });
  const r = (j.books["BACK50"] || [])[0]; assert.ok(r, "the BACK50 card has the buy"); assert.equal(r.w, 1);
});
test("BACK100 buys at $100K when no BACK50 holds the coin; nothing is bought back while the wallet's first buy still holds it", () => {
  const e = mkEngine(); e.feedUp(T0 - 60); e.rebuy = false; e.setBooks([...S.HIT_BOOKS, "BACK100"]); const p = earlier(true); e.entries.set(p.id, p); e.coin(M, { pool: "PoolA" }); e.historyFrom(M, T0); e.migrated(M, T0);
  assert.equal(of(run(e), "BACK100").length, 1);
  const e2 = mk(earlier(true)); const w = { id: 899999, mint: M, status: "filled", families: ["FARM-90K"], signalMc: 12_000, fill: { t: T0 - 900, tok: 1 }, flags: [], runner: {}, versions: [Object.assign(newVersion(0.2, "scale", false), { status: "open" })] };
  e2.entries.set(w.id, w); assert.equal(of(run(e2), "BACK50").length, 0, "the wallet's first buy (FARM-90K) still holds it"); assert.ok(e2.stats.back.blocked_held >= 1);
});
