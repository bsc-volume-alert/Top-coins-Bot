// READ-ONLY (13 Dec 2026): which GMGN plan is the server's key on? Makes ONE token/info call (weight 1) with each distinct key found and
// prints only the HTTP status and GMGN's rate-limit headers — never the key. Also says which env files hold a key and whether they match.
import { readFileSync } from "node:fs"; import { randomUUID, createHash } from "node:crypto"; const say = console.log;
const env = (f) => { try { const m = readFileSync(f, "utf8").match(/^\s*GMGN_API_KEY\s*=\s*["']?([^"'\s#]+)/m); return m ? m[1] : null; } catch { return null; } };
const files = ["/root/burst/.env", "/root/jd/.env", "/root/older/.env", "/root/montra/.env", "/root/top-coins-bot/.env"], keys = new Map();
for (const f of files) { const k = env(f); if (!k) continue; const id = createHash("sha256").update(k).digest("hex").slice(0, 6); say(`${f}: key present · id ${id}`); if (!keys.has(id)) keys.set(id, k); }
for (const [id, k] of keys) {
  const q = new URLSearchParams({ chain: "sol", address: "So11111111111111111111111111111111111111112", timestamp: String(Math.floor(Date.now() / 1000)), client_id: randomUUID() });
  try { const r = await fetch("https://openapi.gmgn.ai/v1/token/info?" + q, { headers: { "X-APIKEY": k }, signal: AbortSignal.timeout(8000) });
    const h = [...r.headers].filter(([n]) => /rate|limit|remain|reset|quota|plan|tier/i.test(n)).map(([n, v]) => n + "=" + v).join(" · ");
    const body = (await r.text()).slice(0, 200).replace(new RegExp(k, "g"), "[key]"); say(`key id ${id}: HTTP ${r.status} · headers: ${h || "(no rate headers)"} · body start: ${body.replace(/\s+/g, " ").slice(0, 160)}`); }
  catch (e) { say(`key id ${id}: error ${e.message}`); } }
