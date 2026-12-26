// READ-ONLY: X hype recorder status — state file, looks so far, latest score per coin.
import { readFileSync } from "node:fs"; const D = "/root/burst/data/";
try { const s = JSON.parse(readFileSync(D + "hype-state.json", "utf8")); console.log("state", JSON.stringify(s.st), "watching", (s.watch || []).length); } catch (e) { console.log("no state file"); }
let L = []; try { L = readFileSync(D + "hype.jsonl", "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)); } catch {}
console.log("looks recorded", L.length); const last = new Map(); for (const x of L) last.set(x.mint, x);
for (const x of last.values()) console.log(`${new Date(x.t).toISOString().slice(11, 19)} ${x.sym} ${x.src} score ${x.score} (at buy ${x.atBuy}) kind ${x.kind} @${x.h} · accounts ${x.men?.authors} big ${x.men?.big} ${JSON.stringify(x.men?.bigTop)} · own30 ${x.own?.n30} engHr ${x.own?.engHr} · fol ${x.acct?.fol}`);
