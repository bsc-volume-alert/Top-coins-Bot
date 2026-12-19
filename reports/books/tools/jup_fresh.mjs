// READ-ONLY (7 Dec 2026, owner: "see if Jupiter works… if we can buy within the first 20–30 seconds"): for fresh pump.fun launches (dev buy ≥1 SOL)
// ask Jupiter — exactly as the live executor would (its own router only, 0.01 SOL, our wallet as taker) — for a buy 5, 10, 20 and 40 s after
// the launch message. DRY RUN: nothing is signed or sent; the wallet's private half is never loaded.
import { readFileSync } from "node:fs";
try { for (const l of readFileSync("/root/older/.env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && process.env[m[1]] == null) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ""); } } catch {}
const { JupiterExecutor } = await import("../src/live/jupexec.mjs"), { b58 } = await import("../scripts/new-wallet.mjs"), { LIVE } = await import("../src/spec.mjs"); const { default: WebSocket } = await import("ws");
const k = JSON.parse(readFileSync("/root/live-wallet/bot-wallet.json", "utf8")), address = b58(Buffer.from(k.slice(32))); k.fill(0);
const ex = new JupiterExecutor({ wallet: { address, sign: () => { throw new Error("dry run: never signs"); } }, altRouters: false, rpc: LIVE.rpc, readRpc: process.env.RPC_HTTP || null, retryMs: 250 });
const AGES = [5, 10, 20, 40], MAX = 30, RUN_MS = 11 * 60000, res = []; let n = 0; const t00 = Date.now();
const ws = new WebSocket("wss://pumpportal.fun/api/data"); ws.on("open", () => ws.send(JSON.stringify({ method: "subscribeNewToken" })));
ws.on("message", (d) => { let m; try { m = JSON.parse(d); } catch { return; } if (m.txType !== "create" || !(Number(m.solAmount) >= 1) || n >= MAX) return; n++; const t0 = Date.now(), row = { sym: m.symbol, mint: m.mint, dev: +Number(m.solAmount).toFixed(2), a: {} }; res.push(row);
  const vS = Number(m.vSolInBondingCurve), vT = Number(m.vTokensInBondingCurve), exp = vS > 0 ? (vT * 0.01 * 0.9825) / (vS + 0.01) * 1e6 : null; // tokens the curve would give at launch (raw units), for scale only
  for (const a of AGES) setTimeout(async () => { const q0 = Date.now(); try { const r = await ex.prepare({ side: "buy", mint: m.mint, sol_in: 0.01, dry: true }); row.a[a] = { ok: true, ms: Date.now() - q0, out: r?.out ?? r?.outAmount ?? r?.q?.outAmount ?? null, vs: exp, raw: JSON.stringify(r).slice(0, 160) }; }
    catch (e) { row.a[a] = { ok: false, ms: Date.now() - q0, why: String(e.message).slice(0, 110) }; } }, a * 1000 - (Date.now() - t0)); });
await new Promise((r) => setTimeout(r, RUN_MS)); try { ws.close(); } catch {}
console.log(`coins ${res.length} in ${((Date.now() - t00) / 60000).toFixed(1)} min (dev buy ≥1 SOL); Jupiter's own router, 0.01 SOL buy, dry run`);
for (const a of AGES) { const L = res.map((r) => r.a[a]).filter(Boolean), ok = L.filter((x) => x.ok), ms = ok.map((x) => x.ms).sort((p, q) => p - q), why = {}; for (const x of L.filter((x) => !x.ok)) { const w = x.why.replace(/[1-9A-HJ-NP-Za-km-z]{32,44}/g, "<mint>").slice(0, 70); why[w] = (why[w] || 0) + 1; }
  console.log(`at ${String(a).padStart(2)} s: buyable ${ok.length}/${L.length} (${L.length ? Math.round(100 * ok.length / L.length) : 0}%); answer time median ${ms[Math.floor(ms.length / 2)] ?? "-"} ms, slowest ${ms.at(-1) ?? "-"} ms; refusals: ${JSON.stringify(why)}`); }
for (const r of res.slice(0, 12)) console.log(String(r.sym).slice(0, 10).padEnd(10), "dev", r.dev, AGES.map((a) => `${a}s:${r.a[a] ? (r.a[a].ok ? "OK " + r.a[a].ms + "ms" : "NO") : "-"}`).join("  "));
const one = res.find((r) => Object.values(r.a).some((x) => x.ok)); if (one) console.log("example reply:", Object.values(one.a).find((x) => x.ok).raw);
process.exit(0);
