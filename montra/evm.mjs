// Minimal EVM signing for the Montra trader, no outside libraries: keccak-256, secp256k1 signatures (deterministic nonce, RFC 6979), RLP, and
// EIP-1559 (type 2) transactions. Checked byte for byte against the ethers library before use (see reports/books/ELYSIUM.md, 7 Dec 2026).
// The private key is only ever passed in as an argument by the trader; nothing here stores, prints or sends it.
import { createHmac } from "node:crypto";
const RC = [0x1n, 0x8082n, 0x800000000000808an, 0x8000000080008000n, 0x808bn, 0x80000001n, 0x8000000080008081n, 0x8000000000008009n, 0x8an, 0x88n, 0x80008009n, 0x8000000an, 0x8000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n, 0x8000000000008002n, 0x8000000000000080n, 0x800an, 0x800000008000000an, 0x8000000080008081n, 0x8000000000008080n, 0x80000001n, 0x8000000080008008n];
const ROT = [0, 1, 62, 28, 27, 36, 44, 6, 55, 20, 3, 10, 43, 25, 39, 41, 45, 15, 21, 8, 18, 2, 61, 56, 14];
export function keccak(bytes) { const rate = 136, M = (1n << 64n) - 1n, rot = (v, n) => (n ? ((v << BigInt(n)) | (v >> BigInt(64 - n))) & M : v);
  const p = new Uint8Array(Math.ceil((bytes.length + 1) / rate) * rate); p.set(bytes); p[bytes.length] ^= 0x01; p[p.length - 1] ^= 0x80; const A = new Array(25).fill(0n);
  for (let o = 0; o < p.length; o += rate) { for (let i = 0; i < 17; i++) { let w = 0n; for (let j = 7; j >= 0; j--) w = (w << 8n) | BigInt(p[o + i * 8 + j]); A[i] ^= w; }
    for (let r = 0; r < 24; r++) { const C = []; for (let x = 0; x < 5; x++) C[x] = A[x] ^ A[x + 5] ^ A[x + 10] ^ A[x + 15] ^ A[x + 20];
      for (let x = 0; x < 5; x++) { const D = C[(x + 4) % 5] ^ rot(C[(x + 1) % 5], 1); for (let y = 0; y < 25; y += 5) A[x + y] ^= D; }
      const B = new Array(25); for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) B[y + 5 * ((2 * x + 3 * y) % 5)] = rot(A[x + 5 * y], ROT[x + 5 * y]);
      for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) A[x + 5 * y] = B[x + 5 * y] ^ (~B[((x + 1) % 5) + 5 * y] & M & B[((x + 2) % 5) + 5 * y]);
      A[0] ^= RC[r]; } }
  const out = Buffer.alloc(32); for (let i = 0; i < 4; i++) { let w = A[i]; for (let j = 0; j < 8; j++) { out[i * 8 + j] = Number(w & 0xffn); w >>= 8n; } } return out; }
// ---- secp256k1 ----
const P = 0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2fn, N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n, G = [0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n, 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n];
const mod = (a, m) => ((a % m) + m) % m, inv = (a, m) => { let [r0, r1, s0, s1] = [mod(a, m), m, 1n, 0n]; while (r1 !== 0n) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [s0, s1] = [s1, s0 - q * s1]; } if (r0 !== 1n) throw new Error("no inverse"); return mod(s0, m); };
const add = (a, b) => { if (!a) return b; if (!b) return a; const [x1, y1] = a, [x2, y2] = b; if (x1 === x2 && mod(y1 + y2, P) === 0n) return null; const l = x1 === x2 ? mod(3n * x1 * x1 * inv(2n * y1, P), P) : mod((y2 - y1) * inv(x2 - x1, P), P), x3 = mod(l * l - x1 - x2, P); return [x3, mod(l * (x1 - x3) - y1, P)]; };
const mul = (k, pt) => { let r = null, q = pt; while (k > 0n) { if (k & 1n) r = add(r, q); q = add(q, q); k >>= 1n; } return r; };
const b32 = (n) => Buffer.from(n.toString(16).padStart(64, "0"), "hex"), big = (b) => BigInt("0x" + Buffer.from(b).toString("hex"));
const keyBig = (key) => { const h = String(key).trim().replace(/^0x/i, ""); if (!/^[0-9a-fA-F]{64}$/.test(h)) throw new Error("the key is not 64 hex characters"); const d = BigInt("0x" + h); if (d <= 0n || d >= N) throw new Error("the key is out of range"); return d; };
export function addressOf(key) { const [x, y] = mul(keyBig(key), G); return "0x" + keccak(Buffer.concat([b32(x), b32(y)])).subarray(12).toString("hex"); }
export function signDigest(digest, key) { const d = keyBig(key), z = big(digest), x = b32(d), h1 = Buffer.from(digest); let V = Buffer.alloc(32, 1), K = Buffer.alloc(32, 0); const hm = (k, ...p) => createHmac("sha256", k).update(Buffer.concat(p)).digest();
  K = hm(K, V, Buffer.from([0]), x, h1); V = hm(K, V); K = hm(K, V, Buffer.from([1]), x, h1); V = hm(K, V);
  for (;;) { V = hm(K, V); const k = big(V); if (k > 0n && k < N) { const R = mul(k, G), r = mod(R[0], N); if (r !== 0n) { let s = mod(inv(k, N) * (z + r * d), N), rec = Number(R[1] & 1n); if (s !== 0n) { if (s > N / 2n) { s = N - s; rec ^= 1; } return { r, s, yParity: rec }; } } } K = hm(K, V, Buffer.from([0])); V = hm(K, V); } }
// ---- RLP + type-2 transaction ----
const strip = (n) => { const h = BigInt(n).toString(16); return n == 0n ? Buffer.alloc(0) : Buffer.from(h.length % 2 ? "0" + h : h, "hex"); }, hexB = (h) => Buffer.from(String(h).replace(/^0x/, ""), "hex");
const len = (n, off) => (n < 56 ? Buffer.from([off + n]) : Buffer.concat([Buffer.from([off + 55 + strip(BigInt(n)).length]), strip(BigInt(n))]));
export const rlp = (v) => { if (Array.isArray(v)) { const body = Buffer.concat(v.map(rlp)); return Buffer.concat([len(body.length, 0xc0), body]); } const b = Buffer.isBuffer(v) ? v : strip(v); return b.length === 1 && b[0] < 0x80 ? b : Buffer.concat([len(b.length, 0x80), b]); };
// tx: { chainId, nonce, maxPriorityFeePerGas, maxFeePerGas, gas, to, value, data } (numbers as BigInt/number, to/data as 0x-hex) → { raw, hash }
export function signTx(tx, key) { const f = [BigInt(tx.chainId), BigInt(tx.nonce), BigInt(tx.maxPriorityFeePerGas), BigInt(tx.maxFeePerGas), BigInt(tx.gas), hexB(tx.to), BigInt(tx.value || 0), hexB(tx.data || "0x"), []];
  const sig = signDigest(keccak(Buffer.concat([Buffer.from([2]), rlp(f)])), key), raw = Buffer.concat([Buffer.from([2]), rlp([...f, BigInt(sig.yParity), sig.r, sig.s])]); return { raw: "0x" + raw.toString("hex"), hash: "0x" + keccak(raw).toString("hex") }; }
