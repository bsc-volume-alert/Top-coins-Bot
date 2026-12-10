// READ-ONLY (3 Dec 2026, owner 12:55 UK: "snipers 60% on my website, Axiom and GMGN don't show 60%… are you getting it correct?"):
// prints GMGN's raw token-info "stat" and "wallet_tags_stat" blocks (numbers only) for CONFIRM cards matching a ticker or a mint start,
// plus what the card recorded — so each card figure can be matched to the right GMGN field. Opens live.db read-only; prints no key.
// usage: node gmgn_raw.mjs <database> <ticker-or-mint-start> [more...]
import Database from "better-sqlite3";
import { readFileSync } from "node:fs";
try { for (const l of readFileSync("/root/older/.env", "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && process.env[m[1]] == null) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ""); } } catch {}
const { gcall } = await import("../src/gmgn.mjs");
const live = new Database((process.env.LIVE_DIR || "/root/live-wallet") + "/live.db", { readonly: true, fileMustExist: true });
const keys = process.argv.slice(3), seen = new Set();
for (const k of keys) {
  const rows = live.prepare("SELECT id, mint, sym, book, t, info FROM cards WHERE sym = ? OR mint LIKE ? ORDER BY id DESC LIMIT 3").all(k, k + "%");
  const mints = rows.length ? rows.map((r) => r.mint) : (k.length > 30 ? [k] : []);
  for (const r of rows) console.log(`card ${r.id} ${r.sym} ${r.book} ${new Date(r.t * 1000).toISOString().slice(11, 19)} UTC ${r.mint}\n  card info: ${r.info}`);
  for (const mint of mints) { if (seen.has(mint)) continue; seen.add(mint);
    try { const d = await gcall("/v1/token/info", { chain: "sol", address: mint });
      console.log(`== GMGN now ${new Date().toISOString().slice(11, 19)} UTC ${mint} (${d?.symbol ?? "-"}) holders ${d?.holder_count ?? "-"}`);
      for (const blk of ["stat", "wallet_tags_stat"]) { const o = d?.[blk]; if (!o || typeof o !== "object") { console.log(`  ${blk}: none`); continue; }
        console.log(`  ${blk}:`); for (const [f, v] of Object.entries(o)) if (typeof v === "number" || (typeof v === "string" && /^[-+.\deE]+$/.test(v))) console.log(`    ${f} = ${v}`); }
    } catch (e) { console.log("GMGN error:", String(e.message).slice(0, 120)); }
  }
  if (!mints.length) console.log(`no card for ${k}`);
}
