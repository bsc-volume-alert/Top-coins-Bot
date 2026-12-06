// READ-ONLY: print the Montra recorder's saved records (/root/montra-data/state.json) for analysis — status, counts per hour,
// and every recorded coin with its $20K / $50K snapshots and outcome. usage: node montra_dump.mjs DB [hours back, default 24]
import { readFileSync } from "node:fs";
const H = Number(process.argv[3]) || 24; let s; try { s = JSON.parse(readFileSync("/root/montra-data/state.json", "utf8")); } catch (e) { console.log("no recorder data:", e.message); process.exit(0); }
const st = s.stats || {}; console.log(`recorder started ${new Date(st.started * 1000).toISOString()} · saved ${new Date(s.saved * 1000).toISOString()} · lag ${Math.round(st.lagS)} s · rpc ${st.rpc} (errors ${st.rpcErr}) · explorer ${st.exp} (429s ${st.exp429}) · HYPE ${st.hype}`);
for (const [h, v] of Object.entries(s.hours || {}).sort().slice(-H)) console.log(`hour ${h} ${JSON.stringify(v)}`);
const cut = Date.now() / 1000 - H * 3600; const coins = Object.values(s.coins || {}).filter((r) => r.launchT >= cut).sort((a, b) => a.launchT - b.launchT);
console.log(`\n${coins.length} recorded coins (JSON lines):`); for (const r of coins) console.log(JSON.stringify(r));
