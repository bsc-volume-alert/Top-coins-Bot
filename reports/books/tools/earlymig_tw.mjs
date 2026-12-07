// READ-ONLY (owner 7 Dec 2026 14:55 UK: "you do the Twitter and let them do the other stuff"): the TWITTER LINK of the coins in the EARLYMIG
// sample (tools/earlymig_sample.csv — the other chat's fixed 10,000-coin list), so its chain study can be joined coin by coin.
// Per coin: metadata address from Helius getAssetBatch (≤1,000 mints a call — ~1 call per job), then the metadata itself from IPFS gateways
// (not Helius). States: link (a x.com / twitter.com link in the metadata), none (metadata read, no such link), unread (metadata not retrievable).
// Link type from the URL only: tweet (…/status/<id>), community (…/i/communities/…), search, profile. What it CANNOT say: whether the tweet is an
// original / quote / reply, followers at launch, or whether the link was already there at launch (metadata is read today). Key never printed.
// usage: node earlymig_tw.mjs <database> [offset=0] [count=1500] [conc=40]
import { readFileSync, existsSync } from "node:fs"; import { execSync } from "node:child_process";
let key = null; try { const m = readFileSync("/root/older/.env", "utf8").match(/^\s*HELIUS_API_KEY\s*=\s*["']?([^"'\s#]+)/m); if (m) key = m[1]; } catch {}
if (!key) { console.log("no Helius key found — stop"); process.exit(0); }
const A = process.argv.slice(2).filter((x) => /^\d+$/.test(x)).map(Number), OFF = A[0] ?? 0, CNT = A[1] ?? 1500, CONC = A[2] ?? 40, T0 = Date.now(), STOP = T0 + 12.5 * 60000;
let SAMPLE = new URL("./earlymig_sample.csv", import.meta.url).pathname; if (!existsSync(SAMPLE)) { try { SAMPLE = execSync("find /root -maxdepth 7 -name earlymig_sample.csv 2>/dev/null | head -1", { encoding: "utf8" }).trim() || SAMPLE; } catch {} }
if (!existsSync(SAMPLE)) { console.log("sample list not found on the server — stop"); process.exit(0); }
const all = readFileSync(SAMPLE, "utf8").split("\n").slice(1).filter(Boolean).map((l) => { const [mint, mig, t] = l.split(","); return { mint, mig, t }; }), part = all.slice(OFF, OFF + CNT);
const get = async (u, ms = 8000) => { const ac = new AbortController(), to = setTimeout(() => ac.abort(), ms); try { const r = await fetch(u, { signal: ac.signal, headers: { accept: "application/json" } }); if (!r.ok) throw new Error("HTTP " + r.status); return await r.json(); } finally { clearTimeout(to); } };
const uri = new Map(); let dasFail = 0;
for (let k = 0; k < part.length; k += 1000) { const ids = part.slice(k, k + 1000).map((c) => c.mint);
  try { const r = await fetch("https://mainnet.helius-rpc.com/?api-key=" + key, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getAssetBatch", params: { ids } }) }); const j = await r.json();
    (j.result || []).forEach((a) => { if (a?.id) uri.set(a.id, { u: a.content?.json_uri || null, sym: a.content?.metadata?.symbol || a.token_info?.symbol || null }); }); if (!j.result) dasFail++; } catch { dasFail++; } }
const TW = /^https?:\/\/(www\.|mobile\.)?(x|twitter)\.com\/./i, GW = ["https://dweb.link/ipfs/", "https://gateway.pinata.cloud/ipfs/", "https://4everland.io/ipfs/", "https://ipfs.io/ipfs/"];
const kind = (l) => { const m = l.match(/(?:x|twitter)\.com\/([^?#]*)/i), p = (m ? m[1] : "").split("/").filter(Boolean); if (/^i$/i.test(p[0]) && /communit/i.test(p[1] || "")) return ["community", "", p[2] || ""]; if (/^search$/i.test(p[0]) || /^hashtag$/i.test(p[0])) return ["search", "", ""];
  const si = p.findIndex((x) => /^status(es)?$/i.test(x)); if (si >= 0) return ["tweet", si > 0 && !/^i$/i.test(p[si - 1]) ? p[si - 1] : "", (p[si + 1] || "").replace(/\D.*/, "")]; return ["profile", p[0] || "", ""]; };
const one = async (c) => { const a = uri.get(c.mint), u = a?.u; if (!u) return { ...c, st: "unread", why: a ? "no metadata address" : "not in Helius index" };
  const h = u.match(/\/ipfs\/([^?#]+)/) || u.match(/^ipfs:\/\/(.+)/), urls = h ? [...(u.startsWith("http") ? [u] : []), ...GW.map((g) => g + h[1])] : [u]; let readable = 0;
  const tryOne = (x) => get(x).then((j) => { readable++; const cands = [j?.twitter, j?.x, j?.extensions?.twitter, j?.website].filter((v) => typeof v === "string"), tw = cands.find((v) => TW.test(v.trim())); if (!tw) throw new Error("no link"); return tw.trim(); });
  try { const tw = await Promise.any(urls.map(tryOne)); const [k, user, id] = kind(tw); return { ...c, st: "link", k, user, id, sym: a.sym }; } catch { return { ...c, st: readable > 0 ? "none" : "unread", why: readable > 0 ? "" : "metadata not retrievable", sym: a.sym }; } };
const out = []; let i = 0, cut = false; await Promise.all(Array.from({ length: CONC }, async () => { while (i < part.length) { if (Date.now() > STOP) { cut = true; return; } const c = part[i++]; out.push(await one(c).catch(() => ({ ...c, st: "unread", why: "error" }))); } }));
const n = (f) => out.filter(f).length, pct = (a, b) => (b ? (100 * a / b).toFixed(1) + "%" : "-");
console.log(`EARLYMIG-TW offset ${OFF} count ${part.length} done ${out.length}${cut ? " (TIME LIMIT — rerun from offset " + (OFF + out.length) + ")" : ""} · ${((Date.now() - T0) / 1000).toFixed(0)} s · Helius batch failures ${dasFail}`);
for (const [name, f] of [["migrated", (c) => c.mig === "1"], ["not migrated", (c) => c.mig === "0"]]) { const g = out.filter(f), L = g.filter((c) => c.st === "link"); console.log(`  ${name.padEnd(13)} n=${g.length} link ${L.length} (${pct(L.length, g.length)}) none ${n((c) => f(c) && c.st === "none")} unread ${n((c) => f(c) && c.st === "unread")} | of links: tweet ${L.filter((c) => c.k === "tweet").length} profile ${L.filter((c) => c.k === "profile").length} community ${L.filter((c) => c.k === "community").length} search ${L.filter((c) => c.k === "search").length}`); }
console.log("mint,migrated,state,type,user,id"); for (const c of out) console.log([c.mint, c.mig, c.st, c.k || "", (c.user || "").slice(0, 20).replace(/,/g, ""), c.id || ""].join(","));
