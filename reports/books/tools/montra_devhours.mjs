// ELYSIUM: paper result of the creator-20+ book (card DEV20-NOW) over the last N hours, per exit. Reads the recorder's saved state only — no chain calls.
// usage: <id> montra_devhours.mjs DB [hours=10]
import { readFileSync } from "node:fs";
const DIR = process.env.MONTRA_DIR || "/root/montra-data", H = Number(process.argv[3] || 10), now = Date.now() / 1000, from = now - H * 3600;
const S = JSON.parse(readFileSync(`${DIR}/state.json`, "utf8")), pos = S.pos || [], coins = S.coins || {};
const uk = (t) => new Date(t * 1000).toLocaleString("en-GB", { timeZone: "Europe/London", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const sym = (p) => p.sym || p.token.slice(0, 8);
console.log(`recorder saved ${uk(S.saved || now)} UK · window: last ${H} h (from ${uk(from)} UK) · 1 HYPE a buy · paper`);
for (const card of ["DEV20-NOW", "DEV10-NOW", "DEV4-NOW"]) { const exits = [...new Set(pos.filter((p) => p.card === card).map((p) => p.exit))]; if (!exits.length) continue; console.log(`\n== ${card}`);
  for (const ex of exits) { const all = pos.filter((p) => p.card === card && p.exit === ex && p.state !== "pending"), ps = all.filter((p) => (p.tDec || p.tIn || 0) >= from), cl = ps.filter((p) => p.state === "closed"), pn = cl.map((p) => p.outH - p.hypeIn), net = pn.reduce((a, b) => a + b, 0);
    const allCl = all.filter((p) => p.state === "closed"), allNet = allCl.reduce((a, p) => a + p.outH - p.hypeIn, 0), first = all.length ? Math.min(...all.map((p) => p.tDec || p.tIn || now)) : null;
    console.log(`  exit ${ex.padEnd(8)} last ${H} h: ${ps.length} buys (${ps.length - cl.length} open) · ${pn.filter((v) => v > 0).length} won · net ${net >= 0 ? "+" : ""}${net.toFixed(2)} HYPE   |   all time: ${all.length} buys · ${allCl.filter((p) => p.outH > p.hypeIn).length} won · ${allNet >= 0 ? "+" : ""}${allNet.toFixed(2)}${first ? ` · since ${uk(first)}` : ""}`); }
  if (card === "DEV20-NOW") { const by = new Map(); for (const p of pos.filter((p) => p.card === card && p.state !== "pending" && (p.tDec || p.tIn || 0) >= from)) { const k = p.token; if (!by.has(k)) by.set(k, { t: p.tDec || p.tIn, s: sym(p), r: {} }); by.get(k).r[p.exit] = p.state === "closed" ? (p.outH - p.hypeIn) : null; }
    console.log("  coin by coin (time UK · result per exit):"); for (const v of [...by.values()].sort((a, b) => a.t - b.t)) console.log(`   ${uk(v.t)}  ${String(v.s).padEnd(12)} ${Object.entries(v.r).map(([e, x]) => `${e} ${x == null ? "open" : (x >= 0 ? "+" : "") + x.toFixed(2)}`).join(" · ")}`); } }
