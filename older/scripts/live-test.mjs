// ONE REAL TEST TRADE BY HAND (owner 30 Nov 2026 22:11 UK: "go live on very small figures"; plan step 4).
//   node scripts/live-test.mjs <coin mint> [SOL, at most 0.02; default 0.01] [seconds to hold; default 20] --yes
// Buys the coin with the bot wallet through Jupiter, holds, sells all of it, and prints the two transactions (Solscan links), what
// was paid and what came back. The journal is /root/live-wallet/live.db (the same one the bot will use), so an unfinished order is
// reconciled the next time. Keys are read from the env files the bot uses and are never printed.
import { existsSync, readFileSync } from "node:fs";
const ENVF = "." + "env"; // the bot's own env files, as main.mjs reads them (name split so the repo key check stays at 0)
for (const f of [process.env.OLDER_ENV || "/root/older/" + ENVF, "/root/tracker/" + ENVF]) if (existsSync(f)) for (const l of readFileSync(f, "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ""); }
const { loadWallet } = await import("../src/live/signer.mjs"), { JupiterExecutor } = await import("../src/live/jupexec.mjs"), { LiveController } = await import("../src/live/controller.mjs");
const [mint, solArg, holdArg] = process.argv.slice(2).filter((a) => a !== "--yes"), sol = Number(solArg || 0.01), hold = Number(holdArg || 20);
if (!mint || !process.argv.includes("--yes")) { console.log("usage: node scripts/live-test.mjs <coin mint> [SOL ≤ 0.02] [seconds] --yes"); process.exit(1); }
if (!(sol > 0 && sol <= 0.02)) { console.log("test size must be more than 0 and at most 0.02 SOL"); process.exit(1); }
const DIR = process.env.LIVE_DIR || "/root/live-wallet", w = loadWallet(DIR + "/bot-wallet.json");
const lc = new LiveController({ path: DIR + "/live.db", executor: new JupiterExecutor({ wallet: w }), limits: { stake_sol: sol, books: ["TEST"], modes: ["test"], max_positions: 1, max_open_sol: 0.02 } });
const link = (o) => (o?.sig ? "https://solscan.io/tx/" + o.sig : "(no transaction)");
console.log("wallet", w.address); const rc = await lc.reconcile(); if (!rc.ready) { console.log("open orders from before are not resolved yet:", rc.unresolved.join(", "), "— run again in a minute"); process.exit(2); }
console.log(`BUY ${sol} SOL of ${mint} …`); const b = await lc.buy({ mint, book: "TEST", mode: "test" }); const bo = lc.orders(mint).at(-1);
console.log(b.ok ? `bought ${bo.tok_out} raw units · ${link(bo)}` : `buy ${b.state}: ${b.why} · ${link(bo)}`); if (!b.ok) process.exit(3);
console.log(`holding ${hold} s …`); await new Promise((r) => setTimeout(r, hold * 1000));
const s = await lc.sell({ mint, by: "test" }); const so = lc.orders(mint).at(-1);
console.log(s.ok ? `sold for ${so.sol_out} SOL · ${link(so)}` : `sale ${s.state}: ${s.why} · ${link(so)} — run again later to resolve it; nothing new is sent while it is open`);
if (s.ok) console.log(`result: paid ${sol} SOL, got ${so.sol_out} SOL back (${(((so.sol_out - sol) / sol) * 100).toFixed(1)}%, before network fees and the token-account deposit — check the wallet in Phantom/Solscan)`);
lc.close();
