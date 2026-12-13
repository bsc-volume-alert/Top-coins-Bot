// READ-ONLY (13 Dec 2026): everything the recorder saved for one coin (stream line, GMGN snapshots, filter decisions), plus what the 6–24 h
// filter (top 10 >= 14%, bundlers >= 5%, fees >= 10 SOL) would have said on each GMGN snapshot. usage: node burst_recmint.mjs <db> <mint prefix>
import { readFileSync } from "node:fs"; const P = process.argv[3] || "", say = console.log;
const R = readFileSync("/root/burst/data/record.jsonl", "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((r) => r && r.mint && r.mint.startsWith(P));
say(`records for ${P}: ${R.length}`);
for (const r of R) { const uk = new Date(r.t).toISOString().slice(11, 19);
  if (r.kind === "stream") say(`${uk} STREAM ${r.mint} created ${r.created ? new Date(r.created).toISOString() : "?"} (${r.created ? ((r.t - r.created) / 3600e3).toFixed(2) + " h" : "?"}) skipped=${r.skipped} 5m ${JSON.stringify(r.m5)} 15m ${JSON.stringify(r.m15)}`);
  else if (r.kind === "gmgn") { const i = r.info || {}, st = i.stat || {}, top10 = Number(st.top_10_holder_rate), b = Number(st.top_bundler_trader_percentage), f = Number(i.total_fee);
    const why = !Number.isFinite(top10) || !Number.isFinite(b) || !Number.isFinite(f) ? "no figures" : top10 < 0.14 ? "SKIP top10" : b < 0.05 ? "SKIP bundlers" : f < 10 ? "SKIP fees" : "PASS";
    say(`${uk} GMGN +${r.at}m ${r.err ? "error " + r.err : `sym ${i.symbol} top10 ${(top10 * 100).toFixed(2)}% bundlers ${(b * 100).toFixed(2)}% fees ${f} SOL holders ${st.holder_count} created ${i.creation_timestamp ? new Date(i.creation_timestamp * 1000).toISOString() : "?"} open ${i.open_timestamp ? new Date(i.open_timestamp * 1000).toISOString() : "?"} migrated ${i.migrated_timestamp ? new Date(i.migrated_timestamp * 1000).toISOString() : "?"} → filter would: ${why}`}`); }
  else say(`${uk} ${r.kind} ${JSON.stringify(r).slice(0, 300)}`); }
