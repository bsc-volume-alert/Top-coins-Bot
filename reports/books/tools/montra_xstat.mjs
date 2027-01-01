// READ-ONLY: is the X follow watch (montra/xwatch.mjs, twitterapi.io) still getting answers?
// Prints the saved watch state (last error, credits, per-account last good check and error) from /root/montra-data/xwatch.json,
// then makes ONE test call to twitterapi.io /twitter/user/info (about 18 credits) and prints only the HTTP status and the reply's status/message.
// The key is read from x.key and never printed; long strings in any message are masked. usage: <id> montra_xstat.mjs DB [handle, default elonmusk]
import { readFileSync } from "node:fs";
process.on("uncaughtException", (e) => { console.log("error", mask(String(e?.message || e))); process.exit(0); });
process.on("unhandledRejection", (e) => { console.log("error", mask(String(e?.message || e))); process.exit(0); });
const DIR = "/root/montra-data", H = /^[A-Za-z0-9_]{1,20}$/.test(process.argv[3] || "") ? process.argv[3] : "elonmusk";
function mask(s) { return String(s).replace(/[A-Za-z0-9_\-]{24,}/g, "[masked]"); }
const uk = (t) => (t ? new Date(t * 1000).toLocaleString("en-GB", { timeZone: "Europe/London", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "-");
let S = null; try { S = JSON.parse(readFileSync(`${DIR}/xwatch.json`, "utf8")); } catch (e) { console.log("xwatch.json not readable:", mask(e.message)); }
if (S) {
  console.log(`saved state: day ${S.day} · credits spent ${Math.round(S.spent || 0)} · last round ${uk(S.last)} · last error: ${mask(S.err || "-")}`);
  const A = Object.values(S.acc || {}); const nowS = Date.now() / 1000;
  const ok30 = A.filter((a) => a.chk && nowS - a.chk < 1800).length, errs = A.filter((a) => a.err).length;
  console.log(`accounts: ${A.length} · good check in last 30 min: ${ok30} · with an error now: ${errs}`);
  const newest = A.reduce((m, a) => Math.max(m, a.chk || 0), 0); console.log(`newest good check of any account: ${uk(newest)}`);
  for (const a of A.sort((x, y) => (y.chk || 0) - (x.chk || 0))) console.log(`  @${a.h} · follows ${a.n ?? "-"} · last good check ${uk(a.chk)}${a.err ? " · error: " + mask(a.err) : ""}`);
}
let key = ""; try { key = readFileSync(`${DIR}/x.key`, "utf8").trim(); } catch {}
if (!key) { console.log("test call: skipped — no x.key"); process.exit(0); }
try {
  const r = await fetch(`https://api.twitterapi.io/twitter/user/info?userName=${H}`, { headers: { "X-API-Key": key }, signal: AbortSignal.timeout(20000) });
  const txt = await r.text(); let j = null; try { j = JSON.parse(txt); } catch {}
  const d = j?.data || {};
  console.log(`test call @${H}: http ${r.status} · status ${mask(j?.status ?? "-")} · message ${mask(j?.msg ?? j?.message ?? "-")} · follow count ${d.following ?? d.followings_count ?? "-"}`);
  if (!j) console.log("raw reply start:", mask(txt.slice(0, 300)));
} catch (e) { console.log("test call failed:", mask(e.message)); }
