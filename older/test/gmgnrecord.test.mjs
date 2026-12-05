// 5 Dec 2026 — the record line: readings for the record never stand in front of a buy's reading, the line is capped,
// a call whose caller gave up is dropped unsent, and a coin read for the record is read once per 30 s.
import { test } from "node:test";
import assert from "node:assert/strict";
process.env.GMGN_API_KEY = "test-key"; process.env.GMGN_WPS = "1000"; process.env.GMGN_HOST = "http://gmgn.test"; process.env.GMGN_REFILL_S = "0.4"; process.env.GMGN_REFILL_MIN_S = "0.1"; process.env.GMGN_RECORD_MAX = "3";
const { gcall, tokenInfoLate, tokenInfoRecord, tokenSecurity, gm, gmQueue, _reset } = await import("../src/gmgn.mjs");
const realFetch = globalThis.fetch; let calls = [], plan = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const install = () => { calls = []; plan = []; _reset(); gm.reserve = 0;
  globalThis.fetch = async (url) => { const u = new URL(url); calls.push({ path: u.pathname, mint: u.searchParams.get("address") }); const p = plan.shift() || {};
    if (p.slow) await sleep(p.slow);
    return { status: 200, headers: new Headers(p.remaining != null ? { "x-ratelimit-limit": "5", "x-ratelimit-remaining": String(p.remaining) } : {}), text: async () => JSON.stringify({ code: 0, data: { ok: 1 } }) }; }; };
test.after(() => { globalThis.fetch = realFetch; });

test("a buy's reading goes before record readings asked for earlier", async () => {
  install(); gm.reserve = 2; plan.push({ remaining: 3 }); await tokenInfoLate("warm"); // little left: the next call waits one refill time
  const r = ["e1", "e2", "e3"].map((m) => tokenInfoRecord(m)); await sleep(30);
  const buy = tokenInfoLate("BUY"); await Promise.all([buy, ...r]);
  assert.deepEqual(calls.map((c) => c.mint), ["warm", "BUY", "e1", "e2", "e3"]);
  assert.deepEqual(gmQueue(), { readings: 0, repair: 0, record: 0 });
});
test("repair calls also go before record readings", async () => {
  install(); gm.reserve = 2; plan.push({ remaining: 3 }); await tokenInfoLate("warm");
  const e = tokenInfoRecord("ev"); await sleep(30); const rp = gcall("/v1/market/token_kline", { chain: "sol", address: "rep" }, { low: true });
  await Promise.all([e, rp]); assert.deepEqual(calls.map((c) => c.mint), ["warm", "rep", "ev"]);
});
test("the record line holds at most GMGN_RECORD_MAX; a further record reading is refused at once and nothing is sent for it", async () => {
  install(); gm.reserve = 2; plan.push({ remaining: 3 }); await tokenInfoLate("warm"); const full0 = gm.record_full || 0;
  const ok = ["a", "b", "c", "d"].map((m) => tokenInfoRecord(m).then(() => "ok", (e) => e.message)); // "a" is taken out to be paced, b c d wait
  const extra = await tokenInfoRecord("e").then(() => "ok", (e) => e.message);
  assert.match(extra, /record line full/); assert.equal(gm.record_full, full0 + 1);
  assert.deepEqual(await Promise.all(ok), ["ok", "ok", "ok", "ok"]); assert.ok(!calls.some((c) => c.mint === "e"));
});
test("the token audit waits in the record line, behind a buy's reading", async () => {
  install(); gm.reserve = 2; plan.push({ remaining: 3 }); await tokenInfoLate("warm");
  const a = ["audit1", "audit2", "audit3"].map((m) => tokenSecurity(m)); await sleep(20);
  assert.deepEqual(gmQueue(), { readings: 0, repair: 0, record: 1 }, "audit1 sent (1 unit fits), audit2 being paced, audit3 waiting in the record line");
  const c = tokenInfoLate("BUY"); await Promise.all([...a, c]);
  assert.deepEqual(calls.map((x) => x.mint), ["warm", "audit1", "audit2", "BUY", "audit3"], "the buy reading goes before the waiting audit (audit2 keeps its paced 1-unit turn: a 2-unit reading does not fit in it)");
});
test("a queued call whose caller stopped waiting is dropped unsent", async () => {
  install(); gm.reserve = 2; plan.push({ remaining: 3 }); await tokenInfoLate("warm"); const d0 = gm.dropped_stale || 0;
  const late = tokenInfoLate("late", 50).then(() => "sent", (e) => e.message); // refill wait is 400 ms: its 50 ms run out first
  assert.match(await late, /dropped unsent/); assert.equal(gm.dropped_stale, d0 + 1); assert.ok(!calls.some((c) => c.mint === "late"));
  await tokenInfoLate("next"); assert.equal(calls.at(-1).mint, "next", "the line moves on");
});
test("a coin read for the record twice in 30 s is read once; a failed reading is not reused", async () => {
  install(); const s0 = gm.record_shared || 0;
  const [x, y] = await Promise.all([tokenInfoRecord("same"), tokenInfoRecord("same")]); await tokenInfoRecord("same");
  assert.equal(calls.filter((c) => c.mint === "same").length, 1); assert.equal(gm.record_shared, s0 + 2); assert.deepEqual(x, y);
  install(); globalThis.fetch = async () => ({ status: 200, headers: new Headers(), text: async () => JSON.stringify({ code: 1, error: "x" }) });
  await tokenInfoRecord("bad").catch(() => {}); let n = 0; globalThis.fetch = async (u) => { n++; return { status: 200, headers: new Headers(), text: async () => JSON.stringify({ code: 0, data: { ok: 1 } }) }; };
  await tokenInfoRecord("bad"); assert.equal(n, 1, "asked again after a failure");
});
test("buy readings (first) are untouched: sent at once, never queued", async () => {
  install(); const { tokenInfoFirst } = await import("../src/gmgn.mjs"); ["a", "b", "c"].forEach((m) => tokenInfoRecord(m).catch(() => {}));
  await tokenInfoFirst("FIRST", 300); assert.equal(calls.some((c) => c.mint === "FIRST"), true);
});
