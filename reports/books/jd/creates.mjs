// FREE CREATE LOGGER (owner's go 11 Dec 2026 02:06 UK) — a separate read-only process: it holds no key, no wallet, and never touches
// the paper or live books. Listens to PumpPortal's free new-token stream on its own connection and appends one line per created coin to
// /root/jd/data/creates-YYYY-MM-DD.jsonl: local receive time, mint, creator, creator's opening buy (SOL), signature, ticker.
// Disconnects, reconnects and silent spells are written to creates-gaps.jsonl so a quiet spell is never mistaken for missing data.
import { appendFileSync, mkdirSync } from "node:fs";
const DIR = process.env.JD_DIR || "/root/jd/data"; mkdirSync(DIR, { recursive: true }); const log = (s) => console.log(new Date().toISOString() + " " + s);
let n = 0, dup = 0, lastMsg = 0, downAt = Date.now(), ws = null; const seen = new Set();
const day = () => new Date().toISOString().slice(0, 10), gap = (o) => { try { appendFileSync(DIR + "/creates-gaps.jsonl", JSON.stringify(o) + "\n"); } catch {} };
let timer = null; const retry = () => { if (timer) return; timer = setTimeout(() => { timer = null; try { connect(); } catch (e) { log("[creates] connect failed: " + String(e?.message).slice(0, 120)); ws = null; retry(); } }, 3000); };
const connect = () => { const w = new WebSocket("wss://pumpportal.fun/api/data"); ws = w;
  w.addEventListener("open", () => { log(`[creates] connected${downAt ? " after " + Math.round((Date.now() - downAt) / 1000) + " s down" : ""}`); gap({ event: "connected", at: Date.now(), downFrom: downAt || null }); downAt = 0; lastMsg = Date.now(); w.send(JSON.stringify({ method: "subscribeNewToken" })); });
  w.addEventListener("message", (ev) => { lastMsg = Date.now(); let j; try { j = JSON.parse(typeof ev.data === "string" ? ev.data : ""); } catch { return; } if (!j?.mint || j.txType !== "create") return; if (seen.has(j.mint)) { dup++; return; } seen.add(j.mint); if (seen.size > 200000) seen.clear();
    try { appendFileSync(`${DIR}/creates-${day()}.jsonl`, JSON.stringify({ t: lastMsg, mint: j.mint, cr: j.traderPublicKey || null, sol: j.solAmount ?? null, tok: j.initialBuy ?? null, sig: j.signature || null, slot: j.slot ?? null, sym: typeof j.symbol === "string" ? j.symbol.slice(0, 24) : null, pool: j.pool || null }) + "\n"); n++; lastWrite = lastMsg; } catch {} });
  const down = () => { if (ws !== w) return; ws = null; if (!downAt) { downAt = Date.now(); gap({ event: "disconnected", at: downAt }); } retry(); log("[creates] connection lost — reconnecting"); };
  // 11 Dec 2026 10:40 UK — ROOT CAUSE of the 04:35 stall: when a reconnect attempt failed, close() inside the error handler raised "error" again, the handler
  // called itself until the stack overflowed, and the 3-second retry was never booked (ws = null, nothing pending → "DOWN" for ever). Now: the handler runs once
  // per socket, the retry is booked BEFORE anything that can throw, and the 30-second check also reconnects when there is no socket and no retry pending.
  let failed = false; w.addEventListener("close", down); w.addEventListener("error", () => { if (failed) return; failed = true; down(); try { w.close(); } catch {} }); };
connect();
setInterval(() => { if (ws && lastMsg && Date.now() - lastMsg > 90000) { log("[creates] silent 90 s — reconnecting"); gap({ event: "silent", from: lastMsg, at: Date.now() }); if (!downAt) downAt = lastMsg; try { ws.close(); } catch {} } else if (!ws && !timer) { log("[creates] no connection and no retry pending — reconnecting"); retry(); } }, 30000);
// WATCHDOG (added 11 Dec 2026 10:20 UK after a silent stall from about 03:30): launches never stop for minutes on pump.fun, so if no coin has been
// written for 3 minutes the connection is dead in a way the socket did not report — record it and exit; pm2 starts a fresh process at once.
let lastWrite = Date.now(); setInterval(() => { if (Date.now() - lastWrite > 180000) { gap({ event: "stalled-restart", from: lastWrite, at: Date.now() }); log("[creates] no coin written for 3 minutes — restarting"); process.exit(1); } }, 20000);
setInterval(() => log(`[creates] ${n} coins logged since start · ${dup} repeats ignored · ${ws ? "connected" : "DOWN"}`), 600000);
process.on("uncaughtException", (e) => log("[error] " + String(e?.message).slice(0, 160))); process.on("unhandledRejection", (e) => log("[error] " + String(e?.message || e).slice(0, 160)));
