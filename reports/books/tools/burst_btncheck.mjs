// READ-ONLY: counts the per-coin buttons on the owner's page (viewer, port 8790). Key read from /root/jd/.key, never printed.
import { readFileSync } from "node:fs"; const k = readFileSync("/root/jd/.key", "utf8").trim(); const b = await (await fetch("http://127.0.0.1:8790/?k=" + encodeURIComponent(k))).text();
for (const s of ["SELL 100%", "HOLD (auto-sell off)", "AUTO-SELL OFF", "65% · 35% after 2x", "35% trailing</button>", "/stopmode?"]) console.log(s.replace(/</g, "‹"), (b.split(s).length - 1));
