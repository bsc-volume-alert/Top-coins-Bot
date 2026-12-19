// ONE-OFF FUNDING of the news-burst bot wallet from the Jack Duval live wallet (owner 13 Dec 2026 02:22 UK: "move 0.5 from Jack Duval's wallet to this one").
// Sends exactly 0.5 SOL, once, to the burst wallet below and nowhere else. Refuses if: already done (marker file), the source is not the Jack Duval
// wallet, the Jack Duval wallet would drop under 0.5 SOL afterwards, or the simulation fails. Prints addresses, balances and the signature only; no key.
// usage: node burst_fund.mjs <database (unused)>
import { readFileSync, writeFileSync, existsSync } from "node:fs";
const D = "/root/burst", JDDIR = "/root/jd";
const { loadWallet, unb58 } = await import(D + "/jdlive.mjs").catch(() => import(JDDIR + "/live.mjs"));
const FROM = "5oyKtoSiGVX6VjYQ1fffnvjH5JvqxYKmZ2MdJY6LP31h", TO = "4C5Wc31G4YZiP4TrfhS4kWB6etpVaq3WeqvRiNgN5oy2", LAMPORTS = 500_000_000, MARK = "/root/burst-wallet/funded.txt";
const say = console.log; say("time " + new Date().toISOString());
if (existsSync(MARK)) { say("ALREADY DONE — " + readFileSync(MARK, "utf8").trim() + " — nothing sent"); process.exit(0); }
const env = (f) => { const o = {}; try { for (const l of readFileSync(f, "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/); if (m) o[m[1]] = m[2]; } } catch {} return o; };
const HK = env(JDDIR + "/.env").HELIUS_API_KEY; if (!HK) { say("no RPC key — nothing sent"); process.exit(1); }
const RPC = "https://mainnet.helius-rpc.com/?api-key=" + HK;
const rpc = async (method, params) => { const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }); const j = await r.json(); if (j.error) throw new Error(method + ": " + JSON.stringify(j.error).slice(0, 160)); return j.result; };
const w = loadWallet(process.env.JD_WALLET || "/root/live-wallet/bot-wallet.json");
if (w.address !== FROM) { say("the wallet file is not the Jack Duval wallet (" + w.address + ") — nothing sent"); process.exit(1); }
const bal = async (a) => (await rpc("getBalance", [a, { commitment: "confirmed" }])).value;
const b0 = await bal(FROM), t0 = await bal(TO); say(`before: Jack Duval ${(b0 / 1e9).toFixed(6)} SOL · burst ${(t0 / 1e9).toFixed(6)} SOL`);
if (b0 - LAMPORTS - 10_000 < 500_000_000) { say("the Jack Duval wallet would drop under 0.5 SOL — nothing sent"); process.exit(1); }
const bh = (await rpc("getLatestBlockhash", [{ commitment: "confirmed" }])).value.blockhash;
const data = Buffer.alloc(12); data.writeUInt32LE(2, 0); data.writeBigUInt64LE(BigInt(LAMPORTS), 4);
const msg = Buffer.concat([Buffer.from([1, 0, 1, 3]), w.pub, unb58(TO), Buffer.alloc(32), unb58(bh), Buffer.from([1, 2, 2, 0, 1, 12]), data]);
const tx = Buffer.concat([Buffer.from([1]), w.sign(msg), msg]), b64 = tx.toString("base64");
const sim = (await rpc("simulateTransaction", [b64, { encoding: "base64", commitment: "confirmed" }])).value;
if (sim.err) { say("simulation FAILED " + JSON.stringify(sim.err) + " — nothing sent"); process.exit(1); } say("simulation ok");
const sig = await rpc("sendTransaction", [b64, { encoding: "base64", skipPreflight: true, maxRetries: 5 }]); say("sent " + sig);
writeFileSync(MARK, `0.5 SOL ${FROM} -> ${TO} sig ${sig} at ${new Date().toISOString()}\n`);
let st = null; for (let i = 0; i < 40; i++) { await new Promise((r) => setTimeout(r, 1500)); st = (await rpc("getSignatureStatuses", [[sig]])).value[0]; if (st?.confirmationStatus === "confirmed" || st?.confirmationStatus === "finalized") break; }
say("status: " + (st ? (st.err ? "FAILED " + JSON.stringify(st.err) : st.confirmationStatus) : "not seen yet (check the signature)"));
const b1 = await bal(FROM), t1 = await bal(TO); say(`after: Jack Duval ${(b1 / 1e9).toFixed(6)} SOL · burst ${(t1 / 1e9).toFixed(6)} SOL`);
