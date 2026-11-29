// READ-ONLY (29 Nov 2026): do the latest buys carry the wallet row (policy "mode", spec MODES)? usage: node mode_rows.mjs <database> [n=15]
import Database from "better-sqlite3";
const db = new Database(process.argv[2], { readonly: true, fileMustExist: true }), n = Number(process.argv[3] || 15);
for (const r of db.prepare("SELECT json FROM entries ORDER BY id DESC LIMIT ?").all(n)) { const e = JSON.parse(r.json), v = (e.versions || []).find((x) => x.policy === "mode");
  console.log(`#${e.id} ${e.families.join("+")} ${e.status} rows=${(e.versions || []).length} wallet row: ${v ? `${v.status} stop ${v.stop} half ${v.half ? "yes" : "no"} reason ${v.reason ?? "-"} exit ${v.exit ? (v.exit.ret * 100).toFixed(0) + "%" : "-"}` : "NONE"}`); }
