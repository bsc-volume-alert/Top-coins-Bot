import test from "node:test"; import assert from "node:assert/strict";
import { Census } from "../src/flip/census.mjs";
const mk = (over = {}) => { let t = 1_000_000; const rows = [], evs = []; const C = new Census({ now: () => t, solUsd: () => 100, write: (o) => rows.push(o), writeEvents: (o) => evs.push(o), ...over }); return { C, rows, evs, at: (s) => { t = 1_000_000 + s * 1000; }, t: () => t }; };
const coin = { mint: "M", sym: "X", name: "x", creator: "DEV", curve: "CUR", t0: 1_000_000, devSol: 2, devTok: 60e6, vS: 32, vT: 1.013e9 };
const ev = (C, t, o) => C.event("M", { slot: 10, idx: 0, sig: "s", ...o }, t());

test("census: fixed observations use only what was received by the deadline; windows; held-at-20 retention; outcomes after the reference", () => {
  const { C, rows, evs, at, t } = mk(); C.launch(coin); C.ready("M", t()); C.twitter("M", "link", t() + 900);
  at(5); ev(C, t, { buy: true, user: "A", sol: 1, tok: 30e6, vS: 33, vT: 0.983e9 });
  at(10); ev(C, t, { buy: true, user: "B", sol: 2, tok: 55e6, vS: 35, vT: 0.928e9 });
  at(20.2); C.tick(); at(25); ev(C, t, { buy: false, user: "A", sol: 0.5, tok: 15e6, vS: 34.5, vT: 0.943e9 }); // arrives after the 20 s deadline: not in the 20 s row
  const r = C.recs.get("M"); assert.equal(r.snaps[20].valid, true); assert.equal(r.snaps[20].nc.buyers, 2); assert.equal(r.snaps[20].nc.sell_sol, 0); assert.equal(r.snaps[20].tw, "link"); assert.equal(r.snaps[20].creator.sold_pct_of_first, 0);
  at(30.1); C.tick(); at(40); ev(C, t, { buy: true, user: "Z", sol: 20, tok: 300e6, vS: 54.5, vT: 0.643e9 }); at(60.5); C.tick(); assert.equal(r.snaps[30].win.sell_sol, 0.5); assert.equal(r.snaps[30].held20.still_half, 2); assert.equal(r.snaps[30].held20.kept_share, +((15e6 + 55e6) / 85e6).toFixed(3));
  assert.equal(r.snaps[60].win.new_buyers, 1); assert.equal(r.snaps[60].win.top_wallet_share, 1); assert.equal(r.refs[20].bar.first, "upper"); assert.equal(r.refs[20].bar.src, "exact"); assert.equal(r.refs[60].bar, null);
  at(100); ev(C, t, { buy: false, user: "DEV", sol: 3, tok: 60e6, vS: 51.5, vT: 0.703e9 });
  at(120.4); C.tick(); at(180.3); C.tick(); assert.equal(r.snaps[120].creator.sold_pct_of_first, 100); assert.equal(rows.length, 1); assert.equal(rows[0].kind, "early"); assert.equal(evs[0].ev.length, 5); assert.equal(rows[0].out[60].barrier.first, "not due");
  at(186); C.tick(); assert.equal(C.streaming("M", t()), false); assert.equal(r.streamEndWhy, "end of the 185 s stream");
});

test("census: a late or not-ready observation is marked, never replaced; sampled readings and migration are labelled; the final row at 60 min", async () => {
  const curves = { vS: 40, vT: 0.8e9, complete: false }; const { C, rows, at, t } = mk({ readCurves: async (k) => k.map(() => ({ ...curves })) }); C.launch(coin);
  at(22); C.tick(); assert.equal(C.recs.get("M").snaps[20].valid, false); assert.equal(C.recs.get("M").snaps[20].why, "taken late"); // not ready and 2 s late
  C.ready("M", t()); at(30.2); C.tick(); at(60.3); ev(C, t, { buy: true, user: "A", sol: 1, tok: 30e6, vS: 33, vT: 0.983e9 }); const r = C.recs.get("M");
  assert.equal(r.snaps[60].valid, true); assert.equal(r.snaps[60].nc.buyers, 0, "the event at 60.3 s came after the 60 s deadline"); assert.ok(!r.refs[20]); assert.ok(r.refs[60]);
  C.gap("M", "truncated log", t()); at(200); C.tick(); await new Promise((r) => setImmediate(r)); assert.equal(r.samples, 1); assert.equal(r.last.src, "sampled"); assert.equal(r.snaps[120].valid, false);
  curves.complete = true; at(230); C.tick(); await new Promise((r) => setImmediate(r)); assert.equal(r.mig.src, "sampled"); assert.equal(r.refs[60].c15.src, "migration"); assert.equal(r.refs[60].bar.first, "upper");
  at(3601); C.tick(); const f = rows.find((x) => x.kind === "final"); assert.ok(f); assert.equal(f.out[20].unknown, "no valid 20 s observation"); assert.equal(f.gaps.length, 1); assert.equal(C.recs.size, 0);
});
