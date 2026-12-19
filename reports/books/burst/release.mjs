// Only allowlisted public settings reach the release journal or the dashboard.
import { readFileSync, appendFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { BCFG } from "./engine.mjs";
import { TCFG } from "./trader.mjs";
import { WINDOWS, CRITERIA, LEVELS } from "./strategy.mjs";

export function settings({ mode, capacity, f624, f06, dataCap }) {
  const { stake, buySlip, sellSlips, retrySlips, prio, maxPrio, minSol, entryDeadlineMs,
    sellWaitMs, buyWaitMs, buyMaxMs, slotMs, pool, sellLooseCap } = TCFG;
  return { version: 1, mode, capacity, dataCap, f06:f06 ? {top10:f06.top10, bundle:f06.bundle, fees:f06.fees} : null, f624: { top10:f624.top10, bundle:f624.bundle, fees:f624.fees },
    engine: { ...BCFG }, windows: WINDOWS.map(w => w.seconds), evidence: CRITERIA, levels: LEVELS,
    order: { stake, buySlip, sellSlips, retrySlips, prio, maxPrio, reserve:minSol, entryDeadlineMs,
      sellWaitMs, buyWaitMs, buyMaxMs, slotMs, pool, sellLooseCap } };
}
function read(path) {
  try { return readFileSync(path,"utf8"); }
  catch(e) { if (e.code === "ENOENT") return ""; throw e; }
}
const hash = x => createHash("sha256").update(JSON.stringify(x)).digest("hex").slice(0,12);
function changes(before, after, key = "") {
  if (JSON.stringify(before) === JSON.stringify(after)) return [];
  if (before && after && typeof before === "object" && typeof after === "object" && !Array.isArray(after))
    return [...new Set([...Object.keys(before), ...Object.keys(after)])].flatMap(k =>
      changes(before[k], after[k], key ? key + "." + k : k));
  return [key + " " + JSON.stringify(before) + " → " + JSON.stringify(after)];
}
export function activate(dir, rules, now = Date.now()) {
  const sha = read(dir + "/COMMIT").trim() || "local";
  if (sha !== "local" && !/^[a-f0-9]{7,40}$/.test(sha)) throw Error("invalid commit");
  const marker = JSON.parse(read(dir + "/ACTIVATION.json") || "null");
  const live = marker?.sha === sha && Number.isSafeInteger(marker.at) && marker.at > 0 && marker.at <= now;
  if (sha !== "local" && !live) throw Error("missing deployment marker");
  const file = dir + "/data/releases.jsonl";
  const text = read(file);
  const releases = text.split("\n").filter(Boolean).map(line => JSON.parse(line));
  if (releases.some(r => !r?.id || !r.rules || hash(r.rules) !== r.ruleId)) throw Error("invalid rules history");
  const prev = releases.at(-1);
  const ruleId = hash(rules), deployedAt = live ? marker.at : null;
  const same = prev?.sha === sha && prev.deployedAt === deployedAt;
  if (same && prev.ruleId === ruleId) return { release:prev, releases };
  // Restarting with changed settings is a new effective rule set. Never borrow a stale quote.
  const at = same ? now : deployedAt ?? now;
  const quoted = !same && live && Number.isFinite(marker.usd) && marker.usd > 0 &&
    Number.isSafeInteger(marker.usdAt) && marker.usdAt <= at && at - marker.usdAt < 60_000;
  const diff = prev ? changes(prev.rules, rules) : [
    "Classic preserved with a 10 s window", "Added Momentum and Independent Growth",
    "One real order for shared signals", "Five-minute crash monitoring after a fill"
  ];
  if (!prev?.gmgnTracking) diff.push("GMGN data blocks and five-minute price observations recorded separately from purchases");
  const release = { gmgnTracking:true, id:sha.slice(0,8) + "-" + at.toString(36), sha, at, deployedAt, ruleId, rules,
    usd:quoted ? marker.usd : null, usdAt:quoted ? marker.usdAt : null,
    changes:diff.length ? diff : ["Same recorded parameters"] };
  appendFileSync(file, (text && !text.endsWith("\n") ? "\n" : "") + JSON.stringify(release) + "\n", {flush:true});
  return { release, releases:[...releases,release] };
}

// Only used when upgrading with one settled Classic holding. These identifiers
// and proof details stay on the server, separate from the public release history.
export const positionTag = p => createHash("sha256").update(p.buySig + "|" + p.mint).digest("hex");
export async function verifyCarry(p, marker, address, rpc) {
  try {
    if (!address || !p?.buySig || !p.mint || p.signal?.book || p.state !== "open" || p.exitWhy ||
        p.sellSigs?.length || !Number.isSafeInteger(p.buySlot) || p.buySlot <= 0 ||
        !/^[1-9]\d{0,19}$/.test(p.raw) || p.raw !== marker?.carriedRaw || positionTag(p) !== marker?.carriedTag) return false;
    const [tx, result] = await Promise.all([
      rpc("getTransaction", [p.buySig, { commitment:"confirmed", encoding:"jsonParsed", maxSupportedTransactionVersion:1 }]),
      rpc("getTokenAccountsByOwner", [address, { mint:p.mint },
        { commitment:"confirmed", encoding:"jsonParsed", minContextSlot:p.buySlot }])
    ]);
    const key = tx?.transaction?.message?.accountKeys?.[0];
    if (tx?.meta?.err !== null || tx.slot !== p.buySlot || tx.transaction?.signatures?.[0] !== p.buySig ||
        key?.pubkey !== address || key.signer !== true || !Number.isSafeInteger(result?.context?.slot) ||
        result.context.slot < p.buySlot || !Array.isArray(result.value)) return false;
    const post = tx.meta.postTokenBalances.filter(r => r.owner === address && r.mint === p.mint);
    if (post.length !== 1 || post[0].uiTokenAmount?.amount !== p.raw || post[0].uiTokenAmount.decimals !== 6) return false;
    let count = 0;
    for (const a of result.value) {
      const info = a.account?.data?.parsed?.info, amount = info?.tokenAmount?.amount;
      if (info?.owner !== address || info.mint !== p.mint || info.tokenAmount?.decimals !== 6 ||
          typeof amount !== "string" || !/^\d{1,20}$/.test(amount)) return false;
      if (amount === "0") continue;
      if (info.state !== "initialized" || amount !== p.raw || info.delegate) return false;
      count++;
    }
    return count === 1 && p.state === "open" && !p.exitWhy && !p.sellSigs?.length;
  } catch { return false; }
}
