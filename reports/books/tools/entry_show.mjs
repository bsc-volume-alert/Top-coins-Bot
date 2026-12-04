// READ-ONLY (4 Dec 2026): every paper entry of one coin — families, wallet ("mode") row, flags, research, gate verdict — to see why no card.
// usage: node entry_show.mjs <database> <mint>
import Database from "better-sqlite3";
const a = process.argv.slice(2), dbp = a.find((x) => /\//.test(x) || /\.db$/.test(x)), mint = a.find((x) => x !== dbp);
const db = new Database(dbp, { readonly: true, fileMustExist: true }), uk = (t) => (t == null ? "-" : new Date(t * 1000).toLocaleTimeString("en-GB", { timeZone: "Europe/London" }));
for (const r of db.prepare("SELECT id, status, json FROM entries WHERE mint=? ORDER BY id").all(mint)) { const e = JSON.parse(r.json);
  console.log(JSON.stringify({ id: r.id, status: r.status, t: uk(e.t ?? e.fill?.t), families: e.families, cands: (e.cands || []).map((c) => c.family), rows: [...new Set((e.versions || []).map((v) => v.policy))], mode_row: (e.versions || []).some((v) => v.policy === "mode"), research: e.research ?? null, flags: e.flags, gate: e.gate ? { verdict: e.gate.verdict, rule: e.gate.rule } : null, fill: !!e.fill, mode_at_buy: e.mode ?? e.bookMode ?? null }).slice(0, 1500)); }
for (const r of db.prepare("SELECT family, reason, detail, t FROM notes WHERE mint=? ORDER BY t DESC LIMIT 15").all(mint)) console.log("note", uk(r.t), r.family, r.reason, String(r.detail).slice(0, 200));
