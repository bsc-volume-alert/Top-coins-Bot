// READ-ONLY, no chain calls: a random sample of rows from the saved second-system launch dataset (research/sys2_launches.json), so the owner can check them himself.
// usage: <id> montra_sys2sample.mjs DB [how many=12]
import { readFileSync } from "node:fs";
const DIR = process.env.MONTRA_DIR || "/root/montra-data", N = Number(process.argv[3] || 12), D = JSON.parse(readFileSync(`${DIR}/research/sys2_launches.json`, "utf8")), R = D.rows;
const uk = (t) => new Date(t * 1000).toLocaleString("en-GB", { timeZone: "Europe/London", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }), mins = (s) => (s == null ? "no single big creator sale seen" : s < 90 ? s + " s" : (s / 60).toFixed(1) + " min");
const row = (r) => `${r[0]} · launched ${uk(r[2])} · creator paid ${r[3].toFixed(1)} HYPE for ${(r[4] * 100).toFixed(1)}% of supply · outside buys/sells in 60 s ${r[6]} / ${r[7]} · trades in 30 min ${r[11]} · peak ${r[12].toFixed(2)}× the launch price at ${mins(r[13])} · at 60 s ${r[14].toFixed(2)}× · at 30 min ${r[15].toFixed(2)}× · creator's big sale after ${mins(r[16])}${r[17] != null ? ` for ${r[17].toFixed(1)} HYPE` : ""}`;
console.log(`dataset: ${R.length} launches, every pool created on the second PoolManager between ${uk(Math.min(...R.map((r) => r[2])))} and ${uk(Math.max(...R.map((r) => r[2])))} UK that was at least 31 min old`);
const pick = [...R].map((r) => [Math.random(), r]).sort((a, b) => a[0] - b[0]).slice(0, N).map((x) => x[1]).sort((a, b) => a[2] - b[2]);
console.log(`\n== ${N} launches picked at random (not chosen for being runners)`); for (const r of pick) console.log("  " + row(r));
console.log("\n== the 6 quietest (fewest trades in 30 min)"); for (const r of [...R].sort((a, b) => a[11] - b[11]).slice(0, 6)) console.log("  " + row(r));
console.log("\n== the launches where the creator did NOT buy 20+ HYPE (" + R.filter((r) => r[3] < 20).length + ")"); for (const r of R.filter((r) => r[3] < 20).slice(0, 21)) console.log("  " + row(r));
const h = (a, z) => R.filter((r) => r[12] >= a && r[12] < z).length; console.log(`\npeak within 30 min ÷ launch price, all ${R.length}: never above 1.2× ${h(0, 1.2)} · 1.2–2× ${h(1.2, 2)} · 2–3× ${h(2, 3)} · 3–5× ${h(3, 5)} · 5–10× ${h(5, 10)} · 10×+ ${h(10, 1e9)}`);
console.log(`price at 30 min ÷ launch price: under 0.2× ${R.filter((r) => r[15] < 0.2).length} · 0.2–0.5× ${R.filter((r) => r[15] >= 0.2 && r[15] < 0.5).length} · 0.5–1× ${R.filter((r) => r[15] >= 0.5 && r[15] < 1).length} · 1× or more ${R.filter((r) => r[15] >= 1).length}`);
