import test from "node:test"; import assert from "node:assert/strict"; import { HourTop } from "./hourtop.mjs";
test("hour top: rise from the low to a later high, written when the hour ends; dust ignored", () => {
  const out = []; const H = new HourTop({ write: (o) => out.push(o), minVol: 1, minHigh: 1 });
  let t = 3600e3; for (const p of [100, 90, 80, 80, 80, 80, 80, 200, 300, 300, 300, 300]) H.add({ mint: "A", price: p, sol: 1, buy: true, owner: "w" + t }, (t += 1000));
  H.add({ mint: "B", price: 10, sol: 0.01, buy: true, owner: "x" }, t); H.add({ mint: "A", price: 300, sol: 1, buy: true, owner: "z" }, 7200e3 + 5);
  assert.equal(out.length, 1); assert.equal(out[0].top[0].mint, "A"); assert.ok(out[0].top[0].rise >= 3.5, String(out[0].top[0].rise)); assert.equal(out[0].top.length, 1); assert.ok(out[0].top[0].riseBuyers.length >= 1 && out[0].top[0].o === undefined);
});
