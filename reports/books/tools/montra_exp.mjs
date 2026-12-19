// READ-ONLY: what does the Elysium explorer API answer for a wallet with / without transactions? (shape only)
// usage: node montra_exp.mjs DB <address> [address…]
const EXP = "https://elysium.kinetiq.xyz/api";
for (const a of process.argv.slice(3)) for (const action of ["txlist", "txlistinternal"]) { const t0 = Date.now();
  try { const r = await fetch(`${EXP}?${new URLSearchParams({ module: "account", action, address: a, startblock: 0, endblock: 999999999, page: 1, offset: 25, sort: "asc" })}`, { signal: AbortSignal.timeout(20000) }); const txt = await r.text(); let j = null; try { j = JSON.parse(txt); } catch {}
    console.log(a.slice(0, 10), action, "http", r.status, Date.now() - t0, "ms |", j ? `status ${JSON.stringify(j.status)} message ${JSON.stringify(j.message)} result ${Array.isArray(j.result) ? "array(" + j.result.length + ")" : JSON.stringify(j.result).slice(0, 80)}` : "not JSON: " + txt.slice(0, 120).replace(/\s+/g, " ")); }
  catch (e) { console.log(a.slice(0, 10), action, "FAILED", e.message); } await new Promise((r) => setTimeout(r, 400)); }
