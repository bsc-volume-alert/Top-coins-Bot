// PUMPPORTAL KEY (owner 6 Dec 2026 14:35 UK): create a PumpPortal API key + its linked data wallet ONCE, store them on the server
// (/root/pumpportal/key.json, owner-only file), print ONLY the public wallet address. Never prints the API key or the private key.
import { existsSync, mkdirSync, writeFileSync, readFileSync, chmodSync } from "node:fs";
const F = "/root/pumpportal/key.json";
if (existsSync(F)) { const k = JSON.parse(readFileSync(F, "utf8")); console.log("already created — data wallet: " + k.walletPublicKey); process.exit(0); }
const r = await fetch("https://pumpportal.fun/api/create-wallet"); const j = await r.json();
if (!j.apiKey || !j.walletPublicKey || !j.privateKey) { console.log("refused: HTTP " + r.status + " keys " + Object.keys(j).join(",")); process.exit(1); }
mkdirSync("/root/pumpportal", { recursive: true, mode: 0o700 }); writeFileSync(F, JSON.stringify({ apiKey: j.apiKey, walletPublicKey: j.walletPublicKey, privateKey: j.privateKey, created: new Date().toISOString() }), { mode: 0o600 }); chmodSync(F, 0o600);
console.log("created — data wallet (fund this): " + j.walletPublicKey);
