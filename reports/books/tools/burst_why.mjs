// READ-ONLY (13 Dec 2026): counts the news-burst engine's events since a UTC time, by kind and reason, so we can see why
// signals the bot could act on did not become buys. usage: node burst_why.mjs <database (unused)> [fromISO=2026-12-13T12:44:00Z]
import { readFileSync } from "node:fs";
const D = "/root/burst/data", FROM = Date.parse(String(process.argv[3] || "2026-12-13T12h44").replace("h", ":") + ":00Z"), say = console.log;
const rows = (f) => { try { return readFileSync(D + "/" + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
const seen = new Set(), E = rows("engine.jsonl").filter((e) => (e.t || 0) >= FROM).filter((e) => { const k = e.kind + "|" + e.mint + "|" + e.t + "|" + (e.why || ""); if (seen.has(k)) return false; seen.add(k); return true; }); /* each of the 10 slots logs the same skip: count it once */
say("events since " + new Date(FROM).toISOString() + ": " + E.length);
const by = new Map(), mints = new Map();
for (const e of E) {
  const why = String(e.why || e.reason || "").replace(/[0-9.]+ SOL/g, "N SOL").replace(/\b[0-9]+ ms\b/g, "N ms").slice(0, 110);
  const k = (e.kind || "?") + " · " + why; by.set(k, (by.get(k) || 0) + 1);
  if (!mints.has(k)) mints.set(k, new Set()); if (e.mint) mints.get(k).add(e.mint);
}
for (const [k, n] of [...by].sort((a, b) => b[1] - a[1])) say(String(n).padStart(6) + " events · " + String(mints.get(k).size).padStart(4) + " coins · " + k);
say("--- refused / failed buys, one line each ---");
for (const e of E.filter((e) => /buy-failed/.test(e.kind || ""))) say(new Date(e.t).toISOString().slice(11, 19) + " " + (e.mint || "").slice(0, 6) + " " + String(e.why || e.reason || "").slice(0, 160));
say("--- signals not skipped (eligible), with what happened next ---");
for (const e of E.filter((e) => e.kind === "signal")) {
  const next = E.find((x) => x.mint === e.mint && x.t >= e.t && x !== e && /buy|opened|filled|failed/.test(x.kind || ""));
  say(new Date(e.t).toISOString().slice(11, 19) + " " + (e.mint || "").slice(0, 6) + " → " + (next ? next.kind + " " + String(next.why || "").slice(0, 90) : "nothing logged"));
}
