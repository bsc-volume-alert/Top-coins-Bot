// READ-ONLY: everything the news-burst bot recorded about one coin — signals (bought or skipped, and why), trades, buys refused, and its biggest
// 10-second buy bursts from the minute files if present. usage: node burst_coin.mjs <database (unused)> <mint>
import { readFileSync, existsSync } from "node:fs"; const M = process.argv[3], D = "/root/burst/data", say = console.log;
const uk = (t) => (t ? new Date(t).toLocaleString("en-GB", { timeZone: "Europe/London", hour12: false }) : "—");
const rows = (f) => { try { return readFileSync(D + "/" + f, "utf8").split("\n").filter((l) => l.includes(M)).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
say("coin " + M + " · time " + new Date().toISOString());
const sg = rows("signals.jsonl"); say(`signals.jsonl: ${sg.length}`); for (const s of sg.slice(-15)) say(`  ${uk(s.t)} buyers ${s.buyers} net ${(+s.net).toFixed(1)} SOL move +${(100 * s.move).toFixed(0)}% price ${(+s.price).toFixed(0)} created ${s.created ? uk(s.created) : "?"} armed ${s.armed}`);
const en = rows("engine.jsonl"); const by = {}; for (const e of en) { const k = e.kind + (e.skipped ? ": " + e.skipped : e.why ? ": " + e.why : ""); by[k] = (by[k] || 0) + 1; } say("engine.jsonl events: " + JSON.stringify(by));
for (const e of en.filter((e) => e.kind === "signal" || e.kind === "signal-skipped").slice(-12)) say(`  ${uk(e.t)} ${e.kind} ${e.why || ""} price ${e.price != null ? (+e.price).toFixed(1) + " SOL market cap" : "?"} buyers ${e.buyers ?? "?"} net ${e.net != null ? (+e.net).toFixed(1) : "?"} move ${e.move != null ? "+" + (100 * e.move).toFixed(0) + "%" : "?"}`);
const tr = rows("trades.jsonl"); say(`trades: ${tr.length}`); for (const t of tr) say(`  ${uk(t.t)} ${(t.pct ?? 0).toFixed(1)}% ${t.why}`);
const od = rows("orders.jsonl"); say(`orders: ${od.length}`); for (const o of od.slice(-8)) say(`  ${uk(o.t)} ${o.action} ${o.result} ${o.why || ""}`);
let ages = {}; try { ages = JSON.parse(readFileSync(D + "/ages.json", "utf8")); } catch {} say("age known to the bot: " + (ages[M] ? uk(ages[M]) : "no"));
let pm = ""; try { pm = readFileSync("/root/.pm2/logs/burst-out.log", "utf8").split("\n").filter((l) => l.includes(M.slice(0, 6))).slice(-10).join("\n"); } catch {} say("log lines (last 10):\n" + pm.slice(0, 3000));
