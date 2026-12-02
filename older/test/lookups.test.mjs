// STAGE 1 OF THE JELLYKIT FIX (2 Dec 2026 08:22 UK: a lookup-table read on the public RPC failed after 20 s and a 17x coin was not bought;
// ChatGPT reviews of 64ef493): pre-sign reads go to the paid reader first, then the public one, then the paid one again; every read is checked;
// everything before signing stays inside one 10 s budget; a read that never succeeds refuses — the signer is never handed incomplete data.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generateKeyPairSync } from "node:crypto";
import { loadWallet } from "../src/live/signer.mjs";
import { JupiterExecutor } from "../src/live/jupexec.mjs";
const ALT = "AddressLookupTab1e" + "1".repeat(25) /* split so the repo key check stays at 0 */, PAID = "https://paid.test/?" + "api" + "-key=FAKEKEY", PUB = "https://pub.test/";
const wallet = () => { const { publicKey, privateKey } = generateKeyPairSync("ed25519"); const f = join(mkdtempSync(join(tmpdir(), "w-")), "w.json");
  writeFileSync(f, JSON.stringify([...privateKey.export({ format: "der", type: "pkcs8" }).subarray(-32), ...publicKey.export({ format: "der", type: "spki" }).subarray(-32)])); return loadWallet(f); };
const table = (n, p = "A") => Array.from({ length: n }, (_, i) => `${p}${i}`);
const acct = (addresses, owner = ALT) => ({ owner, data: { parsed: { info: { addresses } } } });
/** a fake RPC: per endpoint, a list of answers in turn ("timeout", "http", "noresult", "garbage", or a function (keys) => value) */
function rpc(plan) { const calls = [], seen = { [PAID]: 0, [PUB]: 0 };
  const f = async (url, init) => { const b = JSON.parse(init.body); calls.push([url === PAID ? "paid" : "pub", b.method, b.params[0]]); const a = plan[url === PAID ? "paid" : "pub"]?.[seen[url]++] ?? "timeout";
    if (a === "timeout") { const e = new Error("t"); e.name = "TimeoutError"; throw e; } if (a === "http") return { ok: false, status: 429, text: async () => "rate limited " + url };
    if (a === "noresult") return { ok: true, status: 200, text: async () => JSON.stringify({ jsonrpc: "2.0", id: 1 }) }; if (a === "garbage") return { ok: true, status: 200, text: async () => "<html>" + url };
    return { ok: true, status: 200, text: async () => JSON.stringify({ result: { context: { slot: 7 }, value: a(b.params[0]) } }) }; };
  return { f, calls }; }
const ex = (f, o = {}) => new JupiterExecutor({ wallet: wallet(), fetchImpl: f, rpc: PUB, readRpc: PAID, readGapMs: 0, ...o });
const L = (key, w, r) => ({ key, w, r });

test("lookups: a complete kept table needs no read; a short kept one is read again", async () => {
  const { f, calls } = rpc({ paid: [(k) => k.map(() => acct(table(10)))] }); const e = ex(f);
  e.luts = new Map([["T1", table(5)], ["T2", table(10)]]);
  assert.deepEqual(await e._lookups([L("T2", [1], [2])]), ["A1", "A2"]); assert.equal(calls.length, 0, "complete in the cache: no read");
  assert.deepEqual(await e._lookups([L("T1", [8], [])]), ["A8"]); assert.equal(calls.length, 1); assert.deepEqual(calls[0][2], ["T1"]); });
test("lookups: every missing table in ONE batched read; writable of every table first, then read-only", async () => {
  const { f, calls } = rpc({ paid: [(k) => k.map((x) => acct(table(5, x === "T1" ? "a" : "b")))] }); const e = ex(f);
  assert.deepEqual(await e._lookups([L("T1", [0], [1]), L("T2", [2], [3])]), ["a0", "b2", "a1", "b3"]); assert.equal(calls.length, 1); assert.equal(calls[0][1], "getMultipleAccounts"); });
test("lookups: the paid reader times out → the public one is used; only unresolved tables are read again", async () => {
  const { f, calls } = rpc({ paid: ["timeout"], pub: [(k) => k.map(() => acct(table(4)))] }); assert.deepEqual(await ex(f)._lookups([L("T1", [3], [])]), ["A3"]); assert.deepEqual(calls.map((c) => c[0]), ["paid", "pub"]);
  const r2 = rpc({ paid: [(k) => k.map((x) => (x === "T1" ? acct(table(4)) : null))], pub: [(k) => k.map(() => acct(table(4, "z")))] }); assert.deepEqual(await ex(r2.f)._lookups([L("T1", [0], []), L("T2", [1], [])]), ["A0", "z1"]); assert.deepEqual(r2.calls[1][2], ["T2"], "the retry asks only for the table still missing"); });
test("lookups: a short table, a wrong owner, an empty slot, a malformed batch, HTTP errors, no result, garbage — refused after paid/public/paid, never handed to the signer", async () => {
  for (const bad of [(k) => k.map(() => acct(table(2))), (k) => k.map(() => acct(table(9), "NotTheProgram")), (k) => k.map(() => acct(["A0", "", ...table(6).slice(2)])), (k) => [], "http", "noresult", "garbage"]) {
    const { f, calls } = rpc({ paid: [bad, bad], pub: [bad] }); await assert.rejects(ex(f)._lookups([L("T1", [1, 5], [])]), /lookup tables unreadable/); assert.deepEqual(calls.map((c) => c[0]), ["paid", "pub", "paid"]); } });
test("lookups: a reply SHORTER than (or different from) the copy already kept is not taken; the kept copy stays", async () => {
  const { f } = rpc({ paid: [(k) => k.map(() => acct(table(6)))], pub: [(k) => k.map(() => acct(table(9, "X")))] }); const e = ex(f); e.luts = new Map([["T1", table(8)]]);
  await assert.rejects(e._lookups([L("T1", [8], [])]), /behind the copy kept|unreadable/); assert.equal(e.luts.get("T1").length, 8); });
test("lookups: errors never carry the reader's URL or key; both readers down ends inside the budget", async () => {
  const { f } = rpc({ paid: ["http", "http"], pub: ["garbage"] }); const t0 = Date.now(); let msg = ""; try { await ex(f, { prepMs: 3000 })._lookups([L("T1", [0], [])], Date.now() + 3000); } catch (x) { msg = String(x.message); }
  assert.match(msg, /unreadable/); assert.ok(!/FAKEKEY|paid\.test|pub\.test|key=/.test(msg), msg); assert.ok(Date.now() - t0 < 3000);
  await assert.rejects(ex(f)._lookups([L("T9", [0], [])], Date.now() - 1), /deadline|unreadable/); });
test("wallet token accounts: a failed read is tried again and NEVER becomes 'none'; a successful empty reply is none; a malformed one refuses", async () => {
  const W = wallet(); const mk = (plan) => { const r = rpc(plan); return [new JupiterExecutor({ wallet: W, fetchImpl: r.f, rpc: PUB, readRpc: PAID, readGapMs: 0 }), r.calls]; };
  const mine = (k) => [{ pubkey: "ACC1", account: { data: { parsed: { info: { owner: W.address, mint: "M" } } } } }, { pubkey: "OTHER", account: { data: { parsed: { info: { owner: "x", mint: "M" } } } } }];
  let [e, calls] = mk({ paid: ["timeout"], pub: [mine] }); assert.deepEqual(await e._own("M"), ["ACC1"]); assert.equal(calls.length, 2);
  [e] = mk({ paid: [() => []] }); assert.deepEqual(await e._own("M"), []);
  [e] = mk({ paid: ["noresult", "timeout"], pub: ["http"] }); await assert.rejects(e._own("M"), /unreadable/); });
