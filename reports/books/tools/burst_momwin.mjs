// READ-ONLY (14 Dec 11:57): Momentum/Independent trades split by the window that qualified, and by age; which would pass the proposed sharper rule.
import { readFileSync } from "node:fs"; const say = console.log;
const T = readFileSync("/root/burst/data/trades.jsonl", "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((t) => t && !t.paper && t.signal?.book && t.signal.book !== "classic");
const line = (n, a) => { const s = a.reduce((x, t) => x + Number(t.pnl), 0); say(`${n.padEnd(34)} ${String(a.length).padStart(3)} trades · ${String(a.filter((t) => t.pnl > 0).length).padStart(2)} won · net ${s >= 0 ? "+" : ""}${s.toFixed(4)} SOL · best ${a.length ? Math.max(...a.map((t) => Number(t.pnl))).toFixed(4) : "-"}`); };
const fastest = (t) => Math.min(...(t.signal.qualifyingWindows || [t.signal.windowS || 999]));
for (const w of [3, 10, 30, 60, 300]) line(`fastest qualifying window ${w}s`, T.filter((t) => fastest(t) === w));
line("only 5-min window (dropped by plan)", T.filter((t) => fastest(t) === 300));
line("1-min or faster", T.filter((t) => fastest(t) <= 60));
const age = (t) => (t.t - t.created) / 3600e3;
line("5-min only, coin under 24 h", T.filter((t) => fastest(t) === 300 && age(t) < 24)); line("5-min only, coin 24 h+", T.filter((t) => fastest(t) === 300 && age(t) >= 24));
line("≤1 min, coin under 24 h", T.filter((t) => fastest(t) <= 60 && age(t) < 24)); line("≤1 min, coin 24 h+", T.filter((t) => fastest(t) <= 60 && age(t) >= 24));
line("net ≥ 20 SOL at signal", T.filter((t) => t.signal.net >= 20)); line("net < 20 SOL at signal", T.filter((t) => t.signal.net < 20));
say("\nwinners:"); for (const t of T.filter((t) => t.pnl > 0)) say(`  ${t.sym} · ${age(t).toFixed(1)} h · windows ${JSON.stringify(t.signal.qualifyingWindows)} · buyers ${t.signal.buyers} · net ${Number(t.signal.net).toFixed(1)} · +${Number(t.pnl).toFixed(4)}`);
