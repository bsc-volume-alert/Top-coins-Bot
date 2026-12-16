// Read-only cost check for the owner (16 Dec 02:56: "how much Alchemy are we using daily… can you see it?"). Reads the Solana news-burst bot's own
// data-usage estimate (/root/burst/data/usage.json and status.json, written by that bot) — no change to the Solana bot, no keys read or printed.
import { readFileSync, existsSync } from "node:fs";
const rd = (f) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return null; } };
const u = rd("/root/burst/data/usage.json"), s = rd("/root/burst/data/status.json");
if (!u && !s) { console.log("no Solana bot usage files on this server (" + ["/root/burst/data"].map((d) => d + (existsSync(d) ? " exists" : " missing")).join(", ") + ")"); process.exit(0); }
if (u) { const avg = u.n >= 20 ? u.sz / u.n : null, bytes = avg ? (u.tx + u.other) * avg : u.tx * 7100 + u.other * 60;
  console.log(`Solana bot data today (UTC day ${u.day}): ${u.tx} tx messages + ${u.other} other · ${(bytes / 1e9).toFixed(2)} GB · ≈ $${((bytes / 1e12) * 75).toFixed(2)} at $75/TB${avg ? " (measured " + Math.round(avg) + " B/msg)" : " (estimated 7,100 B/msg)"}`); }
if (s?.data) console.log(`status.json: day ${s.data.day} · ≈ $${Number(s.data.usd).toFixed(2)} so far today · cap $${s.data.cap} · at ${new Date(s.t).toISOString()}`);
