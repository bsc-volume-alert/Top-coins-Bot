// READ-ONLY: the bot's current open positions / pause state and the last 15 order lines for coins starting with an optional prefix
import { readFileSync } from "node:fs"; import { execSync } from "node:child_process"; const D = "/root/burst/data/", pre = process.argv.find((x) => /^[1-9A-HJ-NP-Za-km-z]{4,10}$/.test(x) && x !== "DB");
let st = ""; try { st = execSync("curl -s -m 5 http://127.0.0.1:8791/state", { encoding: "utf8" }); } catch (e) { st = "state unreadable"; }
try { const j = JSON.parse(st); const s = j.status || {}; console.log("armed", s.armed, "· paused", s.paused, "· bal", s.bal, "· opens", JSON.stringify((j.opens || []).map((o) => ({ mint: o.mint?.slice(0, 8), state: o.state, sym: o.sym, entry: o.entry, tries: o.tries, sellErr: o.sellErr })))); } catch { console.log(String(st).slice(0, 300)); }
const O = readFileSync(D + "orders.jsonl", "utf8").split("\n").filter((l) => !pre || l.includes(pre)).slice(-15); for (const l of O) console.log(l.slice(0, 260));
