// READ-ONLY (8 Dec 2026): DEMAND-60 looks since the 8 Dec 02:00 UTC epoch, from flip-evals.jsonl — how many coins were decided, the reasons,
// how many failed only ONE condition (near misses, with the values), and every pass. No network, nothing written.
import { readFileSync } from "node:fs";
const F = "/mnt/volume_1794164707392/older/flip-evals.jsonl", EP = Date.UTC(2026, 11, 8, 2, 0, 0) - 30 * 60e3;
const rows = readFileSync(F, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((r) => r && r.rule === "DEMAND-60" && r.t >= EP);
const full = rows.filter((r) => r.kind === "pass" || !(r.why || []).some((w) => /past the decision|ledger not complete|not ready|migrated/.test(w)));
const iso = (t) => new Date(t).toISOString().slice(11, 19);
console.log(`DEMAND-60 looks since ${new Date(EP).toISOString()}: ${rows.length} · fully evaluated ${full.length} · passed ${rows.filter((r) => r.kind === "pass").length} · first ${rows.length ? iso(rows[0].t) : "-"} last ${rows.length ? iso(rows.at(-1).t) : "-"} UTC`);
const why = {}; for (const r of rows) for (const w of r.why || []) why[w] = (why[w] || 0) + 1; console.log("reasons (a coin can have several):", JSON.stringify(why));
const fw = {}; for (const r of full) for (const w of r.why || []) fw[w] = (fw[w] || 0) + 1; console.log("reasons among fully evaluated:", JSON.stringify(fw));
const nfail = {}; for (const r of full) { const n = (r.why || []).length; nfail[n] = (nfail[n] || 0) + 1; } console.log("fully evaluated by number of failed conditions:", JSON.stringify(nfail));
console.log("tw link among fully evaluated:", full.filter((r) => r.f?.tw).length);
for (const r of full.filter((r) => (r.why || []).length <= 1)) console.log(`${r.kind === "pass" ? "PASS" : "NEAR"} ${iso(r.t)} ${r.sym} ${r.mint} why=${JSON.stringify(r.why)} mc=${r.f?.mc} nb2060=${r.f?.nb2060} net2060=${r.f?.net2060} devSells20=${r.f?.devSellsBy20} tw=${r.f?.tw} dev=${r.f?.dev}`);
const q = (k) => { const v = full.map((r) => r.f?.[k]).filter((x) => typeof x === "number").sort((a, b) => a - b); return v.length ? `p50 ${v[Math.floor(v.length / 2)]} p90 ${v[Math.floor(v.length * 0.9)]} max ${v.at(-1)}` : "-"; };
console.log("fully evaluated — mc", q("mc"), "| nb2060", q("nb2060"), "| net2060", q("net2060"));
