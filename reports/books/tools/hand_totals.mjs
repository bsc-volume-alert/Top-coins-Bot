// READ-ONLY: totals of the owner's hand sales against the rules since his first hand sale (28 Nov 2026). Opens the database read-only; changes nothing.
import Database from "better-sqlite3";
const db = new Database(process.argv[2], { readonly: true, fileMustExist: true });
const E = db.prepare("SELECT json FROM entries WHERE status = ?").all("filled").map((r) => JSON.parse(r.json)).filter((e) => e.fill);
const sold = E.filter((e) => e.manual && (e.manual.sales || []).length);
const T1 = Math.min(...sold.flatMap((e) => e.manual.sales.map((s) => s.t)));
const W = E.filter((e) => e.fill.t >= T1 || sold.includes(e));
const ver = (e, st) => (e.versions || []).find((x) => x.policy === "trail" && Math.abs(x.stop - st) < 1e-9 && !x.stall);
const out = { first_hand_sale_utc: new Date(T1 * 1000).toISOString(), buys_since: W.length, hand_sold_buys: sold.length };
for (const st of [0.2, 0.25]) { const o = { rules_closed: 0, rules_open_now: 0, open: 0, hand_full: 0, hand_won: 0, hand_sol: 0, rules_same_buys: 0, hand_partial: 0, together: 0 };
  for (const e of W) { const c = e.fill.cost || 0.2, x = ver(e, st), rn = x && x.exit ? x.exit.sol - c : null, on = x && !x.exit && x.lastX != null ? (x.lastX - 1) * c : null, r = rn ?? on ?? 0;
    if (rn != null) o.rules_closed += rn; else if (on != null) { o.rules_open_now += on; o.open++; }
    const m = e.manual;
    if (m && m.closed) { const h = m.closed.sol - c; o.hand_full++; if (h > 0) o.hand_won++; o.hand_sol += h; o.rules_same_buys += r; o.together += h; }
    else { if (m && (m.sales || []).length) o.hand_partial++; o.together += r; } }
  for (const k of Object.keys(o)) if (!Number.isInteger(o[k])) o[k] = +o[k].toFixed(3);
  out["trail_" + st * 100 + "pct"] = o; }
console.log(JSON.stringify(out, null, 1));
