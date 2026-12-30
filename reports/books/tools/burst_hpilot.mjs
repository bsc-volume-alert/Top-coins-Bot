// Read-only pilot QA + first holder figures (17 Dec 22:45). Reads /root/burst-holders/ev/*.jsonl. Prints no wallet addresses.
// Checks: (1) coverage — share of our own feed's swap signatures (path.jsonl) that the mint query also returned; (2) continuity — how often an
// owner's balance before a tx differs from its balance after its previous tx in the window (missed tx or another token account);
// (3) transfers — balance changes where the owner did not sign. Then holder flow around our first buy: −5..0 min and 0..+2 min.
import { readFileSync, readdirSync, existsSync } from "node:fs"; import { createReadStream } from "node:fs"; import { createInterface } from "node:readline";
const H = process.argv.includes("full") ? "/root/burst-holders-full" : "/root/burst-holders", ST = JSON.parse(readFileSync(H + "/state.json", "utf8"));
const T = readFileSync("/root/burst/data/trades.jsonl", "utf8").split("\n").map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((t) => t && !t.paper && t.fillT);
const want = new Set(Object.keys(ST.done)); const feed = new Map();
for await (const l of createInterface({ input: createReadStream("/root/burst/data/path.jsonl"), crlfDelay: Infinity })) { if (!l.includes('"sig"')) continue; let o; try { o = JSON.parse(l); } catch { continue; } if (!want.has(o.mint) || !o.sig) continue; (feed.get(o.mint) || feed.set(o.mint, []).get(o.mint)).push(o); }
for (const [mint, info] of Object.entries(ST.done)) {
  const f = `${H}/ev/${mint}.jsonl`; if (!existsSync(f)) continue; const R = readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)); R.sort((a, b) => a.s - b.s || a.i - b.i);
  const sigs = new Set(R.map((r) => r.sig)), fd = (feed.get(mint) || []).filter((o) => o.t >= info.from && o.t <= info.to), cov = fd.length ? fd.filter((o) => sigs.has(o.sig)).length / fd.length : null;
  const cnt = new Map(); for (const r of R) for (const e of r.ev) cnt.set(e[0], (cnt.get(e[0]) || 0) + 1); const pools = new Set([...cnt].filter(([, c]) => c > R.length * 0.2).map(([o]) => o));
  const last = new Map(); let cont = 0, mis = 0, nonSigner = 0, evs = 0, firstSeen = new Map();
  for (const r of R) for (const [o, pre, post, sol, sg] of r.ev) { if (pools.has(o)) continue; evs++; if (!sg) nonSigner++; if (last.has(o)) { cont++; if (last.get(o) !== pre) mis++; } else firstSeen.set(o, pre); last.set(o, post); }
  const fill = T.filter((t) => t.mint === mint).sort((a, b) => a.fillT - b.fillT)[0]?.fillT;
  const ref = (fill ?? 0) - 300e3, bal = new Map(); for (const r of R) { if (r.t >= ref) break; for (const [o, , post] of r.ev) bal.set(o, post); } /* who HELD 5 min before our buy */
  const holdersAtRef = [...bal.values()].filter((v) => v > 0).length + [...firstSeen].filter(([o, v]) => !bal.has(o) && v > 0).length;
  const win = (a, b) => { const g = { enter: new Set(), exit: new Set(), add: 0, part: 0, newSol: 0, oldSellSol: 0, oldBuySol: 0 }; const pre0 = { get: (o) => (bal.has(o) ? bal.get(o) : firstSeen.get(o) ?? 0) }; /* held at ref: last balance before ref, else (first seen after ref) its balance when first seen */
    for (const r of R) { if (r.t < fill + a || r.t >= fill + b) continue; for (const [o, pre, post, sol, sg] of r.ev) { if (pools.has(o) || !sg) continue; const old = (pre0.get(o) ?? 0) > 0;
      if (pre === 0 && post > 0) { g.enter.add(o); if (!old) g.newSol += Math.max(0, -(sol || 0)); } else if (post === 0 && pre > 0) { g.exit.add(o); if (old) g.oldSellSol += Math.max(0, sol || 0); } else if (post > pre) { g.add++; if (old) g.oldBuySol += Math.max(0, -(sol || 0)); } else { g.part++; if (old) g.oldSellSol += Math.max(0, sol || 0); } } }
    return `new ${g.enter.size} · exits ${g.exit.size} · net ${g.enter.size - g.exit.size} · adds ${g.add} · part-sells ${g.part} · new-holder SOL ${g.newSol.toFixed(1)} · old-holder sell SOL ${g.oldSellSol.toFixed(1)} · old-holder buy SOL ${g.oldBuySol.toFixed(1)}`; };
  console.log(`\n${info.sym} · tx ${info.tx}${info.capped ? " (capped)" : ""} · wallet-changes ${evs} · pool-like owners excluded ${pools.size}`);
  console.log(`  coverage of our feed's swaps: ${cov == null ? "n/a" : (100 * cov).toFixed(1) + "% of " + fd.length} · balance continuity breaks: ${cont ? (100 * mis / cont).toFixed(1) : "-"}% of ${cont} repeat changes · owner did not sign: ${(100 * nonSigner / Math.max(1, evs)).toFixed(1)}%`);
  console.log(`  owners first seen already holding (pre-existing in window): ${[...firstSeen.values()].filter((v) => v > 0).length} of ${firstSeen.size}`);
  console.log(`  owners holding 5 min before our buy (seen in window): ${holdersAtRef} — "old holders" below = these`);
  if (fill) { console.log(`  5 min before our buy: ${win(-300e3, 0)}`); console.log(`  first 2 min after:    ${win(0, 120e3)}`); }
}
