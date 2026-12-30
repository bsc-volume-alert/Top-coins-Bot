// BNB bot wallet — made ON the BNB server, never anywhere else. The private key is written only to /root/bnb-burst/vault/wallet.json (folder 700,
// file 600, outside the repository) and is never printed, logged, committed or sent to the website. Only the public 0x address is ever shown.
// Same model as the Solana bot's /root/burst-wallet/wallet.json. Money moves only on the owner's explicit yes (funding, arming, withdrawals).
// usage (on the BNB droplet): node keys.mjs create   → makes the wallet if none exists (never overwrites) and prints the address
//                             node keys.mjs address  → prints the address
import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync, renameSync } from "node:fs"; import { Wallet } from "ethers"; import { DIR } from "./config.mjs";
export const VAULT = DIR + "/vault", WALLET_FILE = VAULT + "/wallet.json";
export function loadWallet(file = WALLET_FILE) { const j = JSON.parse(readFileSync(file, "utf8")); const w = new Wallet(j.key); if (w.address.toLowerCase() !== String(j.address).toLowerCase()) throw new Error("wallet file address mismatch"); return w; }
const cmd = process.argv[2];
if (cmd === "create") {
  if (existsSync(WALLET_FILE)) { console.log("wallet already exists (not changed): " + loadWallet().address); process.exit(0); }
  mkdirSync(VAULT, { recursive: true, mode: 0o700 }); chmodSync(VAULT, 0o700);
  const w = Wallet.createRandom(), tmp = WALLET_FILE + ".tmp";
  writeFileSync(tmp, JSON.stringify({ address: w.address, key: w.privateKey, created: new Date().toISOString() }), { mode: 0o600 }); renameSync(tmp, WALLET_FILE); chmodSync(WALLET_FILE, 0o600);
  console.log("BNB bot wallet created: " + loadWallet().address);
} else if (cmd === "address") { console.log(existsSync(WALLET_FILE) ? loadWallet().address : "no wallet yet"); }
