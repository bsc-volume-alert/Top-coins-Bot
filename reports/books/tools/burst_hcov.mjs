// Read-only coverage audit of the holder collection (18 Dec, ChatGPT problem 1): per coin, capped? jumped? did fetched data reach 6 h after our buy?
import { readFileSync, existsSync, statSync } from "node:fs";
const H = "/root/burst-holders-full", S = JSON.parse(readFileSync(H + "/state.json", "utf8")).done;
const T = readFileSync("/root/burst/data/trades.jsonl", "utf8").split("\n").map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((t) => t && !t.paper && t.fillT);
const fb = new Map(); for (const t of T.sort((a, b) => a.fillT - b.fillT)) if (!fb.has(t.mint)) fb.set(t.mint, t.fillT);
let n = 0, capped = 0, jumped = 0, hitMax = 0, short = 0, gapAtFill = 0, err = 0, sumTx = 0; const shortList = [];
for (const [m, v] of Object.entries(S)) { n++; sumTx += v.tx || 0; if (v.err) { err++; continue; } if (v.capped) capped++; if (v.jumped) jumped++; if ((v.tx || 0) >= 300000) hitMax++;
  const f = `${H}/ev/${m}.jsonl`; if (!existsSync(f)) continue; const L = readFileSync(f, "utf8").trimEnd().split("\n"); let last = 0; try { last = JSON.parse(L.at(-1)).t; } catch {}
  const fill = fb.get(m); if (fill && last < Math.min(fill + 6 * 3600e3, v.to ?? Infinity) - 10 * 60e3) { short++; shortList.push(`${v.sym}:${((last - fill) / 60e3).toFixed(0)}min`); }
  if (v.jumped && fill && v.gapFrom && v.winFrom && fill < v.winFrom) gapAtFill++; }
console.log(`coins ${n} · errors ${err} · capped ${capped} · jumped to window ${jumped} · stopped at 300k tx ${hitMax} · data ends >10 min before 6 h after our buy: ${short} · sum tx in state ${sumTx}`);
console.log("short coverage examples: " + shortList.slice(0, 40).join(" "));
