// READ-ONLY (3 Dec 2026 20:40 UK): asks Jupiter's price API (/price/v3, the CONFIRM poll's source) for the given mints and prints the HTTP status,
// time taken and which mints got a price. Reads the API key from the server's .env into this process only; never prints it.
// usage: node jup_price.mjs <database-ignored> <mint> [mint...]
import { readFileSync } from "node:fs";
try { for (const l of readFileSync("/root/older/.env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && process.env[m[1]] == null) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ""); } } catch {}
const mints = process.argv.slice(2).filter((a) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a));
const B = process.env.JUP_BASE || "https://api.jup.ag", t = Date.now();
try { const r = await fetch(`${B}/price/v3?ids=${mints.join(",")}`, { headers: process.env.JUP_API_KEY ? { "x-api-key": process.env.JUP_API_KEY } : {}, signal: AbortSignal.timeout(8000) });
  const txt = await r.text(); let j = null; try { j = JSON.parse(txt); } catch {}
  console.log(`HTTP ${r.status} in ${Date.now() - t} ms · key present: ${!!process.env.JUP_API_KEY} · base ${B.replace(/\/\/[^/]*@/, "//")}`);
  for (const m of mints) { const v = j?.[m] ?? j?.data?.[m]; console.log(`${m.slice(0, 6)}… ${v ? "PRICE " + JSON.stringify(v).slice(0, 160) : "no price"}`); }
  if (!j) console.log("body (not JSON):", txt.slice(0, 200));
} catch (e) { console.log("ERROR", e.name, String(e.message).slice(0, 160), `after ${Date.now() - t} ms`); }
