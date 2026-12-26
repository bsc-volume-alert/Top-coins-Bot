// READ-ONLY: how many coins launched on Montra in the last N hours, by the creator's own buy, from the recorder's saved pool list (no chain calls).
// The recorder keeps every launch for 6 hours, so N above 5.9 is cut to 5.9. usage: <id> montra_launchcount.mjs DB [hours, default 5.9]
import { readFileSync } from "node:fs";
const DIR = process.env.MONTRA_DIR || "/root/montra-data", J = JSON.parse(readFileSync(`${DIR}/pools.json`, "utf8")), now = Date.now() / 1000, H = Math.min(5.9, Math.max(0.5, Number(process.argv[3]) || 5.9));
const all = Array.isArray(J.pools) ? J.pools : Array.isArray(J) ? J : Object.values(J.pools || J.coins || {}), uk = (t) => new Date(t * 1000).toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" });
const w = all.filter((c) => c && c.t && now - c.t <= H * 3600), dev = (c) => c.creatorBuyH || 0, B = [["no creator buy (under 0.05)", 0, 0.05], ["0.05 to under 4", 0.05, 4], ["4 to under 20", 4, 20], ["20 or more (the live rule)", 20, 1e9]];
console.log(`pools on file ${all.length} · oldest launch on file ${all.length ? uk(Math.min(...all.filter((c) => c?.t).map((c) => c.t))) : "-"} · window: last ${H} h (${uk(now - H * 3600)}–${uk(now)} UK)`);
console.log(`Montra launches in the window: ${w.length} (${(w.length / H).toFixed(0)} an hour)`);
for (const [lab, a, b] of B) { const g = w.filter((c) => dev(c) >= a && dev(c) < b); console.log(`  creator bought ${lab.padEnd(28)} ${String(g.length).padStart(5)} · reached $5K (hot) ${g.filter((c) => c.hot).length}`); }
console.log(`by hour (all / creator 4+ / creator 20+):`); for (let h = Math.ceil(H); h >= 1; h--) { const g = w.filter((c) => now - c.t <= h * 3600 && now - c.t > (h - 1) * 3600); console.log(`  ${uk(now - h * 3600)}–${uk(now - (h - 1) * 3600)}  ${String(g.length).padStart(4)} / ${String(g.filter((c) => dev(c) >= 4).length).padStart(3)} / ${String(g.filter((c) => dev(c) >= 20).length).padStart(3)}`); }
console.log(`20+ launches in the window: ${w.filter((c) => dev(c) >= 20).map((c) => `${c.sym || c.token?.slice(0, 8)} (${dev(c).toFixed(1)}, ${uk(c.t)})`).join(", ") || "none"}`);
