// HOLDER-GROWTH RESEARCH collector (17 Dec 2026, owner's #1 research priority). READ-ONLY on chain; never trades, never touches the live bot.
// For each coin we bought: every transaction touching the mint (Helius getTransactionsForAddress, full, oldest first) from 60 min before the
// first signal to 6 h after the last buy. From pre/post token balances, per OWNER (not token account): balance before/after, SOL change,
// whether the owner signed. Output is server-only (has wallet addresses): /root/burst-holders/ev/<mint>.jsonl, progress in state.json.
// Uses the research Helius key (HELIUS_API_KEY), NOT the bot's trading RPC. Slow queue (RPS 3), resumable, counts credits (10 per 100 tx).
// usage: burst_holders.mjs DB pilot 10 | start | status | stop
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync, copyFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
const FULL = process.argv.includes("full"), RECAP = process.argv.includes("recap"), HOME = FULL ? "/root/burst-holders-full" : RECAP ? "/root/burst-holders-recap" : "/root/burst-holders", EV = HOME + "/ev", ST = HOME + "/state.json", me = new URL(import.meta.url).pathname;
const [cmd = "status", arg] = process.argv.slice(2).filter((x) => x !== "DB" && x !== "x" && x !== "full" && x !== "recap" && !x.includes("/"));
const env = (f) => { try { return Object.fromEntries(readFileSync(f, "utf8").split("\n").map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/)).filter(Boolean).map((m) => [m[1], m[2]])); } catch { return {}; } };
const state = () => { try { return JSON.parse(readFileSync(ST, "utf8")); } catch { return { done: {}, credits: 0, tx: 0, calls: 0, errors: 0 }; } };
if (cmd === "status") { const s = state(), n = Object.keys(s.done).length; let pm = ""; try { pm = execFileSync("pm2", ["jlist"], { encoding: "utf8" }); pm = (JSON.parse(pm).find((p) => p.name === (FULL ? "burst-holders-full" : RECAP ? "burst-holders-recap" : "burst-holders"))?.pm2_env?.status) || "not running"; } catch { pm = "?"; }
  console.log(`process: ${pm} · coins done ${n}/${s.total ?? "?"} · tx ${s.tx} · calls ${s.calls} · credits ~${s.credits} (≈ $${(s.credits / 1e6 * 5).toFixed(2)} at $5/M) · errors ${s.errors} · last ${s.last || "-"}`);
  const big = Object.entries(s.done).sort((a, b) => b[1].tx - a[1].tx).slice(0, 5).map(([m, v]) => `${v.sym}:${v.tx}${v.capped ? "(capped)" : ""}`).join(" "); console.log("largest coins: " + big); for (const [m, v] of Object.entries(s.done)) if (v.err) { console.log("error example: " + v.sym + " → " + v.err.replace(/api-key=[^&\s"]+/g, "api-key=***")); break; } process.exit(0); }
if (cmd === "reset") { try { execFileSync("pm2", ["delete", "burst-holders"], { stdio: "ignore" }); } catch {} try { execFileSync("rm", ["-rf", EV, ST]); } catch {} console.log("reset"); process.exit(0); }
if (cmd === "stop") { try { execFileSync("pm2", ["delete", "burst-holders"], { stdio: "ignore" }); } catch {} console.log("stopped"); process.exit(0); }
if (cmd === "pilot" || cmd === "start") { mkdirSync(EV, { recursive: true }); copyFileSync(me, HOME + "/h.mjs"); try { execFileSync("pm2", ["delete", FULL ? "burst-holders-full" : RECAP ? "burst-holders-recap" : "burst-holders"], { stdio: "ignore" }); } catch {}
  console.log(execFileSync("pm2", ["start", HOME + "/h.mjs", "--name", FULL ? "burst-holders-full" : RECAP ? "burst-holders-recap" : "burst-holders", "--no-autorestart", "--max-memory-restart", "1500M", "--", "x", ...(FULL ? ["full"] : RECAP ? ["recap"] : []), "run", cmd === "pilot" ? String(process.argv.at(-1) || 10) : "all"], { encoding: "utf8" }).slice(-200)); process.exit(0); }
if (cmd !== "run") { console.log("usage: pilot N | start | status | stop"); process.exit(1); }

const E = { ...env("/root/jd/.env"), ...env("/root/older/.env") }; if (!E.HELIUS_API_KEY) { console.log("no research Helius key"); process.exit(1); }
const RPC = "https://mainnet.helius-rpc.com/?api-key=" + E.HELIUS_API_KEY, RPS = 35 /* owner 17 Dec 23:15: as fast as possible; Developer plan allows 50/s, leave room for the bot */, MAXTX = RECAP ? 1500000 : 150000, BUDGET = 20_000_000 /* hard stop: protects the account cap the live bot shares */, PRE = 60 * 60e3, POST = 6 * 3600e3;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); let lastCall = 0;
async function rpc(method, params) { for (let a = 0; a < 6; a++) { const slot = Math.max(Date.now(), lastCall + 1000 / RPS); lastCall = slot; if (slot > Date.now()) await sleep(slot - Date.now()); /* reserve a slot: safe with parallel workers */
    try { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }); const j = await r.json(); if (j.error) throw new Error(j.error.message || JSON.stringify(j.error).slice(0, 120)); return j.result; }
    catch (e) { S.errors++; if (a === 5) throw e; await sleep(1500 * (a + 1)); } } }
const rd = (f) => readFileSync("/root/burst/data/" + f, "utf8").split("\n").map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
const T = rd("trades.jsonl").filter((t) => !t.paper && t.fillT && t.mint);
const firstSig = new Map(); for (const l of readFileSync("/root/burst/data/signals.jsonl", "utf8").split("\n")) { if (!l) continue; try { const s = JSON.parse(l); const v = firstSig.get(s.mint); if (s.t && (!v || s.t < v)) firstSig.set(s.mint, s.t); } catch {} }
const coins = new Map(); for (const t of T.sort((a, b) => a.fillT - b.fillT)) { const c = coins.get(t.mint) || { mint: t.mint, sym: t.sym, first: t.fillT, last: t.fillT }; c.last = Math.max(c.last, t.fillT); coins.set(t.mint, c); }
let list = [...coins.values()]; if (RECAP) { const F = JSON.parse(readFileSync("/root/burst-holders-full/state.json", "utf8")).done; list = list.filter((c) => F[c.mint]?.capped); } const LA = process.argv.at(-1), N = Number(LA); if (Number.isFinite(N)) list = list.slice(-N); else if (LA && LA !== "all") { const want = (LA === "set1" ? "Neo-popferret-TRUMPEDO-MIMI-Raissa-HOS-walter-Saberspark-skydive-alex.store-Jmail-George" : LA).split("-"); list = want.map((w) => list.find((c) => c.sym === w)).filter(Boolean); } // pilot: N most recent, or a dash-separated list of tickers (exact case)
const S = state(); S.total = list.length; const save = () => writeFileSync(ST, JSON.stringify(S));
async function doCoin(c) { if (S.done[c.mint] && !(S.done[c.mint].capped && !S.done[c.mint].jumped)) return; if (S.credits >= BUDGET) { S.last = `stopped at credit budget ${BUDGET}`; save(); return; }
  const winFrom = Math.min(c.first, firstSig.get(c.mint) ?? c.first) - PRE; let from = FULL ? 0 : winFrom; const to = Math.min(Date.now() - 120e3, c.last + POST), out = `${EV}/${c.mint}.jsonl`; writeFileSync(out, "");
  let tok = null, n = 0, capped = false, dec = null, jumped = false, lastT = 0;
  try { while (true) {
      const r = await rpc("getTransactionsForAddress", [c.mint, { transactionDetails: "full", sortOrder: "asc", limit: 1000, encoding: "jsonParsed", maxSupportedTransactionVersion: 1, commitment: "confirmed", filters: { blockTime: { gte: Math.floor(from / 1000), lte: Math.ceil(to / 1000) }, status: "succeeded" }, ...(tok ? { paginationToken: tok } : {}) }]);
      const data = r?.data || []; S.calls++; S.tx += data.length; S.credits += Math.max(10, Math.ceil(data.length / 100) * 10); let buf = "";
      for (const x of data) { const m = x.meta, keys = x.transaction?.message?.accountKeys || []; if (!m) continue;
        const own = new Map(); const add = (b, k) => { if (b.mint !== c.mint || !b.owner) return; const o = own.get(b.owner) || { pre: 0, post: 0 }; const amt = Number(b.uiTokenAmount?.amount || 0); dec ??= b.uiTokenAmount?.decimals; o[k] += amt; own.set(b.owner, o); };
        for (const b of m.preTokenBalances || []) add(b, "pre"); for (const b of m.postTokenBalances || []) add(b, "post");
        const ev = []; for (const [o, v] of own) { if (v.pre === v.post) continue; const i = keys.findIndex((k) => (k.pubkey || k) === o); const signer = i >= 0 ? !!keys[i].signer : false;
          ev.push([o, v.pre, v.post, i >= 0 ? (m.postBalances[i] - m.preBalances[i]) / 1e9 : null, signer ? 1 : 0]); }
        if (ev.length) buf += JSON.stringify({ t: (x.blockTime || 0) * 1000, s: x.slot, i: x.transactionIndex, sig: x.transaction?.signatures?.[0], ev }) + "\n"; }
      for (const x of data) lastT = Math.max(lastT, (x.blockTime || 0) * 1000); if (buf) appendFileSync(out, buf); n += data.length; tok = r?.paginationToken; S.last = `${c.sym} ${n} tx`; save();
      if (!tok || !data.length) break; if (n >= MAXTX && !jumped) { capped = true; if (FULL && lastT < winFrom) { jumped = true; tok = null; from = winFrom; continue; } break; } if (n >= MAXTX * 2) break; } } /* full mode: past the cap, jump to the window around our buys (history between is a gap) */
  catch (e) { S.errors++; S.done[c.mint] = { sym: c.sym, tx: n, err: String(e.message || e).slice(0, 120) }; save(); return; }
  S.done[c.mint] = { sym: c.sym, tx: n, capped, jumped, gapFrom: jumped ? lastT : null, dec, from: FULL ? 0 : from, winFrom, to }; save(); }
let qi = 0; await Promise.all(Array.from({ length: 10 }, async () => { while (qi < list.length) { const c = list[qi++]; await doCoin(c); } }));
S.last = "finished " + new Date().toISOString().slice(0, 16); save(); console.log("done", JSON.stringify({ coins: Object.keys(S.done).length, tx: S.tx, credits: S.credits }));
