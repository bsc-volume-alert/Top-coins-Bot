// Read-only PAPER report (owner 20 Dec 2026 18:56: paper trade all coins, record everything). usage: node paperrep.mjs [hours] [lines]
// paper.jsonl = closed paper trades (trader.mjs paperSell) · paper-open.jsonl = paper buys · orders.jsonl buy-refused = every refusal with its reason.
import { readFileSync } from "node:fs"; import { DATA } from "./config.mjs";
const hours = Number(process.argv[2]) || 24, lines = Number(process.argv[3]) || 15, since = Date.now() - hours * 3600e3;
const rd = (f) => { try { return readFileSync(DATA + "/" + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
const uk = (t) => new Date(t).toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour12: false, hour: "2-digit", minute: "2-digit" });
const P = rd("paper.jsonl").filter((r) => (r.exitT || 0) >= since), O = rd("paper-open.jsonl").filter((r) => r.t >= since);
const R = rd("orders.jsonl").filter((r) => r.kind === "buy-refused" && r.t >= since);
const sum = (a) => a.reduce((s, r) => s + (r.pnlUsd || 0), 0), won = (a) => a.filter((r) => r.pnlUsd > 0).length;
const line = (name, a) => `${name.padEnd(26)} ${String(a.length).padStart(4)} trades · ${String(won(a)).padStart(3)} won · ${sum(a) >= 0 ? "+" : ""}$${sum(a).toFixed(2)} · best ${a.length ? Math.max(...a.map((r) => r.pct)).toFixed(0) + "%" : "-"} · 2x+ high ${a.filter((r) => r.highX >= 2).length}`;
console.log(`PAPER — last ${hours} h to ${uk(Date.now())} UK · $3 a trade · opened ${O.length} · closed ${P.length}`);
console.log(line("ALL", P));
const by = (f) => { const m = new Map(); for (const r of P) { const k = f(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); } return [...m].sort((a, b) => sum(b[1]) - sum(a[1])); };
console.log("— by book"); for (const [k, a] of by((r) => r.book || "?")) console.log("  " + line(k, a));
const ageOf = (r) => { const m = r.created && r.t ? (r.t - r.created) / 60e3 : null; return m == null ? "age ?" : m < 30 ? "5–30 min" : m < 360 ? "30 min–6 h" : m < 1440 ? "6–24 h" : "24 h+"; };
console.log("— by coin age"); for (const [k, a] of by(ageOf)) console.log("  " + line(k, a));
console.log("— wallets four-way (5+ new wallets, net in > 0, price +10%, buy pressure 60%+, last 60 s before the buy)");
for (const [k, a] of by((r) => (r.w4 == null ? "no reading" : r.w4.all4 ? "ALL FOUR" : "not all four"))) console.log("  " + line(k, a));
for (const [k, a] of by((r) => (r.w4 == null ? "new wallets ?" : r.w4.newWallets >= 10 ? "new wallets 10+" : r.w4.newWallets >= 5 ? "new wallets 5–9" : "new wallets 0–4"))) console.log("  " + line(k, a));
for (const [k, a] of by((r) => (r.w4?.pressure == null ? "pressure ?" : r.w4.pressure >= 60 ? "pressure 60%+" : "pressure <60%"))) console.log("  " + line(k, a));
const young = P.filter((r) => r.early); if (young.length) { console.log("— under 30 min: EARLY Strict pass vs not (recorded only)"); for (const [k, a] of by((r) => (!r.early ? "older" : r.early.strict ? "strict pass" : "strict fail"))) console.log("  " + line(k, a)); }
/* 21 Dec 15:45 owner: new paper rules (pressure 60%+, NEW WALLETS exit, slow+early dropped) and the $50 / $100 what-if */
const NEW_FROM = Date.parse("2026-12-21T15:49:00Z"); for (const [k, a] of by((r) => (r.t >= NEW_FROM && r.nw !== undefined ? "NEW RULES (from 21 Dec 15:49)" : r.t >= NEW_FROM ? "after 15:49, old exit" : "old rules"))) console.log("  " + line(k, a));
{ const st = P.filter((r) => r.stakes); if (st.length) { console.log("— same trades at bigger stakes (own simulated loss at that size; failed = coin could not take that size)");
  for (const usd of ["50", "100"]) { const ok = st.filter((r) => r.stakes[usd]?.pnlUsd != null), tot = ok.reduce((x, r) => x + r.stakes[usd].pnlUsd, 0);
    console.log(`  $${usd.padEnd(4)} ${ok.length} trades · ${ok.filter((r) => r.stakes[usd].pnlUsd > 0).length} won · ${tot >= 0 ? "+" : ""}$${tot.toFixed(2)} · $3 on the same trades ${(x => (x >= 0 ? "+" : "") + "$" + x.toFixed(2))(ok.reduce((x, r) => x + r.pnlUsd, 0))} · failed ${st.length - ok.length}`); } } }
console.log("— exits"); for (const [k, a] of by((r) => String(r.why || "?").replace(/\$?[0-9.]+%?/g, "N").slice(0, 44))) console.log("  " + line(k, a));
console.log(`— latest ${Math.min(lines, P.length)} closed`);
for (const r of P.slice(-lines)) console.log(`  ${uk(r.exitT)} ${String(r.sym || r.mint.slice(0, 8)).padEnd(12)} ${String(r.book).padEnd(16)} ${r.pnlUsd >= 0 ? "+" : ""}$${r.pnlUsd.toFixed(2)} (${r.pct}%) high ${r.highX ?? "?"}x · ${r.why}${r.w4 ? ` · new ${r.w4.newWallets} net $${r.w4.netUsd} px ${r.w4.pricePct}% pr ${r.w4.pressure}%${r.w4.all4 ? " · 4-WAY" : ""}` : ""} · ${r.mint.slice(0, 12)}${r.route ? " " + r.route : ""}${r.sellPrice && r.entry ? ` · sold ${(r.sellPrice / r.entry).toFixed(2)}x of entry` : ""}`);
const rf = new Map(); for (const r of R) { const k = String(r.why).replace(/\d+(\.\d+)?/g, "N").slice(0, 60); rf.set(k, (rf.get(k) || 0) + 1); }
console.log(`— refusals (${R.length})`); for (const [k, n] of [...rf].sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(`  ${String(n).padStart(5)}  ${k}`);
