// READ-ONLY (5 Dec 2026): asks Jupiter for a buy QUOTE (no taker, so no transaction is built or signed) for 0.05 SOL of a coin,
// once with the bot's router exclusions and once with none, and prints which router answers. The key is read from the bot's .env and never printed.
// usage: node jup_probe.mjs <database> <mint> [<mint>…]
import { readFileSync, existsSync } from "node:fs";
const mints = process.argv.slice(2).filter((x) => x !== "DB" && !/\//.test(x));
let key = process.env.JUP_API_KEY || null, base = process.env.JUP_BASE || "https://api.jup.ag";
for (const p of ["/root/live-wallet/.env", "/root/older/.env", "/root/older/older/.env", "/root/.env"]) { if (key) break; try { if (!existsSync(p)) continue; const m = readFileSync(p, "utf8").match(/^\s*(?:export\s+)?JUP_API_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) key = m[1]; } catch {} }
console.log("key found:", !!key);
const SOL = "So11111111111111111111111111111111111111112";
for (const m of mints) for (const ex of ["jupiterz,dflow,okx", ""]) {
  const t0 = Date.now(); const u = `${base}/swap/v2/order?inputMint=${SOL}&outputMint=${m}&amount=50000000${ex ? "&excludeRouters=" + ex : ""}`;
  try { const r = await fetch(u, { headers: key ? { "x-api-key": key } : {}, signal: AbortSignal.timeout(10000) }); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {}
    console.log(m.slice(0, 8), ex ? "bot exclusions" : "all routers", "http", r.status, Date.now() - t0, "ms", j ? JSON.stringify({ router: j.router, swapType: j.swapType, out: j.outAmount, impact: j.priceImpactPct ?? j.priceImpact, err: j.error || j.errorMessage, route: (j.routePlan || []).map((x) => x.swapInfo?.label).join(">") }) : t.slice(0, 200));
  } catch (e) { console.log(m.slice(0, 8), ex || "all", "error", e.message); } }
