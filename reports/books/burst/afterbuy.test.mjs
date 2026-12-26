import test from "node:test"; import assert from "node:assert/strict"; import { AfterBuy } from "./afterbuy.mjs";
test("after-buy: split, deadlines exact, our own trades ignored, each buy recorded once", () => {
  const out = []; const A = new AfterBuy({ write: (o) => out.push(o), self: "ME", age: (w) => (w === "a" ? 1000 - 10 * 864e5 : undefined) }); const P = { mint: "M", entry: 100, fillT: 1000 }; A.watch(P);
  A.trade({ mint: "M", t: 2000, buy: true, sol: 3, owner: "a", change: 1, price: 110 }); A.trade({ mint: "M", t: 3000, buy: true, sol: 2, owner: "b", change: 0 }); A.trade({ mint: "M", t: 4000, buy: false, sol: 1, owner: "c" }); A.trade({ mint: "M", t: 5000, buy: true, sol: 9, owner: "ME", change: 1 });
  A.trade({ mint: "M", t: 1000 + 61e3, buy: true, sol: 50, owner: "late", change: 1 }); /* arrives after the 60 s deadline → not in the 60 s row */
  assert.equal(out.length, 1); const r = out[0]; assert.deepEqual([r.atS, r.newSol, r.newN, r.topSol, r.sellSol, r.newShare, r.x, r.est7[0]], [60, 3, 1, 2, 1, 60, 1.1, 1]);
  A.tick(1000 + 301e3); assert.equal(out.length, 4); assert.equal(out[1].newSol, 53); assert.equal(A.S.size, 0);
  A.watch(P); A.tick(1000 + 999e3); assert.equal(out.length, 4, "the same buy is never recorded twice");
});
