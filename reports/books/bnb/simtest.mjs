// Real-chain proof of the sell check (no money: simulation only, throwaway address). Picks recently traded Flap curve coins (BNB-quoted and
// other quotes) and graduated coins with a PancakeSwap V2 WBNB pair, and runs sellCheck on each. usage: node simtest.mjs [n]
import { DatabaseSync } from "node:sqlite"; import { randomBytes } from "node:crypto";
import { DATA, A } from "./config.mjs"; import { ethCall, word, addr, redact } from "./rpc.mjs"; import { sellCheck } from "./sim.mjs"; import { refreshBnb, px } from "./prices.mjs";
const N = Number(process.argv[2]) || 6, db = new DatabaseSync(DATA + "/bnb.db", { readOnly: true }); await refreshBnb();
const wallet = "0x" + randomBytes(20).toString("hex"), stake = BigInt(Math.round(3 / px.bnb * 1e18)); // $3 at the live BNB price
console.log(`BNB $${px.bnb.toFixed(2)} · stake ${Number(stake) / 1e18} BNB ($3) · throwaway address`);
const curve = db.prepare(`SELECT t.token, k.symbol, k.quote, k.graduated, k.tax_bps, COUNT(*) n FROM trades t LEFT JOIN tokens k ON k.token=t.token WHERE t.venue='flap' AND t.ts_ms > ? GROUP BY t.token ORDER BY n DESC LIMIT ?`).all(Date.now() - 900000, N * 6);
const rows = [], seenTax = new Set(); for (const c of curve) { if (c.graduated || seenTax.has(c.tax_bps) && rows.length < N - 2) continue; seenTax.add(c.tax_bps); rows.push({ ...c, route: "flap" }); if (rows.length >= N) break; }
const grads = db.prepare(`SELECT token, symbol FROM tokens WHERE graduated=1 ORDER BY grad_n DESC LIMIT ?`).all(N * 4);
let v2 = 0; for (const g of grads) { if (v2 >= Math.ceil(N / 2)) break; try { const pair = addr(word(await ethCall(A.V2_FACTORY, "0xe6a43905" + g.token.slice(2).padStart(64, "0") + A.WBNB.slice(2).padStart(64, "0")), 0)); if (pair.endsWith("0".repeat(40))) continue; rows.push({ ...g, route: "v2", pair }); v2++; } catch {} }
for (const r of rows) { const t0 = Date.now(); let res; try { res = await sellCheck({ route: r.route, token: r.token, wallet, stakeWei: stake }); } catch (e) { res = { ok: false, reason: "error: " + redact(e.message).slice(0, 90) }; }
  console.log(`${r.route.padEnd(4)} ${(r.symbol || r.token.slice(0, 10)).slice(0, 14).padEnd(14)} quote ${r.quote ? r.quote.slice(0, 8) : "BNB"} · tax ${r.tax_bps ?? "?"}bps · ${res.ok ? `OK  loss ${res.lossPct}% (buy+sell tax+fees) · gas ${res.gasUnits} · tokens ${res.tokensOut.slice(0, 12)}…` : "FAIL " + res.reason} · ${Date.now() - t0} ms`); }
