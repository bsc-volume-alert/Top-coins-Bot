// Read-only: the last buy decisions (orders.jsonl) and real trades (trades.jsonl), one line each. usage: node orders.mjs [n]
import { readFileSync } from "node:fs"; import { DATA } from "./config.mjs"; import { DatabaseSync } from "node:sqlite";
const n = Number(process.argv[2]) || 20, rd = (f) => { try { return readFileSync(DATA + "/" + f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)); } catch { return []; } };
const db = new DatabaseSync(DATA + "/bnb.db", { readOnly: true }), sym = (t) => { try { return db.prepare("SELECT symbol FROM tokens WHERE token=?").get(t)?.symbol || t.slice(0, 10); } catch { return t.slice(0, 10); } };
const uk = (t) => new Date(t).toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour12: false });
for (const o of rd("orders.jsonl").slice(-n)) console.log(`${uk(o.t)} ${o.kind} ${sym(o.mint)} [${o.book || "-"}] ${o.why || ""}${o.simLossPct != null ? " · sale-test loss " + Number(o.simLossPct).toFixed(1) + "%" : ""}${o.route ? " · " + o.route : ""}`);
const tr = rd("trades.jsonl"); console.log(`real trades: ${tr.length}`); for (const r of tr.slice(-n)) console.log(`${uk(r.exitT)} ${sym(r.mint)} ${r.pnlUsd >= 0 ? "+" : ""}$${Number(r.pnlUsd).toFixed(2)} · ${r.why}`);
