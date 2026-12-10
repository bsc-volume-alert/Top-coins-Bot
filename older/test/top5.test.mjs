import { test } from "node:test"; import assert from "node:assert/strict";
import { chainTrades } from "../src/flip/chaincheck.mjs";
import { rugStats, rugCheck, topRound, holdersOf, TOP_BOOKS } from "../src/flip/top5.mjs";
import { Flip, F as FF } from "../src/flip/flip.mjs";
const K = (n) => { const b = Buffer.alloc(32); b[0] = n; b[31] = 7; return b; };
const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz", b58 = (buf) => { let n = BigInt("0x" + buf.toString("hex")), s = ""; while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; } for (const x of buf) { if (x === 0) s = "1" + s; else break; } return s; };
const MINT = K(1), CURVE = K(2), DEV = K(3);
const u64 = (v) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(Math.round(v))); return b; }, i64 = (v) => { const b = Buffer.alloc(8); b.writeBigInt64LE(BigInt(v)); return b; };
const trade = (user, buy, sol, tok) => "Program data: " + Buffer.concat([Buffer.from([189, 219, 127, 211, 78, 230, 97, 238]), MINT, u64(sol * 1e9), u64(tok * 1e6), Buffer.from([buy ? 1 : 0]), user, i64(1000), u64(70e9), u64(4.6e8 * 1e6), u64(0), u64(0), Buffer.alloc(32), u64(95), u64(0), DEV]).toString("base64");
const str = (s) => { const b = Buffer.from(s); const l = Buffer.alloc(4); l.writeUInt32LE(b.length); return Buffer.concat([l, b]); };
const create = () => "Program data: " + Buffer.concat([Buffer.from([27, 114, 169, 77, 222, 235, 99, 118]), str("Name"), str("SYM"), str("uri"), MINT, CURVE, DEV, DEV, i64(1000)]).toString("base64");
const PUMP = "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P";
const tx = (sig, slot, t, logs) => ({ slot, blockTime: t, transaction: { signatures: [sig] }, meta: { err: null, logMessages: [`Program ${PUMP} invoke [1]`, ...logs, `Program ${PUMP} success`] } });
/** a coin: creator buys 2%, one bundle buy in the creation slot, then n wallets buy `each` tokens for `sol` */
const coin = (n, each, sol, devSells = false) => { const L = [tx("C", 100, 1000, [create(), trade(DEV, true, 0.5, 2e7)]), tx("B", 100, 1000, [trade(K(9), true, 1, 3e7)])]; for (let i = 0; i < n; i++) L.push(tx("t" + i, 101 + i, 1001 + i, [trade(K(20 + i), true, sol, each)])); if (devSells) L.push(tx("ds", 400, 1100, [trade(DEV, false, 0.4, 2e7)])); return L; };

test("top5 rug check: holders, top 10, creator selling, fees and bundle buys come from the coin's own chain trades", () => {
  const s = rugStats(chainTrades(coin(30, 5e6, 5), { mint: b58(MINT) }));
  assert.equal(s.holders, 32); assert.equal(s.bundleBuys, 1); assert.equal(s.devSoldPct, 0); assert.equal(s.vol, 151.5); assert.equal(s.fees, +(151.5 * 0.0125).toFixed(4)); assert.equal(s.top10, +((2e7 + 3e7 + 8 * 5e6) / 1e9).toFixed(4));
  assert.deepEqual(rugCheck(s), { why: ["top 10 holders under 15%"], feesOk: true });
  assert.deepEqual(rugCheck({ ...s, top10: 0.2 }), { why: [], feesOk: true }); assert.equal(rugCheck({ ...s, top10: 0.2, fees: 1.2 }).feesOk, false);
  assert.deepEqual(rugCheck({ ...s, top10: 0.45, holders: 1600 }).why, ["top 10 holders over 40%", "more than 1,500 holders"]);
  assert.deepEqual(rugCheck(rugStats(chainTrades(coin(30, 5e6, 5, true), { mint: b58(MINT) }))).why, ["creator has sold", "top 10 holders under 15%"]);
});

const curveAcc = (vS, vT, done = 0) => { const b = Buffer.alloc(49); b.writeBigUInt64LE(BigInt(Math.round(vT * 1e6)), 8); b.writeBigUInt64LE(BigInt(Math.round(vS * 1e9)), 16); b[48] = done; return [b.toString("base64"), "base64"]; };
const HOLD = (n, each, dev = 2e7) => [{ owner: "DEV", amount: dev * 1e6 }, ...Array.from({ length: n }, (_, i) => ({ owner: "H" + i, amount: each * 1e6 }))];
const setup = ({ txs, verdict, link = "https://x.com/a/status/123456789", holders = HOLD(30, 1.5e7) }) => { let t = Date.UTC(2026, 11, 10, 5, 0, 0); const live = [], asked = [], curveOf = {};
  const story = { recs: new Map(), has: (m) => story.recs.has(m), onLaunch: () => {}, candidate: () => ({}), qualified: () => null, basket: () => true, decision: () => {}, tick: () => {}, view: () => ({}), readMeta: async () => link, judge: async (c) => { asked.push(c.mint); story.recs.set(c.mint, { ai: { grade: "strong", subject: "a koala" }, tweet: { author: "zoo", followers: 50000 }, counts: { 0: { views: 9000 } } }); return verdict; } };
  const ledger = { coins: new Map(), watch: () => {}, unwatch: () => {}, view: () => ({}) };
  const fetchImpl = async (u, o) => { const b = JSON.parse(o.body); return { ok: true, json: async () => (b.method === "getMultipleAccounts" ? { result: { value: b.params[0].map((k) => ({ data: k === "CURBIG" ? curveAcc(70, 4.6e8) : k === "CURGRAD" ? curveAcc(1, 1, 1) : k === "CURODD" ? curveAcc(640, 4e8) : curveAcc(30.5, 1.055e9) })) } } : b.method === "getTokenAccounts" ? { result: { total: holders.length, token_accounts: Array.isArray(holders) ? [{ owner: curveOf[b.params.mint], amount: 7e14 }, ...holders] : holders } } : { result: { data: txs } }) }; };
  const F = new Flip({ now: () => t, timers: false, ledger, story, solUsd: () => 60, rpcUrl: "http://rpc", fetchImpl }); F.live = { onSignal: async (o) => { live.push(o.book); return {}; }, tick: async () => {}, holds: () => false, manage: async () => {}, view: () => ({}) };
  const mk = (mint, curve) => (curveOf[mint] = curve, { txType: "create", mint, symbol: mint, name: mint, traderPublicKey: "DEV", solAmount: 0.2, initialBuy: 2e7, vSolInBondingCurve: 30.2, vTokensInBondingCurve: 1.066e9, uri: "https://ipfs.io/ipfs/x", bondingCurveKey: curve, signature: "sig" });
  return { F, live, asked, mk, adv: (ms) => { t += ms; }, now: () => t }; };

test("top5 round: the highest market caps of the last 5 minutes are ranked; a coin that passes the rug check and the story check is bought on PAPER by both books; nothing reaches the live wallet", async () => {
  const { F, live, asked, mk, adv } = setup({ txs: coin(30, 1.5e7, 5).map((x) => x), verdict: { ok: true, how: "AI strong", why: null } });
  for (let i = 0; i < 7; i++) F.onMsg(mk("SMALL" + i, "CUR" + i)); F.onMsg(mk(b58(MINT), "CURBIG")); F.onMsg(mk("GRAD", "CURGRAD")); F.onMsg(mk("USD", "CURODD")); adv(400000); F.onMsg(mk("OLDNOT", "CURx")); F.recent.get("OLDNOT").t -= 301000; adv(-400000); adv(120000);
  const row = await topRound(F); assert.equal(row.picks.length, 5); assert.deepEqual(row.skip, { graduated: 1, otherCurve: 1 }); const p = row.picks[0]; assert.equal(p.mint, b58(MINT)); assert.equal(p.mc, Math.round((70 / 4.6e8) * 1e9 * 60));
  assert.equal(p.rug.holders, 31); assert.equal(p.rug.top10, +((2e7 + 9 * 1.5e7) / 1e9).toFixed(4)); assert.equal(p.rug.bundleBuys, 1); assert.ok(p.rug.top10 >= 0.15 && p.rug.top10 <= 0.4, String(p.rug.top10)); assert.equal(p.rug.feesOk, true); assert.deepEqual(p.bought, TOP_BOOKS); assert.equal(p.story.grade, "strong"); assert.deepEqual(asked.slice(0, 1), [b58(MINT)]);
  const c = F.coins.get(b58(MINT)); assert.ok(c.topOnly && c.sampled); assert.equal(c.vS, 70); assert.equal(F.pos.filter((x) => x.book === "TOP-5" && x.mint === b58(MINT)).length, FF.delays.length); assert.equal(F.pos.filter((x) => x.book === "TOP-5-OPEN" && x.mint === b58(MINT)).length, FF.delays.length);
  adv(2500); F.tick(); assert.ok(F.pos.some((x) => x.book === "TOP-5" && x.state === "open"), "filled from the curve reading"); assert.equal(live.length, 0, "TOP-5 never calls the live wallet");
  assert.ok(!F.pos.some((x) => x.book.startsWith("STORY")), "a TOP-5 coin does not start the launch-time story books"); assert.equal(F.view().top5.rounds.length, 1); assert.equal(F.st.top5.buys, 1, "the small coins have no readable fees: open book only");
});

test("top5 round: low fees → bought by TOP-5-OPEN only; a weak story or no tweet link → no buy", async () => {
  let s = setup({ txs: coin(30, 1.5e7, 0.5), verdict: { ok: true, how: "AI plausible", why: null } }); s.F.onMsg(s.mk(b58(MINT), "CURBIG")); s.adv(60000); let row = await topRound(s.F); assert.deepEqual(row.picks[0].bought, ["TOP-5-OPEN"]); assert.match(row.picks[0].why.join(), /fees under 1.5 SOL/);
  s = setup({ txs: coin(30, 1.5e7, 5), verdict: { ok: false, how: null, why: "weak story" } }); s.F.onMsg(s.mk(b58(MINT), "CURBIG")); s.adv(60000); row = await topRound(s.F); assert.deepEqual(row.picks[0].bought, []); assert.deepEqual(row.picks[0].why, ["story: weak story"]); assert.equal(s.F.pos.length, 0);
  s = setup({ txs: coin(30, 1.5e7, 5), verdict: null, link: null }); s.F.onMsg(s.mk(b58(MINT), "CURBIG")); s.adv(60000); row = await topRound(s.F); assert.deepEqual(row.picks[0].why, ["no tweet link"]); assert.equal(s.asked.length, 0);
});

test("top5 round: trades that do not add up to the curve → fees unknown → the fee book does not buy; holders still come from the holder list", async () => {
  const s = setup({ txs: coin(30, 1.5e7, 5), verdict: { ok: true, how: "AI strong", why: null } }); s.F.onMsg(s.mk(b58(MINT), "CUR0")); s.adv(60000); const row = await topRound(s.F); assert.match(row.picks[0].why[0], /fees not known \(trades read do not add up to the curve\)/); assert.equal(row.picks[0].rug.fees, null); assert.deepEqual(row.picks[0].bought, ["TOP-5-OPEN"]);
});

test("top5 holder list: the curve's own account is left out; the creator's balance against his launch buy says whether he sold; a failed holder read fails closed", async () => {
  const m = { mint: "M", bondingCurveKey: "CUR", traderPublicKey: "DEV", initialBuy: 2e7 };
  assert.deepEqual(holdersOf([{ owner: "CUR", amount: 8e14 }, { owner: "DEV", amount: 5e12 }, { owner: "A", amount: 1e14 }, { owner: "A", amount: 1e13 }, { owner: "Z", amount: 0 }], m, false), { holders: 2, more: false, top10: 0.115, devHolds: 0.005, devSoldPct: 0.75 });
  assert.equal(holdersOf([{ owner: "A", amount: 1e14 }], { ...m, initialBuy: 0 }, false).devSoldPct, 0);
  let s = setup({ txs: coin(30, 1.5e7, 5), verdict: { ok: true, how: "AI strong", why: null }, holders: HOLD(30, 1.5e7, 1e6) }); s.F.onMsg(s.mk(b58(MINT), "CURBIG")); s.adv(60000); let row = await topRound(s.F); assert.deepEqual(row.picks[0].why, ["creator has sold"]);
  s = setup({ txs: coin(30, 1.5e7, 5), verdict: { ok: true, how: "AI strong", why: null }, holders: "broken" }); s.F.onMsg(s.mk(b58(MINT), "CURBIG")); s.adv(60000); row = await topRound(s.F); assert.deepEqual(row.picks[0].why, ["holder list not readable"]); assert.equal(s.F.pos.length, 0);
});
