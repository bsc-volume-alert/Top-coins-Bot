// READ-ONLY (3 Dec 2026): which Telegram bot and chat the CONFIRM messages go to — the bot's @name and the chat's title/type, never the token
import { readFileSync } from "node:fs";
let token = "", chat = ""; for (const l of readFileSync("/root/older/.env", "utf8").split("\n")) { const m = l.match(/^\s*(TG_BOT_TOKEN|TG_CHAT_ID)\s*=\s*"?(.*?)"?\s*$/); if (m) { if (m[1] === "TG_BOT_TOKEN") token = m[2]; else chat = m[2]; } }
const call = async (m, b = {}) => { const r = await fetch(`https://api.telegram.org/bot${token}/${m}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }); return r.json(); };
const me = await call("getMe"); console.log("bot:", me.ok ? `@${me.result.username} (${me.result.first_name})` : "getMe failed: " + me.description);
const c = await call("getChat", { chat_id: chat }); console.log("chat:", c.ok ? `${c.result.type} · "${c.result.title || [c.result.first_name, c.result.last_name].filter(Boolean).join(" ") || "-"}" ${c.result.username ? "@" + c.result.username : ""}` : "getChat failed: " + c.description);
console.log("chat id is a", String(chat).startsWith("-") ? "GROUP/channel id" : "private (person) id");
