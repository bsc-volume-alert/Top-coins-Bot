// CONNECTED WALLETS (18 Dec 2026, research only). Uses funders.json (first-ever and most-recent SOL funder of each new holder).
// Funder FAN-OUT = how many different new holders (across all 400 coins) it funded; fan-out > 50 = "hub" (exchange / payment service) —
// links through hubs are ignored. Per coin, for new holders (unique, signed, 0 → >0, ≥0.05 SOL, not pool, not us) in two windows
// (5 min → our fill, and 0–2 min after): independent GROUPS (wallets sharing a non-hub funder count as one group), share of wallets in
// groups of 2+, largest group, wallets funded by ANOTHER buyer of the same coin, wallets funded by the coin's creator.
// Prints a per-coin CSV keyed by mint6 + fill time (no addresses). usage: burst_hconn.mjs DB
import { readFileSync, existsSync, createReadStream } from "node:fs"; import { createInterface } from "node:readline";
const HF = "/root/burst-holders-full", HR = "/root/burst-holders-recap", ME = "4C5Wc31G4YZiP4TrfhS4kWB6etpVaq3WeqvRiNgN5oy2";
const SF = JSON.parse(readFileSync(HF + "/state.json", "utf8")).done, SR = existsSync(HR + "/state.json") ? JSON.parse(readFileSync(HR + "/state.json", "utf8")).done : {};
const FU = JSON.parse(readFileSync(HF + "/funders.json", "utf8"));
const fan = new Map(); for (const v of Object.values(FU)) for (const f of new Set([v.f0, v.fr].filter(Boolean))) fan.set(f, (fan.get(f) || 0) + 1);
const HUB = 50, hub = (f) => !f || (fan.get(f) || 0) > HUB;
const T = readFileSync("/root/burst/data/trades.jsonl", "utf8").split("\n").map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((t) => t && !t.paper && t.fillT);
const fb = new Map(); for (const t of T.sort((a, b) => a.fillT - b.fillT)) if (!fb.has(t.mint)) fb.set(t.mint, t);
console.log(`funders known for ${Object.keys(FU).length} wallets · distinct funders ${fan.size} · hubs (fan-out > ${HUB}) ${[...fan.values()].filter((c) => c > HUB).length} · wallets with no inflow found: first ${Object.values(FU).filter((v) => !v.f0).length}, recent ${Object.values(FU).filter((v) => !v.fr).length}`);
const cols = ["mint6", "fillUTC", "w", "n", "known", "groups", "groupShare", "inGroups2pct", "largest", "fundedByBuyer", "fundedByCreator", "hubFunded"]; console.log("CSV"); console.log(cols.join(","));
for (const [mint, info] of Object.entries(SF)) { const t = fb.get(mint); if (!t || info.err) continue; let src = HF; if (info.capped) { if (SR[mint] && !SR[mint].err) src = HR; else continue; }
  const f = `${src}/ev/${mint}.jsonl`; if (!existsSync(f)) continue; const fill = t.fillT; const R = [], cnt = new Map();
  for await (const l of createInterface({ input: createReadStream(f), crlfDelay: Infinity })) { if (!l) continue; let r; try { r = JSON.parse(l); } catch { continue; } R.push(r); for (const e of r.ev) cnt.set(e[0], (cnt.get(e[0]) || 0) + 1); }
  R.sort((a, b) => a.s - b.s || a.i - b.i); const pools = new Set([...cnt].filter(([, c]) => c > R.length * 0.2).map(([o]) => o));
  let creator = null; if (!info.capped && R[0]) creator = R[0].ev.find((e) => e[4] && e[2] > e[1] && !pools.has(e[0]))?.[0] ?? null;
  const seen = new Set(), E = []; for (const r of R) for (const [o, pre, post, sol, sg] of r.ev) { if (pools.has(o) || o === ME) continue; if (pre === 0 && post > 0 && sg && !seen.has(o) && -(sol || 0) >= 0.05) { seen.add(o); E.push({ o, t: r.t }); } }
  const buyersAll = new Set(E.map((e) => e.o));
  for (const [lab, a, b] of [["pre5", -300, 0], ["post2", 0, 120]]) { const W = E.filter((e) => e.t >= fill + a * 1000 && e.t < fill + b * 1000).map((e) => e.o), K = W.filter((w) => FU[w]?.ok);
    const g = new Map(); let hubN = 0, byBuyer = 0, byCreator = 0; for (const w of K) { const v = FU[w], f = !hub(v.fr) ? v.fr : !hub(v.f0) ? v.f0 : null; if (!f) { hubN++; g.set("solo:" + w, 1); } else g.set(f, (g.get(f) || 0) + 1); if ([v.fr, v.f0].some((x) => x && buyersAll.has(x))) byBuyer++; if (creator && [v.fr, v.f0].includes(creator)) byCreator++; }
    const sizes = [...g.values()], in2 = sizes.filter((s) => s >= 2).reduce((s, x) => s + x, 0);
    console.log([mint.slice(0, 6), new Date(fill).toISOString().slice(0, 16), lab, W.length, K.length, g.size, K.length ? (g.size / K.length).toFixed(2) : "", K.length ? (in2 / K.length).toFixed(2) : "", sizes.length ? Math.max(...sizes) : "", byBuyer, creator ? byCreator : "", hubN].join(",")); } }
