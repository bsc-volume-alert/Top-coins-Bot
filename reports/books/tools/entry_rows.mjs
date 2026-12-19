// READ-ONLY (30 Nov 2026): every exit row of the given buys — policy, stop, status, when it sold and at what — to check when a position stopped being held.
// usage: node entry_rows.mjs <database> <id>[.<id>...]. Opens the database read-only; changes nothing.
import Database from "better-sqlite3";
const db = new Database(process.argv[2], { readonly: true, fileMustExist: true }), ids = process.argv[3].split(".").map(Number);
const T = (t) => (t ? new Date(t * 1000).toISOString().slice(11, 19) : "-");
for (const id of ids) { const r = db.prepare("SELECT json FROM entries WHERE id = ?").get(id); if (!r) { console.log(`#${id} not found`); continue; } const e = JSON.parse(r.json);
  console.log(`#${e.id} ${e.families.join("+")} ${e.status} fill ${T(e.fill?.t)} manual ${e.manual?.closed ? "closed " + T(e.manual.closed.t) : "none"}`);
  for (const v of e.versions || []) if (v.policy === "mode" || (v.stop === 0.2)) console.log(`   ${v.policy}${Math.round(v.stop * 100)} ${v.status} half ${v.half ? "yes " + T(v.half.t ?? v.halfT) : "no"} trig ${T(v.trigT)} exit ${v.exit ? T(v.exit.t) + " ret " + (v.exit.ret * 100).toFixed(1) + "%" : "-"} peak ${v.peak ?? "-"}`); }
