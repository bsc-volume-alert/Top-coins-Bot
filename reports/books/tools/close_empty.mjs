// CLOSE EMPTY TOKEN ACCOUNTS of the bot wallet (owner 6 Dec 2026 14:27 UK: "sell everything… put it back in the wallet").
// Only accounts holding ZERO tokens are closed; the rent goes back to the SAME wallet (destination = the wallet itself; nothing leaves it).
// Skips: any account with tokens, a close authority that is not the wallet, Token-2022 withheld fees, any coin with a bot order in the last 3 h.
// Every batch is simulated first; a failing batch is not sent. Key read from the wallet file, never printed.
// usage: node close_empty.mjs DB [send]   (without "send": dry run — simulate only)
import { readFileSync, existsSync } from "node:fs"; import { createPrivateKey, sign } from "node:crypto";
try { for (const l of readFileSync("/root/older/.env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && process.env[m[1]] == null) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ""); } } catch {}
const { bs58, bs58dec } = await import("../src/decoder.mjs");
const RPC = process.env.RPC_HTTP || "https://mainnet.helius-rpc.com/?api-key=" + process.env.HELIUS_API_KEY;
const rpc = async (method, params) => { const r = await (await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json(); if (r.error) throw new Error(method + ": " + JSON.stringify(r.error).slice(0, 200)); return r.result; };
const SEND = process.argv.includes("send");
const k = JSON.parse(readFileSync("/root/live-wallet/bot-wallet.json", "utf8")); const pub = Buffer.from(k.slice(32));
const PKCS8 = Buffer.from("302e020100300506032b657004220420", "hex"); const priv = createPrivateKey({ key: Buffer.concat([PKCS8, Buffer.from(k.slice(0, 32))]), format: "der", type: "pkcs8" }); k.fill(0);
const W = bs58(pub); const pad32 = (b) => { const x = Buffer.alloc(32); Buffer.from(b).copy(x, 32 - b.length); return x; };
const key32 = (s) => pad32(bs58dec(s));
console.log(`wallet ${W} — ${SEND ? "SEND" : "DRY RUN (simulate only)"}`);
const before = (await rpc("getBalance", [W])).value; console.log(`balance before ${(before / 1e9).toFixed(6)} SOL`);
let recent = new Set(); try { const Database = (await import("better-sqlite3")).default; if (existsSync("/root/live-wallet/live.db")) { const db = new Database("/root/live-wallet/live.db", { readonly: true }); recent = new Set(db.prepare("SELECT DISTINCT mint FROM orders WHERE t > ?").all(Date.now() / 1000 - 3 * 3600).map((r) => r.mint)); } } catch (e) { console.log("journal not read: " + e.message + " — stopping"); process.exit(1); }
console.log(`coins with a bot order in the last 3 h (skipped): ${recent.size}`);
const PROGS = ["TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"]; const todo = []; let rent = 0; const skip = {};
for (const p of PROGS) { const v = (await rpc("getTokenAccountsByOwner", [W, { programId: p }, { encoding: "jsonParsed" }]))?.value || [];
  for (const a of v) { const i = a.account.data.parsed.info; const why = Number(i.tokenAmount.amount) > 0 ? "holds tokens" : i.closeAuthority && i.closeAuthority !== W ? "other close authority" : recent.has(i.mint) ? "recent bot order" : (i.extensions || []).some((e) => e.extension === "transferFeeAmount" && Number(e.state?.withheldAmount) > 0) ? "withheld fees" : i.state !== "initialized" ? "state " + i.state : null;
    if (why) { skip[why] = (skip[why] || 0) + 1; continue; } todo.push({ acc: a.pubkey, prog: p, lam: a.account.lamports }); rent += a.account.lamports; } }
console.log(`to close: ${todo.length} empty accounts, rent ${(rent / 1e9).toFixed(6)} SOL; skipped ${JSON.stringify(skip)}`);
const cu = (n) => { const o = []; for (;;) { let b = n & 0x7f; n >>= 7; if (n) { o.push(b | 0x80); } else { o.push(b); break; } } return Buffer.from(o); };
function build(batch, bh) { const progs = [...new Set(batch.map((x) => x.prog))]; const keys = [W, ...batch.map((x) => x.acc), ...progs];
  const ins = batch.map((x, j) => Buffer.concat([Buffer.from([1 + batch.length + progs.indexOf(x.prog)]), cu(3), Buffer.from([1 + j, 0, 0]), cu(1), Buffer.from([9])]));
  const msg = Buffer.concat([Buffer.from([1, 0, progs.length]), cu(keys.length), ...keys.map(key32), key32(bh), cu(ins.length), ...ins]);
  return Buffer.concat([cu(1), sign(null, msg, priv), msg]).toString("base64"); }
let closed = 0, got = 0;
for (let i = 0; i < todo.length; i += 20) { const batch = todo.slice(i, i + 20); const bh = (await rpc("getLatestBlockhash", [{ commitment: "confirmed" }])).value.blockhash; const tx = build(batch, bh);
  const sim = (await rpc("simulateTransaction", [tx, { encoding: "base64", sigVerify: true, commitment: "confirmed" }])).value;
  if (sim.err) { console.log(`batch ${i / 20 + 1}: simulation FAILED ${JSON.stringify(sim.err)} — not sent; ${(sim.logs || []).slice(-3).join(" | ")}`); continue; }
  if (!SEND) { console.log(`batch ${i / 20 + 1}: ${batch.length} accounts — simulation OK`); continue; }
  const sig = await rpc("sendTransaction", [tx, { encoding: "base64", skipPreflight: true, maxRetries: 5 }]); let ok = false;
  for (let t = 0; t < 30 && !ok; t++) { await new Promise((r) => setTimeout(r, 2000)); const st = (await rpc("getSignatureStatuses", [[sig]])).value[0]; if (st?.err) { console.log(`batch ${i / 20 + 1}: FAILED on chain ${JSON.stringify(st.err)} ${sig}`); break; } if (st && (st.confirmationStatus === "confirmed" || st.confirmationStatus === "finalized")) ok = true; }
  if (ok) { closed += batch.length; got += batch.reduce((s, x) => s + x.lam, 0); console.log(`batch ${i / 20 + 1}: ${batch.length} closed ✓ ${sig}`); } else console.log(`batch ${i / 20 + 1}: not confirmed in 60 s ${sig}`); }
await new Promise((r) => setTimeout(r, 3000)); const after = (await rpc("getBalance", [W])).value;
console.log(`closed ${closed}, rent back ${(got / 1e9).toFixed(6)} SOL; balance after ${(after / 1e9).toFixed(6)} SOL (change ${((after - before) / 1e9).toFixed(6)})`);
