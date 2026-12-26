// VERIFY account types and creators (18 Dec 2026, research only — read-only Helius calls with the research key, never the bot's RPC).
//  owners   — getMultipleAccounts for every funder in funders2.json and every token owner seen in >2% of a coin's transactions.
//             Result per address: owning program ("system" = ordinary wallet; any other program = pool / vault / PDA / service account;
//             "none" = account no longer exists, i.e. an emptied ordinary wallet). Used for program-based pool identification and to
//             stop swap proceeds being counted as "funding". Incremental (only addresses not cached).
//  creators — the coin's first transaction (getTransactionsForAddress asc, limit 1): fee payer, signers, programs called, and whether the
//             pump.fun Create instruction appears in the logs. creator = fee payer of a verified create; otherwise "unverified".
// Server-only caches (addresses): /root/burst-holders-full/owners.json, creators.json. usage: burst_hverify.mjs DB owners|creators|nonesample|status
import { readFileSync, writeFileSync, existsSync, createReadStream } from "node:fs"; import { createInterface } from "node:readline";
const H = "/root/burst-holders-full", HR = "/root/burst-holders-recap", OJ = H + "/owners.json", CJ = H + "/creators.json";
const cmd = process.argv.slice(2).filter((x) => x !== "DB" && !x.includes("/"))[0] || "status";
const env = (f) => { try { return Object.fromEntries(readFileSync(f, "utf8").split("\n").map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*["']?([^"'\s#]+)/)).filter(Boolean).map((m) => [m[1], m[2]])); } catch { return {}; } };
const E = { ...env("/root/jd/.env"), ...env("/root/older/.env") }, RPC = "https://mainnet.helius-rpc.com/?api-key=" + E.HELIUS_API_KEY, RPS = 3;
const load = (f) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return {}; } };
const O = load(OJ), C = load(CJ); let last = 0, calls = 0, errors = 0; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(method, params) { for (let a = 0; a < 4; a++) { const slot = Math.max(Date.now(), last + 1000 / RPS); last = slot; if (slot > Date.now()) await sleep(slot - Date.now());
    try { const r = await (await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json(); calls++; if (r.error) throw new Error(r.error.message); return r.result; } catch (e) { errors++; await sleep(1000 * (a + 1)); } } return undefined; }
const PROG = { "11111111111111111111111111111111": "system", "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P": "pumpfun", "pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA": "pumpswap", "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA": "token", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb": "token2022" };
if (cmd === "status") { const v = Object.values(O), c = Object.values(C); const by = {}; for (const x of v) by[x] = (by[x] || 0) + 1;
  console.log(`owners cached ${v.length} · by program ${JSON.stringify(Object.fromEntries(Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 8)))}`);
  console.log(`creators cached ${c.length} · verified pump.fun create ${c.filter((x) => x.verified).length} · other launch ${c.filter((x) => !x.verified && !x.err).length} · errors ${c.filter((x) => x.err).length}`); process.exit(0); }
if (cmd === "owners") { const want = new Set(); let FU = {}; try { FU = JSON.parse(readFileSync(H + "/funders2.json", "utf8")); } catch {} for (const v of Object.values(FU)) for (const f of [v.f0, v.fr]) if (f) want.add(f);
  const SF = load(H + "/state.json").done || {}, SR = load(HR + "/state.json").done || {};
  for (const [mint, info] of Object.entries(SF)) { if (info.err) continue; const src = info.capped && SR[mint] && !SR[mint].err ? HR : H, f = `${src}/ev/${mint}.jsonl`; if (!existsSync(f)) continue; const cnt = new Map(); let n = 0;
    for await (const l of createInterface({ input: createReadStream(f), crlfDelay: Infinity })) { if (!l) continue; let r; try { r = JSON.parse(l); } catch { continue; } n++; for (const e of r.ev) cnt.set(e[0], (cnt.get(e[0]) || 0) + 1); }
    for (const [o, c] of cnt) if (c > n * 0.02) want.add(o); }
  const L = [...want].filter((a) => !(a in O)); console.log(`addresses wanted ${want.size} · new ${L.length}`);
  for (let i = 0; i < L.length; i += 100) { const b = L.slice(i, i + 100), r = await rpc("getMultipleAccounts", [b, { encoding: "base64", dataSlice: { offset: 0, length: 0 } }]); if (!r) continue;
    r.value.forEach((a, k) => { O[b[k]] = a ? PROG[a.owner] || a.owner : "none"; }); if (i % 5000 === 0) writeFileSync(OJ, JSON.stringify(O)); }
  writeFileSync(OJ, JSON.stringify(O)); const by = {}; for (const a of want) { const x = O[a] ?? "failed"; by[x] = (by[x] || 0) + 1; }
  console.log(`done · calls ${calls} (~${calls} credits) · errors ${errors} · by program ${JSON.stringify(Object.fromEntries(Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 10)))}`); }
if (cmd === "creators") { const SF = load(H + "/state.json").done || {}; const L = Object.keys(SF).filter((m) => !C[m] || C[m].err); console.log(`mints ${Object.keys(SF).length} · to fetch ${L.length}`);
  await Promise.all(Array.from({ length: 3 }, async () => { while (L.length) { const mint = L.shift();
    const r = await rpc("getTransactionsForAddress", [mint, { transactionDetails: "full", sortOrder: "asc", limit: 1, encoding: "jsonParsed", maxSupportedTransactionVersion: 1, commitment: "confirmed" }]);
    const x = r?.data?.[0]; if (!x) { C[mint] = { err: r === undefined ? "lookup failed" : "no tx" }; continue; } const keys = x.transaction?.message?.accountKeys || [], logs = x.meta?.logMessages || [];
    const progs = [...new Set((x.transaction?.message?.instructions || []).map((i) => PROG[i.programId] || i.programId))];
    const verified = logs.some((l) => /Program 6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P invoke/.test(l)) && logs.some((l) => /Instruction: Create/.test(l));
    C[mint] = { t: (x.blockTime || 0) * 1000, payer: keys[0]?.pubkey || keys[0] || null, signers: keys.filter((k) => k.signer).map((k) => k.pubkey), progs: progs.slice(0, 6), verified, ok: !x.meta?.err }; } }));
  writeFileSync(CJ, JSON.stringify(C)); const c = Object.values(C); console.log(`done · calls ${calls} · errors ${errors} · verified pump.fun create ${c.filter((x) => x.verified).length} · other ${c.filter((x) => !x.verified && !x.err).length} · failed ${c.filter((x) => x.err).length}`);
  const pc = {}; for (const x of c) if (!x.verified && x.progs) { const k = x.progs.filter((p) => p !== "system" && !p.startsWith("Compute")).join("+").slice(0, 60); pc[k] = (pc[k] || 0) + 1; } console.log("unverified first-tx programs: " + JSON.stringify(pc).slice(0, 400)); }

if (cmd === "nonesample") { // 300 random funders whose account no longer exists: emptied wallet, or temporary wrapped-SOL token account (= swap proceeds)?
  let FU = {}; try { FU = JSON.parse(readFileSync(H + "/funders2.json", "utf8")); } catch {} const fset = new Set(); for (const v of Object.values(FU)) for (const f of [v.f0, v.fr]) if (f && O[f] === "none") fset.add(f);
  const all = [...fset]; for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; } const L = all.slice(0, 300), out = { wsolTemp: 0, otherTokenAcct: 0, signerWallet: 0, neverSigned: 0, noTx: 0, failed: 0 };
  // weight by how many wallets each funder funded, to see the share of FUNDING LINKS affected
  const fanAll = new Map(); for (const v of Object.values(FU)) for (const f of new Set([v.f0, v.fr].filter(Boolean))) fanAll.set(f, (fanAll.get(f) || 0) + 1); const wt = { ...out };
  await Promise.all(Array.from({ length: 3 }, async () => { while (L.length) { const a = L.shift();
    const r = await rpc("getTransactionsForAddress", [a, { transactionDetails: "full", sortOrder: "asc", limit: 5, encoding: "jsonParsed", maxSupportedTransactionVersion: 1, commitment: "confirmed" }]);
    let k; if (r === undefined) k = "failed"; else if (!r?.data?.length) k = "noTx"; else { k = "neverSigned";
      for (const x of r.data) { const keys = x.transaction?.message?.accountKeys || [], i = keys.findIndex((q) => (q.pubkey || q) === a); const tb = [...(x.meta?.preTokenBalances || []), ...(x.meta?.postTokenBalances || [])].filter((b) => b.accountIndex === i);
        if (tb.some((b) => b.mint === "So11111111111111111111111111111111111111112")) { k = "wsolTemp"; break; } if (tb.length) { k = "otherTokenAcct"; break; } if (i >= 0 && keys[i].signer) k = "signerWallet"; } }
    out[k]++; wt[k] += fanAll.get(a) || 1; } }));
  console.log(`"none"-owner funders ${fset.size} · sample 300 · by address ${JSON.stringify(out)} · weighted by wallets funded ${JSON.stringify(wt)} · calls ${calls} · errors ${errors}`); }
