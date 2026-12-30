// Regression tests for burst_hlib confirmPath (ChatGPT review 4). Run: node test_hlib.mjs
import { confirmPath } from "./burst_hlib.mjs"; let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log("FAIL " + m); } else console.log("ok   " + m); };
const series = (vals) => vals.map((v, i) => [i * 1000, v]);
{ const p = confirmPath(series([...Array(6).fill(1), ...Array(94).fill(0.1)]), 1); ok(p.length && Math.abs(p.at(-1)[1] - 0.1) < 1e-9, "6 prints at 1x then 94 at 0.1x → crash confirmed at 0.1x"); }
{ const p = confirmPath(series([1, 1, 1, 50, 1, 1, 1]), 1); ok(p.every(([, v]) => v < 2), "isolated 50x bad print rejected"); }
{ const p = confirmPath(series([1, 1, 1, 3e9, 3e9, 3e9, 1, 1, 1]), 1); ok(p.every(([, v]) => v < 2), "3-print bad cluster at 3e9x rejected (needs 6)"); }
{ const p = confirmPath(series([1, 1, 1, 30, 30, 30, 30, 30, 30, 30]), 1); ok(p.at(-1)[1] === 30, "sustained real 30x jump accepted after 6 prints"); }
{ const p = confirmPath(series([1, 1, 1, 0.5, 0.5, 0.5]), 1); ok(p.at(-1)[1] === 0.5, "ordinary 50% fall confirmed"); }
process.exit(fail ? 1 : 0);
