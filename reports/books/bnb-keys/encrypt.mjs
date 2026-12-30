// Encrypts provider keys for the BNB server (only /root/bnb-burst/.keydrop/private.pem can open them). Run by Claude, never on the server.
// usage: NAME=value … node encrypt.mjs <out.json>   e.g.  BNB_ALCHEMY_KEY=… CHAINSTACK_BSC_HTTPS=… CHAINSTACK_BSC_WSS=… node encrypt.mjs keys1.json
import { readFileSync, writeFileSync } from "node:fs"; import { publicEncrypt, constants, createHash } from "node:crypto"; import { fileURLToPath } from "node:url"; import { dirname, join } from "node:path";
const here = dirname(fileURLToPath(import.meta.url)), pub = readFileSync(join(here, "server_public.pem"), "utf8");
const names = ["TWITTERAPI_KEY", "BNB_SITE_KEY", "BNB_ALCHEMY_KEY", "CHAINSTACK_BSC_HTTPS", "CHAINSTACK_BSC_WSS", "BNB_GMGN_KEY", "BNB_BLOCKRAZOR_KEY"], values = {};
for (const n of names) if (process.env[n]) values[n] = publicEncrypt({ key: pub, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, Buffer.from(process.env[n].trim())).toString("base64");
writeFileSync(join(here, process.argv[2]), JSON.stringify({ made: new Date().toISOString(), server_key: createHash("sha256").update(pub).digest("hex").slice(0, 16), values }, null, 1));
console.log("encrypted: " + Object.keys(values).join(", "));
