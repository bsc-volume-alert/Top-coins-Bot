// READ-ONLY: which GMGN token-info fields hold social links, and how many recorded coins have a Twitter/X link. Prints no keys.
import { readFileSync } from "node:fs";
const R = readFileSync("/root/burst/data/record.jsonl", "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((r) => r && r.kind === "gmgn" && r.info);
const last = R.at(-1).info; console.log("top-level keys: " + Object.keys(last).join(", "));
for (const k of Object.keys(last)) if (/link|social|twitter|x_|website|telegram/i.test(k)) console.log(k + ": " + JSON.stringify(last[k]).slice(0, 400));
const tw = (i) => i?.link?.twitter_username || i?.link?.twitter || i?.twitter_username || i?.twitter || i?.social_links?.twitter_username || null;
const seen = new Map(); for (const r of R) seen.set(r.mint, r.info);
const n = seen.size, w = [...seen.values()].filter((i) => tw(i)).length; console.log(`coins: ${n} · with a Twitter link: ${w} (${Math.round(100 * w / n)}%)`);
const ex = [...seen.values()].filter((i) => tw(i)).slice(0, 3).map((i) => i.symbol + " → " + tw(i)); console.log("examples: " + ex.join(" | "));
const T = readFileSync("/root/burst/data/trades.jsonl", "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
let a = { y: [0, 0, 0], n: [0, 0, 0], u: [0, 0, 0] }; for (const t of T) { const i = seen.get(t.mint); const k = !i ? "u" : tw(i) ? "y" : "n"; a[k][0]++; if (t.pnl > 0) a[k][1]++; a[k][2] += Number(t.pnl) || 0; }
for (const [k, l] of [["y", "with Twitter"], ["n", "no Twitter"], ["u", "no GMGN reading"]]) console.log(`${l}: ${a[k][0]} trades · ${a[k][1]} won · net ${a[k][2].toFixed(4)} SOL`);
