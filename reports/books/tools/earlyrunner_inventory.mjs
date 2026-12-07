// READ-ONLY inventory (EARLY RUNNERS 7-day build, step 3 — 7 Dec 2026). No network, no Helius, nothing written.
// Prints: the DB schema (tables, columns, approx rows, time range of time-like columns) and, for the FLIP data folder, file names / sizes /
// modified times, and for each .jsonl file: line count, row kinds, top-level field names, time range, whether full mints are present,
// creator-buy (dev SOL) distribution (to see whether rows are ALL launches or only dev >= 1 SOL), and migration-related fields.
// Never prints field VALUES other than counts, kinds and timestamps. Files whose names look like keys/env/secrets are counted, not opened.
// usage: <id> earlyrunner_inventory.mjs DB [maxSecondsPerFile=60]
import Database from "better-sqlite3"; import { readdirSync, statSync, createReadStream, existsSync } from "node:fs"; import { createInterface } from "node:readline"; import { dirname, join } from "node:path";
const A = process.argv.slice(2), DBP = A[0], MAXS = +(A[1] ?? 60), T0 = Date.now();
const iso = (ms) => (ms == null || !isFinite(ms) ? "-" : new Date(ms).toISOString().replace(".000Z", "Z"));
const SECRET = /key|secret|env|wallet|cred|token\.json|pass|\.pem|id_/i;
const MINT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
console.log(`== EARLYRUNNER INVENTORY v1 · started ${iso(T0)}`);
// ---------- 1. database
try {
  const db = new Database(DBP, { readonly: true, fileMustExist: true });
  const st = statSync(DBP); console.log(`\n## DB (${(st.size / 1e9).toFixed(2)} GB, modified ${iso(st.mtimeMs)})`);
  for (const { name } of db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all()) {
    const cols = db.prepare(`PRAGMA table_info("${name}")`).all().map((c) => c.name);
    let n = "?"; try { n = db.prepare(`SELECT max(rowid) AS n FROM "${name}"`).get().n ?? 0; } catch { try { n = db.prepare(`SELECT count(*) AS n FROM "${name}"`).get().n; } catch {} }
    const tc = cols.filter((c) => /^(t|ts|time|created|created_at|first_seen|seen_at|at|t0|launch_ts|updated_at|checked_at)$/i.test(c));
    const rng = [];
    for (const c of tc.slice(0, 3)) { try { const r = db.prepare(`SELECT min("${c}") AS a, max("${c}") AS b FROM "${name}"`).get(); rng.push(`${c}: ${r.a} → ${r.b}`); } catch {} }
    console.log(`T ${name} · rows≈${n} · cols ${cols.join("|")}${rng.length ? " · " + rng.join(" · ") : ""}`);
  }
} catch (e) { console.log("DB error:", String(e.message).slice(0, 120)); }
// ---------- 2. FLIP folder(s)
const DIRS = [...new Set(["/mnt/volume_1794164707392/older", DBP ? dirname(DBP) : null].filter(Boolean))];
const files = [];
for (const d of DIRS) {
  if (!existsSync(d)) { console.log(`\n## ${d}: not found`); continue; }
  let ents = []; try { ents = readdirSync(d, { withFileTypes: true }); } catch (e) { console.log(`\n## ${d}: unreadable (${String(e.message).slice(0, 60)})`); continue; }
  console.log(`\n## folder ${d} — ${ents.length} entries`); let hidden = 0;
  for (const e of ents.sort((a, b) => a.name.localeCompare(b.name))) {
    if (SECRET.test(e.name) || e.name.startsWith(".")) { hidden++; continue; }
    const p = join(d, e.name); let s; try { s = statSync(p); } catch { continue; }
    if (e.isDirectory()) { let k = "?"; try { k = readdirSync(p).length; } catch {} console.log(`D ${e.name}/ (${k} entries)`); continue; }
    console.log(`F ${e.name} · ${(s.size / 1e6).toFixed(1)} MB · modified ${iso(s.mtimeMs)}`);
    if (/\.(jsonl|ndjson)$/i.test(e.name)) files.push(p);
  }
  if (hidden) console.log(`(${hidden} entries not shown: hidden or secret-looking names)`);
}
// ---------- 3. each jsonl: structure only
const tfield = (o) => { for (const k of ["t", "t0", "ts", "at", "time", "created", "launch_ts", "now"]) { const v = o[k]; if (typeof v === "number" && v > 1.6e12 && v < 2e12) return v; if (typeof v === "number" && v > 1.6e9 && v < 2e9) return v * 1000; if (typeof v === "string" && /^20\d\d-/.test(v)) { const m = Date.parse(v); if (m) return m; } } return null; };
const devOf = (o) => { for (const k of ["devSol", "dev_sol", "dev_buy_sol"]) if (typeof o[k] === "number") return o[k]; if (o.dev && typeof o.dev.sol === "number") return o.dev.sol; return null; };
for (const p of files) {
  const t1 = Date.now(); let lines = 0, bad = 0, tmin = null, tmax = null, mints = new Set(), mintRows = 0, cut = false;
  const kinds = new Map(), keys = new Map(), dev = { n: 0, lt1: 0, b1_3: 0, ge3: 0, zero: 0, min: Infinity }, mig = new Map(), sigs = new Map();
  const rl = createInterface({ input: createReadStream(p, { encoding: "utf8" }), crlfDelay: Infinity });
  for await (const l of rl) {
    if (!l) continue; lines++;
    if ((lines & 1023) === 0 && (Date.now() - t1) / 1000 > MAXS) { cut = true; rl.close(); break; }
    let o; try { o = JSON.parse(l); } catch { bad++; continue; }
    if (Array.isArray(o)) { kinds.set("[array]", (kinds.get("[array]") || 0) + 1); continue; }
    const kd = o.kind ?? o.type ?? o.txType ?? "(none)"; kinds.set(String(kd).slice(0, 24), (kinds.get(String(kd).slice(0, 24)) || 0) + 1);
    if (keys.size < 200) for (const k of Object.keys(o)) keys.set(k, (keys.get(k) || 0) + 1); else for (const k of Object.keys(o)) if (keys.has(k)) keys.set(k, keys.get(k) + 1);
    const t = tfield(o); if (t) { if (tmin == null || t < tmin) tmin = t; if (tmax == null || t > tmax) tmax = t; }
    if (typeof o.mint === "string" && MINT.test(o.mint)) { mintRows++; if (mints.size < 2e6) mints.add(o.mint); }
    const d = devOf(o); if (d != null) { dev.n++; if (d === 0) dev.zero++; else if (d < 1) dev.lt1++; else if (d < 3) dev.b1_3++; else dev.ge3++; if (d < dev.min) dev.min = d; }
    for (const k of Object.keys(o)) { if (/mig|complete|grad|pool/i.test(k)) mig.set(k, (mig.get(k) || 0) + (o[k] != null && o[k] !== false ? 1 : 0)); if (/sig|signature/i.test(k)) sigs.set(k, (sigs.get(k) || 0) + 1); }
  }
  const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k}:${v}`).join(" ");
  console.log(`\n## ${p.split("/").pop()}${cut ? ` (READ CUT after ${MAXS}s — counts are partial)` : ""}`);
  console.log(`lines ${lines} · unparsable ${bad} · time ${iso(tmin)} → ${iso(tmax)} · rows with full mint ${mintRows} · distinct mints ${mints.size}`);
  console.log(`kinds: ${top(kinds, 15)}`);
  console.log(`fields (rows having it): ${top(keys, 60)}`);
  console.log(`dev SOL: rows ${dev.n} · zero ${dev.zero} · >0<1 ${dev.lt1} · 1–3 ${dev.b1_3} · ≥3 ${dev.ge3} · min ${dev.n ? dev.min : "-"}`);
  console.log(`migration-like fields (non-null): ${top(mig, 15) || "none"} · signature-like fields: ${top(sigs, 10) || "none"}`);
}
console.log(`\nfinished in ${((Date.now() - T0) / 1000).toFixed(0)} s`);
