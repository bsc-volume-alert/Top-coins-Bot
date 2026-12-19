// READ-ONLY: the FIRST lines of the burst log about one coin/word (to see how a problem started) + distinct error texts (keys never appear in this log)
import { readFileSync, existsSync } from "node:fs"; const f = ["/root/.pm2/logs/burst-out.log", "/root/.pm2/logs/burst-out-0.log"].find(existsSync), fe = ["/root/.pm2/logs/burst-error.log", "/root/.pm2/logs/burst-error-0.log"].find(existsSync);
const pat = process.argv.find((x) => /^[A-Za-z0-9]{4,50}$/.test(x) && x !== "DB"); const L = readFileSync(f, "utf8").split("\n").filter((l) => l.includes(pat));
console.log(`${L.length} lines with ${pat}`); console.log(L.slice(0, 40).map((l) => l.slice(0, 330)).join("\n"));
const d = {}; for (const l of L) { const k = l.replace(/^.*?\[burst\]\s*/, "").replace(/\d+/g, "N").slice(0, 200); d[k] = (d[k] || 0) + 1; } console.log("\nDISTINCT:\n" + Object.entries(d).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => v + " × " + k).join("\n"));
if (fe) { const X = readFileSync(fe, "utf8").split("\n").filter((l) => l.includes(pat) || /sell/i.test(l)).slice(-15); console.log("\nERROR LOG:\n" + X.map((l) => l.slice(0, 300)).join("\n")); }
