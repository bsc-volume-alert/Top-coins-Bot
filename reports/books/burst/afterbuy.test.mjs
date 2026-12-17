import test from "node:test"; import assert from "node:assert/strict"; import { AfterBuy } from "./afterbuy.mjs";
test("after-buy: new-holder vs existing vs sells, written at 1/2/3/5 min, our own trades ignored", () => {
  const out = []; const A = new AfterBuy({ write: (o) => out.push(o), self: "ME" }); A.watch({ mint: "M", entry: 100, fillT: 1000 });
  A.trade({ mint: "M", t: 2000, buy: true, sol: 3, owner: "a", change: 1, price: 110 }); A.trade({ mint: "M", t: 3000, buy: true, sol: 2, owner: "b", change: 0 }); A.trade({ mint: "M", t: 4000, buy: false, sol: 1, owner: "c" }); A.trade({ mint: "M", t: 5000, buy: true, sol: 9, owner: "ME", change: 1 });
  A.tick(1000 + 61e3); assert.equal(out.length, 1); const r = out[0]; assert.deepEqual([r.atS, r.newSol, r.newN, r.topSol, r.sellSol, r.newShare, r.x], [60, 3, 1, 2, 1, 60, 1.1]); assert.equal(r.paperWeak[5], true);
  A.tick(1000 + 301e3); assert.equal(out.length, 4); A.tick(1000 + 400e3); assert.equal(A.S.size, 0);
});
