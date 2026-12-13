// READ-ONLY: the news-burst bot's real trades, open position, wallet balance and alerts. Prints no keys. usage: node burst_trades.mjs <database (unused)>
import { readFileSync, existsSync } from "node:fs"; const D = "/root/burst/data", say = console.log;
const rows = (f) => { try { return readFileSync(D + "/" + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
const uk = (t) => (t ? new Date(t).toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour12: false }) : "—");
say("time " + new Date().toISOString()); const T = rows("trades.jsonl"); let net = 0;
for (const t of T) { net += t.pnl || 0; say([uk(t.t), t.sym || t.mint?.slice(0, 6), t.mint, t.venue, "entry " + Number(t.entry).toFixed(1), "high " + (t.high ?? "?"), "stopRef " + (t.exitRef != null ? Number(t.exitRef).toFixed(1) : "?"), "sold " + (t.sellPrice != null ? Number(t.sellPrice).toFixed(1) : "?"), (t.pct ?? 0).toFixed(1) + "%", (t.pnl ?? 0).toFixed(5) + " SOL", "held " + Math.round((t.heldMs || 0) / 1000) + " s", t.why, "tries " + t.tries, "created " + (t.created ? Math.round((t.t - t.created) / 60000) + " min before" : "?"), "slip " + (t.sellSlip ?? "?")].join(" | ")); }
say(`TOTAL ${T.length} trades · ${T.filter((t) => t.pnl > 0).length} up · net ${net.toFixed(5)} SOL`);
say("open position file: " + (existsSync(D + "/position.json") ? readFileSync(D + "/position.json", "utf8").slice(0, 600) : "none"));
try { const s = JSON.parse(readFileSync(D + "/status.json", "utf8")); say("status: " + JSON.stringify({ t: s.t, trader: s.trader, data: s.data, signals: s.signals, eligible: s.eligible, blocked: s.blocked })); } catch {}
say("alerts: " + rows("alerts.jsonl").slice(-6).map((a) => uk(a.t) + " " + a.text).join(" | "));
say("one full trade row: " + JSON.stringify(T.at(-1) || {}).slice(0, 1500));
