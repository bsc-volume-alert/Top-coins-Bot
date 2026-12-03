// TELEGRAM FOR CONFIRM (owner 3 Dec 2026 00:26 UK: "give me a Telegram alert"): each CONFIRM card is sent to his chat with BUY / SKIP
// buttons that open the bot's own page with a ONE-TIME code for that card (no site key in Telegram, no second program reading the
// bot's updates). The message is edited when the card ends (bought / skipped / expired). Settings TG_BOT_TOKEN and TG_CHAT_ID come
// from the environment or, failing that, the tracker's settings file on the same server; never printed or logged.
import { readFileSync } from "node:fs";
let cfg = null;
function conf() { if (cfg) return cfg; const v = { token: process.env.TG_BOT_TOKEN || "", chat: process.env.TG_CHAT_ID || "" };
  if (!v.token || !v.chat) for (const f of [process.env.TG_ENV_FILE, "/root/older/.env", "/root/tracker/.env"].filter(Boolean)) { try { for (const l of readFileSync(f, "utf8").split("\n")) { const m = l.match(/^\s*(TG_BOT_TOKEN|TG_CHAT_ID)\s*=\s*"?(.*?)"?\s*$/); if (m && m[2]) { if (m[1] === "TG_BOT_TOKEN" && !v.token) v.token = m[2]; if (m[1] === "TG_CHAT_ID" && !v.chat) v.chat = m[2]; } } } catch {} if (v.token && v.chat) break; }
  cfg = v; return v; }
export const tgOn = () => { const c = conf(); return !!(c.token && c.chat); };
async function call(method, body, f = fetch) { const c = conf(); if (!c.token || !c.chat) return null; const r = await f(`https://api.telegram.org/bot${c.token}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chat_id: c.chat, ...body }), signal: AbortSignal.timeout(8000) }); const j = await r.json().catch(() => null); if (!j?.ok) throw new Error(`telegram ${method}: ${String(j?.description || r.status).slice(0, 80)}`); return j.result; }
/** send a message; buttons = [[{ text, url }]] → the message id */
export async function tgSend(text, buttons = null, f) { const r = await call("sendMessage", { text, parse_mode: "HTML", disable_web_page_preview: true, ...(buttons ? { reply_markup: { inline_keyboard: buttons } } : {}) }, f); return r?.message_id ?? null; }
export async function tgEdit(id, text, buttons = null, f) { if (id == null) return; await call("editMessageText", { message_id: id, text, parse_mode: "HTML", disable_web_page_preview: true, reply_markup: { inline_keyboard: buttons || [] } }, f); }
export const tgEsc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
