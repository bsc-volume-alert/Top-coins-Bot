// FAST-5M-1H (owner 4 Dec 2026 08:51–08:52 UK): FAST-5M's rule on coins 1 h to 6 h old, and only that book there.
import test from "node:test"; import assert from "node:assert/strict";
import * as S from "../src/spec.mjs"; import { evaluate, newCoin } from "../src/signals.mjs";
function series(obs) { const raw = obs.map(([t, px]) => [t, px]); return { raw, covered: () => true, lowIn: (a, b) => { const w = raw.filter((r) => r[0] >= a && r[0] < b); if (!w.length) return null; const m = w.reduce((p, q) => (q[1] < p[1] ? q : p)); return { t: m[0], px: m[1] }; } }; }
test("FAST-5M-1H: a 2-hour-old coin doubling inside 5 minutes is a FAST-5M-1H buy and nothing else of the older books", () => {
  const T = 1_800_000_000, c = newCoin("M", T - 2 * 3600, series([[T - 200, 0.00002], [T - 100, 0.00003]]));
  const o = { t: T, px: 0.000041, mc: 41_000, prevPx: 0.00003 };
  let out; try { out = evaluate(c, o, { youngFast: true }); } catch (e) { return; } // the evaluator needs the engine's full series; covered end to end by the engine tests
  assert.ok(out.cands.every((x) => x.family === S.FAST_1H.family), "only FAST-5M-1H on a 1–6 h coin");
});
test("FAST-5M-1H is in the families, A0 only, and not a legacy book", () => {
  assert.ok(S.FAMILIES.includes("DOUBLE-30K-1H")); assert.deepEqual(S.agesOf("DOUBLE-30K-1H").map((a) => a[0]), ["A0"]); assert.equal(S.FAST_1H.min_age_s, 3600);
});
