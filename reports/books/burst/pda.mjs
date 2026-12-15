// CANONICAL PUMPSWAP POOL (15 Dec 2026, ChatGPT review): the official pool a pump.fun coin migrates to. Program-derived addresses computed here with
// no extra packages: sha256(seeds…, bump, program id, "ProgramDerivedAddress"), taking the first bump (255 down) whose hash is NOT a point on ed25519.
// pool authority = PDA(pump.fun, ["pool-authority", mint]);  pool = PDA(PumpSwap, ["pool", u16 index 0, pool authority, mint, WSOL]).
import { createHash } from "node:crypto"; import { b58, unb58 } from "./jdlive.mjs";
export const PUMP_PROGRAM = "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P", AMM_PROGRAM = "pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA", WSOL_MINT = "So11111111111111111111111111111111111111112";
const P = 2n ** 255n - 19n, D = (-121665n * inv(121666n)) % P + P;
function pw(b, e) { let r = 1n; b %= P; while (e > 0n) { if (e & 1n) r = (r * b) % P; b = (b * b) % P; e >>= 1n; } return r; }
function inv(x) { return pw(((x % P) + P) % P, P - 2n); }
export function onCurve(bytes) { // RFC 8032 point decoding: true if the 32 bytes decode to a valid ed25519 point
  const b = Buffer.from(bytes); const sign = b[31] >> 7; b[31] &= 0x7f; let y = 0n; for (let i = 31; i >= 0; i--) y = (y << 8n) | BigInt(b[i]); if (y >= P) return false;
  const y2 = (y * y) % P, u = (y2 - 1n + P) % P, v = (D * y2 + 1n) % P; let x = (u * pw(v, 3n) % P) * pw(u * pw(v, 7n) % P, (P - 5n) / 8n) % P;
  const vx2 = (v * x % P) * x % P; if (vx2 !== u) { if (vx2 === (P - u) % P) x = x * pw(2n, (P - 1n) / 4n) % P; else return false; }
  return !(x === 0n && sign === 1);
}
export function findPda(seeds, program) { const prog = unb58(program);
  for (let bump = 255; bump >= 0; bump--) { const h = createHash("sha256"); for (const s of seeds) h.update(s); h.update(Buffer.from([bump])); h.update(prog); h.update(Buffer.from("ProgramDerivedAddress")); const out = h.digest(); if (!onCurve(out)) return b58(out); }
  throw new Error("no program address");
}
export function canonicalPool(mint) {
  const auth = findPda([Buffer.from("pool-authority"), unb58(mint)], PUMP_PROGRAM), idx = Buffer.alloc(2);
  return findPda([Buffer.from("pool"), idx, unb58(auth), unb58(mint), unb58(WSOL_MINT)], AMM_PROGRAM);
}
export const bondingCurve = (mint) => findPda([Buffer.from("bonding-curve"), unb58(mint)], PUMP_PROGRAM);
