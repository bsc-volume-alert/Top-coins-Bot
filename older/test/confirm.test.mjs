// CONFIRM MODE (owner 2 Dec 2026 23:00–23:55 UK; src/live/wire.mjs): every wallet buy signal is a card — BUY / SKIP / 3-minute expiry;
// "price moved +X% — still buy?" at 40%; a coin bought from a card sells on its own stop (default 40% trail; 25 / 40 / 50 / off; half at 2×).
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startLive } from "../src/live/wire.mjs";
import { MockExecutor } from "../src/live/controller.mjs";
import { CONFIRM_MODE } from "../src/spec.mjs";
const M = "MintAAApump";
const paper = (id, o = {}) => ({ id, mint: M, families: ["HIT50-NOW"], fill: { t: 1 }, signalMc: 50000, gate: { reading: { top10: 0.22, bundlers: 0.2, snipers: 0.01, holders: 400, sells_1h: 900 } }, versions: [{ policy: "mode", status: "open", half: false, lastX: 1 }], ...o });
const mk = (dir = mkdtempSync(join(tmpdir(), "cf-")), ex = new MockExecutor()) => { let price = 1; ex.prices = async (ms) => Object.fromEntries(ms.map((m) => [m, price]));
  const engine = { entries: new Map(), mode: "sleep" }; const L = startLive({ engine, dir, makeExecutor: () => ex }); L.stop(); L.start(true); L.setConfirm(true);
  return { engine, L, ex, dir, px: (p) => (price = p) }; };
const card = (L) => L.view().confirm.cards[0];

test("CONFIRM: a signal becomes a card — nothing is bought; SKIP closes it; the card shows the readings", async () => {
  const { engine, L, ex } = mk(); const e = paper(1); engine.entries.set(1, e); await L.onFill(e);
  assert.equal(ex.sent.length, 0, "no order"); const c = card(L); assert.equal(c.state, "pending"); assert.equal(c.mc, 50000); assert.equal(c.info.bundlers, 0.2); assert.ok(c.left_s > 170);
  assert.equal((await L.cardAct(c.id, "skip")).state, "skipped"); assert.equal(ex.sent.length, 0); assert.match((await L.cardAct(c.id, "buy")).why, /already skipped/);
});
test("BUY: bought once (signal 'card N'), the coin gets the default trail (70% since 3 Dec 19:11 UK) and no half; a second tap does nothing", async () => {
  const { engine, L, ex } = mk(); const e = paper(1); engine.entries.set(1, e); await L.onFill(e); await L.pollPrices(); const c = card(L);
  const r = await L.cardAct(c.id, "buy"); assert.equal(r.bought, true); assert.equal(ex.sent.length, 1); assert.equal(L.lc.orders(M)[0].signal, `card ${c.id}`);
  const s = L.view().confirm.stops[0]; assert.equal(s.trail, CONFIRM_MODE.trail); assert.equal(s.half, false); assert.match((await L.cardAct(c.id, "buy")).why, /already bought/);
});
test("a market cap moved 40% or more asks first ('still buy?'); force buys", async () => {
  const { engine, L, ex, px } = mk(); const e = paper(1); engine.entries.set(1, e); await L.onFill(e); await L.pollPrices(); px(1.45); await L.pollPrices(); const c = card(L);
  assert.equal(c.move, 0.45); const r = await L.cardAct(c.id, "buy"); assert.equal(r.ask, true); assert.equal(ex.sent.length, 0);
  assert.equal((await L.cardAct(c.id, "buy", true)).bought, true); assert.equal(ex.sent.length, 1);
});
test("no answer in 3 minutes = expired (never bought); leaving CONFIRM clears waiting cards", async () => {
  const { engine, L, ex } = mk(); const e = paper(1); engine.entries.set(1, e); await L.onFill(e); const c = card(L);
  L.lc.db.prepare("UPDATE cards SET t=t-? WHERE id=?").run(CONFIRM_MODE.wait_s + 1, c.id); await L.pollPrices(); assert.equal(card(L).state, "expired"); assert.match((await L.cardAct(c.id, "buy")).why, /already expired/);
  const e2 = paper(2, { mint: "MintBBBpump" }); engine.entries.set(2, e2); await L.onFill(e2); assert.equal(card(L).state, "pending"); L.setConfirm(false); assert.equal(card(L).state, "cleared"); assert.equal(ex.sent.length, 0);
});
test("the coin's own stop: half at 2× once (when on), then the trail from the highest price since our buy; a paper row closing does not sell it", async () => {
  const { engine, L, px } = mk(); const e = paper(1); engine.entries.set(1, e); await L.onFill(e); await L.pollPrices(); await L.cardAct(card(L).id, "buy"); await L.pollPrices(); const tok = L.lc.inventory(M).tok;
  e.versions[0].status = "closed"; await L.tick(); assert.equal(L.lc.inventory(M).tok, tok, "the paper row's sale is not followed");
  assert.equal(L.setStop(M, { trail: 0.4 }).trail, 0.4); assert.equal(L.setStop(M, { half: true }).half, true); px(2.1); await L.pollPrices(); await L.tick(); assert.ok(Math.abs(L.lc.inventory(M).tok - tok / 2) < 1e-6, "half at 2×");
  await L.tick(); assert.ok(Math.abs(L.lc.inventory(M).tok - tok / 2) < 1e-6, "the half only once");
  px(1.4); await L.pollPrices(); await L.tick(); assert.ok(L.lc.inventory(M).tok > 0, "33% under the high: a 40% trail holds");
  px(1.2); await L.pollPrices(); await L.tick(); assert.equal(L.lc.inventory(M).tok, 0, "43% under the high (2.1×): sold");
  assert.equal(L.view().trades[0].reason, "trail");
});
test("trail buttons: 25% sells sooner; off sells nothing automatically; bad values refused; the stop survives a restart", async () => {
  const dir = mkdtempSync(join(tmpdir(), "cf-")), ex = new MockExecutor(); const { engine, L, px } = mk(dir, ex); const e = paper(1); engine.entries.set(1, e); await L.onFill(e); await L.pollPrices(); await L.cardAct(card(L).id, "buy"); await L.pollPrices();
  assert.equal(L.setStop(M, { trail: null }).trail, null); px(0.3); await L.pollPrices(); await L.tick(); assert.ok(L.lc.inventory(M).tok > 0, "no trail: held at −70%");
  assert.equal(L.setStop(M, { trail: 0.33 }).ok, false); assert.equal(L.setStop(M, { trail: 0.25 }).trail, 0.25);
  L.lc.close(); const L2 = startLive({ engine, dir, makeExecutor: () => ex }); L2.stop(); assert.equal(L2.view().confirm.stops[0]?.trail ?? L2.lc.db.prepare("SELECT trail FROM cstop").get().trail, 0.25, "kept over a restart");
  px(0.3); await L2.pollPrices(); await L2.tick(); assert.equal(L2.lc.inventory(M).tok, 0, "25% under the high: sold");
});
test("a later paper buy of the same coin makes no second card (one card per coin, like the wallet's first buy)", async () => {
  const { engine, L } = mk(); const e = paper(1); engine.entries.set(1, e); await L.onFill(e); const e2 = paper(2, { families: ["NEW-10M"] }); engine.entries.set(2, e2); await L.onFill(e2);
  assert.equal(L.view().confirm.cards.length, 1);
});
test("Telegram buttons: a tap works only with the card's own one-time code; insiders and fresh wallets are on the card", async () => {
  const { engine, L, ex } = mk(); const e = paper(1, { gate: { reading: { top10: 0.22, bundlers: 0.2, snipers: 0.01, insiders: 0.03, fresh_wallets: 0.12, holders: 400 } } }); engine.entries.set(1, e); await L.onFill(e); await L.pollPrices();
  const c = card(L), code = L.lc.db.prepare("SELECT code FROM cards WHERE id=?").get(c.id).code; assert.equal(c.info.insiders, 0.03); assert.equal(c.info.fresh, 0.12); assert.match(code, /^[0-9a-f]{18}$/);
  assert.match((await L.tgAct(c.id, "wrong", "buy")).why, /not valid/); assert.equal(ex.sent.length, 0);
  assert.equal((await L.tgAct(c.id, code, "buy")).bought, true); assert.equal(ex.sent.length, 1);
});
test("BUY-BACK: a sold coin is bought again at once with a 40% trail of its own; a coin never sold, one still held, or one with no price is refused", async () => {
  const { engine, L, ex, px } = mk(); L.setConfirm(false); const e = paper(1); engine.entries.set(1, e); await L.onFill(e); assert.match((await L.rebuy(M)).why, /already held/);
  assert.match((await L.rebuy("MintNeverSoldXXXXXXXXXXXXXXXXXXXpump")).why, /only a coin the wallet has sold/);
  e.versions[0].status = "closed"; await L.tick(); assert.equal(L.lc.inventory(M).tok, 0, "sold by its paper row");
  const r = await L.rebuy(M); assert.equal(r.bought, true); const s = L.view().confirm.stops.find((x) => x.mint === M); assert.equal(s.kind, "rebuy"); assert.equal(s.trail, CONFIRM_MODE.trail); L.setStop(M, { trail: 0.4 });
  await L.tick(); assert.ok(L.lc.inventory(M).tok > 0, "the buy-back does not follow the closed paper row");
  px(1.5); await L.pollPrices(); px(0.85); await L.pollPrices(); await L.tick(); assert.equal(L.lc.inventory(M).tok, 0, "43% under its high: the buy-back's own 40% trail sold it");
  ex.prices = async () => ({}); assert.match((await L.rebuy(M)).why, /no live price/);
});
test("2× BUYBACK (owner 3 Dec 18:15 UK): a coin sold by its trail is watched 60 min; at 2× the sale price a 2X-BUYBACK card offers it (once); BUY buys with a 40% trail", async () => {
  const { engine, L, px, ex } = mk(); const e = paper(1); engine.entries.set(1, e); await L.onFill(e); await L.pollPrices(); await L.cardAct(card(L).id, "buy"); await L.pollPrices(); L.setStop(M, { trail: 0.4 });
  px(1.5); await L.pollPrices(); px(0.85); await L.pollPrices(); await L.tick(); assert.equal(L.lc.inventory(M).tok, 0, "the 40% trail sold it at 0.85");
  px(1.6); await L.pollPrices(); assert.equal(card(L).book, "HIT50-NOW", "1.88× the sale price: no card yet");
  px(1.75); await L.pollPrices(); const c = card(L); assert.equal(c.book, "2X-BUYBACK"); assert.equal(c.state, "pending"); assert.equal(c.info.buyback.x_since_sale, 2.059);
  await L.pollPrices(); assert.equal(L.view().confirm.cards.filter((x) => x.book === "2X-BUYBACK").length, 1, "once per sale");
  const n = ex.sent.length; const rb = await L.cardAct(c.id, "buy"); assert.equal(rb.bought, true, JSON.stringify(rb)); assert.equal(ex.sent.length, n + 1);
  const s = L.view().confirm.stops.find((x) => x.mint === M); assert.equal(s.trail, CONFIRM_MODE.trail);
});
test("2× BUYBACK: nothing after 60 minutes, and nothing for a coin sold by hand", async () => {
  const { engine, L, px } = mk(); const e = paper(1); engine.entries.set(1, e); await L.onFill(e); await L.pollPrices(); await L.cardAct(card(L).id, "buy"); await L.pollPrices(); L.setStop(M, { trail: 0.4 });
  px(1.5); await L.pollPrices(); px(0.85); await L.pollPrices(); await L.tick(); assert.equal(L.lc.inventory(M).tok, 0);
  L.lc.db.prepare("UPDATE bbwatch SET sold_t = sold_t - 3700").run(); px(3); await L.pollPrices(); assert.notEqual(card(L).book, "2X-BUYBACK", "past 60 minutes: no card");
  assert.equal(L.lc.db.prepare("SELECT fired FROM bbwatch").get().fired, 2);
});
