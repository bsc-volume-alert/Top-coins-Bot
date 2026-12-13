// READ-ONLY (13 Dec 2026): checks the news-burst recorder (data/record.jsonl) — counts, GMGN success, and the newest records in plain form.
// usage: node burst_rec.mjs <database (unused)> [last=8]
import { readFileSync } from "node:fs"; const D = "/root/burst/data", N = Number(process.argv[3] || 8), say = console.log;
const rows = (f) => { try { return readFileSync(D + "/" + f, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
const R = rows("record.jsonl"), S = R.filter((r) => r.kind === "stream"), G = R.filter((r) => r.kind === "gmgn"), Gok = G.filter((g) => !g.err);
say(`record.jsonl: ${S.length} bursts recorded · GMGN snapshots ${G.length} (${Gok.length} ok, ${G.length - Gok.length} failed) · by delay: ` + [0, 5, 10, 15].map((a) => `+${a}m ${Gok.filter((g) => g.at === a).length}`).join(" "));
const errs = {}; for (const g of G) if (g.err) errs[g.err] = (errs[g.err] || 0) + 1; say("GMGN errors: " + JSON.stringify(errs));
try { const s = JSON.parse(readFileSync(D + "/status.json", "utf8")); say("recorder status: " + JSON.stringify(s.record)); } catch {}
for (const s of S.slice(-N)) { const g = Gok.find((x) => x.id === s.id && x.at === 0), h = g?.hold || {}, i = g?.info || {};
  say([new Date(s.t).toISOString().slice(11, 19), s.mint.slice(0, 6), i.symbol || "", s.skipped ? "skip: " + s.skipped : "signal", "mem " + s.memMin + "m",
    ...[5, 10, 15].map((w) => `${w}m: ${s["m" + w].buyers} buyers (${s["m" + w].newBuyers} new) ${s["m" + w].sellers} sellers net ${s["m" + w].net}`),
    g ? `GMGN holders ${h.holder_count ?? i.holder_count ?? "?"} top10 ${h.top10 != null ? (h.top10 * 100).toFixed(1) + "%" : "?"} bundler ${h.bundler != null ? (h.bundler * 100).toFixed(1) + "%" : "?"} fresh ${h.fresh != null ? (h.fresh * 100).toFixed(1) + "%" : "?"} snipers ${h.n_sniper ?? "?"} insider ${h.insider != null ? (h.insider * 100).toFixed(1) + "%" : "?"}` : "GMGN at signal: none yet"].join(" | ")); }
const one = Gok.at(-1); if (one) say("info keys: " + Object.keys(one.info || {}).join(",").slice(0, 600) + " || sec keys: " + Object.keys(one.sec || {}).join(",").slice(0, 400));
