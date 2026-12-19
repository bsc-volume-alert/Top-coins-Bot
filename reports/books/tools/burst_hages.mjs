// HOLDER RESEARCH — real wallet ages (18 Dec 2026, research only). For every coin collected in /root/burst-holders-full, the wallets that
// became NEW holders (signed, balance 0 → >0, not pool) from 5 min before to 5 min after our first buy. Age = first-ever transaction
// (Helius getTransactionsForAddress, signatures, oldest first, limit 1 → 10 credits). Seeds from the bot's wallet_ages.json cache. Research
// key only, resumable cache /root/burst-holders-full/ages.json (server-only, has addresses). usage: burst_hages.mjs DB start | status | run
import { readFileSync, writeFileSync, existsSync, copyFileSync, createReadStream } from "node:fs"; import { createInterface } from "node:readline"; import { execFileSync } from "node:child_process";
const H = "/root/burst-holders-full", AG = H + "/ages.json", ST = H + "/ages-state.json", me = new URL(import.meta.url).pathname;
const cmd = process.argv.slice(2).filter((x) => x !== "DB" && x !== "x" && !x.includes("/"))[0] || "status";
const st = () => { try { return JSON.parse(readFileSync(ST, "utf8")); } catch { return { wanted: 0, done: 0, credits: 0, errors: 0 }; } };
if (cmd === "status") { let pm = "?"; try { pm = JSON.parse(execFileSync("pm2", ["jlist"], { encoding: "utf8" })).find((p) => p.name === "burst-hages")?.pm2_env?.status || "not running"; } catch {} const s = st(); console.log(`process ${pm} · wallets wanted ${s.wanted} · aged ${s.done} · credits ~${s.credits} · errors ${s.errors} · ${s.last || ""}`); process.exit(0); }
if (cmd === "start") { copyFileSync(me, H + "/ages.mjs"); try { execFileSync("pm2", ["delete", "burst-hages"], { stdio: "ignore" }); } catch {} console.log(execFileSync("pm2", ["start", H + "/ages.mjs", "--name", "burst-hages", "--no-autorestart", "--", "x", "run"], { encoding: "utf8" }).slice(-160)); process.exit(0); }
const env = (f) => { try { return Object.fromEntries(readFileSync(f, "utf8").split("\n").map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/)).filter(Boolean).map((m) => [m[1], m[2]])); } catch { return {}; } };
const E = { ...env("/root/jd/.env"), ...env("/root/older/.env") }, RPC = "https://mainnet.helius-rpc.com/?api-key=" + E.HELIUS_API_KEY, RPS = 30;
const S = st(), save = () => writeFileSync(ST, JSON.stringify(S));
const A = (() => { try { return JSON.parse(readFileSync(AG, "utf8")); } catch { return {}; } })(); try { const b = JSON.parse(readFileSync("/root/burst/data/wallet_ages.json", "utf8")); for (const [w, t] of Object.entries(b)) A[w] ??= t; } catch {}
const T = readFileSync("/root/burst/data/trades.jsonl", "utf8").split("\n").map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((t) => t && !t.paper && t.fillT);
const first = new Map(); for (const t of T.sort((a, b) => a.fillT - b.fillT)) if (!first.has(t.mint)) first.set(t.mint, t.fillT);
const done = JSON.parse(readFileSync(H + "/state.json", "utf8")).done, want = new Set();
for (const mint of Object.keys(done)) { const fill = first.get(mint), f = `${H}/ev/${mint}.jsonl`; if (!fill || !existsSync(f)) continue; const R = [], cnt = new Map();
  for await (const l of createInterface({ input: createReadStream(f), crlfDelay: Infinity })) { if (!l) continue; let r; try { r = JSON.parse(l); } catch { continue; } R.push(r); for (const e of r.ev) cnt.set(e[0], (cnt.get(e[0]) || 0) + 1); }
  for (const r of R) { if (r.t < fill - 300e3 || r.t > fill + 300e3) continue; for (const [o, pre, post, , sg] of r.ev) if (sg && pre === 0 && post > 0 && (cnt.get(o) || 0) <= R.length * 0.2 && A[o] == null) want.add(o); } }
S.wanted = want.size; save(); const L = [...want]; let qi = 0, last = 0; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function age(w) { for (let a = 0; a < 4; a++) { const slot = Math.max(Date.now(), last + 1000 / RPS); last = slot; if (slot > Date.now()) await sleep(slot - Date.now());
    try { const r = await (await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getTransactionsForAddress", params: [w, { transactionDetails: "signatures", limit: 1, sortOrder: "asc" }] }) })).json();
      S.credits += 10; if (r.error) throw new Error(r.error.message); const b = r.result?.data?.[0]?.blockTime; return Number.isSafeInteger(b) ? b * 1000 : 0; } catch { S.errors++; await sleep(1000 * (a + 1)); } } return null; }
await Promise.all(Array.from({ length: 12 }, async () => { while (qi < L.length) { const w = L[qi++]; const t = await age(w); if (t != null) A[w] = t; S.done++; if (S.done % 500 === 0) { writeFileSync(AG, JSON.stringify(A)); S.last = new Date().toISOString().slice(11, 16); save(); } } }));
writeFileSync(AG, JSON.stringify(A)); S.last = "finished " + new Date().toISOString().slice(0, 16); save(); console.log("done", S.done);
