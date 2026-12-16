// READ-ONLY: last lines of the burst bot's own log (keys never appear in it)
import { readFileSync, existsSync } from "node:fs"; const f = ["/root/.pm2/logs/burst-out.log", "/root/.pm2/logs/burst-out-0.log"].find(existsSync); const pat = process.argv.find((x) => /^[A-Za-z]{3,20}$/.test(x) && x !== "DB");
const L = readFileSync(f, "utf8").split("\n").filter((l) => !pat || l.includes(pat)); console.log(L.slice(-30).map((l) => l.slice(0, 240)).join("\n"));
