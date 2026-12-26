// Run with node --test guard.test.mjs. All RPCs are local stubs. The builder
// returns a saved unsigned fixture and the signer can only produce dummy bytes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Pool } from "./pool.mjs";
import { Trader } from "./trader.mjs";
import { parseTx } from "./jdlive.mjs";

const fixture = JSON.parse(readFileSync(new URL("orders.json", import.meta.url), "utf8"))[0];
const bytes = Buffer.from(fixture.b64, "base64");
const { mint } = fixture;
const exit = { stop: 0.35, trail: true, quietMs: 60_000 };

function setup(t) {
  const dir = mkdtempSync(join(tmpdir(), "burst-guard-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const flag = join(dir, "LIVE");
  writeFileSync(flag, "on");
  const w = {
    dir, flag, now: 1_800_000_000_000, head: 100, balance: 1_000_000_000,
    cost: 52_500_000, balanceSlot: 100, builds: 0, signs: 0, sends: 0, later: []
  };
  const now = () => w.now;
  const pool = w.pool = new Pool({ n: 2, engineOpts: { now } });
  pool.heartbeat(w.now);
  const wallet = {
    address: parseTx(bytes).keys[0],
    sign() { w.signs++; w.onSign?.(); return Buffer.alloc(64, 1); }
  };
  const rpc = async (method, args) => {
    switch (method) {
      case "getBalance": return { value: w.balance, context: { slot: w.balanceSlot } };
      case "getTokenAccountsByOwner": return { value: [], context: { slot: w.balanceSlot } };
      case "simulateTransaction": {
        assert.equal(args[1].minContextSlot, w.balanceSlot);
        assert(Buffer.from(args[0], "base64").subarray(1, 65).every(x => x === 0));
        w.onSim?.();
        return { context: { slot: w.simSlot ?? w.balanceSlot }, value: { accounts: [{ lamports: w.balance - w.cost }] } };
      }
      case "sendTransaction": w.sends++; return "mock";
      default: throw new Error("Unexpected RPC " + method);
    }
  };
  w.traders = pool.addTraders((engine, k) => {
    engine.freshFrom = 0;
    const trader = new Trader({
      wallet, engine, dir, flag, now, rpc, later: fn => w.later.push(fn),
      cfg: { multi: true, paper: false, primary: k === 0, posFile: k ? "position-2.json" : "position.json" },
      fetchImpl: async () => { w.builds++; return { status: 200, arrayBuffer: async () => bytes }; }
    });
    trader.pool = pool;
    trader.head = () => w.head;
    trader.confirm = async () => ({ at: w.now, tokens: 100, tokensAfter: 100, rawAfter: "100000000", lamports: -w.cost, price: 1100, slot: 101 });
    return trader;
  });
  w.buy = (k = 0, coin = mint) => {
    const tr = w.traders[k], e = tr.engine;
    const sig = { mint: coin, slot: 100, recv: w.now, t: w.now, price: 1100, book: k ? "independent" : "momentum", exit };
    e.sh.claims.add(coin);
    e.pos = { mint: coin, sig, entry: null, opened: w.now };
    return tr.onBuy(e.pos);
  };
  return w;
}

test("two simultaneous signals cannot spend the last hourly slot twice", async t => {
  const w = setup(t), e = w.pool.engines[0];
  e.buys = Array(e.cfg.maxPerHour - 1).fill(w.now);
  await Promise.all([w.buy(), w.buy(1, "other")]);
  assert.equal(w.builds, 1);
  assert.equal(w.sends, 1);
  assert.equal(e.buys.length, e.cfg.maxPerHour);
  assert.equal(e.pos.buySlot, 101);
  const open = w.traders[0].status().open;
  assert.equal(open.book, "momentum");
  assert.deepEqual(open.exit, exit);
  const saved = JSON.parse(readFileSync(join(w.dir, "position.json"), "utf8"));
  assert.equal(saved.sentSlot, 100);
  assert.equal(saved.buySlot, 101);
  await w.buy(1, "third");
  assert.equal(w.builds, 1);
});

test("another slot cannot buy while the earlier send awaits reconciliation", async t => {
  const w = setup(t);
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  w.traders[0].confirm = () => pending;
  const result = w.buy();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(w.traders[0].p.state, "buying");
  await w.buy(1, "other");
  assert.equal(w.builds, 1);
  w.traders[1].paused = "unresolved sale";
  for (const retry of w.later) retry();
  assert.equal(w.sends, 1);
  release({ at: w.now, tokens: 10, lamports: -w.cost, slot: 101, price: 1100 });
  await result;
});

for (const [label, change] of [
  ["sibling paused", w => { w.traders[0].paused = "sale failed"; }],
  ["daily loss", w => { w.pool.dayPnl = -w.pool.engines[1].cfg.dayLoss; }],
  ["hourly limit", w => { const e = w.pool.engines[1]; e.buys = Array(e.cfg.maxPerHour).fill(w.now); }],
  ["coin limit", w => { const e = w.pool.engines[1]; e.perDay.set(mint, e.cfg.maxPerCoinDay); }],
  ["mint claim released", w => w.pool.shared.claims.delete(mint)],
  ["independent clock lost", w => { w.head = null; }],
  ["old slot", w => { w.head += 10; }],
  ["feed reconnect", w => w.pool.recover(w.now, "reconnected")],
  ["silent feed", w => { w.now += 1000; }],
  ["feed gate", w => { w.pool.gate = "clock"; }],
  ["simulated cost over limit", w => { w.cost = 92_000_000; }] /* limit stake×1.25+0.004 = 0.0665 since 16 Dec (owner + ChatGPT) */,
  ["old simulation", w => { w.simSlot = 99; }],
  ["concurrent proceeds mask excess spend", w => { w.balance += 20_000_000; w.cost = 61_000_000; }]
]) {
  test("unsigned refusal when simulation coincides with " + label, async t => {
    const w = setup(t);
    w.onSim = () => change(w);
    await w.buy(1);
    assert.equal(w.builds, label === "simulated cost over limit" ? 3 : 1); /* 16 Dec owner: a cost refusal is retried at 50% and 75% — still refused above 0.0915 */
    assert.equal(w.signs, 0);
    assert.equal(w.sends, 0);
    assert.equal(w.traders[1].p, null);
  });
}

test("cached funds cannot override a fresh low balance or stale bank slot", async t => {
  for (const patch of [{ balance: 240_000_000 }, { balanceSlot: 99 }]) {
    const w = setup(t);
    w.traders[0].bal = 1;
    Object.assign(w, patch);
    await w.buy();
    assert.equal(w.signs, 0);
    assert.equal(w.sends, 0);
  }
});

for (const [label, change] of [
  ["disarm", w => writeFileSync(w.flag, "off")],
  ["clock lost", w => { w.head = null; }],
  ["other slot paused", w => { w.traders[1].paused = "unreadable history"; }],
  ["journal failure", w => { w.traders[0].persist = () => false; }]
]) {
  test("no broadcast after signing if " + label, async t => {
    const w = setup(t);
    w.onSign = () => change(w);
    await w.buy();
    assert.equal(w.signs, 1);
    assert.equal(w.sends, 0);
    assert.equal(w.pool.shared.buys.length, 0);
  });
}

test("restored stop is dispatched despite disarm, lost clock and unproven zero balance", async t => {
  const w = setup(t);
  await w.buy();
  const tr = w.traders[0];
  Object.assign(tr.p, { state: "selling", exitWhy: "stop 35%", exitRef: 700 });
  tr.persist();
  writeFileSync(w.flag, "off");
  w.head = null;
  w.traders[1].paused = "other position unresolved";
  let requested;
  tr.engine.onSell = (pos, why) => { requested = { why, price: pos.exitRef }; };
  await tr.init();
  assert.deepEqual(requested, { why: "stop 35%", price: 700 });
});

test("a GMGN refusal or stale signal never reaches the route builder", async t => {
  for (const delay of [0, 2000]) {
    const w = setup(t);
    w.traders[0].cfg.filter = async () => {
      w.now += delay;
      if (delay) w.pool.engines[0].lastMsg = w.now;
      return delay ? null : "no figures";
    };
    await w.buy();
    assert.equal(w.builds, 0);
    assert.equal(w.signs, 0);
    assert.equal(w.sends, 0);
  }
});

test("GMGN wait reserves the wallet and the arming flag is checked again after it", async t => {
  const w = setup(t);
  let allow;
  w.traders[0].cfg.filter = () => new Promise(resolve => allow = resolve);
  const first = w.buy();
  await w.buy(1, "other");
  writeFileSync(w.flag, "off");
  allow(null);
  await first;
  assert.equal(w.builds, 0);
  assert.equal(w.signs, 0);
  assert.equal(w.sends, 0);
  assert.equal(w.pool.shared.claims.size, 0);
});

test("an existing unversioned Classic hold in a numbered slot keeps its high and exits after three fresh prices", async t => {
  const w = setup(t), tr = w.traders[1], e = tr.engine;
  writeFileSync(w.flag, "off");
  const p = { mint, signal:{ mint }, t0:w.now-3_000_000, fillT:w.now-2_999_000,
    buySlot:70, state:"open", buySig:"original", entry:1000, high:3000, raw:"100000000", sellSigs:[] };
  writeFileSync(join(w.dir,"position-2.json"), JSON.stringify(p));
  const orig = tr.rpc;
  tr.rpc = async (name,params) => name === "getTokenAccountsByOwner" ?
    { value:[{account:{data:{parsed:{info:{tokenAmount:{amount:p.raw, uiAmount:100}}}}}}] } : orig(name,params);
  await w.pool.init();
  assert.equal(w.pool.paused,null);
  assert.equal(w.pool.open().length,1);
  assert.equal(w.pool.shared.claims.has(mint),true);
  assert.equal(e.pos.restored,true);
  assert.equal(e.pos.fillT,p.fillT);
  assert.equal(e.pos.high,p.high);
  assert.equal(e.pos.entry,p.entry);
  assert.equal(e.pos.sig.book,undefined);
  const exits = [];
  e.onSell = (pos,why) => exits.push(why);
  e.tick(w.now);
  const mark = slot => e.mark({mint, price:1900, owner:"other", sol:1, slot, t:w.now},w.now);
  mark(101); mark(102);
  assert.deepEqual(exits,[]);
  mark(103);
  assert.deepEqual(exits,["fell 35% from its high"]);
  assert.equal(w.signs,0);
});
