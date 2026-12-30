// Offline GMGN fixtures. Every request and recorder write is injected.
import test from "node:test";
import assert from "node:assert/strict";
import { Recorder } from "./record.mjs";

const young = { top10: 0.14, bundle: 0.05, fees: 5 };
const older = { ...young, fees: 3 };
const token = (top = "0.14", bundle = "0.05", fees = "10") => ({
  stat: { top_10_holder_rate: top, top_bundler_trader_percentage: bundle }, total_fee: fees
});
const reply = (body, status = 200) => ({
  status, text: async () => typeof body === "string" ? body : JSON.stringify(body)
});
const ok = data => reply({ code: 0, data });

function fixture(response, key = "test-key") {
  const w = { calls: 0, t: 1_800_000_000_000, rows: [], notices: [] };
  w.rec = new Recorder({
    key, now: () => w.t, write: row => w.rows.push(row),
    fetchFn: async (...args) => {
      w.calls++;
      return typeof response === "function" ? response(...args) : response;
    }
  });
  w.check = (limits = young) => w.rec.check624("mint", limits, notice => w.notices.push(notice));
  return w;
}

async function unavailable(w, code) {
  const n = w.notices.length, j = w.rows.length;
  const reason = await w.check();
  assert.equal(typeof reason, "string");
  assert.deepEqual(w.notices.slice(n), [{ code, reason }]);
  assert.equal(w.rows.length, j + 1);
  const row = w.rows.at(-1);
  assert.equal(row.kind, "filter");
  assert.equal(row.mint, "mint");
  assert.equal(row.pass, false);
  assert.equal(row.why, reason);
  assert.equal(row.code, code);
  assert.doesNotMatch(JSON.stringify([w.rows, w.notices, reason]), /sensitive|test-key/);
  return reason;
}

test("legacy callers get the same null or reason result and use the same 60s cache", async () => {
  const w = fixture(ok(token(0.14, 0.05, 3)));
  assert.equal(await w.rec.check624("mint"), "fees 3.0 SOL (needs 10+)");
  assert.equal(await w.check(), "fees 3.0 SOL (needs 5+)");
  w.t += 60_000;
  assert.equal(await w.check(older), null);
  assert.equal(w.calls, 1);
  w.t++;
  assert.equal(await w.check(older), null);
  assert.equal(w.calls, 2);
  assert.deepEqual(w.rows.map(r => r.pass), [false, false, true, true]);
  assert.deepEqual(w.notices, []);
  assert.equal(await fixture(ok({ code: 0, data: token() })).rec.check624("mint"), null);
  assert.match(await fixture(ok({ stat: {} })).rec.check624("mint"), /no top 10/);
});

test("zero is a known figure and failed thresholds take priority over missing data", async () => {
  for (const [data, reason] of [
    [token(0, null, null), /top 10 hold 0.0%/],
    [token(null, "0", ""), /bundlers 0.0%/],
    [token(null, -1, 0), /fees 0.0 SOL/],
    [token("0.1314", "0.1", 100), /top 10 hold 13.1%/],
    [token("0.14", "0.049", 100), /bundlers 4.9%/],
    [token("0.14", "0.05", "4.99"), /needs 5\+/]
  ]) {
    const w = fixture(ok(data));
    assert.match(await w.check(), reason);
    assert.equal(w.rows.length, 1);
    assert.equal(w.rows[0].pass, false);
    assert.deepEqual(w.notices, []);
  }
});

test("partial data names only the missing figures, including on a cache hit", async () => {
  const w = fixture(ok(token(null, "0.05", "")));
  const reason = await unavailable(w, "partial_data");
  assert.match(reason, /top 10/);
  assert.match(reason, /fees/);
  assert.doesNotMatch(reason, /bundler/);
  assert.equal(w.rows[0].top10, null);
  assert.equal(w.rows[0].bundle, 0.05);
  assert.equal(w.rows[0].fees, null);
  assert.equal(await unavailable(w, "partial_data"), reason);
  assert.equal(w.calls, 1);
  assert.match(await unavailable(fixture(ok({ stat: {} })), "partial_data"), /top 10.*bundler.*fees/);
});

test("invalid fractions and JS coercions cannot masquerade as a pass or a threshold refusal", async () => {
  for (const bad of [null, "", "  ", -1, "-0.1", "Infinity", "NaN", true, false, [], [0.14], {}, "0x1", "1e999", "sensitive"]) {
    for (const [data, field] of [[token(bad), /top 10/], [token(0.14, bad), /bundler/], [token(0.14, 0.05, bad), /fees/]]) {
      assert.match(await unavailable(fixture(ok(data)), "partial_data"), field);
    }
  }
  for (const data of [token(1.01), token(0.14, "5")]) await unavailable(fixture(ok(data)), "partial_data");
  assert.equal(await fixture(ok(token(" .14 ", "5e-2", 20))).check(), null);
});

test("missing key and active pauses notify synchronously and issue no request", async () => {
  const w = fixture(ok(token()), "");
  const p = w.check();
  assert.deepEqual(w.notices, [{ code: "no_key", reason: "no GMGN key" }]);
  assert.equal(await p, "no GMGN key");
  assert.equal(w.rows.length, 1);
  assert.equal(w.calls, 0);
  // 13 Dec 21:22: the recorder's one-minute pause must never block the buy filter.
  const q = fixture(ok(token()));
  q.rec.pausedUntil = q.t + 60_000;
  assert.equal(await q.check(), null);
  assert.equal(q.calls, 1);
  assert.deepEqual(q.notices, []);
});

test("filter throttling retries once, pauses only itself, and falls back to a reading under 10 minutes old", async () => {
  for (const response of [reply("sensitive", 429), reply({ code: 1, error: "RATE_LIMIT sensitive" }), ok({ code: 429, data: null })]) {
    const w = fixture(response);
    await unavailable(w, "rate_limit");
    assert.equal(w.calls, 2);
    assert.equal(w.rec.pausedUntil, 0);
  }
  let n = 0;
  const w = fixture(() => ++n === 1 ? ok(token("0.3", "0.2", "20")) : reply("sensitive", 429));
  assert.equal(await w.check(), null);
  w.t += 5 * 60_000;
  assert.equal(await w.check(), null);
  assert.match(w.rows.at(-1).src, /^fallback 300 s old/);
  assert.deepEqual(w.notices, []);
  w.t += 6 * 60_000;
  await unavailable(w, "rate_limit");
  let m = 0;
  const r = fixture(() => ++m === 1 ? reply("x", 429) : ok(token("0.3", "0.2", "20")));
  assert.equal(await r.check(), null);
  assert.equal(r.calls, 2);
});

test("missing tokens, outages, network exceptions and invalid response bodies are distinguished safely", async () => {
  for (const response of [ok(null), ok({}), ok([]), reply("sensitive", 404),
    reply({ code: 1, error: "TOKEN_NOT_FOUND sensitive" })]) {
    await unavailable(fixture(response), "token_missing");
  }
  for (const response of [reply("sensitive"), reply({ code: 1, error: "sensitive" }),
    ok({ code: 1, message: "sensitive" }), reply({ code: 0, data: token() }, 503),
    () => { throw new Error("sensitive"); }]) {
    await unavailable(fixture(response), "api_error");
  }
  await unavailable(fixture(reply("sensitive", 504)), "timeout");
  await unavailable(fixture(() => { throw new DOMException("sensitive", "AbortError"); }), "timeout");
});

test("the original 1.5s deadline aborts a stalled request and reports exactly one refusal", async () => {
  let signal, complete;
  const w = fixture((url, options) => {
    signal = options.signal;
    return new Promise(resolve => { complete = resolve; });
  });
  assert.match(await unavailable(w, "timeout"), /over 1.5 s/);
  assert.equal(signal.aborted, true);
  complete(ok(token()));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(w.calls, 1);
  assert.equal(w.rows.length, 1);
  assert.equal(w.notices.length, 1);
});

test("reporting failures cannot change a refusal or promote it to a pass", async () => {
  const w = fixture(ok(null));
  let calls = 0;
  w.rec.write = () => { throw new Error("write failure"); };
  const reason = await w.rec.check624("mint", young, () => { calls++; throw new Error("observer failure"); });
  assert.match(reason, /no data/);
  assert.equal(calls, 1);
});
