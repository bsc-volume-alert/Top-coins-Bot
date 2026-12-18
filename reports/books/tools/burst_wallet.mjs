// Read-only wallet check for the news-burst bot (18 Dec 2026): on-chain SOL balance and coin holdings of the bot wallet (research key, never the
// bot's RPC), compared with the bot's own records (last balance in trades.jsonl, open position files, armed flag). Prints no keys.
// 18 Dec 22:10 (ChatGPT review point 9): values every non-zero coin balance (DexScreener SOL price × amount, record only), totals the EXACT rent
// held by empty coin accounts (their own lamports), and with the arg "quarantine" writes the non-zero mints to /root/burst/data/quarantine.json
// so the bot never buys more of them until they are reconciled. It never closes an account or sells anything.
// usage: burst_wallet.mjs DB [quarantine]
import { readFileSync, readdirSync, existsSync, writeFileSync } from "node:fs";
const W = "4C5Wc31G4YZiP4TrfhS4kWB6etpVaq3WeqvRiNgN5oy2", D = "/root/burst/data";
const env = (f) => { try { return Object.fromEntries(readFileSync(f, "utf8").split("\n").map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/)).filter(Boolean).map((m) => [m[1], m[2]])); } catch { return {}; } };
const E = { ...env("/root/jd/.env"), ...env("/root/older/.env") }, RPC = "https://mainnet.helius-rpc.com/?api-key=" + E.HELIUS_API_KEY;
const rpc = async (method, params) => { const j = await (await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json(); if (j.error || j.result == null) throw new Error(`incomplete RPC answer for ${method} — nothing written`); return j.result; }; /* 18 Dec (ChatGPT review 2): an incomplete answer stops the scan, never writes a short quarantine list */
const bal = await rpc("getBalance", [W, { commitment: "confirmed" }]); const toks = [];
for (const prog of ["TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"]) { const r = await rpc("getTokenAccountsByOwner", [W, { programId: prog }, { encoding: "jsonParsed", commitment: "confirmed" }]); if (!Array.isArray(r?.value)) throw new Error("incomplete token-account list — nothing written"); for (const a of r?.value || []) { const i = a.account.data.parsed.info; toks.push({ mint: i.mint, ui: i.tokenAmount.uiAmount, lamports: a.account.lamports, prog: prog.slice(0, 6) }); } }
const T = (() => { try { return readFileSync(D + "/trades.jsonl", "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).filter((t) => !t.paper); } catch { return []; } })(), last = T.at(-1);
const pos = readdirSync(D).filter((f) => /^position(-\d+)?\.json$/.test(f)).map((f) => { try { const p = JSON.parse(readFileSync(D + "/" + f, "utf8")); return p ? `${f}: ${p.mint?.slice(0, 6)} ${p.state}` : null; } catch { return null; } }).filter(Boolean);
const armed = existsSync("/root/burst/LIVE") ? readFileSync("/root/burst/LIVE", "utf8").trim() : "no flag file";
const held = toks.filter((t) => t.ui > 0), empty = toks.filter((t) => !(t.ui > 0)), rent = empty.reduce((s, t) => s + t.lamports, 0) / 1e9;
console.log(`wallet on-chain: ${(bal?.value / 1e9).toFixed(4)} SOL at slot ${bal?.context?.slot} · coin accounts ${toks.length}: ${held.length} with coins, ${empty.length} empty`);
console.log(`EXACT rent in the ${empty.length} empty coin accounts: ${rent.toFixed(6)} SOL (returned to the wallet only if those accounts are closed — needs the owner's separate approval)`);
let tot = 0; for (const t of held) { let px = null, sym = "?"; try { const j = await (await fetch("https://api.dexscreener.com/latest/dex/tokens/" + t.mint, { signal: AbortSignal.timeout(8000) })).json(); const pr = (j.pairs || []).filter((x) => x.quoteToken?.symbol === "SOL").sort((a, b) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0))[0]; if (pr) { px = Number(pr.priceNative); sym = pr.baseToken?.symbol || "?"; } } catch {}
  const v = px ? px * t.ui : null; tot += v || 0; const tr = T.filter((x) => x.mint === t.mint).at(-1);
  console.log(`  ${sym.padEnd(14).slice(0, 14)} ${t.mint.slice(0, 6)} · ${t.ui} coins · ≈ ${v == null ? "no SOL price found" : v.toFixed(6) + " SOL"} · rent in its account ${(t.lamports / 1e9).toFixed(6)} · last trade ${tr ? new Date(tr.exitT || tr.t).toISOString().slice(0, 16) + " UTC (" + String(tr.why || "").slice(0, 40) + ")" : "none on record"}`); }
console.log(`leftover coins total ≈ ${tot.toFixed(6)} SOL (DexScreener prices, indicative)`);
console.log(`bot records: last trade ${last ? new Date(last.settledT || last.exitT).toISOString().slice(0, 16) + " UTC, wallet after it " + Number(last.balAfter).toFixed(4) + " SOL" : "none"} · open position files: ${pos.length ? pos.join("; ") : "none"} · armed flag: ${armed}`);
if (process.argv.includes("quarantine")) { writeFileSync(D + "/quarantine.json", JSON.stringify({ t: Date.now(), why: "legacy holdings before the 2.2 exit-book experiment — not bought again until reconciled", mints: held.map((t) => t.mint) })); console.log(`quarantine list written: ${held.length} coins (server only)`); }
