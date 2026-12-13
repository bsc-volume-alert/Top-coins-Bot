// Read-only cross-check. No provider calls, wallet access, new orders or monetary estimates.
// Use the current rule ID and the original block price. Later armed signals are
// sparse evidence of individual trades only. Never merge them into the live medians.
import { readFileSync } from "node:fs";
const dir = "/root/burst/data/";
let bad = 0;
function rows(name) {
  return readFileSync(dir + name + ".jsonl","utf8").split("\n").filter(Boolean).flatMap(line => {
    try { return [JSON.parse(line)]; } catch { bad++; return []; }
  });
}
const releases = rows("releases"), current = releases.at(-1);
const same = r => !!current?.ruleId && r.ruleId === current.ruleId;
const blocks = [...new Map(rows("blocked_gmgn").filter(same).map(r => [r.id,r])).values()];
const byMint = new Map();
for (const s of rows("signals").filter(same)) {
  if (s.armed !== true || s.paper || !s.trigger || !s.mint || !(s.price > 0) || !Number.isSafeInteger(s.recv)) continue;
  if (!byMint.has(s.mint)) byMint.set(s.mint,[]);
  byMint.get(s.mint).push(s);
}
const unique = a => new Set(a.map(r => r.mint)).size;
const orders = rows("orders").filter(o => same(o) && o.action === "buy" && o.result === "not sent");
const offline = orders.filter(o => o.why === "filter: GMGN busy (rate limit)");
const limited = orders.filter(o => o.why === "filter: GMGN did not answer (rate limited)");
const wallet = orders.filter(o => o.why === "refused: missing or stale wallet balance");
const missing = orders.filter(o => o.gmgnMissing || /^filter: (no GMGN key|GMGN (?:busy|did not answer|gave no|has no))/.test(o.why));
const historical = blocks.filter(b => b.historical);
let linked = 0;
const seen = [], hits = [], levels = [1.5,2,3,4];
for (const b of historical) {
  const seq = byMint.get(b.mint) || [];
  const match = seq.filter(s => s.trigger === b.trigger && s.recv === b.t && s.price === b.price &&
    s.book === b.book && s.releaseId === b.releaseId);
  if (match.length !== 1) continue;
  linked++;
  const later = seq.filter(s => s.recv > b.t && s.t >= b.t && s.recv <= b.t + 300_000 && s.slot > b.slot &&
    s.trigger !== b.trigger && s.recv < (b.boughtAt ?? Infinity));
  if (!later.length) continue;
  seen.push(b);
  const best = later.reduce((a,c) => c.price > a.price ? c : a);
  const multiple = best.price / b.price;
  if (multiple >= 1.5) hits.push({mint:b.mint,t:b.t,multiple,dt:best.recv-b.t});
}
const count = a => ({attempts:a.length,coins:unique(a)});
console.log(JSON.stringify({at:new Date().toISOString(),ruleId:current.ruleId,malformed:bad,
  journal:count(blocks),ordersMissing:count(missing),localPause:count(offline),directThrottle:count(limited),
  walletReadRefusals:count(wallet),historical:count(historical),matchedSignals:linked,withLaterSignal:count(seen),
  laterSinglePrintOnly:levels.map(level => ({level,...count(hits.filter(h=>h.multiple >= level))})),
  examples:[...new Map(hits.sort((a,b)=>a.multiple-b.multiple).map(h=>[h.mint,h])).values()]
    .sort((a,b)=>b.multiple-a.multiple).slice(0,6).map(h=>({mintPrefix:h.mint.slice(0,8),
    at:new Date(h.t).toISOString(),multiple:Number(h.multiple.toFixed(4)),seconds:Math.round(h.dt/1000)}))}));
