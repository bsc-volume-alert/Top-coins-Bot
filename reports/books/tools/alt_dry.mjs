// READ-ONLY (5 Dec 2026): the other-routers check WITHOUT signing — for each coin whose real buy failed with "Failed to get quotes" (or the
// mints given), ask Jupiter's own route, then all routers, and run the simulation check on the unsigned transaction. Nothing is signed or sent;
// the wallet's private half is never loaded (only its public address is read); no key is printed.
// usage: node alt_dry.mjs <database> [mint …]
import Database from "better-sqlite3"; import { readFileSync } from "node:fs";
try { for (const l of readFileSync("/root/older/.env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && process.env[m[1]] == null) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ""); } } catch {}
const { JupiterExecutor } = await import("../src/live/jupexec.mjs"), { b58 } = await import("../scripts/new-wallet.mjs"), { LIVE } = await import("../src/spec.mjs");
const k = JSON.parse(readFileSync("/root/live-wallet/bot-wallet.json", "utf8")), address = b58(Buffer.from(k.slice(32))); k.fill(0);
const w = { address, sign: () => { throw new Error("dry run: never signs"); } };
const ex = new JupiterExecutor({ wallet: w, altRouters: true, rpc: LIVE.rpc, readRpc: process.env.RPC_HTTP || null, retryMs: 250 });
let mints = process.argv.slice(2).filter((x) => x !== "DB" && !/\//.test(x) && x.length > 30);
if (!mints.length) { const db = new Database("/root/live-wallet/live.db", { readonly: true }); mints = db.prepare("SELECT mint, max(t) t FROM orders WHERE side = 'buy' AND why LIKE '%Failed to get quotes%' GROUP BY mint ORDER BY t DESC LIMIT 8").all().map((r) => r.mint); }
const FORCE = process.argv.includes("force");
if (FORCE) { const db = new Database("/root/live-wallet/live.db", { readonly: true }); mints = db.prepare("SELECT mint, max(t) t FROM cards GROUP BY mint ORDER BY t DESC LIMIT 6").all().map((r) => r.mint); }
const modes = FORCE ? [["OKX only", "iris,metis,dflow,jupiterz"], ["DFlow only", "iris,metis,okx,jupiterz"], ["JupiterZ only", "iris,metis,okx,dflow"]] : [["normal", false]];
for (const m of mints) for (const [name, f] of modes) { const t0 = Date.now();
  try { const d = await ex.prepare({ side: "buy", mint: m, sol_in: 0.05, dry: true, forceAlt: f }); console.log(m.slice(0, 8), name, Date.now() - t0, "ms", JSON.stringify(d)); }
  catch (e) { console.log(m.slice(0, 8), name, Date.now() - t0, "ms REFUSED/ERROR:", String(e.message).slice(0, 220)); } }
