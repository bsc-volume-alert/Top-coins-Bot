// READ-ONLY probe (6 Dec 2026): 25 s of PumpPortal's FREE new-token stream — field names, rate, dev SOL spread. No key used.
const { default: WebSocket } = await import("../node_modules/ws/index.js").catch(() => import("ws"));
const ws = new WebSocket("wss://pumpportal.fun/api/data"); let n = 0, first = null; const dev = [];
ws.on("open", () => ws.send(JSON.stringify({ method: "subscribeNewToken" })));
ws.on("message", (d) => { const m = JSON.parse(d); if (!m.mint) { console.log("msg", JSON.stringify(m).slice(0, 200)); return; } n++; if (!first) { first = m; console.log("FIRST", JSON.stringify(m)); } dev.push(Number(m.solAmount) || 0); });
setTimeout(() => { ws.close(); dev.sort((a, b) => a - b); const q = (p) => dev[Math.floor(p * (dev.length - 1))]; console.log(`creates in 25 s: ${n} (≈${Math.round(n * 3456)}/day); dev SOL p50 ${q(0.5)} p90 ${q(0.9)}; ≥1 SOL: ${dev.filter((x) => x >= 1).length} (${(100 * dev.filter((x) => x >= 1).length / Math.max(1, n)).toFixed(1)}%)`); process.exit(0); }, 25000);
