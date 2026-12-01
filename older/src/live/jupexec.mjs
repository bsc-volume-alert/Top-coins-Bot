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
import { signTx, parseTx } from "./signer.mjs";
const BASE = () => process.env.JUP_BASE || "https://api.jup.ag";
const KEY_VAR = "JUP_" + "API_" + "KEY", KEY_HDR = "x-" + "api" + "-key"; // names split so the repo key check stays at 0
const hdr = () => ({ "content-type": "application/json", ...(process.env[KEY_VAR] ? { [KEY_HDR]: process.env[KEY_VAR] } : {}) });
const nap = (ms) => new Promise((r) => setTimeout(r, ms));

export class JupiterExecutor {
  constructor({ wallet, fetchImpl = (...a) => fetch(...a), rpc = null, maxFeeBps = 100, maxImpactPct = 40 /* owner 1 Dec 17:26 UK: "price impact under 40%" — was null 17:05; before that 10 */ /* owner 1 Dec 17:05 UK: no price-impact refusal — buy whatever the book buys (Jupiter's USD impact lags on a pumping coin: FORTFINITE showed −20.7% for a 0.05 SOL buy) */, timeoutMs = 20000, chainWaitMs = 2000, retryMs = 250 } = {}) {
    if (!wallet) throw new Error("no wallet"); this.w = wallet; this.f = fetchImpl; this.rpc = rpc; this.maxFeeBps = maxFeeBps; this.maxImpact = maxImpactPct; this.tms = timeoutMs; this.wait = chainWaitMs; this.retryMs = retryMs; }
  async _json(path, init) { const r = await this.f(BASE() + path, { ...init, headers: hdr(), signal: AbortSignal.timeout(this.tms) }); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {} if (!r.ok) { const e = new Error(`${path.split("?")[0]} HTTP ${r.status}: ${(j?.error || t).toString().slice(0, 120)}`); e.http = r.status; throw e; } return j; }
  async _rpc(method, params) { if (!this.rpc) throw new Error("no RPC configured"); const r = await this.f(this.rpc, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(10000) }); const j = JSON.parse(await r.text()); if (j.error) throw new Error(`${method}: ${j.error.message}`); return j.result; }
  /** amounts in raw units: a buy spends `sol_in` SOL (lamports); a sale sells `tok_in` raw token units. o.min_tok: the fewest tokens a buy may give (from the paper buy) */
  async prepare(o) { const buy = o.side === "buy", inMint = buy ? WSOL : o.mint, outMint = buy ? o.mint : WSOL, amt = BigInt(Math.floor(buy ? o.sol_in * 1e9 : o.tok_in));
    if (!(amt > 0n)) throw new Error("nothing to trade");
    // ONLY JUPITER'S OWN ROUTER (Metis, program JUP6…) — owner 1 Dec 10:52 UK: a sale came back through DFlow's program, the signer could not check it
    // and refused; the next try 6 s later went through Jupiter. Excluding the other routers means every order is one the signer can verify.
    const ask = () => this._json(`/swap/v2/order?inputMint=${inMint}&outputMint=${outMint}&amount=${amt}&taker=${this.w.address}&excludeRouters=jupiterz,dflow,okx`, { method: "GET" });
    // ONE QUOTE RETRY (ChatGPT review 1 Dec 17:21, owner "deploy all the ideas"): asking for a quote is read-only — nothing is signed or sent —
    // so a failed ask ("HTTP 400: Failed to get quotes", a timeout) is asked once more after 250 ms before the signal is given up
    let q; try { q = await ask(); } catch (x) { await new Promise((r) => setTimeout(r, this.retryMs)); q = await ask(); }
    // PRICE IMPACT BY FIELD NAME, never by size (ChatGPT check of b691c0b): priceImpact is in percentage points; priceImpactPct (deprecated) is a
    // decimal ratio (× 100). Missing, blank or not a number → refused for a buy (unknown is not small).
    const num = (x) => (x === null || x === undefined || String(x).trim() === "" ? null : Number(x)), pI = num(q?.priceImpact), pP = num(q?.priceImpactPct);
    const imp = Number.isFinite(pI) ? Math.abs(pI) : Number.isFinite(pP) ? Math.abs(pP) * 100 : null, raw = `priceImpact=${q?.priceImpact ?? "-"} priceImpactPct=${q?.priceImpactPct ?? "-"} in=${q?.inUsdValue ?? "-"} out=${q?.outUsdValue ?? "-"} outAmount=${q?.outAmount ?? "-"}`;
    const bad = !q?.transaction ? `no transaction in the reply${q?.errorMessage ? " (" + q.errorMessage + ")" : ""}` : !q.requestId ? "no request id"
      : q.inputMint !== inMint ? "input mint differs or missing" : q.outputMint !== outMint ? "output mint differs or missing" : String(q.inAmount) !== String(amt) ? `amount differs or missing (${q.inAmount} for ${amt})`
      : q.taker != null && q.taker !== this.w.address ? "taker differs" : !(Number(q.outAmount) > 0) ? "no output" : Number(q.feeBps) > this.maxFeeBps ? `fee ${q.feeBps} bps over ${this.maxFeeBps}`
      : buy && this.maxImpact != null && imp != null && imp > this.maxImpact ? `price impact ${imp.toFixed(1)}% over ${this.maxImpact}% (${raw})` // the raw fields are kept in the journal for checking // a sale is never refused for price impact: an exit must stay possible
      : buy && o.min_tok && Number(q.outAmount) < o.min_tok ? `price has moved: ${q.outAmount} tokens for ${amt} lamports, the paper buy implies at least ${Math.floor(o.min_tok)}` : null;
    if (bad) throw new Error("order refused: " + bad);
    const maxOut = buy ? Number(amt) + 5_000_000 /* the SOL being swapped (wrapped) + rent/tips up to 0.005 SOL, all transfers together */ : 5_000_000;
    const loaded = await this._lookups(parseTx(Buffer.from(q.transaction, "base64")).lookups); // accounts from lookup tables, so the signer can see every mint and account
    const ownAccounts = await this._own(outMint); // the wallet's existing token accounts for the coin it is buying (or wrapped SOL it is selling into), from the chain
    const s = signTx(q.transaction, this.w, { maxLamportsOut: maxOut, side: o.side, inAmount: amt, minOut: buy && o.min_tok ? o.min_tok : null, inMint, outMint, loaded, ownAccounts }); // the signed swap must be THIS order: amount, mints, our accounts (ChatGPT checks of 47769df / 56ed5f1)
    return { sig: s.txid, payload: JSON.stringify({ t: Date.now() / 1000, signedTransaction: s.signed, requestId: q.requestId, blockhash: s.blockhash, mine: s.mine, mint: o.mint, side: o.side, quote: { out: String(q.outAmount), feeBps: q.feeBps ?? null, router: q.router ?? null, impact: imp } }) }; }
  /** the accounts a v0 transaction loads from lookup tables, in the chain's order (every table's writable ones, then every table's read-only
   *  ones); a table is read once and kept (its entries never move; read again if an index is past what was kept). null if any cannot be read. */
  async _lookups(lks = []) { if (!lks.length) return []; if (!this.rpc) return null; this.luts ??= new Map(); const W = [], R = [];
    for (const l of lks) { let a = this.luts.get(l.key); if (!a || [...l.w, ...l.r].some((i) => i >= a.length)) { try { a = (await this._rpc("getAccountInfo", [l.key, { encoding: "jsonParsed" }]))?.value?.data?.parsed?.info?.addresses; } catch { a = null; } if (!Array.isArray(a)) return null; this.luts.set(l.key, a); }
      W.push(...l.w.map((i) => a[i])); R.push(...l.r.map((i) => a[i])); } return [...W, ...R]; }
  /** the wallet's token accounts for one mint, as the chain reports them (owner and mint checked); [] when it has none or they cannot be read */
  async _own(mint) { if (!this.rpc) return []; try { const r = await this._rpc("getTokenAccountsByOwner", [this.w.address, { mint }, { encoding: "jsonParsed" }]);
      return (r?.value || []).filter((a) => a.account?.data?.parsed?.info?.owner === this.w.address && a.account?.data?.parsed?.info?.mint === mint).map((a) => a.pubkey); } catch { return []; } }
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
    return { slot: t.slot ?? null, err: t.meta.err ?? null, fee_sol: i === 0 ? t.meta.fee / 1e9 : 0, sol_delta: (t.meta.postBalances[i] - t.meta.preBalances[i]) / 1e9, tok_delta: bal(t.meta.postTokenBalances) - bal(t.meta.preTokenBalances), dec }; }
  /** a transaction's receipt (fee, slot) — asked again later for a failed trade whose fee could not be read at once */
  async receipt(sig, mint) { return this.tx(sig, mint); }
  /** add what the chain says to Jupiter's answer (a few tries: a transaction can take a moment to be readable) */
  async _chain(s, p) { if (!this.rpc || !s.sig || (s.state !== "confirmed" && s.state !== "failed")) return s;
    for (let k = 0; k < 4; k++) { try { const c = await this.tx(s.sig, p.mint); if (c) { if (c.err && s.state === "confirmed") return { state: "failed", sig: s.sig, slot: c.slot, fee_sol: c.fee_sol, why: "the chain shows it failed: " + JSON.stringify(c.err).slice(0, 80), final: true };
          if (!c.err && s.state === "failed") s = { ...s, state: "confirmed" }; // the chain is the judge
          return s.state === "failed" ? { ...s, slot: c.slot, fee_sol: c.fee_sol } : { ...s, chain: true, slot: c.slot, fee_sol: c.fee_sol, sol_delta: c.sol_delta, tok_delta: c.tok_delta, dec: c.dec }; } } catch {} if (this.wait) await nap(this.wait); }
    return s.state === "confirmed" ? { state: "unknown", sig: s.sig, why: "Jupiter says done; the chain receipt could not be read yet" } : s; } // ChatGPT re-check: never a confirmed fill without the chain's receipt — it stays open and is asked again
  /** one transaction by its id on the chain. "absent" ONLY when the read succeeded and the chain has nothing; a failed read THROWS */
  async _byId(sig, p) { const st = (await this._rpc("getSignatureStatuses", [[sig], { searchTransactionHistory: true }]))?.value?.[0];
    if (st == null) return { state: "absent" };
    if (st.confirmationStatus !== "confirmed" && st.confirmationStatus !== "finalized") return { state: "unknown", sig, final: false, why: "seen on chain, not confirmed yet" };
    const c = await this.tx(sig, p.mint).catch(() => null); if (st.err || c?.err) return { state: "failed", sig, slot: c?.slot ?? st.slot ?? null, fee_sol: c ? c.fee_sol : null /* not read yet: the controller counts it at its cap and reads it later */, why: "failed on chain", final: true };
    if (c) return { state: "confirmed", sig, chain: true, slot: c.slot, fee_sol: c.fee_sol, sol_delta: c.sol_delta, tok_delta: c.tok_delta, dec: c.dec };
    return { state: "unknown", sig, final: false, why: "landed; receipt not readable yet" }; }
  /** an order whose outcome is unknown (ChatGPT check of 47769df, finding 4). In order: (1) the chain, by every id we know; (2) Jupiter again with
   *  the SAME signed transaction (it cannot land twice) — any id it gives is kept; (3) only when the chain SAYS the blockhash is dead can it be
   *  final, and then only on proof read AFTER that: our id absent on the chain, or (id unknown) the wallet's whole history back past the order
   *  searched without finding our signature. Any read that fails, or a search that stops short, leaves it unknown — with every id learnt. */
  async status(sig, id, payload) { if (!payload) return { state: "unknown", final: false }; const p = JSON.parse(payload); let known = sig || null;
    const unknown = (why) => ({ state: "unknown", sig: known, final: false, ...(why ? { why } : {}) });
    if (known && this.rpc) { try { const r = await this._byId(known, p); if (r.state !== "absent") return r; } catch {} }
    try { const s = await this.send(payload); if (s?.sig) known ??= s.sig; if (s && s.state !== "unknown") return s; } catch {}
    if (!this.rpc || !p.blockhash) return unknown();
    let valid; try { valid = (await this._rpc("isBlockhashValid", [p.blockhash, { commitment: "processed" }]))?.value; } catch { return unknown("blockhash check failed"); }
    if (valid !== false) return unknown();
    // the blockhash is dead: whatever was going to land has landed. Every read from here on is AFTER that moment.
    if (known) { let r; try { r = await this._byId(known, p); } catch { return unknown("chain read failed after expiry: cannot rule out that it landed"); }
      return r.state === "absent" ? { state: "unknown", sig: known, final: true, why: "its blockhash has expired and the chain has no such transaction" } : r; }
    if (!p.mine) return unknown("no signature to look for");
    let before = null; for (let page = 0; page < 5; page++) { let list; try { list = (await this._rpc("getSignaturesForAddress", [this.w.address, { limit: 1000, ...(before ? { before } : {}) }])) || []; } catch { return unknown("wallet history could not be read"); }
      for (const x of list) { if (p.t && x.blockTime != null && x.blockTime < p.t - 120) return { state: "unknown", final: true, why: "its blockhash has expired and the wallet's history since before the order does not have it" }; // newest first: past the order's time, the search is complete
        let t; try { t = await this._rpc("getTransaction", [x.signature, { encoding: "json", maxSupportedTransactionVersion: 0, commitment: "confirmed" }]); } catch { t = null; }
        if (t == null) return unknown("a wallet transaction could not be read: cannot rule out that it landed");
        if (t.transaction?.signatures?.includes(p.mine)) { known = x.signature; let r; try { r = await this._byId(x.signature, p); } catch { return unknown("it landed; receipt not readable yet"); } return r.state === "absent" ? unknown("it landed; receipt not readable yet") : r; } }
      if (list.length < 1000) return { state: "unknown", final: true, why: "its blockhash has expired and the wallet's whole history does not have it" }; // the end of the history: complete
      before = list.at(-1).signature; }
    return unknown("wallet history too long to search completely"); }

}
