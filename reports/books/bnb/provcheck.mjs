// Diagnostic: is each RPC provider answering? (status / short error only — never prints keys or URLs). usage: node provcheck.mjs
import { P, call, redact, num, hex } from "./rpc.mjs"; import { TOPICS } from "./config.mjs";
for (const [k, p] of Object.entries(P)) { if (!p) { console.log(k, "not configured"); continue; }
  try { const n = num(await call(p, "eth_blockNumber", [], 6000)); console.log(k, "blockNumber ok", n);
    try { const b = await call(p, "eth_getBlockByNumber", [hex(n - 2), false], 6000); const l = await call(p, "eth_getLogs", [{ blockHash: b.hash, topics: [TOPICS] }], 8000); console.log(k, "getLogs ok", Array.isArray(l) ? l.length + " logs" : l); }
    catch (e) { console.log(k, "getLogs FAIL", redact(e.message).slice(0, 160)); } }
  catch (e) { console.log(k, "blockNumber FAIL", redact(e.message).slice(0, 160)); } }
