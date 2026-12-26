// READ-ONLY (29 Nov 2026, owner 12:54 UK: three stuck sales whose cross does nothing): for each buy id, what the bot's own write-off check says —
// canWriteOff, and the answer writeOff would give, run on a COPY in memory (nothing is saved). usage: node wo_check.mjs <database> <id.id.id>
import Database from "better-sqlite3";
import { canWriteOff, writeOff, lastPriced } from "../src/book.mjs";
const db = new Database(process.argv[2], { readonly: true, fileMustExist: true }), now = Date.now() / 1000;
for (const id of process.argv[3].split(".").map(Number)) { const r = db.prepare("SELECT json FROM entries WHERE id = ?").get(id); if (!r) { console.log(id, "not found"); continue; }
  const e = JSON.parse(r.json), copy = JSON.parse(r.json);
  console.log(`#${id} ${e.families.join("+")} e.exec=${e.exec} fill.exec=${e.fill?.exec} last priced ${Math.round(now - lastPriced(e))} s ago · manual order ${e.manual?.order ? JSON.stringify(e.manual.order).slice(0, 160) : "none"} · canWriteOff=${canWriteOff(e, now)} · writeOff → ${JSON.stringify(writeOff(copy, now))}`); }
