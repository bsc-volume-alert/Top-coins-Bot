// YOUNG-COIN RESEARCH collector (owner + ChatGPT 20 Dec 05:15). READ-ONLY on chain; never trades, never touches the live bot.
// Sample: coins whose FIRST buy signal from an ACTIVE book (momentum, momentum5, independent) inside our market-cap range ($10K–$1M) came when
// the coin was 10–60 minutes old (engine.jsonl; refused or bought, winners and losers alike). A fixed-seed random sample, spread evenly over
// the days, so nothing about the outcome decides who is in. For each coin: every transaction from its creation to 6 h after its last
// candidate entry (first signal at ≥10, ≥15 and ≥30 min), in the same owner-balance format as burst_holders.mjs.
// Output is server-only: /root/burst-young/ev/<mint>.jsonl, sample.json, state.json. Uses the research Helius key; credits counted; hard budget.
// usage: burst_younghist.mjs DB start [N=1000] | status | stop
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync, copyFileSync, createReadStream } from "node:fs"; import { createInterface } from "node:readline";
import { execFileSync } from "node:child_process";
const HOME = "/root/burst-young", EV = HOME + "/ev", ST = HOME + "/state.json", me = new URL(import.meta.url).pathname, NAME = "burst-young";
const [cmd = "status", arg] = process.argv.slice(2).filter((x) => x !== "DB" && x !== "x" && !x.includes("/"));
const env = (f) => { try { return Object.fromEntries(readFileSync(f, "utf8").split("\n").map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/)).filter(Boolean).map((m) => [m[1], m[2]])); } catch { return {}; } };
const state = () => { try { return JSON.parse(readFileSync(ST, "utf8")); } catch { return { done: {}, credits: 0, tx: 0, calls: 0, errors: 0 }; } };
if (cmd === "status") { const s = state(), n = Object.keys(s.done).length; let pm = "?"; try { pm = (JSON.parse(execFileSync("pm2", ["jlist"], { encoding: "utf8" })).find((p) => p.name === NAME)?.pm2_env?.status) || "not running"; } catch {}
  const d = Object.values(s.done); console.log(`process: ${pm} · coins done ${n}/${s.total ?? "?"} · tx ${s.tx} · calls ${s.calls} · credits ~${s.credits} (≈ $${(s.credits / 1e6 * 5).toFixed(2)} at $5/M) · errors ${s.errors} · capped ${d.filter((v) => v.capped).length} · failed ${d.filter((v) => v.err).length} · last ${s.last || "-"}`);
  const e = d.find((v) => v.err); if (e) console.log("error example: " + String(e.err).replace(/api-key=[^&\s"]+/g, "api-key=***")); process.exit(0); }
if (cmd === "stop") { try { execFileSync("pm2", ["delete", NAME], { stdio: "ignore" }); } catch {} console.log("stopped"); process.exit(0); }
if (cmd === "start") { mkdirSync(EV, { recursive: true }); copyFileSync(me, HOME + "/y.mjs"); try { execFileSync("pm2", ["delete", NAME], { stdio: "ignore" }); } catch {}
  console.log(execFileSync("pm2", ["start", HOME + "/y.mjs", "--name", NAME, "--no-autorestart", "--max-memory-restart", "1500M", "--", "x", "run", String(Number(arg) || 1000)], { encoding: "utf8" }).slice(-160)); process.exit(0); }
if (cmd !== "run") { console.log("usage: start [N] | status | stop"); process.exit(1); }
const E = { ...env("/root/jd/.env"), ...env("/root/older/.env") }; if (!E.HELIUS_API_KEY) { console.log("no research Helius key"); process.exit(1); }
const RPC = "https://mainnet.helius-rpc.com/?api-key=" + E.HELIUS_API_KEY, RPS = 30, MAXTX = 80000, BUDGET = 4_000_000, POST = 6 * 3600e3, WANT = Number(arg) || 1000, ACTIVE = new Set(["momentum", "momentum5", "independent"]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); let lastCall = 0; const S = state(); const save = () => writeFileSync(ST, JSON.stringify(S));
async function rpc(method, params) { for (let a = 0; a < 6; a++) { const slot = Math.max(Date.now(), lastCall + 1000 / RPS); lastCall = slot; if (slot > Date.now()) await sleep(slot - Date.now());
    try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }); const j = await r.json(); if (j.error) throw new Error(j.error.message || "rpc error"); return j.result; }
    catch (e) { S.errors++; if (a === 5) throw e; await sleep(1500 * (a + 1)); } } }
// ---- the sample (built once, then frozen in sample.json) ----
let sample; if (existsSync(HOME + "/sample.json")) sample = JSON.parse(readFileSync(HOME + "/sample.json", "utf8")); else {
  const M = new Map(); for await (const l of createInterface({ input: createReadStream("/root/burst/data/engine.jsonl"), crlfDelay: Infinity })) { if (!l.includes('"signal')) continue; let r; try { r = JSON.parse(l); } catch { continue; } if ((r.kind !== "signal" && r.kind !== "signal-skipped") || !r.mint || !(r.price >= 185 && r.price <= 18000) || !ACTIVE.has(r.book) || !(r.created > 0)) continue; const t = r.recv ?? r.t, age = (t - r.created) / 60e3; if (!(age >= 10)) continue;
    const c = M.get(r.mint) || M.set(r.mint, { mint: r.mint, created: r.created, e: {} }).get(r.mint); for (const k of [10, 15, 30]) if (age >= k && !c.e[k]) c.e[k] = { t, price: r.price, age: +age.toFixed(2), book: r.book, why: r.why || null, ns: r.evidence?.newlySeen ?? null, buyers: r.buyers ?? null, net: r.net ?? null, move: r.move ?? null }; }
  const pop = [...M.values()].filter((c) => c.e[10].age < 60 && c.e[10].t < Date.now() - 6.2 * 3600e3); let a32 = 20261220; const rnd = () => { a32 |= 0; a32 = (a32 + 0x6d2b79f5) | 0; let t = Math.imul(a32 ^ (a32 >>> 15), 1 | a32); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const byDay = new Map(); for (const c of pop.sort((x, y) => (x.mint < y.mint ? -1 : 1))) { const d = new Date(c.e[10].t).toISOString().slice(0, 10); (byDay.get(d) || byDay.set(d, []).get(d)).push(c); }
  for (const a of byDay.values()) for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  const per = Math.ceil(WANT / byDay.size); sample = { built: Date.now(), population: pop.length, perDay: per, coins: [...byDay.values()].flatMap((a) => a.slice(0, per)) }; writeFileSync(HOME + "/sample.json", JSON.stringify(sample)); }
const list = sample.coins; S.total = list.length; S.population = sample.population; save();
async function doCoin(c) { if (S.done[c.mint] && !S.done[c.mint].err) return; if (S.credits >= BUDGET) { S.last = `stopped at credit budget ${BUDGET}`; save(); return; }
  const from = c.created - 120e3, lastEntry = Math.max(...Object.values(c.e).map((x) => x.t)), to = Math.min(Date.now() - 120e3, lastEntry + POST), out = `${EV}/${c.mint}.jsonl`; writeFileSync(out, ""); let tok = null, n = 0, capped = false, lastT = 0;
  try { while (true) {
      const r = await rpc("getTransactionsForAddress", [c.mint, { transactionDetails: "full", sortOrder: "asc", limit: 1000, encoding: "jsonParsed", maxSupportedTransactionVersion: 1, commitment: "confirmed", filters: { blockTime: { gte: Math.floor(from / 1000), lte: Math.ceil(to / 1000) }, status: "succeeded" }, ...(tok ? { paginationToken: tok } : {}) }]);
      const data = r?.data || []; S.calls++; S.tx += data.length; S.credits += Math.max(10, Math.ceil(data.length / 100) * 10); let buf = "";
      for (const x of data) { const m = x.meta, keys = x.transaction?.message?.accountKeys || []; if (!m) continue; lastT = Math.max(lastT, (x.blockTime || 0) * 1000);
        const own = new Map(); const add = (b, k) => { if (b.mint !== c.mint || !b.owner) return; const o = own.get(b.owner) || { pre: 0, post: 0 }; o[k] += Number(b.uiTokenAmount?.amount || 0); own.set(b.owner, o); };
        for (const b of m.preTokenBalances || []) add(b, "pre"); for (const b of m.postTokenBalances || []) add(b, "post");
        const ev = []; for (const [o, v] of own) { if (v.pre === v.post) continue; const i = keys.findIndex((k) => (k.pubkey || k) === o); ev.push([o, v.pre, v.post, i >= 0 ? (m.postBalances[i] - m.preBalances[i]) / 1e9 : null, i >= 0 && keys[i].signer ? 1 : 0]); }
        if (ev.length) buf += JSON.stringify({ t: (x.blockTime || 0) * 1000, s: x.slot, i: x.transactionIndex, ev }) + "\n"; }
      if (buf) appendFileSync(out, buf); n += data.length; tok = r?.paginationToken; S.last = `${n} tx`; if (S.calls % 20 === 0) save();
      if (!tok || !data.length) break; if (n >= MAXTX) { capped = true; break; } } }
  catch (e) { S.errors++; S.done[c.mint] = { tx: n, err: String(e.message || e).replace(/api-key=[^&\s"]+/g, "api-key=***").slice(0, 120) }; save(); return; }
  S.done[c.mint] = { tx: n, capped, from, to, lastT }; save(); }
let qi = 0; await Promise.all(Array.from({ length: 8 }, async () => { while (qi < list.length) await doCoin(list[qi++]); }));
S.last = "finished " + new Date().toISOString().slice(0, 16); save(); console.log("done", JSON.stringify({ coins: Object.keys(S.done).length, tx: S.tx, credits: S.credits }));
