// READ-ONLY diagnostic for h50_exits.mjs (29 Nov 2026): why the replay of the 20% trail differs from the bot's record.
// For 25 buys of a book: the buy minute's bar close vs the fill's own price, the bot's 20%-trail exit, and the bars around it.
import Database from "better-sqlite3";
const db = new Database(process.argv[2], { readonly: true, fileMustExist: true }), BOOK = process.argv[3] || "HIT50-NOW";
const bq = db.prepare("SELECT m, o, h, l, c, src FROM bars WHERE mint = ? AND m >= ? AND m <= ? ORDER BY m"); let k = 0, rat = [];
for (const r of db.prepare("SELECT json FROM entries WHERE status = 'filled' ORDER BY id DESC").all()) { const e = JSON.parse(r.json); if (e.families?.[0] !== BOOK || !e.fill?.t) continue;
  const m0 = Math.floor(e.fill.t / 60), rows = bq.all(e.mint, m0 - 1, m0 + 30), b0 = rows.find((b) => b.m === m0);
  const v = (e.versions || []).find((x) => x.policy === "trail" && x.stop === 0.2), x = v?.exit;
  if (b0 && e.fill.px_sol) rat.push(e.fill.px_sol / b0.c);
  if (k++ < 12) { console.log(`#${e.id} ${e.token?.symbol || ""} exec=${e.fill.exec} fill px ${e.fill.px_sol?.toExponential(4)} · bar close ${b0?.c?.toExponential(4)} (fill/bar ${b0 && e.fill.px_sol ? (e.fill.px_sol / b0.c).toFixed(3) : "-"}) · bars ${rows.length} src ${[...new Set(rows.map((b) => b.src))].join("/")}`);
    console.log(`   20% trail exit: ${x ? JSON.stringify({ t_min: +((x.t - e.fill.t) / 60).toFixed(1), ret: x.ret, sol: x.sol, est: x.est, px: x.px_sol ?? x.px, reason: v.reason }) : "open"}`);
    console.log(`   bars (min from buy: high/low ÷ fill px): ${rows.slice(0, 12).map((b) => `${b.m - m0}:${(b.h / e.fill.px_sol).toFixed(2)}/${(b.l / e.fill.px_sol).toFixed(2)}`).join(" ")}`); } }
rat.sort((a, b) => a - b); console.log(`fill px ÷ buy-minute bar close over ${rat.length} buys: median ${rat[rat.length >> 1]?.toFixed(3)} · 10% ${rat[Math.floor(rat.length * 0.1)]?.toFixed(3)} · 90% ${rat[Math.floor(rat.length * 0.9)]?.toFixed(3)}`);
const e1 = JSON.parse(db.prepare("SELECT json FROM entries WHERE status='filled' ORDER BY id DESC LIMIT 1").get().json); console.log("fill keys:", Object.keys(e1.fill).join(","), "| exit keys:", Object.keys((e1.versions || []).find((v) => v.exit)?.exit || {}).join(","));
