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
  const release = { id:sha.slice(0,8) + "-" + at.toString(36), sha, at, deployedAt, ruleId, rules,
    usd:quoted ? marker.usd : null, usdAt:quoted ? marker.usdAt : null,
    changes:diff.length ? diff : ["Same recorded parameters"] };
  appendFileSync(file, (text && !text.endsWith("\n") ? "\n" : "") + JSON.stringify(release) + "\n", {flush:true});
  return { release, releases:[...releases,release] };
}
