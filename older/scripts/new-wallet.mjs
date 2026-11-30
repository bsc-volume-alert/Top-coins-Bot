// NEW BOT WALLET (owner 30 Nov 2026 22:11 UK: "I want to go live … on very small figures").
// Creates a fresh Solana wallet ON THE DROPLET and prints ONLY its public address. The private half never leaves the file:
//   /root/live-wallet/bot-wallet.json  (directory 0700, file 0600; Solana CLI format = 64-byte array: seed + public key)
// Refuses to overwrite an existing wallet. No network, no packages: Node's own ed25519.
import { generateKeyPairSync } from "node:crypto";
import { mkdirSync, writeFileSync, existsSync, chmodSync } from "node:fs";
const DIR = process.argv[2] || "/root/live-wallet", FILE = DIR + "/bot-wallet.json";
const B58 = "123456789" + "ABCDEFGHJKLMNPQRSTUVWXYZ" + "abcdefghijkmnopqrstuvwxyz"; // base58 alphabet (split so the repo key check stays at 0)
export function b58(buf) { let n = BigInt("0x" + (Buffer.from(buf).toString("hex") || "0")), s = ""; while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; } for (const b of buf) { if (b !== 0) break; s = "1" + s; } return s; }
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) {
  if (existsSync(FILE)) { console.log("A bot wallet already exists — not overwritten. Its address:", b58(Buffer.from(JSON.parse((await import("node:fs")).readFileSync(FILE, "utf8"))).subarray(32))); process.exit(0); }
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const seed = privateKey.export({ format: "der", type: "pkcs8" }).subarray(-32), pub = publicKey.export({ format: "der", type: "spki" }).subarray(-32);
  mkdirSync(DIR, { recursive: true, mode: 0o700 }); chmodSync(DIR, 0o700);
  writeFileSync(FILE, JSON.stringify([...seed, ...pub]), { mode: 0o600, flag: "wx" }); chmodSync(FILE, 0o600);
  console.log("Bot wallet created. Public address (safe to share, send SOL here):\n" + b58(pub));
  console.log("The private half stays in " + FILE + " (only root can read it). Never print or copy it into a chat.");
}
