// node --test grad.test.mjs — synthetic BSC responses, no network or database.
import test from "node:test";
import assert from "node:assert/strict";
import { A, T } from "./config.mjs";
import { checkGraduation } from "./grad.mjs";

const addr = c => "0x" + c.repeat(40);
const hash = c => "0x" + c.repeat(64);
const word = a => a.slice(2).padStart(64, "0");
const pool = addr("2"), wallet = addr("4"), stakeWei = 123n;
const success = { ok: true, route: "v2", tokensOut: "20000000000000000000",
  sameBlock: true, nextBlock: true, lossPct: 7.8, gasUnits: 500000 };

function fixture(token = addr("1")) {
  const row = { token, pool, graduated: 1, grad_n: 16 };
  const log = { address: A.FLAP, topics: [T.flapDex], blockHash: hash("a"),
    blockNumber: "0x10", transactionHash: hash("b"),
    data: "0x" + word(token) + word(pool) + word("0x1").repeat(2) };
  const [t0, t1] = [token, A.WBNB].sort();
  const f = { row, log, logs: [log], pair: pool, factory: A.V2_FACTORY, t0, t1,
    chain: "0x38", calls: 0, sims: 0, sim: success };
  async function read(method, params) {
    f.calls++;
    switch (method) {
      case "eth_chainId": return f.chain;
      case "eth_getBlockByNumber":
        if (params[0] === "0x10") return { number: "0x10", hash: hash("a") };
        return { number: "0x20", hash: hash(f.reorg && f.sims ? "d" : "c") };
      case "eth_getLogs":
        assert.equal(params[0].blockHash, hash("a"));
        return f.logs;
      case "eth_call": {
        assert.deepEqual(params[1], { blockHash: hash("c"), requireCanonical: true });
        const { to, data } = params[0];
        if (to === A.V2_FACTORY) {
          assert.equal(data, "0xe6a43905" + word(token) + word(A.WBNB));
          return "0x" + word(f.pair);
        }
        assert.equal(to, pool);
        if (f.malformed) return "0x12";
        return "0x" + word(({ "0xc45a0155": f.factory, "0x0dfe1681": f.t0, "0xd21220a7": f.t1 })[data]);
      }
      default: throw new Error("unexpected method");
    }
  }
  async function simulate(args) {
    f.sims++;
    assert.deepEqual(args, { route: "v2", token, wallet, stakeWei, expectedHash: hash("c"), blockNumber: "0x20" });
    return f.sim;
  }
  f.run = () => checkGraduation(row, { read, simulate, wallet, stakeWei });
  return f;
}

for (const c of ["1", "f"]) test("verified pair, token first = " + (c === "1"), async () => {
  const f = fixture(addr(c)), r = await f.run();
  assert.equal(r.tokenIs0, c === "1");
  assert.equal(r.destinationVerified, true);
  assert.equal(r.simulationPassed, true);
  assert.equal(r.canBuy, false);
  assert.equal(f.sims, 1);
});

for (const [name, change] of Object.entries({
  curve: f => { f.row.graduated = 0; },
  CL: f => { f.row.cl_pool_id = hash("e"); },
  chain: f => { f.chain = "0x1"; },
  missing: f => { f.logs = []; },
  duplicate: f => { f.logs.push(f.log); },
  removed: f => { f.log.removed = true; },
  impostor: f => { f.log.address = addr("3"); },
  orphan: f => { f.log.blockHash = hash("e"); },
  differentPool: f => { f.row.pool = f.pair = addr("5"); },
  unrelatedPair: f => { f.pair = addr("5"); },
  factory: f => { f.factory = addr("7"); },
  asset: f => { f.t1 = addr("7"); },
  order: f => { [f.t0, f.t1] = [f.t1, f.t0]; },
  malformed: f => { f.malformed = true; }
})) test(name + " blocks before simulation", async () => {
  const f = fixture();
  change(f);
  const r = await f.run();
  assert.equal(r.canBuy, false);
  assert.ok(!r.destinationVerified);
  assert.equal(f.sims, 0);
  if (["curve", "CL"].includes(name)) assert.equal(f.calls, 0);
});

for (const change of [{ ok: false }, { sameBlock: false }, { nextBlock: false },
  { lossPct: 100 }, { tokensOut: "0" }]) test("reject " + JSON.stringify(change), async () => {
  const f = fixture();
  f.sim = { ...success, ...change };
  const r = await f.run();
  assert.equal(r.destinationVerified, true);
  assert.ok(!r.simulationPassed);
  assert.equal(r.canBuy, false);
});

test("reorg invalidates result", async () => {
  const f = fixture();
  f.reorg = true;
  const r = await f.run();
  assert.equal(r.reason, "snapshot changed");
  assert.ok(!r.destinationVerified && !r.simulationPassed && !r.canBuy);
});

test("provider errors stay private", async () => {
  const r = await checkGraduation(fixture().row, { read() { throw Error("sensitive"); } });
  assert.doesNotMatch(JSON.stringify(r), /sensitive/);
  assert.equal(r.canBuy, false);
});

test('BNB mainnet WBNB matches the V2 pool quote independently of factory mocks', () => {
  assert.equal(A.WBNB, '0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c');
});
