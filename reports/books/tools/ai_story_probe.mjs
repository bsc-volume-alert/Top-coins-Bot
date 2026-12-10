// READ-ONLY probe (9 Dec 2026): what the story grader's model actually answers — one request with the bot's own instructions and a sample tweet.
// Prints the raw answer text, the stop reason and the token counts. The key is never printed.
import { readFileSync } from "node:fs";
const key = (readFileSync("/root/older/.env", "utf8").match(/^\s*(?:export\s+)?ANTHROPIC_API_KEY\s*=\s*["']?([^"'\s#]+)/m) || [])[1]; if (!key) { console.log("no key"); process.exit(0); }
const src = readFileSync(new URL("../src/flip/story.mjs", import.meta.url), "utf8"), SYS = src.match(/const SYS = `([\s\S]*?)`;/)[1];
const txt = JSON.stringify({ coin: { name: "Vending Otter", ticker: "OTTER" }, tweet: { author: "ZooNews", followers: 80000, verified: true, type: "original", minutes_old_at_launch: 3, text: "A rescued otter at the city zoo has learned to use the vending machine and now queues with visitors", media: ["photo"], views: 52000, likes: 3100, reposts: 420, replies: 80 }, refers_to: null, on_owner_handle_list: null });
for (const [name, extra] of [["as the bot sends it (max 300)", { max_tokens: 300 }], ["max 1000", { max_tokens: 1000 }]]) { const t0 = Date.now();
  const r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", signal: AbortSignal.timeout(30000), headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" }, body: JSON.stringify({ model: "claude-haiku-5-5", system: SYS, messages: [{ role: "user", content: txt }], ...extra }) });
  const j = await r.json(); console.log(`\n== ${name}: HTTP ${r.status} · ${Date.now() - t0} ms · stop ${j.stop_reason} · tokens in/out ${j.usage?.input_tokens}/${j.usage?.output_tokens} · blocks ${(j.content || []).map((b) => b.type).join(",")}`);
  for (const b of j.content || []) console.log(`[${b.type}] ` + String(b.text ?? b.thinking ?? "").slice(0, 900)); if (j.error) console.log("error:", j.error.type, String(j.error.message).slice(0, 200)); }
