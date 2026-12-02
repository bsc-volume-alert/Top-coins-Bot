// READ-ONLY (2 Dec 2026): the real wallet's journal rows for one coin (by mint start) plus the paper entry rows for it — to see why a paper
// buy did or did not become a wallet buy. Opens both databases read-only; prints no key. usage: node live_orders.mjs <database> <mint-start>
import Database from "better-sqlite3";
const pre = process.argv[3], live = new Database((process.env.LIVE_DIR || "/root/live-wallet") + "/live.db", { readonly: true, fileMustExist: true });
const db = new Database(process.argv[2], { readonly: true, fileMustExist: true });
const t = (x) => (x ? new Date(x * 1000).toISOString().slice(11, 19) : "-");
console.log("== live orders ==");
for (const o of live.prepare("SELECT id, mint, side, by, book, state, t, done_t, sol_in, sol_out, why FROM orders WHERE mint LIKE ? ORDER BY id").all(pre + "%")) console.log(o.id, o.side, o.by, o.book, o.state, t(o.t), o.sol_in, o.sol_out, o.why || "");
console.log("== paper entries ==");
for (const r of db.prepare("SELECT json FROM entries WHERE json LIKE ?").all("%" + pre + "%")) { const e = JSON.parse(r.json); if (!String(e.mint).startsWith(pre)) continue;
  console.log(e.id, e.sym, (e.fam || []).join("+"), e.status, t(e.t), "mc", e.mc, "research", e.research ?? "-", "live", JSON.stringify(e.live ?? e.wallet ?? null).slice(0, 300), "hit_all", JSON.stringify(e.hit_all ?? null).slice(0, 300)); }
