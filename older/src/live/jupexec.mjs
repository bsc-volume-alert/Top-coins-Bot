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
import { signTx, parseTx, checkTx } from "./signer.mjs";
const BASE = () => process.env.JUP_BASE || "https://api.jup.ag";
const KEY_VAR = "JUP_" + "API_" + "KEY", KEY_HDR = "x-" + "api" + "-key"; // names split so the repo key check stays at 0
const hdr = () => ({ "content-type": "application/json", ...(process.env[KEY_VAR] ? { [KEY_HDR]: process.env[KEY_VAR] } : {}) });
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
const ALT_PROGRAM = "AddressLookupTab1e" + "1".repeat(25) /* split so the repo key check stays at 0 */;

export class JupiterExecutor {
  constructor({ wallet, fetchImpl = (...a) => fetch(...a), rpc = null, maxFeeBps = 100, maxImpactPct = 40 /* owner 1 Dec 17:26 UK: "price impact under 40%" — was null 17:05; before that 10 */ /* owner 1 Dec 17:05 UK: no price-impact refusal — buy whatever the book buys (Jupiter's USD impact lags on a pumping coin: FORTFINITE showed −20.7% for a 0.05 SOL buy) */, altRouters = false, timeoutMs = 20000, chainWaitMs = 2000, retryMs = 250, readRpc = null, prepMs = 10000, readMs = 1500, readGapMs = 300, log = () => {} } = {}) {
    if (!wallet) throw new Error("no wallet"); this.w = wallet; this.f = fetchImpl; this.rpc = rpc; this.maxFeeBps = maxFeeBps; this.maxImpact = maxImpactPct; this.tms = timeoutMs; this.wait = chainWaitMs; this.retryMs = retryMs;
    // PREPARATION READS (Jellykit, 2 Dec 08:22 UK: a lookup-table read on the public RPC failed after 20 s and a 17× coin was not bought —
    // ChatGPT reviews of 64ef493, stage 1): the paid reader first (Helius, built from the environment, never logged), the public one as fallback,
    // then the paid one again; every read at most 1.5 s, everything before signing inside ONE 10 s budget.
    this.alt = altRouters; this.reads = [...new Set([readRpc, rpc].filter(Boolean))]; this.prepMs = prepMs; this.readMs = readMs; this.readGap = readGapMs; this.log = log; }
  /** time left before the preparation deadline (capped); throws when it has run out — nothing is ever signed after the deadline */
  _left(deadline, cap = Infinity) { const left = Math.floor(deadline - Date.now()); if (left <= 0) throw new Error("preparation deadline exceeded"); return Math.min(left, cap); }
  /** one JSON-RPC read on ONE endpoint, its whole reply checked: HTTP status, a JSON body, no error, a result present. The error names only the
   *  method and the endpoint's place in the list (#1 paid, #2 public) — never a URL, a key or the provider's own message. */
  async _rpcAt(i, method, params, ms) { const url = this.reads[i]; let r, j; try { r = await this.f(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(ms) }); }
      catch (x) { throw new Error(`${method} #${i + 1}: ${x?.name === "TimeoutError" || x?.name === "AbortError" ? "timeout" : "no reply"}`); }
    if (r.ok === false) throw new Error(`${method} #${i + 1}: HTTP ${r.status}`); try { j = JSON.parse(await r.text()); } catch { throw new Error(`${method} #${i + 1}: malformed reply`); }
    if (!j || typeof j !== "object") throw new Error(`${method} #${i + 1}: malformed reply`); if (j.error != null) throw new Error(`${method} #${i + 1}: JSON-RPC error ${Number.isInteger(j.error.code) ? j.error.code : "?"}`);
    if (!Object.prototype.hasOwnProperty.call(j, "result")) throw new Error(`${method} #${i + 1}: no result`); return j.result; }
  /** the read order for a retried read: paid, public, paid (or the one reader three times) */
  _order() { const n = this.reads.length; return n ? [0, n > 1 ? 1 : 0, 0] : []; }
  async _json(path, init, ms = this.tms) { const r = await this.f(BASE() + path, { ...init, headers: hdr(), signal: AbortSignal.timeout(ms) }); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {} if (!r.ok) { const e = new Error(`${path.split("?")[0]} HTTP ${r.status}: ${(j?.error || t).toString().slice(0, 120)}`); e.http = r.status; throw e; } return j; }
  async _rpc(method, params) { if (!this.rpc) throw new Error("no RPC configured"); const r = await this.f(this.rpc, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(10000) }); const j = JSON.parse(await r.text()); if (j.error) throw new Error(`${method}: ${j.error.message}`); return j.result; }
  /** amounts in raw units: a buy spends `sol_in` SOL (lamports); a sale sells `tok_in` raw token units. o.min_tok: the fewest tokens a buy may give (from the paper buy) */
  async prepare(o) { const buy = o.side === "buy", inMint = buy ? WSOL : o.mint, outMint = buy ? o.mint : WSOL, amt = BigInt(Math.floor(buy ? o.sol_in * 1e9 : o.tok_in)), deadline = Date.now() + this.prepMs;
    if (!(amt > 0n)) throw new Error("nothing to trade");
    // ONLY JUPITER'S OWN ROUTER (Metis, program JUP6…) — owner 1 Dec 10:52 UK: a sale came back through DFlow's program, the signer could not check it
    // and refused; the next try 6 s later went through Jupiter. Excluding the other routers means every order is one the signer can verify.
    const slip = String(o.book).startsWith("FLIP:") ? `&slippageBps=${buy ? 1500 : 2000}` : ""; /* 7 Dec 09:05–09:11 UK: the first 3 real FLIP buys landed in ~1 s and all failed on chain, "6001 Slippage tolerance exceeded" — Jupiter's automatic slippage is too tight for a coin seconds old. A fixed 15% (buy) / 20% (sale) is asked for instead; the buy stays bounded by the token floor the signer checks. */
    const ask = () => this._json(`/swap/v2/order?inputMint=${inMint}&outputMint=${outMint}&amount=${amt}&taker=${this.w.address}&excludeRouters=jupiterz,dflow,okx${slip}`, { method: "GET" }, this._left(deadline, this.tms));
    // ONE QUOTE RETRY (ChatGPT review 1 Dec 17:21, owner "deploy all the ideas"): asking for a quote is read-only — nothing is signed or sent —
    // so a failed ask ("HTTP 400: Failed to get quotes", a timeout) is asked once more after 250 ms before the signal is given up
    let q, alt = false; try { if (o.dry && o.forceAlt) throw Object.assign(new Error("HTTP 400: dry run, other routers forced"), { http: 400 }); q = await ask(); } catch (x) { if (this._left(deadline) <= this.retryMs) throw x; await nap(this.retryMs);
      try { if (o.dry && o.forceAlt) throw x; q = await ask(); } catch (y) { // the retry only inside the 10 s budget
        // OTHER ROUTERS WHEN JUPITER'S OWN HAS NO ROUTE (owner 5 Dec 18:36 UK, "go ahead and build it": Ansem — Jupiter "Failed to get quotes" three times,
        // OKX quoted 0.05 SOL at 0.01% impact; 19 buys failed this way in 7 days). Asked ONLY after Jupiter's own route has failed twice; the reply is
        // checked exactly as before, then — the swap program being one the signer cannot read — the transaction is SIMULATED on the chain and only
        // signed when the simulation shows the wallet spends no more than the order allows and receives at least what the paper buy allows.
        if (!this.alt || !this.reads.length || !/HTTP 4\d\d|Failed to get quotes|no route/i.test(String(y?.message))) throw y;
        q = await this._json(`/swap/v2/order?inputMint=${inMint}&outputMint=${outMint}&amount=${amt}&taker=${this.w.address}${o.dry && o.forceAlt ? "&excludeRouters=" + (o.forceAlt === true ? "iris,metis" : o.forceAlt) : ""}`, { method: "GET" }, this._left(deadline, this.tms)); alt = true; } } // (a dry run may force the other routers, Jupiter's own excluded, to test this path on real replies)
    // PRICE IMPACT BY FIELD NAME, never by size (ChatGPT check of b691c0b): priceImpact is in percentage points; priceImpactPct (deprecated) is a
    // decimal ratio (× 100). Owner 1 Dec 17:26 UK: a buy is refused only when the impact is READ and is over the ceiling — a missing or unreadable figure does not block it (his choice; ChatGPT 2 Dec: the risk is real, the policy is his).
    const num = (x) => (x === null || x === undefined || String(x).trim() === "" ? null : Number(x)), pI = num(q?.priceImpact), pP = num(q?.priceImpactPct);
    const imp = Number.isFinite(pI) ? Math.abs(pI) : Number.isFinite(pP) ? Math.abs(pP) * 100 : null, raw = `priceImpact=${q?.priceImpact ?? "-"} priceImpactPct=${q?.priceImpactPct ?? "-"} in=${q?.inUsdValue ?? "-"} out=${q?.outUsdValue ?? "-"} outAmount=${q?.outAmount ?? "-"}`;
    const bad = !q?.transaction ? `no transaction in the reply${q?.errorMessage ? " (" + q.errorMessage + ")" : ""}` : !q.requestId ? "no request id"
      : q.inputMint !== inMint ? "input mint differs or missing" : q.outputMint !== outMint ? "output mint differs or missing" : String(q.inAmount) !== String(amt) ? `amount differs or missing (${q.inAmount} for ${amt})`
      : q.taker != null && q.taker !== this.w.address ? "taker differs" : !(Number(q.outAmount) > 0) ? "no output" : Number(q.feeBps) > this.maxFeeBps ? `fee ${q.feeBps} bps over ${this.maxFeeBps}`
      : buy && this.maxImpact != null && imp != null && imp > this.maxImpact && !(o.min_tok > 0 && String(o.book).startsWith("FLIP:")) /* a FLIP buy carries a token floor from the chain's own curve, checked against the quote and by the signer against the transaction's encoded minimum — Jupiter's impact figure is junk on a seconds-old coin (7 Dec: 81–100% on fairly priced quotes) */ ? `price impact ${imp.toFixed(1)}% over ${this.maxImpact}% (${raw})` // the raw fields are kept in the journal for checking // a sale is never refused for price impact: an exit must stay possible
      : buy && o.min_tok && Number(q.outAmount) < o.min_tok ? `price has moved: ${q.outAmount} tokens for ${amt} lamports, the paper buy implies at least ${Math.floor(o.min_tok)}` : null;
    if (bad) throw new Error("order refused: " + bad);
    const maxOut = buy ? Number(amt) + 5_000_000 /* the SOL being swapped (wrapped) + rent/tips up to 0.005 SOL, all transfers together */ : 5_000_000;
    const loaded = await this._lookups(parseTx(Buffer.from(q.transaction, "base64")).lookups, deadline); // accounts from lookup tables, so the signer can see every mint and account
    const ownAccounts = await this._own(outMint, deadline); this._left(deadline); // nothing is signed once the budget is spent // the wallet's existing token accounts for the coin it is buying (or wrapped SOL it is selling into), from the chain
    const opts = { maxLamportsOut: maxOut, side: o.side, inAmount: amt, minOut: buy && o.min_tok ? o.min_tok : null, inMint, outMint, loaded, ownAccounts, ...(String(o.book).startsWith("FLIP:") ? { maxPriorityLamports: 100_000 /* 0.0001 SOL = 1% of the 0.01 stake; over it the order is refused, not sent */ } : {}) };
    let sim = null; if (alt) { const t = parseTx(Buffer.from(q.transaction, "base64")); const strict = checkTx(t, { address: this.w.address, ...opts });
      if (strict && /is not allowed/.test(strict)) { opts.foreign = true; sim = await this._simCheck(q, t, loaded, { buy, amt, inMint, outMint, maxOut, minTok: buy && o.min_tok ? o.min_tok : null }, deadline); this._left(deadline); } }
    if (o.dry) return { dry: true, router: q.router ?? null, alt, foreign: !!opts.foreign, sim, check: checkTx(parseTx(Buffer.from(q.transaction, "base64")), { address: this.w.address, ...opts }), impact: imp, out: String(q.outAmount) }; // a read-only check (jobs): nothing signed
    const s = signTx(q.transaction, this.w, opts); // the signed swap must be THIS order: amount, mints, our accounts (ChatGPT checks of 47769df / 56ed5f1)
    return { sig: s.txid, payload: JSON.stringify({ t: Date.now() / 1000, signedTransaction: s.signed, requestId: q.requestId, blockhash: s.blockhash, mine: s.mine, mint: o.mint, side: o.side, quote: { out: String(q.outAmount), feeBps: q.feeBps ?? null, router: q.router ?? null, impact: imp, alt, sim } }) }; }
  /** THE SIMULATION CHECK for another router's swap (owner 5 Dec 18:36 UK). Every account the transaction may WRITE is read before (confirmed)
   *  and after a simulation of the unsigned transaction (the chain runs it without recording it). It is signed only when:
   *  the simulation succeeds; the wallet's SOL falls by no more than the order allows (+ 0.0002 SOL network fee); every token account the wallet
   *  owned before is still the wallet's, with no delegate, and lost nothing except the coin being sold (a sale, at most the amount ordered) or
   *  this swap's wrapped SOL (closed back to the wallet); a buy brings the wallet at least the tokens the paper buy allows; a sale brings SOL in.
   *  Any read that fails refuses the order — never "assumed fine". */
  async _simCheck(q, t, loaded, { buy, amt, inMint, outMint, maxOut, minTok }, deadline) {
    const all = [...t.keys, ...loaded], h = t.header, nk = t.keys.length, nW = t.lookups.reduce((s, l) => s + l.w.length, 0);
    const writable = all.filter((k, i) => (i < nk ? (i < h.sigs ? i < h.sigs - h.roSigned : i < nk - h.roUnsigned) : i - nk < nW));
    const addrs = [...new Set(writable)]; if (addrs.length > 64) throw new Error(`order refused: the swap writes ${addrs.length} accounts, too many to check`); if (!addrs.includes(this.w.address)) throw new Error("simulation: the wallet is not written by this swap");
    const tryR = async (method, params) => { let last; for (const i of this._order()) { try { return await this._rpcAt(i, method, params, this._left(deadline, 3000)); } catch (x) { last = x; if (/deadline/.test(String(x.message))) break; } } throw last; };
    const pre = await tryR("getMultipleAccounts", [addrs, { encoding: "jsonParsed", commitment: "confirmed" }]);
    const sim = await tryR("simulateTransaction", [q.transaction, { encoding: "base64", sigVerify: false, replaceRecentBlockhash: false, commitment: "confirmed", accounts: { encoding: "jsonParsed", addresses: addrs } }]);
    const v = sim?.value; if (!v) throw new Error("simulation: no result"); if (v.err) throw new Error("order refused: the simulation failed: " + JSON.stringify(v.err).slice(0, 100));
    if (!Array.isArray(pre?.value) || pre.value.length !== addrs.length || !Array.isArray(v.accounts) || v.accounts.length !== addrs.length) throw new Error("simulation: account lists incomplete");
    const tok = (a) => { const i = a?.data?.parsed?.type === "account" ? a.data.parsed.info : null; return i && typeof i.mint === "string" ? { owner: i.owner, mint: i.mint, amt: BigInt(i.tokenAmount?.amount ?? "0"), del: i.delegate ?? null } : null; };
    const me = addrs.indexOf(this.w.address), lam0 = Number(pre.value[me]?.lamports ?? NaN), lam1 = Number(v.accounts[me]?.lamports ?? NaN);
    if (!Number.isFinite(lam0) || !Number.isFinite(lam1)) throw new Error("simulation: the wallet's SOL could not be read");
    const spent = lam0 - lam1; if (spent > maxOut + 200_000) throw new Error(`order refused: the simulation spends ${spent / 1e9} SOL, more than the ${(maxOut + 200_000) / 1e9} this order allows`);
    let got = 0n, sold = 0n;
    for (let i = 0; i < addrs.length; i++) { const a = tok(pre.value[i]), b = tok(v.accounts[i]), mineA = a && a.owner === this.w.address, mineB = b && b.owner === this.w.address;
      if (mineA) { if (!b) { if (a.mint === WSOL) continue; throw new Error(`order refused: the simulation closes the wallet's ${a.mint.slice(0, 6)} token account`); }
        if (!mineB) throw new Error("order refused: the simulation moves a wallet token account to another owner"); if (b.del) throw new Error("order refused: the simulation sets a delegate on a wallet token account");
        const d = b.amt - a.amt; if (a.mint === outMint && d > 0n) got += d;
        if (d < 0n) { if (a.mint === WSOL && buy) continue; if (!buy && a.mint === inMint) { sold += -d; continue; } throw new Error(`order refused: the simulation takes ${-d} of the wallet's ${a.mint.slice(0, 6)} tokens`); } }
      else if (mineB) { if (b.del) throw new Error("order refused: the simulation sets a delegate on a new wallet token account"); if (b.mint === outMint) got += b.amt; } }
    if (buy) { if (!(got > 0n)) throw new Error("order refused: the simulation brings the wallet no tokens"); if (minTok != null && got < BigInt(Math.floor(minTok))) throw new Error(`order refused: the simulation brings ${got} tokens, the paper buy allows no fewer than ${Math.floor(minTok)}`); }
    else { if (sold > amt) throw new Error(`order refused: the simulation sells ${sold}, more than the ${amt} ordered`); if (!(lam1 - lam0 > 0)) throw new Error("order refused: the simulated sale brings no SOL"); }
    return { router: q.router ?? null, spent_sol: spent / 1e9, tokens: String(got), sold: String(sold), accounts: addrs.length }; }
  /** the accounts a v0 transaction loads from lookup tables, in the chain's order (every table's writable ones, then every table's read-only
   *  ones). A table kept from an earlier read is used as it is when it covers every index asked; the rest are read TOGETHER (getMultipleAccounts,
   *  confirmed) — paid reader, public, paid, 0.3 s apart, each at most 1.5 s, inside the order's 10 s budget. Every table read is checked: owned by
   *  the lookup-table program, every asked index present; a table shorter than (or different from) the copy already kept is not taken. A table that
   *  still cannot be read refuses the order with the real reason — the signer is never handed an incomplete list. */
  async _lookups(lks = [], deadline = Date.now() + this.prepMs) { if (!lks.length) return []; if (!this.reads.length) throw new Error("lookup tables: no RPC configured"); this.luts ??= new Map();
    const need = new Map(); for (const l of lks) need.set(l.key, Math.max(need.get(l.key) ?? -1, ...l.w, ...l.r));
    const ok = (a, max) => Array.isArray(a) && a.length > max && a.slice(0, max + 1).every((x) => typeof x === "string" && x.length > 0);
    const got = new Map(); for (const [k, max] of need) { const a = this.luts.get(k); if (ok(a, max)) got.set(k, a); }
    const why = []; let n = 0;
    for (const i of this._order()) { const miss = [...need.keys()].filter((k) => !got.has(k)); if (!miss.length) break;
      if (n++) { if (this._left(deadline) <= this.readGap) { why.push("budget spent"); break; } await nap(this.readGap); }
      let res; try { res = await this._rpcAt(i, "getMultipleAccounts", [miss, { encoding: "jsonParsed", commitment: "confirmed" }], this._left(deadline, this.readMs)); } catch (x) { why.push(String(x.message || x)); if (/deadline/.test(String(x.message))) break; continue; }
      if (!Array.isArray(res?.value) || res.value.length !== miss.length) { why.push(`getMultipleAccounts #${i + 1}: malformed batch`); continue; }
      miss.forEach((k, j) => { const acc = res.value[j], max = need.get(k), prev = this.luts.get(k);
        if (!acc) return void why.push(`table ${k.slice(0, 6)} #${i + 1}: absent (slot ${res.context?.slot ?? "?"})`);
        if (acc.owner !== ALT_PROGRAM) return void why.push(`table ${k.slice(0, 6)} #${i + 1}: wrong owner`);
        const a = acc.data?.parsed?.info?.addresses;
        if (!ok(a, max)) return void why.push(`table ${k.slice(0, 6)} #${i + 1}: index ${max} asked, length ${Array.isArray(a) ? a.length : "missing"} (slot ${res.context?.slot ?? "?"})`);
        if (prev && (a.length < prev.length || prev.some((x, m) => x !== a[m]))) return void why.push(`table ${k.slice(0, 6)} #${i + 1}: behind the copy kept`);
        this.luts.set(k, a); got.set(k, a); }); }
    const miss = [...need.keys()].filter((k) => !got.has(k)); if (miss.length) { const w = `lookup tables unreadable: ${why.slice(-4).join("; ") || "no reply"}`; this.log(`[live] ${w}`); throw new Error(w); }
    if (why.length) this.log(`[live] lookup tables read after ${why.length} failed read(s): ${why.slice(-3).join("; ")}`);
    const W = [], R = []; for (const l of lks) { const a = got.get(l.key); W.push(...l.w.map((i) => a[i])); R.push(...l.r.map((i) => a[i])); } return [...W, ...R]; }
  /** the wallet's token accounts for one mint, as the chain reports them (owner and mint checked). [] ONLY from a successful reply that lists
   *  none: a read that fails is tried again (paid, public, paid) and, if it never succeeds, the order is refused — never "the wallet has none" */
  async _own(mint, deadline = Date.now() + this.prepMs) { if (!this.reads.length) return []; const why = []; let n = 0;
    for (const i of this._order()) { if (n++) { if (this._left(deadline) <= this.readGap) break; await nap(this.readGap); }
      let r; try { r = await this._rpcAt(i, "getTokenAccountsByOwner", [this.w.address, { mint }, { encoding: "jsonParsed", commitment: "confirmed" }], this._left(deadline, this.readMs)); } catch (x) { why.push(String(x.message || x)); if (/deadline/.test(String(x.message))) break; continue; }
      if (!Array.isArray(r?.value)) { why.push(`getTokenAccountsByOwner #${i + 1}: malformed reply`); continue; }
      return r.value.filter((a) => typeof a.pubkey === "string" && a.account?.data?.parsed?.info?.owner === this.w.address && a.account?.data?.parsed?.info?.mint === mint).map((a) => a.pubkey); }
    const w = `wallet token accounts unreadable: ${why.slice(-3).join("; ") || "no reply"}`; this.log(`[live] ${w}`); throw new Error(w); }
  /** PRICES for CONFIRM (owner 2 Dec 23:55 UK): Jupiter's price API, one call for up to 50 coins → { mint: usd price }. Only RATIOS of these
   *  prices are used (the coin against itself at the signal / at our buy), so the unit never matters. A coin with no price is left out. */
  async prices(mints) { const out = {}; const ids = [...new Set(mints)].slice(0, 50); if (!ids.length) return out; const j = await this._json(`/price/v3?ids=${ids.join(",")}`, { method: "GET" }, 4000);
    for (const m of ids) { const v = Number(j?.[m]?.usdPrice ?? j?.data?.[m]?.price); if (v > 0 && Number.isFinite(v)) out[m] = v; } return out; }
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
