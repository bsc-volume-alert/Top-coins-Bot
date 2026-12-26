// Read-only: engine signals in the last N minutes — decision, book, coin age at the signal, early flag; plus paper flag from live.json. usage: node sigcheck.mjs [min=90]
import { readFileSync } from "node:fs"; import { DATA } from "./config.mjs";
const M = Number(process.argv[2]) || 90, since = Date.now() - M * 60e3; let live = {}; try { live = JSON.parse(readFileSync(DATA + "/live.json", "utf8")); } catch {}
console.log("live.cfg.paper =", live.cfg?.paper, "armed =", live.armed);
const L = readFileSync(DATA + "/engine.jsonl", "utf8").split("\n").slice(-20000).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((r) => r && (r.recv || r.t) >= since && /signal/.test(r.kind));
const uk = (t) => new Date(t).toLocaleTimeString("en-GB", { timeZone: "Europe/London" });
for (const r of L) console.log(uk(r.recv || r.t), (r.kind === "signal" ? "SIGNAL " : "skip   ") + String(r.why || "").padEnd(30), String(r.book).padEnd(10), "age", r.created ? ((r.recv - r.created) / 60e3).toFixed(1) + "m" : "?", r.early ? "early strict=" + r.early.strict : "", r.mint?.slice(0, 10));
