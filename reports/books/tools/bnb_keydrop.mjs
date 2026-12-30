// BNB KEY DROP — puts provider keys into /root/bnb-burst/.env WITHOUT them ever being readable in GitHub and without Termius.
// How: "init" makes an RSA-3072 key pair on the server; the PRIVATE half never leaves /root/bnb-burst/.keydrop (mode 600); the PUBLIC half is
// printed. Claude encrypts each key with that public half (RSA-OAEP-SHA256) and commits only the ciphertext as reports/books/bnb-keys/<file>.json;
// "apply <file>" decrypts on the server and merges the values into /root/bnb-burst/.env (mode 600). Only setting NAMES are ever printed.
// Never touches /root/burst or any Solana file.
// usage (job): node bnb_keydrop.mjs DB init | apply <file.json> | names
import { readFileSync, writeFileSync, existsSync, mkdirSync, chmodSync, renameSync } from "node:fs"; import { generateKeyPairSync, privateDecrypt, constants, createHash } from "node:crypto";
import { fileURLToPath } from "node:url"; import { execFileSync } from "node:child_process"; import { dirname, join, basename } from "node:path";
const D = "/root/bnb-burst", K = D + "/.keydrop", ENV = D + "/.env", cmd = process.argv[3], say = console.log;
mkdirSync(K, { recursive: true, mode: 0o700 }); chmodSync(D, 0o700);
const readEnv = () => { const o = {}; if (existsSync(ENV)) for (const l of readFileSync(ENV, "utf8").split("\n")) { const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/); if (m) o[m[1]] = m[2].trim(); } return o; };
if (cmd === "init") {
  if (!existsSync(K + "/private.pem")) { const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 3072 }); writeFileSync(K + "/private.pem", privateKey.export({ type: "pkcs8", format: "pem" }), { mode: 0o600 }); writeFileSync(K + "/public.pem", publicKey.export({ type: "spki", format: "pem" })); say("new key pair made"); }
  else say("key pair already exists (kept)");
  const pub = readFileSync(K + "/public.pem", "utf8"); say("fingerprint " + createHash("sha256").update(pub).digest("hex").slice(0, 16)); say(pub);
} else if (cmd === "apply") { // all values must decrypt and pass checks, else NOTHING is written; then an atomic replace of .env
  const ALLOW = { TWITTERAPI_KEY: /^[A-Za-z0-9_-]{16,128}$/, BNB_SITE_KEY: /^[A-Za-z0-9]{24,64}$/, BNB_ALCHEMY_KEY: /^[A-Za-z0-9_-]{16,64}$/, CHAINSTACK_BSC_HTTPS: /^https:\/\/[A-Za-z0-9.-]+\.(?:chainstack\.com|p2pify\.com|core\.chainstack\.com)\/[A-Za-z0-9\/_-]+$/, CHAINSTACK_BSC_WSS: /^wss:\/\/[A-Za-z0-9.-]+\.(?:chainstack\.com|p2pify\.com|core\.chainstack\.com)\/[A-Za-z0-9\/_-]+$/ };
  const nm = basename(process.argv[4] || ""); let raw = null; try { raw = execFileSync("git", ["-C", join(dirname(process.argv[2] || "."), "jobs", "repo"), "show", "coins:reports/books/bnb-keys/" + nm], { encoding: "utf8" }); } catch {}
  if (!raw) { say("no such file " + nm); process.exit(0); }
  const j = JSON.parse(raw), priv = readFileSync(K + "/private.pem", "utf8"), got = {}, bad = [];
  if (Date.now() - Date.parse(j.made || 0) > 48 * 3600e3) { say("REFUSED: hand-off older than 48 h"); process.exit(0); }
  for (const [name, b64] of Object.entries(j.values || {})) { if (!ALLOW[name]) { bad.push(name + " (name not allowed)"); continue; }
    try { const v = privateDecrypt({ key: priv, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, Buffer.from(b64, "base64")).toString("utf8").trim(); if (!ALLOW[name].test(v)) bad.push(name + " (format check failed)"); else got[name] = v; } catch { bad.push(name + " (could not decrypt)"); } }
  if (bad.length || !Object.keys(got).length) { say("REFUSED, nothing written: " + (bad.join(", ") || "no values")); process.exit(0); }
  const env = { ...readEnv(), ...got }, tmp = ENV + ".tmp"; writeFileSync(tmp, Object.entries(env).map(([a, b]) => a + "=" + b).join("\n") + "\n", { mode: 0o600 }); renameSync(tmp, ENV); chmodSync(ENV, 0o600);
  say(`stored: ${Object.keys(got).join(", ")} · names now in .env: ${Object.keys(env).join(", ")}`);
} else if (cmd === "names") say("names in " + ENV + ": " + (Object.keys(readEnv()).join(", ") || "none"));
else say("usage: init | apply <file> | names");
process.exit(0);
