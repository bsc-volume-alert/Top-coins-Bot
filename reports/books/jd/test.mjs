// offline test of the engine with a fake clock and made-up transactions (no network)
import { Engine, MAP, CFG, WSOL, buyQ } from "./engine.mjs"; import assert from "node:assert";
let now = 1e12; const q = []; const later = (f, ms) => q.push({ at: now + ms, f }); const run = (to) => { for (;;) { q.sort((a, b) => a.at - b.at); if (!q.length || q[0].at > to) break; const x = q.shift(); now = x.at; x.f(); } now = to; };
const trades = [], alerts = []; let subs = [];
const mk = () => new Engine({ now: () => now, later, onTrade: (t) => trades.push(t), onAlert: (a) => alerts.push(a), subMint: (m) => subs.push(m) });
const L = MAP.seedLaunchers[0], CURVE = "CURVE1";
let nsig = 0; const state = {};
const tx = (mint, who, dTok, slot, { create = false, sol = null } = {}) => { const T0 = state[mint] ?? 1e9 - 73e6 + 0; const pre = create ? [] : [{ mint, owner: CURVE + mint, uiTokenAmount: { uiAmount: state[mint] } }, { mint, owner: who, uiTokenAmount: { uiAmount: 5e6 } }];
  const T1 = create ? 793e6 * 1 + 207e6 - 73e6 * 0 - 0 : state[mint] - dTok; state[mint] = create ? 9.3e8 : T1;
  const post = [{ mint, owner: CURVE + mint, uiTokenAmount: { uiAmount: state[mint] } }, { mint, owner: who, uiTokenAmount: { uiAmount: create ? 0 : 5e6 + dTok } }];
  const s = sol ?? (dTok > 0 ? -1 : 1); return { signature: "s" + nsig++, slot, message: { accountKeys: [{ pubkey: who, signer: true }, { pubkey: CURVE + mint, signer: false }] }, meta: { err: null, preBalances: [5e9, 1e9], postBalances: [5e9 + s * 1e9, 1e9 - s * 1e9], preTokenBalances: pre, postTokenBalances: post } }; };
// 1) launch, 3 outsiders early, cluster at 5 s → A and B both fill and sell on the cluster
let e = mk(); e.onTx(tx("M1", L, 0, 100, { create: true })); assert.equal(e.st.creates, 1); assert.deepEqual(subs, ["M1"]);
run(now + 300); e.onTx(tx("M1", "out1", 2e6, 101)); run(now + 200); e.onTx(tx("M1", "out2", 2e6, 101)); run(now + 200); e.onTx(tx("M1", "out3", 2e6, 102));
run(now + 4300); const T5 = now; for (const w of [MAP.A[0], MAP.A[1], MAP.B[0]]) e.onTx(tx("M1", w, 3e7, 112)); assert.ok(e.coins.get("M1").cluster);
run(now + 9000); e.onTx(tx("M1", MAP.B[0], -3e7, 130)); run(now + 80000);
const by = (b, m) => trades.filter((t) => t.book === b && t.mint === m);
const a = by("A", "M1")[0], b = by("B", "M1")[0], d = by("D", "M1")[0]; console.log(a, b, d);
assert.equal(a.why, "cluster seen"); assert.equal(a.entryMs, 1600); assert.ok(a.pnl > 0); assert.equal(b.why, "cluster seen"); assert.equal(b.entryMs, 1600); assert.equal(d.skip, true);
// 2) launch with no outsiders and no cluster → A times out at 16 s, B skipped
e = mk(); e.onTx(tx("M2", L, 0, 200, { create: true })); run(now + 30000); assert.equal(by("A", "M2")[0].why, "16 s timeout"); assert.ok(by("A", "M2")[0].pnl < 0); assert.ok(by("B", "M2")[0].skip);
// 3) cluster before the buy → A skipped
e = mk(); e.onTx(tx("M3", L, 0, 300, { create: true })); run(now + 400); for (const w of [MAP.A[0], MAP.A[1], MAP.A[3]]) e.onTx(tx("M3", w, 3e7, 301)); run(now + 60000); assert.ok(by("A", "M3")[0].skip);
// 4) Book D: unknown creator, 2 group-B wallets in one slot, price dips 9 s later, group B sells → D trade
e = mk(); state.M4 = 6e8; e.onTx(tx("M4", MAP.B[0], 3e7, 400)); e.onTx(tx("M4", MAP.B[1], 3e7, 400)); assert.ok(e.coins.get("M4").cluster); run(now + 9000); e.onTx(tx("M4", "dumper", -9e7, 420)); run(now + 3000); e.onTx(tx("M4", "buyer", 6e7, 425)); run(now + 2000); e.onTx(tx("M4", MAP.B[0], -3e7, 430)); run(now + 60000);
const d4 = by("D", "M4")[0]; console.log(d4); assert.equal(d4.why, "group B sold"); assert.ok(d4.better >= 1.1);
// 5) rule E: 3 cluster hits on creator X → eligible
e = mk(); e.creatorOf = async () => "CREATORX"; for (const m of ["N1", "N2", "N3"]) { state[m] = 6e8; e.onTx(tx(m, MAP.B[0], 3e7, 500)); e.onTx(tx(m, MAP.B[2], 3e7, 500)); await new Promise((r) => setTimeout(r, 5)); } assert.ok(e.launchers.has("CREATORX")); assert.ok(alerts.some((x) => x.kind === "launcher added"));
// 6) cold guard
e = mk(); for (let i = 0; i < 10; i++) { e.onTx(tx("C" + i, L, 0, 600 + i, { create: true })); run(now + 90000); } assert.equal(e.eligible(L), "cold"); e.onTx(tx("C10", L, 0, 700, { create: true })); run(now + 100); assert.ok(by("A", "C10")[0].why.includes("cold"));
for (const w of [MAP.A[0], MAP.A[1], MAP.B[0]]) e.onTx(tx("C10", w, 3e7, 701)); assert.equal(e.eligible(L), "ok");
console.log("ALL TESTS PASS", trades.length, "records");
