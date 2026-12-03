// COMEBACK (owner 3 Dec 2026 00:58 UK; spec COMEBACK): a sold NEW-book buy that fell to 0.6× or lower and comes back to 1.0× → one paper buy (research)
import { test } from "node:test";
import assert from "node:assert/strict";
import { NewCoins } from "../src/newcoin.mjs";
import * as S from "../src/spec.mjs";
const mk = () => { const opened = []; const engine = { inactive: new Set(), entries: new Map(), coins: new Map([["M", { created: 0, info: { decimals: 6 } }]]), dirty: new Set(), openDirect: (o) => { opened.push(o); return { id: 99, ...o }; } };
  const ctx = { engine, fk: () => ({}), watch: () => {}, store: null, stats: {} }; return { ctx, engine, opened, cb: (e, x, t) => NewCoins.prototype.comeback.call(ctx, e, x, t, null) }; };
const sold = (o = {}) => ({ id: 1, mint: "M", pop: S.NEW_POP, status: "filled", families: ["NEW-5M"], signalMc: 17686, fill: { t: 100 }, runner: {}, versions: [{ policy: "mode", status: "closed", exit: { t: 140 } }], ...o });
test("COMEBACK: sold, fell to 0.6× or lower, back to 1.0× within 6 h → one paper buy; not before the fall, not twice, not after 6 h, never for a research buy", () => {
  const { engine, opened, cb } = mk(); const e = sold(); engine.entries.set(1, e);
  assert.equal(cb(e, 1.05, 200), false, "back above cost without having fallen: no"); assert.equal(cb(e, 0.75, 300), false); assert.equal(cb(e, 0.42, 400), false, "fell");
  assert.equal(cb(e, 0.98, 500), false, "not yet back"); assert.equal(cb(e, 1.13, 3800), true, "came back: bought"); assert.equal(opened[0].family, "COMEBACK"); assert.equal(Math.round(opened[0].mc), Math.round(17686 * 1.13));
  assert.equal(cb(e, 1.5, 3900), false, "once only");
  const late = sold({ id: 2 }); assert.equal(cb(late, 0.4, 200), false); assert.equal(cb(late, 1.2, 140 + 6 * 3600 + 1), false, "after 6 h: no");
  const held = sold({ id: 3, versions: [{ policy: "mode", status: "open" }] }); assert.equal(cb(held, 0.4, 200), false); assert.equal(cb(held, 1.2, 300), false, "the wallet row not sold: no");
  assert.equal(cb(sold({ id: 4, research: { why: "x" } }), 1.2, 300), false);
  assert.ok(S.PAPER_ONLY.includes("COMEBACK"), "paper only");
});
