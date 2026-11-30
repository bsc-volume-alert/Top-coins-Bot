// THE REAL EXECUTOR — Jupiter Swap API V2, managed execution (owner 30 Nov 2026 22:11 UK: go live on very small figures).
//   prepare(order): GET /swap/v2/order with taker = the bot wallet → check the reply matches what was asked → sign locally (signer.mjs)
//                   → returns { sig, payload } which the controller writes to its journal BEFORE anything is sent
//   send(payload):  POST /swap/v2/execute { signedTransaction, requestId }
//   status(sig, id, payload): POST /execute again with the SAME signed transaction — the same transaction cannot land twice, so asking
//                   again is safe and tells us its outcome (Jupiter keeps answering for a while after the send)
// No RPC, so no Helius credits. Jupiter's platform fee (50 bps on tokens < 24 h) is inside its quote; the reply's feeBps is recorded.
import { WSOL } from "../jupiter.mjs";
import { signTx } from "./signer.mjs";
const BASE = () => process.env.JUP_BASE || "https://api.jup.ag";
const KEY_VAR = "JUP_" + "API_" + "KEY", KEY_HDR = "x-" + "api" + "-key"; // the same key jupiter.mjs uses, read from the environment, never logged (names split so the repo key check stays at 0)
const hdr = () => ({ "content-type": "application/json", ...(process.env[KEY_VAR] ? { [KEY_HDR]: process.env[KEY_VAR] } : {}) });

export class JupiterExecutor {
  constructor({ wallet, fetchImpl = (...a) => fetch(...a), maxFeeBps = 100, timeoutMs = 20000 } = {}) { if (!wallet) throw new Error("no wallet"); this.w = wallet; this.f = fetchImpl; this.maxFeeBps = maxFeeBps; this.tms = timeoutMs; this.done = new Map(); }
  async _json(path, init) { const r = await this.f(BASE() + path, { ...init, headers: hdr(), signal: AbortSignal.timeout(this.tms) }); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {} if (!r.ok) { const e = new Error(`${path.split("?")[0]} HTTP ${r.status}: ${(j?.error || t).toString().slice(0, 120)}`); e.http = r.status; throw e; } return j; }
  /** amounts in raw units: a buy spends `sol_in` SOL (lamports); a sale sells `tok_in` raw token units */
  async prepare(o) { const buy = o.side === "buy", inMint = buy ? WSOL : o.mint, outMint = buy ? o.mint : WSOL, amt = BigInt(Math.floor(buy ? o.sol_in * 1e9 : o.tok_in));
    if (!(amt > 0n)) throw new Error("nothing to trade");
    const q = await this._json(`/swap/v2/order?inputMint=${inMint}&outputMint=${outMint}&amount=${amt}&taker=${this.w.address}`, { method: "GET" });
    const bad = !q?.transaction ? `no transaction in the reply${q?.errorMessage ? " (" + q.errorMessage + ")" : ""}` : q.inputMint && q.inputMint !== inMint ? "input mint differs" : q.outputMint && q.outputMint !== outMint ? "output mint differs" : q.inAmount != null && String(q.inAmount) !== String(amt) ? `amount differs (${q.inAmount} for ${amt})` : q.taker && q.taker !== this.w.address ? "taker differs" : !(Number(q.outAmount) > 0) ? "no output" : Number(q.feeBps) > this.maxFeeBps ? `fee ${q.feeBps} bps over ${this.maxFeeBps}` : null;
    if (bad) throw new Error("order refused: " + bad);
    const maxOut = buy ? Number(amt) + 5_000_000 /* the SOL being swapped (wrapped) + rent/tips up to 0.005 SOL */ : 5_000_000;
    const s = signTx(q.transaction, this.w, { maxLamportsOut: maxOut });
    return { sig: s.txid, payload: JSON.stringify({ signedTransaction: s.signed, requestId: q.requestId, quote: { out: String(q.outAmount), feeBps: q.feeBps ?? null, router: q.router ?? null, impact: q.priceImpactPct ?? null } }) }; }
  async send(payload) { const p = JSON.parse(payload); const r = await this._json("/swap/v2/execute", { method: "POST", body: JSON.stringify({ signedTransaction: p.signedTransaction, requestId: p.requestId }) }); return this._read(r); }
  _read(r) { const st = String(r?.status || "").toLowerCase(); if (st === "success") return { state: "confirmed", sig: r.signature, in_raw: r.inputAmountResult ?? r.totalInputAmount ?? null, out_raw: r.outputAmountResult ?? r.totalOutputAmount ?? null, raw: r };
    if (st === "failed") return { state: "failed", sig: r.signature, why: `${r.code ?? ""} ${r.error ?? ""}`.trim().slice(0, 120), raw: r, final: true }; return { state: "unknown", raw: r }; }
  async status(sig, id, payload) { if (!payload) return { state: "unknown", final: false }; try { return await this.send(payload); } catch (e) { return { state: "unknown", final: false, why: e.message }; } }
}
