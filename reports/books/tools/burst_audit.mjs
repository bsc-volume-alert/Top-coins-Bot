// Read-only data audit (17 Dec 22:15, holder-growth research stage 1). Streams every file in /root/burst/data (and backfill outputs):
// size, line count, first/last timestamp. Prints no wallet addresses or keys.
import { createReadStream, readdirSync, statSync, existsSync, readFileSync } from "node:fs";
import { createInterface } from "node:readline";
const DIRS = ["/root/burst/data", "/root/burst/data/hourly", "/root/burst"];
const ts = (o) => o?.fillT ?? o?.t ?? o?.recv ?? o?.ts ?? o?.time ?? null;
const iso = (v) => (Number.isFinite(v) ? new Date(v > 1e12 ? v : v * 1000).toISOString().slice(0, 16) : "-");
for (const d of DIRS) { if (!existsSync(d)) continue; console.log(`\n== ${d}`);
  for (const f of readdirSync(d).sort()) { const p = d + "/" + f; let st; try { st = statSync(p); } catch { continue; } if (!st.isFile()) continue;
    if (/\.(env|key|pem)$|secret|keypair/i.test(f)) { console.log(`${f}  (skipped: secret)`); continue; }
    const mb = (st.size / 1e6).toFixed(1);
    if (!/\.jsonl$/.test(f)) { let extra = ""; if (/\.json$/.test(f) && st.size < 200e6) { try { const j = JSON.parse(readFileSync(p, "utf8")); extra = Array.isArray(j) ? ` · ${j.length} items` : ` · ${Object.keys(j).length} keys`; } catch {} } console.log(`${f}  ${mb} MB  modified ${st.mtime.toISOString().slice(0, 16)}${extra}`); continue; }
    let n = 0, first = null, last = null, bad = 0;
    const rl = createInterface({ input: createReadStream(p), crlfDelay: Infinity });
    for await (const l of rl) { if (!l) continue; n++; if (n === 1 || n % 50 === 0) { try { const v = ts(JSON.parse(l)); if (v != null) { if (first == null) first = v; } } catch { bad++; } } last = l; }
    let lv = null; try { lv = ts(JSON.parse(last)); } catch {}
    console.log(`${f}  ${mb} MB  ${n} lines  ${iso(first)} → ${iso(lv)} UTC`);
  } }
