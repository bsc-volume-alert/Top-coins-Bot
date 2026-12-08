import test from "node:test"; import assert from "node:assert/strict";
import { LaunchLog } from "../src/flip/launchlog.mjs";
import { Flip } from "../src/flip/flip.mjs";

const rows = (out) => out.join("").split("\n").filter(Boolean).map((l) => JSON.parse(l));

test("launch log: every launch (incl. creator buy < 1 SOL) and every migration candidate is saved, unknown fields null, markers and counts", () => {
  const out = []; let t = 1000; const L = new LaunchLog({ append: (s) => out.push(s), now: () => t, timers: false });
  L.launch({ txType: "create", mint: "MINT_SMALL", traderPublicKey: "DEV1", signature: "SIG1", solAmount: 0.3, initialBuy: 1e7, bondingCurveKey: "CUR1", vSolInBondingCurve: 30.3, vTokensInBondingCurve: 1.06e9, marketCapSol: 28.6, uri: "https://ipfs.io/ipfs/x", symbol: "S", name: "Small" });
  t = 2000; L.launch({ txType: "create", mint: "MINT_NODEV", traderPublicKey: "DEV2", signature: "SIG2" });
  L.migration({ txType: "migrate", mint: "MINT_SMALL", pool: "POOL1", signature: "SIG3" });
  L.marker("disconnect", "closed");
  assert.equal(out.length, 0, "buffered until flush"); L.flush();
  const r = rows(out);
  assert.deepEqual(r.map((x) => x.k), ["marker", "launch", "launch", "migration_candidate", "marker"]);
  assert.equal(r[1].dev_sol, 0.3); assert.equal(r[1].creator, "DEV1"); assert.equal(r[1].rx, 1000); assert.equal(r[1].slot, null, "slot not sent by the feed → null");
  assert.equal(r[2].dev_sol, null, "missing creator buy → unknown, not 0"); assert.equal(r[2].uri, null);
  assert.equal(r[3].pool, "POOL1"); assert.equal(r[3].sig, "SIG3");
  assert.equal(r[4].what, "disconnect"); assert.equal(r[4].rx_so_far.launches, 2);
  assert.equal(L.st.launches_rx, 2); assert.equal(L.st.migrations_rx, 1); assert.equal(L.st.saved, 5); assert.equal(L.st.write_errors, 0);
});

test("launch log: a write error is counted, the lines are kept and written on the next flush; overflow is counted as dropped", () => {
  let fail = true; const out = []; const L = new LaunchLog({ append: (s) => { if (fail) throw new Error("disk full"); out.push(s); }, timers: false, maxPending: 4 });
  L.launch({ mint: "A" }); L.flush(); assert.equal(L.st.write_errors, 1); assert.equal(L.st.last_error, "disk full"); assert.equal(L.buf.length, 2);
  fail = false; L.flush(); assert.equal(rows(out).length, 2); assert.equal(L.st.saved, 2);
  for (let i = 0; i < 6; i++) L.launch({ mint: "B" + i }); assert.equal(L.st.dropped, 2); L.flush(); assert.equal(L.st.saved, 6);
});

test("launch log inside FLIP: a sub-1-SOL launch is logged but not watched; a migration is logged; trading unchanged", () => {
  const out = []; const launchlog = new LaunchLog({ append: (s) => out.push(s), timers: false });
  const f = new Flip({ launchlog, timers: false, now: () => 5000 });
  f.onMsg({ txType: "create", mint: "LOW", traderPublicKey: "D", solAmount: 0.2, initialBuy: 7e6, signature: "S1", bondingCurveKey: "C" });
  f.onMsg({ txType: "create", mint: "HIGH", traderPublicKey: "E", solAmount: 2, initialBuy: 6e7, signature: "S2", bondingCurveKey: "C2" });
  f.onMsg({ txType: "migrate", mint: "HIGH", pool: "P", signature: "S3" });
  launchlog.flush(); const r = rows(out).filter((x) => x.k !== "marker");
  assert.deepEqual(r.map((x) => [x.k, x.mint]), [["launch", "LOW"], ["launch", "HIGH"], ["migration_candidate", "HIGH"]]);
  assert.equal(f.coins.has("LOW"), false, "sub-1-SOL coin still not watched"); assert.equal(f.coins.has("HIGH"), true);
  assert.equal(f.st.launchlog.launches_rx, 2); assert.equal(f.st.creates, 2); assert.equal(f.st.migrations, 1);
});
