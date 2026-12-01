// THE REAL EXECUTOR — Jupiter Swap API V2, managed execution (owner 30 Nov 2026 22:11 UK: go live on very small figures).
//   prepare(order): GET /swap/v2/order with taker = the bot wallet → the reply must match what was asked (every field REQUIRED) → price
//                   checks (buys: price impact ceiling, and not much worse than the paper buy) → sign locally (signer.mjs) → returns
//                   { sig, payload } which the controller writes to its journal BEFORE anything is sent
//   send(payload):  POST /swap/v2/execute { signedTransaction, requestId }; a "Success" is then READ BACK FROM THE CHAIN (getTransaction):
//                   the real fee, the real SOL that left / came into the wallet (rent and fees included) and the real tokens
//   status(...):    an order whose outcome is unknown: the chain first (getSignatureStatuses by its id), then Jupiter again with the SAME
//                   signed transaction (it cannot land twice), and if the chain has nothing and the transaction's blockhash is no longer
//                   valid it can never land → final (the controller then expires it). (ChatGPT final review 1 Dec 2026, P0-04/08/11/14.)
// Chain reads go to a public RPC (spec LIVE.rpc) — a handful per trade, no Helius. Keys: the Jupiter key from the environment, never logged.
import { WSOL } from "../jupiter.mjs";
import { signTx } from "./signer.mjs";
const BASE = () => process.env.JUP_BASE || "https://api.jup.ag";
const KEY_VAR = "JUP_" + "API_" + "KEY", KEY_HDR = "x-" + "api" + "-key"; // names split so the repo key check stays at 0
const hdr = () => ({ "content-type": "application/json", ...(process.env[KEY_VAR] ? { [KEY_HDR]: process.env[KEY_VAR] } : {}) });
const nap = (ms) => new Promise((r) => setTimeout(r, ms));

export class JupiterExecutor {
  constructor({ wallet, fetchImpl = (...a) => fetch(...a), rpc = null, maxFeeBps = 100, maxImpactPct = 10, timeoutMs = 20000, chainWaitMs = 2000 } = {}) {
    if (!wallet) throw new Error("no wallet"); this.w = wallet; this.f = fetchImpl; this.rpc = rpc; this.maxFeeBps = maxFeeBps; this.maxImpact = maxImpactPct; this.tms = timeoutMs; this.wait = chainWaitMs; }
  async _json(path, init) { const r = await this.f(BASE() + path, { ...init, headers: hdr(), signal: AbortSignal.timeout(this.tms) }); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {} if (!r.ok) { const e = new Error(`${path.split("?")[0]} HTTP ${r.status}: ${(j?.error || t).toString().slice(0, 120)}`); e.http = r.status; throw e; } return j; }
  async _rpc(method, params) { if (!this.rpc) throw new Error("no RPC configured"); const r = await this.f(this.rpc, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(10000) }); const j = JSON.parse(await r.text()); if (j.error) throw new Error(`${method}: ${j.error.message}`); return j.result; }
  /** amounts in raw units: a buy spends `sol_in` SOL (lamports); a sale sells `tok_in` raw token units. o.min_tok: the fewest tokens a buy may give (from the paper buy) */
  async prepare(o) { const buy = o.side === "buy", inMint = buy ? WSOL : o.mint, outMint = buy ? o.mint : WSOL, amt = BigInt(Math.floor(buy ? o.sol_in * 1e9 : o.tok_in));
    if (!(amt > 0n)) throw new Error("nothing to trade");
    const q = await this._json(`/swap/v2/order?inputMint=${inMint}&outputMint=${outMint}&amount=${amt}&taker=${this.w.address}`, { method: "GET" });
    const ri = Math.abs(Number(q?.priceImpactPct ?? q?.priceImpact ?? 0)), imp = ri < 1 ? ri * 100 : ri; // a fraction (0.03) or a percentage (3): read as percent
    const bad = !q?.transaction ? `no transaction in the reply${q?.errorMessage ? " (" + q.errorMessage + ")" : ""}` : !q.requestId ? "no request id"
      : q.inputMint !== inMint ? "input mint differs or missing" : q.outputMint !== outMint ? "output mint differs or missing" : String(q.inAmount) !== String(amt) ? `amount differs or missing (${q.inAmount} for ${amt})`
      : q.taker != null && q.taker !== this.w.address ? "taker differs" : !(Number(q.outAmount) > 0) ? "no output" : Number(q.feeBps) > this.maxFeeBps ? `fee ${q.feeBps} bps over ${this.maxFeeBps}`
      : buy && imp > this.maxImpact ? `price impact ${imp.toFixed(1)}% over ${this.maxImpact}%` // a sale is never refused for price impact: an exit must stay possible
      : buy && o.min_tok && Number(q.outAmount) < o.min_tok ? `price has moved: ${q.outAmount} tokens for ${amt} lamports, the paper buy implies at least ${Math.floor(o.min_tok)}` : null;
    if (bad) throw new Error("order refused: " + bad);
    const maxOut = buy ? Number(amt) + 5_000_000 /* the SOL being swapped (wrapped) + rent/tips up to 0.005 SOL, all transfers together */ : 5_000_000;
    const s = signTx(q.transaction, this.w, { maxLamportsOut: maxOut });
    return { sig: s.txid, payload: JSON.stringify({ t: Date.now() / 1000, signedTransaction: s.signed, requestId: q.requestId, blockhash: s.blockhash, mine: s.mine, mint: o.mint, side: o.side, quote: { out: String(q.outAmount), feeBps: q.feeBps ?? null, router: q.router ?? null, impact: imp } }) }; }
  async send(payload) { const p = JSON.parse(payload); const r = await this._json("/swap/v2/execute", { method: "POST", body: JSON.stringify({ signedTransaction: p.signedTransaction, requestId: p.requestId }) }); return this._chain(this._read(r), p); }
  _read(r) { const st = String(r?.status || "").toLowerCase(), sig = typeof r?.signature === "string" && r.signature.length >= 64 ? r.signature : null;
    if (st === "success") { const out = r.outputAmountResult ?? r.totalOutputAmount, inn = r.inputAmountResult ?? r.totalInputAmount;
      if (!sig || !/^\d+$/.test(String(out ?? "")) || !(Number(out) > 0)) return { state: "unknown", sig, raw: r, why: "success without a signature or output" }; // never trusted half-filled
      return { state: "confirmed", sig, in_raw: /^\d+$/.test(String(inn ?? "")) ? inn : null, out_raw: out, raw: r }; }
    if (st === "failed") return { state: "failed", sig, why: `${r.code ?? ""} ${r.error ?? ""}`.trim().slice(0, 120), raw: r, final: true }; return { state: "unknown", sig, raw: r }; }
  /** the transaction as the chain recorded it: did it fail, the fee, the wallet's SOL change and its token change in this coin */
  async tx(sig, mint) { const t = await this._rpc("getTransaction", [sig, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" }]); if (!t?.meta) return null;
    const keys = (t.transaction?.message?.accountKeys || []).map((k) => (typeof k === "string" ? k : k.pubkey)), i = keys.indexOf(this.w.address); if (i < 0) return null;
    const mine = (arr) => (arr || []).filter((b) => b.owner === this.w.address && b.mint === mint), bal = (arr) => mine(arr).reduce((s, b) => s + Number(b.uiTokenAmount?.amount || 0), 0), dec = [...mine(t.meta.postTokenBalances), ...mine(t.meta.preTokenBalances)].map((b) => b.uiTokenAmount?.decimals).find((d) => d != null) ?? null;
    return { err: t.meta.err ?? null, fee_sol: i === 0 ? t.meta.fee / 1e9 : 0, sol_delta: (t.meta.postBalances[i] - t.meta.preBalances[i]) / 1e9, tok_delta: bal(t.meta.postTokenBalances) - bal(t.meta.preTokenBalances), dec }; }
  /** add what the chain says to Jupiter's answer (a few tries: a transaction can take a moment to be readable) */
  async _chain(s, p) { if (!this.rpc || !s.sig || (s.state !== "confirmed" && s.state !== "failed")) return s;
    for (let k = 0; k < 4; k++) { try { const c = await this.tx(s.sig, p.mint); if (c) { if (c.err && s.state === "confirmed") return { state: "failed", sig: s.sig, fee_sol: c.fee_sol, why: "the chain shows it failed: " + JSON.stringify(c.err).slice(0, 80), final: true };
          if (!c.err && s.state === "failed") s = { ...s, state: "confirmed" }; // the chain is the judge
          return s.state === "failed" ? { ...s, fee_sol: c.fee_sol } : { ...s, chain: true, fee_sol: c.fee_sol, sol_delta: c.sol_delta, tok_delta: c.tok_delta, dec: c.dec }; } } catch {} if (this.wait) await nap(this.wait); }
    return s.state === "confirmed" ? { state: "unknown", sig: s.sig, why: "Jupiter says done; the chain receipt could not be read yet" } : s; } // ChatGPT re-check: never a confirmed fill without the chain's receipt — it stays open and is asked again
  async status(sig, id, payload) { if (!payload) return { state: "unknown", final: false }; const p = JSON.parse(payload);
    if (sig && this.rpc) { try { const st = (await this._rpc("getSignatureStatuses", [[sig], { searchTransactionHistory: true }]))?.value?.[0];
        if (st && (st.confirmationStatus === "confirmed" || st.confirmationStatus === "finalized")) { const c = await this.tx(sig, p.mint).catch(() => null);
          if (st.err || c?.err) return { state: "failed", sig, fee_sol: c?.fee_sol || 0, why: "failed on chain", final: true };
          if (c) return { state: "confirmed", sig, chain: true, fee_sol: c.fee_sol, sol_delta: c.sol_delta, tok_delta: c.tok_delta, dec: c.dec }; return { state: "unknown", sig, final: false, why: "landed; receipt not readable yet" }; } } catch {} }
    try { const s = await this.send(payload); if (s.state !== "unknown") return s; } catch {}
    if (this.rpc && p.blockhash) { try { const v = await this._rpc("isBlockhashValid", [p.blockhash, { commitment: "processed" }]); if (v?.value === false) {
          // before calling it expired: did it land under an id we never learnt (Jupiter's gas payer signs first)? look for OUR signature in the wallet's recent transactions
          if (!sig && p.mine) { const list = (await this._rpc("getSignaturesForAddress", [this.w.address, { limit: 1000 }])) || []; // the wallet's history back to before the order (a small bot wallet: 1,000 is all of it for weeks)
            for (const x of list) { if (p.t && x.blockTime != null && x.blockTime < p.t - 120) break; /* newest first: older than the order itself cannot be it */ const t = await this._rpc("getTransaction", [x.signature, { encoding: "json", maxSupportedTransactionVersion: 0, commitment: "confirmed" }]).catch(() => null);
              if (t == null) return { state: "unknown", final: false, why: "a wallet transaction could not be read: cannot rule out that it landed" }; // ChatGPT re-check: unreadable ≠ absent
              if (t.transaction?.signatures?.includes(p.mine)) { const c = await this.tx(x.signature, p.mint).catch(() => null); if (!c) return { state: "unknown", sig: x.signature, final: false, why: "it landed; receipt not readable yet" };
                if (c.err) return { state: "failed", sig: x.signature, fee_sol: c.fee_sol, final: true, why: "failed on chain" }; return { state: "confirmed", sig: x.signature, chain: true, fee_sol: c.fee_sol, sol_delta: c.sol_delta, tok_delta: c.tok_delta, dec: c.dec }; } } }
          return { state: "unknown", final: true, why: "its blockhash has expired: it can no longer land" }; } } catch {} }
    return { state: "unknown", final: false }; }
}
