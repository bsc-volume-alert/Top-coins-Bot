// READ-ONLY (owner 11 Dec 2026 10:22 UK, screenshot of the empty "Fastest movers — coins 6 to 24 hours old" box: "why is that?"):
// list every coin the server knows that is 6 to 24 hours old (our own Montra-HYPE pools, the chain book's keep list, GMGN's list) with its value,
// so we can see whether the box is empty because nothing qualifies or because of a fault. Reads files only + one public price call; no key; changes nothing.
// usage: node montra_band.mjs DB [minHours=6] [maxHours=24]
import { readFileSync } from "node:fs";
process.on("uncaughtException", (e) => { console.log("error:", String(e?.message || e).slice(0, 120)); process.exit(0); });
process.on("unhandledRejection", (e) => { console.log("error:", String(e?.message || e).slice(0, 120)); process.exit(0); });
const DIR = "/root/montra-data", J = (f) => { try { return JSON.parse(readFileSync(`${DIR}/${f}`, "utf8")); } catch { return null; } };
const lo = (+process.argv[3] || 6) * 3600, hi = (+process.argv[4] || 24) * 3600, T = Date.now() / 1000;
let hype = 0; try { const r = await fetch("https://api.hyperliquid.xyz/info", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "allMids" }), signal: AbortSignal.timeout(10000) }); hype = Number((await r.json()).HYPE) || 0; } catch {}
const P = (J("pools.json") || {}).pools || [], C = J("chain.json") || {}, top = J("top.json") || {}, K = (n) => "$" + (n >= 1000 ? (n / 1000).toFixed(1) + "K" : Math.round(n)), age = (t) => ((T - t) / 3600).toFixed(1) + " h";
console.log(`HYPE $${hype} · our Montra-HYPE pools followed: ${P.length} (hot ${P.filter((c) => c.hot).length}) · chain book keep list: ${(C.keep || []).length} · GMGN list: ${(top.list || []).length} coins, read ${top.t ? age(top.t) + " ago" : "?"}`);
const band = P.filter((c) => c.t && T - c.t >= lo && T - c.t < hi);
console.log(`\n[our own pools ${lo / 3600}–${hi / 3600} h old] ${band.length} launched in that window · reached $5K (hot): ${band.filter((c) => c.hot).length}`);
const rows = band.map((c) => ({ ...c, usd: (c.mc || 0) * hype })).sort((a, b) => b.usd - a.usd).slice(0, 15);
for (const c of rows) console.log(`  ${(c.sym || "?").padEnd(12)} ${K(c.usd).padStart(8)} now · age ${age(c.t)} · hot ${c.hot ? "yes" : "no"} · last trade ${c.lastT ? age(c.lastT) + " ago" : "?"} · ${c.token}`);
console.log(`  worth $10K+ now: ${band.filter((c) => (c.mc || 0) * hype >= 10000).length} · worth $8K+ (chain book level): ${band.filter((c) => (c.mc || 0) * hype >= 8000).length}`);
const allAges = P.filter((c) => c.t && (c.mc || 0) * hype >= 10000).map((c) => ({ ...c, usd: c.mc * hype })).sort((a, b) => b.t - a.t);
console.log(`\n[all our own pools worth $10K+ now, newest first] ${allAges.length}`); for (const c of allAges.slice(0, 12)) console.log(`  ${(c.sym || "?").padEnd(12)} ${K(c.usd).padStart(8)} · age ${age(c.t)}`);
const g = (top.list || []).filter((x) => x.born && T - x.born >= lo && T - x.born < hi);
console.log(`\n[GMGN list ${lo / 3600}–${hi / 3600} h old] ${g.length}`); for (const x of g) console.log(`  ${String(x.sym).padEnd(12)} ${K(x.mc).padStart(8)} · age ${age(x.born)} · 1 h ${x.pc1 ?? "?"}% · pad ${x.pad || "?"} · ${x.token}`);
const nb = (top.list || []).filter((x) => !x.born); console.log(`GMGN coins with no launch time (cannot be placed in any age box): ${nb.length}${nb.length ? " — " + nb.slice(0, 12).map((x) => x.sym).join(", ") : ""}`);
const young = (top.list || []).filter((x) => x.born && T - x.born < lo); console.log(`GMGN coins younger than ${lo / 3600} h: ${young.length}${young.length ? " — " + young.map((x) => `${x.sym} ${K(x.mc)} ${age(x.born)}`).join(", ") : ""}`);
