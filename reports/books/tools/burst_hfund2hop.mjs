// TWO-HOP FUNDING (18 Dec 2026, research only — brief §7B "follow at least two hops for material non-service sources").
// For every PRIVATE funder (ordinary wallet, not a program account, funded ≤ 50 of our buyers in total) found in funders2/funders3, fetch
// the latest incoming native-SOL transfer dated ≤ the FIRST time that funder paid any of our buyers (so the hop is as-of before every edge
// it explains). One getTransfersByAddress call each (10 credits). Server-only cache /root/burst-holders-full/funders_hop2.json
// funder → { g, tg, ok, firstOut }. HOP2_RPS default 20 (other research jobs are finished). usage: burst_hfund2hop.mjs DB start|status|stop|run
import { readFileSync, writeFileSync, copyFileSync } from "node:fs"; import { execFileSync } from "node:child_process";
const H = "/root/burst-holders-full", FJ = H + "/funders_hop2.json", ST = H + "/hop2-state.json", me = new URL(import.meta.url).pathname, NAME = "burst-hop2";
const cmd = process.argv.slice(2).filter((x) => x !== "DB" && x !== "x" && !x.includes("/"))[0] || "status";
const st = () => { try { return JSON.parse(readFileSync(ST, "utf8")); } catch { return { wanted: 0, done: 0, credits: 0, errors: 0 }; } };
if (cmd === "status") { let pm = "?"; try { pm = JSON.parse(execFileSync("pm2", ["jlist"], { encoding: "utf8" })).find((p) => p.name === NAME)?.pm2_env?.status || "not running"; } catch {} const s = st(); console.log(`process ${pm} · funders wanted ${s.wanted} · done ${s.done} · credits ~${s.credits} · errors ${s.errors} · ${s.last || ""}`); process.exit(0); }
if (cmd === "stop") { try { execFileSync("pm2", ["delete", NAME], { stdio: "ignore" }); } catch {} console.log("stopped"); process.exit(0); }
if (cmd === "start") { copyFileSync(me, H + "/hop2.mjs"); try { execFileSync("pm2", ["delete", NAME], { stdio: "ignore" }); } catch {} console.log(execFileSync("pm2", ["start", H + "/hop2.mjs", "--name", NAME, "--no-autorestart", "--", "x", "run"], { encoding: "utf8" }).slice(-160)); process.exit(0); }
const env = (f) => { try { return Object.fromEntries(readFileSync(f, "utf8").split("\n").map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/)).filter(Boolean).map((m) => [m[1], m[2]])); } catch { return {}; } };
const E = { ...env("/root/jd/.env"), ...env("/root/older/.env") }, RPC = "https://mainnet.helius-rpc.com/?api-key=" + E.HELIUS_API_KEY, RPS = Number(process.env.HOP2_RPS || 20);
const load = (f) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return {}; } };
const S = st(), save = () => writeFileSync(ST, JSON.stringify(S)), F = load(FJ), F2 = load(H + "/funders2.json"), F3 = load(H + "/funders3.json"), OWN = load(H + "/owners.json");
const prog = (a) => OWN[a] !== undefined && OWN[a] !== "system" && OWN[a] !== "none";
const fan = new Map(), firstOut = new Map(), edge = (w, f, t) => { if (!f || !t || prog(f)) return; if (!fan.has(f)) fan.set(f, new Set()); fan.get(f).add(w); firstOut.set(f, Math.min(firstOut.get(f) ?? Infinity, t)); };
for (const [w, v] of Object.entries(F2)) { edge(w, v.f0, v.t0); edge(w, v.fr, v.tr); } for (const [k, x] of Object.entries(F3)) edge(k.split("|")[0], x.fr, x.tr);
const L = [...fan].filter(([f, s]) => s.size <= 50 && !F[f]).map(([f]) => [f, firstOut.get(f)]); S.wanted = L.length + Object.keys(F).length; save();
let qi = 0, last = 0; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function call(params) { for (let a = 0; a < 4; a++) { const slot = Math.max(Date.now(), last + 1000 / RPS); last = slot; if (slot > Date.now()) await sleep(slot - Date.now());
    try { const r = await (await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getTransfersByAddress", params }) })).json(); S.credits += 10; if (r.error) throw new Error("rpc error"); return r.result?.data || []; } catch { S.errors++; await sleep(1000 * (a + 1)); } } return null; }
await Promise.all(Array.from({ length: 10 }, async () => { while (qi < L.length) { const [f, t] = L[qi++];
  const b = await call([f, { direction: "in", mint: "So11111111111111111111111111111111111111111", sortOrder: "desc", limit: 5, filters: { blockTime: { lte: Math.floor(t / 1000) } } }]);
  const x = (b || []).find((y) => y.toUserAccount === f && y.fromUserAccount && y.fromUserAccount !== f);
  F[f] = { g: x?.fromUserAccount ?? null, tg: x?.blockTime ? x.blockTime * 1000 : null, ok: b != null, firstOut: t };
  S.done++; if (S.done % 500 === 0) { writeFileSync(FJ, JSON.stringify(F)); S.last = new Date().toISOString().slice(11, 16); save(); } } }));
writeFileSync(FJ, JSON.stringify(F)); S.last = "finished " + new Date().toISOString().slice(0, 16); save(); console.log("done", S.done);
