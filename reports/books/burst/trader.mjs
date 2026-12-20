// NEWS-BURST ORDER SENDER (build approval 12 Dec 2026 17:19 UK; revised the same evening after the GPT-6.3 Astra review; deployment needs the
// owner's separate go). Real orders ONLY while the flag file holds the word "on". One position at a time (the engine enforces it). The wallet
// key is read by jdlive.loadWallet and never logged or sent.
//  ORDER OF EVENTS for every order: PumpPortal builds it → venue checks (tx.mjs) → SIMULATED UNSIGNED, wallet SOL change checked → the bot
//        re-checks that it is still armed, not paused, the feed is alive and the entry is not too old → ONLY THEN signed → the signature and the
//        order's blockhash are SAVED TO DISK → sent. A signed transaction never leaves the server before every check has passed.
//  BUY : 0.05 SOL, one attempt (a late buy is worthless), abandoned unsent if building took longer than entryDeadlineMs. It is "filled" the moment
//        the feed shows it on-chain (the wait is woken at once), or when the RPC shows it. The exit clock runs from the FILL, not from when
//        the bot noticed it. If it is not seen, it is NOT dropped on a clock: the chain is asked whether the order's blockhash can still land,
//        and the coin balance is read, before the position is let go. An order that cannot be resolved pauses the bot with the position kept.
//  SELL: the ACTUAL raw coin balance — the checks refuse a sell whose written amount differs. Slippage 15 → 25 → 40%, then 40 → 60% on retries. Each attempt is saved
//        before it is sent, confirmed on-chain, and the balance re-read. An attempt not seen in 6 s is reconciled (every sell signature, then the
//        balance) BEFORE a replacement goes out; both cannot succeed. If the coin is still held after every attempt the bot PAUSES, keeps the
//        position AND the reason for selling on disk, and asks again every 20 s.
//  P&L for Momentum and Independent Growth comes from confirmed transaction receipts.
//        Ambiguous balances or missing receipts block new buys until reconciled. A
//        stop blocks new buys but cannot cap losses on positions already open.
//  RESTART: the day's tally, the last hour's buys and each coin's cooldown are rebuilt from the saved history (unreadable history pauses the
//        bot). A buy in flight is reconciled. A held coin is put back with its ORIGINAL fill time and any exit already decided is asked again.
import { receipts, receiptsFlat, failedBuyReceipt } from "./receipts.mjs";
import { readFileSync, writeFileSync, appendFileSync, existsSync, renameSync, unlinkSync } from "node:fs"; import { XB_CFG, XB_ON } from "./xbook.mjs"; import { expired as txExpired } from "./receipts.mjs"; import { signTx, b58 } from "./jdlive.mjs"; import { checkOrder, blockhashOf } from "./tx.mjs"; import { own, fromRpc } from "./decode.mjs";
export const DUST = 0.001; /* coins left after a sale below this count as none (13 Dec 2026: the router can leave a raw unit or two behind) */
export const maxDebit = (c, slip) => c.stake * (1 + slip / 100) + c.costExtra; /* 19 Dec (ChatGPT): ONE formula for the trader and the health check */
export const TCFG = { stake: 0.05, dustSellLamports: 30_000_000 /* 17 Dec 10:40 (52QJ stuck 08:52→, worth 0.0109 SOL, PumpPortal minimum 0.17x quote; every buy paused ~2 h): tiny-sale exception up to 0.03 SOL */, buySlip: 25, buyRetrySlips: [50, 75], retryExtraMs: 1500, costExtra: 0.004, /* 16 Dec 09:22 OWNER: "buy the coin under all conditions… I'd rather lose on one coin than lose on a big runner" → after a slippage or cost refusal the buy is retried at once at 50%, then 75% (each simulated first, free if refused), whatever the price has done; retries get 1.5 s extra; the cost limit follows the slippage used (max 0.0915 SOL at 75%) */ /* cost limit = stake × (1 + slippage) — the most the signed PumpSwap order may swap (tx.mjs) — plus 0.004 SOL for PumpPortal 0.5% + priority + base fee + token-account rent (ChatGPT 09:17: total possible debit 0.0653 at a flat 0.065) → 0.0665 for 0.05 at 25%, scales for hand buys. */ /* 16 Dec 08:42 owner + 09:00 ChatGPT review: cost limit = 1.3× the stake (0.065 for 0.05; scales for hand buys) — with slippage kept at 25% the signed maximum swap spend (1.25×) + fees stays inside it; ONE immediate fresh-quote retry at the same 25% after a genuine slippage refusal (PumpSwap 6004 / bonding-curve 6002, read from the failing program), inside the same 1.5 s entry deadline — NO widening to 40/60% */ sellSlips: [15, 25, 40], retrySlips: [40, 60], prio: 0.0005, maxPrio: 1_500_000, minSol: 0.2, entryDeadlineMs: 1500, slotMs: 200, buyWaitMs: 20000, buyMaxMs: 180000, sellWaitMs: 6000, pollMs: 400, sellLooseCap: 10_000_000, pool: "auto", dec: 6, paper: false, paperFeeSol: 0.0016, posFile: "position.json", primary: true, multi: false, failFeeSol: 0.000505 };
const SALE_PAUSE = "a sale did not go through — coin still held";
const WAIT_PAUSE = "a sale was sent — coin still held until its confirmed result arrives"; /* 19 Dec (ChatGPT review 6): its own pause, cleared when the trade settles */
/* 14 Dec 23:40 — root cause of every failed sale today (22 of 22): pump.fun error 6005 = "bonding curve complete". The coin graduated to PumpSwap
   while we held it, but PumpPortal's pool "auto" kept building curve sells for ~4–7 minutes. On that error the sale now switches to PumpSwap at once. */
export const CURVE_DONE = /"Custom":6005\}/;
export const CHECK_PAUSE = "a sale was refused by our own price check — retrying every few seconds; coin still held";
export const MIG_PAUSE = "a sale is waiting for PumpSwap (pump.fun curve finished) — coin still held";
export { PUMP_PROGRAM } from "./pda.mjs"; import { PUMP_PROGRAM as PUMP_ID, canonicalPool, bondingCurve } from "./pda.mjs";
export const PUMPPORTAL_ROUTER = "FAdo9NCw1ssek6Z6yeWzWjhLVsr8uiCwcWNUnKgzTnHe";
/* 15 Dec (ChatGPT 4th review): a PRICE failure is only a slippage error from the program that failed — PumpSwap 6004 (0x1774, ExceededSlippage) or pump.fun 6003 (0x1773, TooLittleSolReceived) — read from the structured error plus the runtime failure line. Error numbers mean different things in each program, and HTTP text never counts. */
export function buySlipError(err, logs) { /* 16 Dec (ChatGPT review): error numbers belong to each program — a BUY slippage refusal is PumpSwap 6004 (ExceededSlippage, 0x1774) or the bonding curve's 6002 (TooMuchSolRequired, 0x1772); bonding-curve 6004 means something else. Read from the failing program's log line; without logs, never retry. */
  const code = err?.InstructionError?.[1]?.Custom; if (code !== 6002 && code !== 6004) return false; const L = (logs || []).map((l) => String(l).trim());
  return (code === 6004 && L.includes("Program pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA failed: custom program error: 0x1774")) || (code === 6002 && L.includes(`Program ${PUMP_ID} failed: custom program error: 0x1772`)); }
export function priceError(err, logs) { const code = err?.InstructionError?.[1]?.Custom; if (code !== 6003 && code !== 6004) return false;
  const L = (logs || []).map((l) => String(l).trim()); if (!L.length) return code === 6004 && Array.isArray(err?.InstructionError) && err.InstructionError[0] <= 1; /* on-chain result without logs: PumpSwap's instruction index (0–1 in PumpPortal's PumpSwap orders) */
  return L.includes("Program pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA failed: custom program error: 0x1774") || L.includes(`Program ${PUMP_ID} failed: custom program error: 0x1773`); }
/* 15 Dec 01:00 Release 1 (ChatGPT 2nd review): switch to PumpSwap ONLY on pump.fun's own runtime failure line — never on the error number alone, never on
   feed evidence alone. Requires: structured InstructionError Custom 6005, an EXACT log line "Program <pump.fun> failed: custom program error: 0x1775",
   and no failure line from any program other than pump.fun and PumpPortal's router (which passes pump.fun's error up). */
export function curveDoneProof(err, logs) {
  let e = err; if (typeof e === "string") { const m = e.match(/\{"InstructionError".*\}/); try { e = m ? JSON.parse(m[0]) : null; } catch { e = null; } }
  if (e?.InstructionError?.[1]?.Custom !== 6005) return null;
  const L = (logs || []).map((l) => String(l).trim()), fails = L.map((l) => l.match(/^Program ([1-9A-HJ-NP-Za-km-z]{32,44}) failed: (.+)$/)).filter(Boolean);
  if (!fails.some((m) => m[1] === PUMP_ID && m[2] === "custom program error: 0x1775")) return null;
  if (fails.some((m) => m[1] !== PUMP_ID && m[1] !== PUMPPORTAL_ROUTER)) return null;
  return "pump.fun log: bonding curve complete (0x1775)";
}
const simNote = (e) => e?.sim ? { simErr: e.sim.err, simLogs: (e.sim.logs || []).filter((l) => /failed|error|0x[0-9a-f]+/i.test(l)).slice(-6), askedPool: e.sim.pool, gotVenue: e.sim.venue, simSlot: e.sim.slot } : {};
export class Trader {
  constructor({ wallet, rpc, engine, dir, flag, fetchImpl = globalThis.fetch, now = () => Date.now(), wait = (ms) => new Promise((r) => setTimeout(r, ms)), later = (f, ms) => setTimeout(f, ms), log = () => {}, cfg = {} }) { Object.assign(this, { w: wallet, rpc, engine, dir, flag, fetch: fetchImpl, now, wait, later, log, cfg: { ...TCFG, ...cfg } }); this.address = wallet.address; this.p = null; this.bal = null; this.balSlot = 0; this.paused = this.fatal = null; this.seen = new Map(); this.wake = new Map(); this.head = null; this.info = null;
    engine.onBuy = (pos) => this.onBuy(pos).catch((e) => { this.log("[burst] buy path error: " + String(e.message).slice(0, 160)); if (!this.p && engine.pos && engine.pos.entry == null) engine.buyFailed("internal error"); }); engine.onSell = (pos, why) => this.onSell(pos, why).catch((e) => { this.log("[burst] sell path error: " + String(e.message).slice(0, 160)); this.sellGaveUp("internal error in the sell path"); }); engine.onPart = (pos) => this.onPart(pos).catch((e) => { this.log("[burst] partial sale error: " + String(e.message).slice(0, 160)); }); engine.cfg.self = this.address; }
  armed() { try { return existsSync(this.flag) && readFileSync(this.flag, "utf8").trim() === "on"; } catch { return false; } }
  /* 20 Dec (owner go 18:55): an open PAPER position is saved (on its fill and as its high moves) and restored after a restart. Never touches the real position file. */
  get paperFile() { return this.dir + "/paper-" + (this.cfg.posFile || "position.json"); }
  paperSave(pos) { try { if (!pos?.paper || pos.entry == null) return; writeFileSync(this.paperFile + ".tmp", JSON.stringify({ paper: true, mint: pos.mint, sig: pos.sig, entry: pos.entry, fillT: pos.fillT, opened: pos.opened, high: pos.high ?? pos.entry, trailHigh: pos.trailHigh ?? null, xb: pos.xb ?? null, aDone: !!pos.aDone, landMs: pos.paperFillLagMs ?? null, savedT: this.now() })); renameSync(this.paperFile + ".tmp", this.paperFile); } catch {} }
  paperClear() { try { unlinkSync(this.paperFile); } catch {} }
  paperRestore() { const E = this.engine; let p = null; try { p = JSON.parse(readFileSync(this.paperFile, "utf8")); } catch { return false; } if (!p?.paper || !p.mint || !(p.entry > 0) || this.p || E.pos || this.armed() || !this.cfg.paper || this.now() - (p.savedT || 0) > 15 * 60e3 || E.sh.claims.has(p.mint)) { this.paperClear(); return false; }
    E.restore({ mint: p.mint, sig: p.sig, entry: p.entry, fillT: p.fillT, opened: p.opened, high: p.high, hold: p.hold, stopMode: p.stopMode ?? null, trailHigh: p.trailHigh ?? undefined, xb: p.xb }); if (!E.pos || E.pos.mint !== p.mint) return false; Object.assign(E.pos, { paper: true, aDone: !!p.aDone, paperFillLagMs: p.landMs ?? null, savedHigh: p.high }); E.onPaperSave = (q) => this.paperSave(q); this.log(`[burst] PAPER position restored after restart: ${p.mint.slice(0, 6)}`); return true; }
  persist() { try { const f = this.dir + "/" + this.cfg.posFile; writeFileSync(f + ".tmp", JSON.stringify(this.p, (k, v) => (k === "partBusy" || k === "_watch" ? undefined : v))); renameSync(f + ".tmp", f); return true; } catch (e) { this.log("[burst] could not save the position file: " + e.message); this.paused ||= "position file write failed — no new buys"; return false; } }
  rec(file, o) {
    if (file === "orders.jsonl" && this.p?.signal) {
      const { book, releaseId, ruleId } = this.p.signal;
      o = { book, releaseId, ruleId, ...o };
    }
    try { appendFileSync(this.dir + "/" + file, JSON.stringify(o) + "\n"); return true; } catch (e) { this.log("[burst] could not write " + file + ": " + e.message); this.fatal = this.paused = "the trade history could not be written — no new buys"; return false; } }
  /** wallet SOL; a read from an older block than one already seen is ignored. null = not read */
  async refreshBal(minSlot) { const b = await this.rpc("getBalance", [this.address, { commitment: "processed", ...(minSlot ? { minContextSlot: minSlot } : {}) }]); if (b?.value == null) return null; const slot = b.context?.slot ?? 0; if (slot && slot < this.balSlot) return this.bal; this.balSlot = slot || this.balSlot; this.bal = b.value / 1e9; return this.bal; }
  /** our coin balance { ui, raw }; null = could not be read (never treated as zero) */
  async tokens(mint, minSlot, commitment = "processed") { const r = await this.rpc("getTokenAccountsByOwner", [this.address, { mint }, { encoding: "jsonParsed", commitment, ...(minSlot ? { minContextSlot: minSlot } : {}) }]); if (!r || !Array.isArray(r.value)) return null; let ui = 0, raw = 0n; for (const a of r.value) { const ta = a.account?.data?.parsed?.info?.tokenAmount; ui += Number(ta?.uiAmount || 0); try { raw += BigInt(ta?.amount ?? Math.round(Number(ta?.uiAmount || 0) * 10 ** this.cfg.dec)); } catch {} } return { ui, raw: raw.toString() }; }
  /** a coin balance of ZERO is believed only with a sale to explain it: at least one sell was sent, and a CONFIRMED read no older than our buy
   *  also shows zero (GPT-6.3 Astra review 13 Dec 2026: a lagging "processed" read could make the bot think it had sold without selling) */
  /* pump.fun-made? true / false / null (unknown). Saved on the position so every later sale of it follows the same rule. */
  async pumpOrigin(mint, entry) { const p = this.p && this.p.mint === mint ? this.p : null; if (p && typeof p.pumpOrigin === "boolean") return p.pumpOrigin; this.originCache ??= new Map(); if (this.originCache.has(mint)) return this.originCache.get(mint);
    let res = null; try { const bc = bondingCurve(mint), r = await Promise.race([Promise.resolve(this.rpc("getAccountInfo", [bc, { encoding: "base64", dataSlice: { offset: 0, length: 0 } }])), new Promise((z) => setTimeout(() => z(undefined), 2000))]); if (r !== undefined) res = r?.value?.owner === PUMP_ID ? true : r && r.value === null ? false : null; } catch {}
    if (res !== null) { this.originCache.set(mint, res); if (p) { p.pumpOrigin = res; this.persist(); } } return res; }
  async flatProof(p) { if (!p.sellSigs?.length && !p.partSigs?.length) return false; const t = await this.tokens(p.mint, Math.max(p.buySlot || 0, p.partSlot || 0) || undefined, "confirmed"); if (t != null && !this.stillOurs(p, t)) { this.keepSurplus(p, t.raw); return true; } return t != null && t.ui <= this.dust(p); }
  /** 19 Dec (ChatGPT): purchased coins of THIS buy still held = rawBought − 25% sold − full-sale coins sold (each confirmed signature counted once); null when unknown */
  mine(p) { if (!p?.rawBought) return null; const m = BigInt(p.rawBought) - BigInt(p.partRawSold || 0) - BigInt(p.soldRaw || 0); return m > 0n ? m : 0n; }
  /** does the wallet still hold coins of OURS? held = { ui, raw }. Extra coins that arrive at any time are never treated as ours */
  stillOurs(p, held) { const m = this.mine(p); if (m != null) { if (m <= BigInt(Math.round(DUST * 10 ** this.cfg.dec))) return false; return held == null ? true : BigInt(held.raw ?? Math.round(held.ui * 10 ** this.cfg.dec)) > BigInt(Math.round(DUST * 10 ** this.cfg.dec)); } return held != null && held.ui > this.dust(p); }
  /** count a CONFIRMED full-sale receipt once: coins sold = −rawDelta of our account in that transaction */
  countSale(p, sig, r) { (p.countedSigs ??= []); if (p.countedSigs.includes(sig)) return; p.countedSigs.push(sig); const d = r?.rawDelta != null ? -BigInt(r.rawDelta) : null; if (d != null && d > 0n) p.soldRaw = (BigInt(p.soldRaw || 0) + d).toString(); }
  /** anything left after our coins are all sold is surplus: keep it, quarantine it */
  keepSurplus(p, rawLeft) { if (rawLeft == null) return; const r = BigInt(rawLeft); if (r > BigInt(Math.round(DUST * 10 ** this.cfg.dec)) && (!p.keepRaw || BigInt(p.keepRaw) < r)) { p.keepRaw = r.toString(); this.persist(); this.quarantine(p.mint, "coins left after all of this buy's coins were sold (" + p.keepRaw + " raw) — not ours, not sold, not bought again"); } }
  /** 19 Dec (ChatGPT): Book C 25% sale — only CONFIRMED/FINALIZED evidence counts; a processed result is provisional. Returns
   *  { ok, lamports, rawSold, slot, tokensAfter, rawAfter } | { err } (confirmed failure) | null (not proven yet) */
  async confirmFinal(sig, mint, deadline, expectRaw = null) { for (;;) { const st = await this.rpc("getSignatureStatuses", [[sig], { searchTransactionHistory: true }]), s0 = st?.value?.[0], cs = s0?.confirmationStatus;
      if (s0 && (cs === "confirmed" || cs === "finalized")) { if (s0.err) return { err: JSON.stringify(s0.err).slice(0, 80), slot: s0.slot };
        const tx = await this.rpc("getTransaction", [sig, { encoding: "jsonParsed", commitment: "confirmed", maxSupportedTransactionVersion: 1 }]); const o = tx ? own(fromRpc({ ...tx, sig }), this.address, mint) : null;
        /* 19 Dec (ChatGPT review 5): missing or inconsistent coin-balance evidence is NEVER a result — it stays unresolved */
        const okEv = o && o.balOk !== false && o.hasPre !== false && o.rawDelta != null && (expectRaw == null || (o.hasPost !== false && -BigInt(o.rawDelta) === BigInt(expectRaw)));
        if (okEv && BigInt(o.rawDelta) < 0n) return { ok: true, lamports: o.lamports, rawSold: (-BigInt(o.rawDelta)).toString(), rawDelta: o.rawDelta, slot: o.slot ?? s0.slot, tokensAfter: o.tokensAfter, rawAfter: o.rawAfter ?? null };
        if (okEv && BigInt(o.rawDelta) >= 0n && o.hasPost !== false) return { err: "confirmed but no coins left the wallet", slot: s0.slot }; }
      if (this.now() >= deadline) return null; await this.wait(this.cfg.pollMs || 400); } }
  /** keep checking earlier sales every 2 s (no replacement meanwhile) until they are settled or our coins are all sold; "pending" after maxMs */
  async waitSales(p, maxMs = 120e3) { const end = this.now() + maxMs; for (;;) { const st = await this.resolveSales(p); if (st === "clear" || this.mine(p) === 0n || this.p !== p) return st; if (!this.paused) { this.paused = WAIT_PAUSE; this.pauseKind = "sale"; } /* no new buys while a sale is unsettled */ if (this.now() >= end) return "pending"; await this.wait(2000); } }
  /** 19 Dec (ChatGPT review 5): settle EVERY earlier full-sale signature before any replacement sale — confirmed success (counted once),
   *  confirmed failure, or strong expiry proof. Returns "clear" when none is unresolved, else "pending" (no new sale may be sent). */
  async resolveSales(p) { (p.saleDone ??= []); let pending = 0;
    for (const sig of p.sellSigs || []) { if (p.saleDone.includes(sig) || (p.countedSigs || []).includes(sig)) continue;
      const r = await this.confirmFinal(sig, p.mint, this.now());
      if (r && !r.err) { this.countSale(p, sig, r); p.saleDone.push(sig); this.persist(); continue; }
      if (r?.err) { p.saleDone.push(sig); this.persist(); continue; }
      try { await txExpired((m, a) => this.rpc(m, a), sig, p.sellHashes?.[sig], p.sellSlots?.[sig]); p.saleDone.push(sig); this.persist(); } catch { pending++; } }
    return pending ? "pending" : "clear"; }
  /** coins left that still count as "all of ours sold": dust + any surplus that was never ours (18 Dec) */
  dust(p) { return DUST + (p?.keepRaw ? Number(p.keepRaw) / 10 ** this.cfg.dec : 0); }
  /** add a mint to quarantine.json (no new buys of it); never removes entries */
  quarantine(mint, why) { try { const f = this.dir + "/quarantine.json"; let Q = { mints: [] }; try { Q = JSON.parse(readFileSync(f, "utf8")); } catch (e) { if (e.code !== "ENOENT") { this.paused ||= "quarantine list unreadable — no new buys"; return; } } if (!Q || typeof Q !== "object") Q = { mints: [] }; if (!Array.isArray(Q.mints)) Q.mints = []; if (!Q.mints.includes(mint)) Q.mints.push(mint); if (!Q.reasons || typeof Q.reasons !== "object" || Array.isArray(Q.reasons)) Q.reasons = {}; Q.reasons[mint] = why; /* 19 Dec (ChatGPT): per-mint reasons in their own object; the wallet tool's string "why" is left as it is */ try { writeFileSync(f + ".tmp", JSON.stringify(Q)); renameSync(f + ".tmp", f); } catch { this.paused ||= "quarantine list could not be saved — no new buys"; } this.rec("orders.jsonl", { t: this.now(), mint, action: "quarantine", result: why }); } catch (e) { this.paused ||= "quarantine update failed — no new buys"; this.log?.("[burst] quarantine update failed: " + e.message); } } /* never throws into a sale */
  async tokenBalance(mint) { const t = await this.tokens(mint); return t == null ? null : t.ui; }
  /** every transaction the feed shows that OUR wallet paid for (deduplicated by signature); wakes anything waiting on it at once */
  observe(n) { if (!n || n.signers[0] !== this.address || this.seen.has(n.sig)) return; n.at = this.now(); this.seen.set(n.sig, n); if (this.seen.size > 60) this.seen.delete(this.seen.keys().next().value); if (n.slot >= this.balSlot) { this.balSlot = n.slot; this.bal = n.post[0] / 1e9; } const w = this.wake.get(n.sig); if (w) { this.wake.delete(n.sig); w(); } }
  // A buy must have an actual wallet snapshot. refreshBal can legitimately serve a
  // cached value for the dashboard, so it cannot prove funds are available here.
  // 13 Dec 21:22 fix: the slot we ask for comes from the gRPC feed, which runs a slot or two ahead of the RPC node, so the
  // node often answered "minimum context slot not reached" and 28 coins were refused with funds in the wallet. Ask up to
  // 3 times, 150 ms apart, before refusing. The required slot itself is unchanged, so funds are never read from an older slot.
  async buyBalance(minSlot) {
    let slot, lamports;
    for (let k = 0; k < 3; k++) {
      if (k) await new Promise(r => setTimeout(r, 150));
      let result = null;
      try { result = await this.rpc("getBalance", [this.address, { commitment: "processed", minContextSlot: minSlot }]); } catch { result = null; }
      slot = result?.context?.slot; lamports = result?.value;
      if (Number.isSafeInteger(slot) && slot >= Math.max(minSlot, this.balSlot) && Number.isSafeInteger(lamports) && lamports >= 0) break;
    }
    if (!Number.isSafeInteger(slot) || slot < Math.max(minSlot, this.balSlot) ||
        !Number.isSafeInteger(lamports) || lamports < 0) throw new Error("refused: missing or stale wallet balance");
    this.balSlot = slot;
    this.bal = lamports / 1e9;
    return { slot, lamports };
  }

  /** build → check → simulate UNSIGNED → gate → sign. Nothing is sent here. */
  async build(action, mint, amount, slip, { expectRaw = null, gate = null, entry = null, pool = null } = {}) {
    const buy = action === "buy", c = buy && Number.isFinite(amount) && amount !== this.cfg.stake ? { ...this.cfg, stake: amount } : this.cfg, t0 = this.now(); const originP = this.pumpOrigin(mint, entry); /* 15 Dec (ChatGPT 5th review): looked up while PumpPortal builds, not after — no extra time on the entry */ /* 14 Dec 02:37 owner: hand buys of 0.1 / 0.5 / 1 SOL — the checks use the amount actually bought */
    // Start the read alongside the builder. Include previous fills seen by other slots.
    const minSlot = Math.max(this.balSlot, entry?.signal?.slot ?? 0, ...(this.pool?.traders || []).map(t => t.balSlot));
    const [r, before] = await Promise.all([
      this.fetch("https://pumpportal.fun/api/trade-local", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ publicKey: this.address, action, mint, amount, denominatedInSol: action === "buy" ? "true" : "false", slippage: slip, priorityFee: c.prio, pool: pool || c.pool }), signal: AbortSignal.timeout(4000) }),
      buy ? this.buyBalance(minSlot) : null
    ]);
    if (r.status !== 200) throw new Error("PumpPortal " + r.status + " " + String(await r.text()).slice(0, 80)); const buf = Buffer.from(await r.arrayBuffer()), { t, venue, bad } = checkOrder(buf, { address: this.address, mint, action, stake: c.stake, slip, looseCap: action === "sell" ? c.sellLooseCap : 2_000_000, maxPrio: c.maxPrio, expectRaw }); if (bad) throw new Error("refused: " + bad);
    if (pool === "pump-amm" && venue !== "amm") throw new Error(`refused: asked PumpPortal for a PumpSwap order but got a ${venue || "unknown"} order`);
    if (venue === "amm" && (pool === "pump-amm" || (await originP) !== false)) { const a = t.ix.find((x) => x.program === "pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA"), used = a ? t.keys[a.acc[0]] : null, want = canonicalPool(mint); if (used !== want) throw new Error(`refused: PumpSwap order uses pool ${String(used).slice(0, 8)}…, not the coin's official pool ${want.slice(0, 8)}…`); } /* 15 Dec (ChatGPT 3rd + 4th reviews): EVERY PumpSwap order for a pump.fun coin (buy or sell, asked for or 'auto') must use its official pool. A coin counts as pump.fun-made when its pump.fun bonding-curve account exists on-chain (checked once, saved with the position) — not by the mint's ending. Unknown origin counts as pump.fun (strict). */
    const sellRef = buy ? null : await Promise.race([Promise.resolve(this.rpc("getBalance", [this.address, { commitment: "processed" }])).then((x) => (Number.isSafeInteger(x?.value) ? { lamports: x.value, slot: x?.context?.slot } : null)).catch(() => null), new Promise((r) => setTimeout(() => r(null), 2000))]); /* one quick read (max 2 s): an emergency sale must not wait ~18 s on a slow RPC */ /* 15 Dec (ChatGPT): sale cost compared with a fresh balance, not a cached one */
    const floor = Math.ceil(c.minSol * 1e9);
    if (buy) {
      // Allow for slippage, fees and account creation without spending the reserve.
      const reserve = Math.ceil((c.stake * (1 + slip / 100) + 0.006) * 1e9);
      if (before.lamports < floor + reserve) throw new Error("refused: insufficient wallet reserve");
      if (entry) entry.balBefore = before.lamports / 1e9;
    }
    const builtMs = this.now() - t0;
    const sim = await this.rpc("simulateTransaction", [buf.toString("base64"), {
      encoding: "base64", sigVerify: false, commitment: "processed",
      ...(buy ? { minContextSlot: before.slot } : Number.isSafeInteger(sellRef?.slot) ? { minContextSlot: sellRef.slot } : {}),
      accounts: { encoding: "base64", addresses: [this.address] }
    }]);
    const v = sim?.value, after = v?.accounts?.[0]?.lamports;
    if (!v || v.err || !Number.isSafeInteger(after) || this.bal == null) { const e = new Error("refused: simulation " + (v?.err ? "error " + JSON.stringify(v.err).slice(0, 70) : "gave no answer")); e.sim = { err: v?.err ?? null, logs: Array.isArray(v?.logs) ? v.logs.slice(-40) : [], pool: pool || c.pool, venue, slot: sim?.context?.slot ?? null }; throw e; }
    if (buy) {
      // A concurrent sale can make a costly buy look cheap. Require an unchanged
      // wallet around the simulation, even when the feed missed the intervening sale.
      const slot = sim.context?.slot;
      if ((entry?.signal?.book || slot != null) && (!Number.isSafeInteger(slot) || slot < before.slot)) throw new Error("refused: missing or stale simulation slot");
      const check = await this.buyBalance(slot ?? before.slot);
      if (check.lamports !== before.lamports || (v.preBalances && v.preBalances[0] !== before.lamports))
        throw new Error("refused: wallet changed during simulation");
      const cost = before.lamports - after;
      if (cost <= 0 || cost > Math.round((amount * (1 + slip / 100) + (c.costExtra ?? TCFG.costExtra)) * 1e9)) throw new Error(`refused: simulation shows the wallet paying ${(cost / 1e9).toFixed(4)} SOL`);
      if (after < floor) throw new Error("refused: simulated wallet below reserve");
    } else { const ref = Number.isSafeInteger(sellRef?.lamports) ? sellRef.lamports : this.bal * 1e9; if (ref - after > 2_000_000) throw new Error("refused: simulation shows the sale costing SOL");
      if (venue === "amm") { /* 15 Dec (ChatGPT 4th review): the signed minimum must protect the sale. Expected proceeds come from (a) THIS simulation's own wallet pre/post balance when the RPC gives it (immune to other coins' sales landing meanwhile), else (b) an independent estimate: coins held × the live feed's last price for this coin. Checked at every size above dust. */
        const a = t.ix.find((x) => x.program === "pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA"), minOut = a ? Number(a.data.readBigUInt64LE(16)) : 0, pre = Array.isArray(v.preBalances) && Number.isSafeInteger(v.preBalances[0]) ? v.preBalances[0] : null;
        /* 15 Dec 02:45 (ChatGPT 5th review): NO feed-price estimate any more — the engine stops updating the price once a sale starts, so a crashing coin was judged
           against its pre-crash price and became unsellable. Without pre-balances, use THIS simulation against the balance read just before it (the price you can
           actually sell at now) with a loose 0.2 margin: another sale landing mid-check only makes the expected figure bigger, and a 1-lamport minimum is still refused. */
        const ref2 = Number.isSafeInteger(sellRef?.lamports) ? sellRef.lamports : null, exp = pre != null ? Math.max(0, after - pre) : ref2 != null ? Math.max(0, after - ref2) : null, floorOut = exp == null ? null : Math.floor(exp * (pre != null ? (1 - slip / 100) * 0.5 : 0.2)); /* 15 Dec 05:12 HOTFIX: real PumpPortal PumpSwap minima are about 0.72–0.85 × (quote × (1 − slippage)) (Arm4NZeG 05:08: 0.0512 vs 0.0707 at 15%) — 0.95 refused real sales. 0.5 still refuses absurd minima (1 lamport). */
        /* 15 Dec 02:50 (ChatGPT 6th review): without pre-balances, another coin's sale landing between our balance read and the simulation inflates the expected
           figure. If the check fails there (or no balance could be read at all), re-read the balance AT the simulation's slot: if the wallet moved, the comparison
           is discarded and the order is rebuilt at once at the SAME slippage (marked walletMoved — never a price failure, no back-off). */
        const floorUse = floorOut; /* 15 Dec 12:48 owner + ChatGPT: NO time-based weakening — the check is the same at every attempt */ this.poolValue(mint, expectRaw, slip, minOut, exp).catch(() => {}); /* record only, never blocks */
        try { this.rec("sellcal.jsonl", { t: this.now(), mint, slip, minOut, exp, src: pre != null ? "pre" : ref2 != null ? "ref" : "none", ratio: exp ? +(minOut / exp).toFixed(4) : null, floor: floorUse }); } catch {} /* real PumpPortal minimum vs simulated proceeds, every PumpSwap sale — to tune the check from real data */
        const small = exp != null && exp < (this.cfg.dustSellLamports ?? 10_000_000), floorFin = small && floorUse != null ? Math.floor(exp * 0.05) : floorUse; /* 16 Dec 18:20 (HsqCUd stuck 17:35→, PumpPortal minimum ~0.1× quote after migration): a sale worth under 0.01 SOL needs a minimum of only 5% of the quote — still never 1 lamport; a stuck sale pauses every buy */
        const fails = floorFin != null && exp >= 1_000_000 && minOut < floorFin;
        if (pre == null && (fails || exp == null)) { const chk = await Promise.race([Promise.resolve(this.rpc("getBalance", [this.address, { commitment: "processed", ...(Number.isSafeInteger(sim?.context?.slot) ? { minContextSlot: sim.context.slot } : {}) }])).then((x) => (Number.isSafeInteger(x?.value) && Number.isSafeInteger(sim?.context?.slot) && Number.isSafeInteger(x?.context?.slot) && x.context.slot >= sim.context.slot ? x.value : null)).catch(() => null), new Promise((r) => setTimeout(() => r(null), 2000))]); /* a reading older than the simulation counts as unreadable */
          if (chk == null || ref2 == null || chk !== ref2) { const e2 = new Error(`not sent: the wallet balance moved during the price check (${chk == null ? "balance unreadable" : "another transaction landed"}) — rebuilding at the same slippage`); e2.walletMoved = true; throw e2; } }
        if (fails) { const ePc = new Error(`refused: the sale's guaranteed minimum is ${(minOut / 1e9).toFixed(5)} SOL but it should return about ${(exp / 1e9).toFixed(5)} SOL (${pre != null ? "this simulation" : "balance check"}); at ${slip}% slippage the minimum must be at least ${(floorFin / 1e9).toFixed(5)}`); ePc.priceCheck = true; throw ePc; } } }
    const g = gate ? gate() : null; if (g) throw new Error("abandoned: " + g); const raw = signTx(buf, t, this.w); let encoded = null; try { const ai = venue === "amm" ? t.ix.find((x) => x.data?.length >= 16 && (x.data.subarray(0, 8).toString("hex") === "33e685a4017f83ad" || x.data.subarray(0, 8).toString("hex") === "66063d1201daebea")) : null; if (ai) encoded = ai.data.readBigUInt64LE(8).toString(); } catch {} /* 19 Dec (ChatGPT review 6): the EXACT coin amount in the validated PumpSwap instruction (checkAmm allows tiny downward rounding) */ return { raw, simSlot: sim.context?.slot, sig: b58(raw.subarray(1, 65)), blockhash: b58(blockhashOf(t)), venue, builtMs, simMs: this.now() - t0 - builtMs, encodedRaw: encoded }; }
  /** Re-broadcast only the same signature. Entry restrictions never gate an exit. */
  send(raw, sig, retryGate = null) {
    const b = raw.toString("base64"), go = () => {
      try { Promise.resolve(this.rpc("sendTransaction", [b, { encoding: "base64", skipPreflight: true, maxRetries: 0 }])).catch(() => {}); } catch {}
    };
    go();
    for (const ms of [300, 700, 1200]) this.later(() => {
      if (!this.p || this.seen.has(sig)) return;
      if (this.p.buySig === sig && this.p.state === "buying" && !retryGate?.()) go();
      else if (this.p.sellSigs?.includes(sig) || this.p.partSigs?.includes(sig)) go();
    }, ms);
  }
  /** can a transaction with this blockhash still land? true / false / null (could not ask) */
  async canLand(blockhash) { if (!blockhash) return null; const r = await this.rpc("isBlockhashValid", [blockhash, { commitment: "processed" }]); return typeof r?.value === "boolean" ? r.value : null; }
  /** what happened to a signature: our result (from the feed, woken at once, or the RPC), { err }, or null if still unknown at the deadline */
  async confirm(sig, mint, deadline) { for (;;) { let n = this.seen.get(sig); if (n) return { ...own(n, this.address, mint), at: n.at }; const woke = new Promise((r) => this.wake.set(sig, () => r("seen"))), st = await Promise.race([this.rpc("getSignatureStatuses", [[sig], { searchTransactionHistory: true }]), woke]); n = this.seen.get(sig); if (n) return { ...own(n, this.address, mint), at: n.at }; const s0 = st === "seen" ? null : st?.value?.[0];
      if (s0?.err) return { err: JSON.stringify(s0.err).slice(0, 80), errObj: s0.err, slot: s0.slot }; if (s0) { const tx = await Promise.race([this.rpc("getTransaction", [sig, { encoding: "jsonParsed", commitment: "confirmed", maxSupportedTransactionVersion: 1 }]), woke]); n = this.seen.get(sig); if (n) return { ...own(n, this.address, mint), at: n.at }; if (tx && tx !== "seen") { const o = own(fromRpc({ ...tx, sig }), this.address, mint); if (o) { if (o.slot >= this.balSlot) { this.balSlot = o.slot; this.bal = o.balAfter / 1e9; } return o; } } }
      if (this.now() >= deadline) { this.wake.delete(sig); return null; } await Promise.race([this.wait(this.cfg.pollMs), woke]); } }
  /** when did a transaction in this block happen, on our clock? */
  whenSlot(slot, fallback) { const h = this.head ? this.head() : null; return h != null && slot != null ? Math.min(this.now(), this.now() - Math.max(0, h - slot) * 200) : fallback; }
  // ---------- buy ----------
  // The pool is single-threaded. Publishing state "building" synchronously, before
  // the first await, reserves the wallet until success, refusal or reconciliation.
  buyBlock(pos, p, retry = false) {
    const E = this.engine, c = this.cfg, sg = pos.sig, now = this.now();
    E.syncDay(now);
    if (!this.armed()) return "disarmed while the order was being built";
    const paused = this.fatal || this.paused || this.pool?.paused;
    if (paused) return "paused: " + paused;
    if (this.p !== p || E.pos !== pos || sg.mint !== pos.mint || (sg.book && !E.sh.claims.has(sg.mint)))
      return "entry no longer owns this coin";
    if (this.pool?.traders.some(t => t !== this && t.p && (t.p.mint === sg.mint || t.p.state !== "open")))
      return "wallet busy with another order";
    if (!Number.isFinite(E.dayPnl) || Math.round(E.dayPnl * 1e9) <= -Math.round(E.cfg.dayLoss * 1e9))
      return "day-loss limit (real)";
    if (!retry) {
      if (E.buys.filter(t => now - t < 3600e3).length >= E.cfg.maxPerHour) return "hourly trade limit";
      if ((E.perDay.get(sg.mint) || 0) >= E.cfg.maxPerCoinDay) return "coin daily limit";
      const last = E.fired.get(sg.mint);
      if (last != null && now - last < E.cfg.cooldownMs) return "coin cooldown";
    }
    if (E.gate) return E.gate;
    if (E.silent(now)) return "the feed went silent while the order was being built";
    if (now < E.freshFrom) return "the feed is recovering (ten clean seconds)";
    if (now - (p?.buildStart ?? sg.recv ?? p?.t0 ?? now) > c.entryDeadlineMs + (p?.retrying ? (c.retryExtraMs ?? TCFG.retryExtraMs) : 0)) return "entry deadline exceeded";
    if (sg.book) {
      const mode = this.pool?.strategy?.mode;
      if (mode && mode !== "all" && !(mode === "both" && ["momentum", "independent"].includes(sg.book)) && mode !== sg.book) return "book disabled";
      if (sg.matches && !sg.matches.includes(sg.book)) return "book criteria not met";
      const head = this.head?.();
      if (!Number.isSafeInteger(head) || head <= 0) return "no independent clock";
      if (!Number.isSafeInteger(sg.slot) || sg.slot > head || !Number.isFinite(sg.t) || !Number.isFinite(sg.recv) ||
          sg.recv > now || sg.t > sg.recv || now - sg.t >= E.cfg.lateMs || (head - sg.slot) * c.slotMs >= E.cfg.lateMs)
        return "late or invalid signal";
    }
    if ((this.pool?.traders || []).some((t) => t !== this && (t.p?.partUnresolved || t.p?.partBusy))) return "a 25% sale on another coin is still unresolved"; /* 18 Dec (ChatGPT review 2): final buy gate */
    { let Q = null, bad = false; try { Q = JSON.parse(readFileSync(this.dir + "/quarantine.json", "utf8")); } catch (e) { bad = e.code !== "ENOENT" || !!c.requireQuarantine; } if (bad || (c.requireQuarantine && !Array.isArray(Q?.mints))) return "quarantine list missing or unreadable — no buys until it is fixed"; /* 18 Dec (ChatGPT review 2): never silently drop the protection */ if (Array.isArray(Q?.mints) && Q.mints.includes(pos?.mint ?? p?.mint)) return "legacy holding of this coin is quarantined until reconciled (owner/ChatGPT 18 Dec)"; } /* 18 Dec: never add to a coin the wallet already held before the experiment */
    if (p?.balBefore != null && (this.bal !== p.balBefore || this.bal < c.minSol)) return "wallet changed before submission";
    return null;
  }

  async onBuy(pos) {
    const now = this.now(), E = this.engine, sg = pos.sig, c = this.cfg;
    if (this.p || E.pos !== pos) return;
    if (!this.armed()) {
      const paper = !!c.paper && (!sg.book || !!c.paperBooks); /* 20 Dec 15:29 OWNER GO: paper trading for every book signal while not armed */
      this.rec("signals.jsonl", { ...sg, armed: false, paper });
      if (!paper) return E.buyFailed("not armed", now);
      if (sg.book && c.filter && !sg.manual) { /* the SAME GMGN filter a real buy must pass — a paper buy the real bot would refuse proves nothing */
        let refused = null; try { refused = await c.filter(sg); } catch (e) { refused = "check failed: " + String(e.message).slice(0, 80); }
        if (E.pos !== pos) return;
        if (refused) { this.rec("paper-skips.jsonl", { t: now, mint: sg.mint, why: "filter: " + refused, sigPrice: sg.price, book: sg.book ?? null, created: sg.created ?? null, gmgn: sg.gmgn ?? null }); return E.buyFailed("buy not sent: filter: " + refused + " (paper)", this.now()); } }
      if (sg.book) { const B = c.paperBooks || ["A", "B"], pool = this.pool || this; pool.paperN = (pool.paperN || 0) + 1; pos.xb = B[(pool.paperN - 1) % B.length]; }
      E.onPaperSave = (q) => this.paperSave(q); pos.paperFrom = this.now(); pos.paper = true; return;
    }
    if (sg.track) return E.buyFailed("paper-only signal (" + sg.track + ") — never bought for real", now); /* 20 Dec: slow-young and no-gate signals exist for paper only */
    const blocked = this.buyBlock(pos, null);
    if (blocked) return E.buyFailed(blocked, now);
    const p = this.p = { mint: sg.mint, state: "building", t0: now, signal: sg, sellSigs: [], tries: 0 };
    if (sg.book && !sg.manual && (this.xbook ?? this.pool?.xbook)) { try { p.xb = (this.xbook ?? this.pool.xbook).next(); pos.xb = p.xb; } catch (e) { this.p = null; this.persist(); return E.buyFailed("exit book not saved: " + String(e.message).slice(0, 80), now); } } /* 18 Dec EXIT BOOKS: chosen and saved before anything is sent */
    this.rec("signals.jsonl", { ...sg, armed: true });
    const gate = () => this.buyBlock(pos, p);
    let b;
    try {
      if (c.filter && !sg.manual) { /* hand buys skip the GMGN filter: the owner chose the coin */
        const refused = await c.filter(sg);
        if (refused) throw new Error("filter: " + refused);
        p.buildStart = this.now();
        const reason = gate();
        if (reason) throw new Error("abandoned: " + reason);
      }
      p.stake = sg.stake ?? c.stake; const slipsB = [c.buySlip, ...(c.buyRetrySlips ?? TCFG.buyRetrySlips ?? [])], tries = slipsB.length;
      for (let i = 0; ; i++) { /* 16 Dec 08:42 owner: a slippage refusal (6004) is retried at once at the next slippage instead of waiting minutes for the next signal; each try is simulated first (free if refused) */
        try { b = await this.build("buy", p.mint, p.stake, slipsB[i], { gate, entry: p }); if (i) { p.buyRetried = i; p.buySlipUsed = slipsB[i]; } break; }
        catch (e) { if (i + 1 >= tries || !(buySlipError(e.sim?.err, e.sim?.logs) || /wallet paying/.test(String(e.message)))) throw e;
          p.retrying = i + 1;
          this.rec("orders.jsonl", { t: this.now(), mint: p.mint, action: "buy", result: "retry", why: `${/wallet paying/.test(String(e.message)) ? "cost" : "slippage"} refusal at ${slipsB[i]}% — retrying at once at ${slipsB[i + 1]}%`, sigPrice: sg.price, lastPrice: pos.last ?? null });
          const r = gate(); if (r) throw new Error("abandoned: " + r); } }
      Object.assign(p, { state: "buying", venue: b.venue, buildMs: b.builtMs, simMs: b.simMs, buySig: b.sig, blockhash: b.blockhash, sentSlot: this.head?.() ?? null, sentT: this.now() });
      if (!this.persist()) throw new Error("the position file could not be written");
      const reason = gate();
      if (reason) throw new Error("abandoned: " + reason);
      const finalBlock = gate(); /* 16 Dec (ChatGPT 09:17): checked BEFORE writing "submitted" — a buy cancelled here was never sent and must not use up the coin's daily allowance after a restart */
      if (finalBlock) throw new Error("abandoned: " + finalBlock);
      this.rec("orders.jsonl", { t: p.sentT, mint: p.mint, xb: p.xb ?? null, action: "buy", sig: b.sig, result: "submitted", sigPrice: sg.price, msFromSignal: p.sentT - (sg.recv ?? p.t0 ?? p.sentT), buildMs: b.builtMs, simMs: b.simMs, retried: p.buyRetried || 0 });
    } catch (e) {
      const why = String(e.message).slice(0, 160);
      this.rec("orders.jsonl", { t: now, mint: p.mint, action: "buy", result: "not sent", why, sigPrice: sg.price, lastPrice: pos.last ?? null, msFromSignal: this.now() - (sg.recv ?? now), simErr: e.sim?.err ?? null, failLog: (e.sim?.logs || []).filter((l) => / failed: /.test(l)).slice(-1)[0] ?? null,
        ...(sg.gmgnMissing ? { gmgnMissing:sg.gmgnMissing } : {}) });
      if (p.xb) (this.xbook ?? this.pool?.xbook)?.giveBack(p.xb); /* never sent → the book goes back to the front of the queue */
      if (this.p === p) { this.p = null; this.persist(); }
      if (E.pos === pos) E.buyFailed("buy not sent: " + why, this.now());
      return;
    }
    this.send(b.raw, b.sig, () => this.buyBlock(pos, p, true));
    E.bought(p.mint, p.sentT);
    this.log(`[burst] BUY sent ${p.mint.slice(0, 6)} on ${b.venue} · built ${b.builtMs} ms · simulated ${b.simMs} ms`);
    return this.finishBuy(p);
  }
  // Hold the journal and wallet-wide pause during an RPC gap. Only one
  // retry is scheduled per failed pass, and none can revive an old position.
  deferProof(p, reason, retry) {
    if (this.p !== p) return;
    const pause = "waiting for transaction evidence: " + reason;
    if (!this.paused) this.paused = pause;
    this.persist();
    this.later(() => {
      if (this.p !== p) return;
      if (this.paused === pause) this.paused = null;
      return retry().catch(() => this.deferProof(p, reason, retry));
    }, 5000);
  }

  async finishBuy(p, restarted = false) { const E = this.engine, c = this.cfg; let r = await this.confirm(p.buySig, p.mint, (p.sentT || p.t0) + c.buyWaitMs), late = false;
    while (!r) { const can = await this.canLand(p.blockhash); if (can === false) { r = await this.confirm(p.buySig, p.mint, this.now()); if (!r) { const tb = await this.tokens(p.mint); if (tb == null) { if (p.signal?.book) return this.deferProof(p, "buy balance unreadable", () => this.finishBuy(p, restarted)); this.paused = "a buy could not be reconciled (its order can no longer land, but the coin balance is unreadable)"; this.log("[burst] PAUSED: " + this.paused); this.persist(); return; } if (tb.ui > DUST) { r = { tokens: tb.ui, tokensAfter: tb.ui, rawAfter: tb.raw, price: null, lamports: null, slot: null }; late = true; await this.refreshBal(); } } break; }
      if (this.now() - (p.sentT || p.t0) > c.buyMaxMs) { if (p.signal?.book) return this.deferProof(p, "unresolved purchase", () => this.finishBuy(p, restarted)); this.paused = "a buy is still unresolved after 3 minutes — position kept, no new buys"; this.log("[burst] PAUSED: " + this.paused); this.persist(); return; } r = await this.confirm(p.buySig, p.mint, this.now() + 3000); }
    if (r && !r.err && r.tokens > 0) { const seenLate = restarted || late || r.at == null, fillT = r.at != null && !restarted ? r.at : r.slot != null && !restarted ? this.whenSlot(r.slot, p.sentT || p.t0) : p.sentT || p.t0; Object.assign(p, { state: "open", tokens: r.tokensAfter ?? r.tokens, raw: r.rawAfter ?? null, rawBought: r.rawDelta ?? null, entry: r.price ?? p.signal?.price ?? 0, entryFromPrint: r.price != null, spent: r.lamports != null ? -r.lamports / 1e9 : null, buySlot: r.slot, fillT, fillSeenLate: seenLate }); this.persist(); this.rec("orders.jsonl", { t: this.now(), mint: p.mint, action: "buy", sig: p.buySig, result: "confirmed", slot: r.slot });
      if (this.info) Promise.resolve(this.info(p.mint)).then((i) => { if (i && this.p === p) { p.sym = i.sym ?? null; p.created = i.created ?? null; p.twitter = i.twitter ?? null; this.persist(); } }).catch(() => {}); this.log(`[burst] BUY filled ${p.mint.slice(0, 6)} · ${p.fillT - p.t0} ms after the decision · entry ${Number(p.entry).toFixed(1)}`); if (!E.pos || E.pos.mint !== p.mint) E.restore({ xb: p.xb ?? null, partReq: !!p.partState, mint: p.mint, buySlot: p.buySlot, entry: p.entry, high: p.high, hold: p.hold, stopMode: p.stopMode ?? null, trailHigh: p.trailHigh, fillT: p.fillT, opened: p.t0, sig: p.signal }); else E.filled(p.entry, p.fillT, { tokens: p.tokens, buySlot: p.buySlot });
      try { c.onFill?.(p, restarted); } catch { this.log("[burst] fill comparison unavailable"); }
      return; }
    const proof = p.signal?.book ? await failedBuyReceipt(p, this.address, this.rpc) : null;
    if (proof?.error) return this.deferProof(p, proof.error, () => this.finishBuy(p, restarted));
    const bal = await this.refreshBal(), cost = proof ? proof.cost : this.cfg.multi ? (r?.err ? this.cfg.failFeeSol : 0) : bal != null ? Math.max(0, p.balBefore - bal) : 0, why = r?.err ? "buy failed on-chain: " + r.err : "buy never landed (its order can no longer land and no coins arrived)"; if (!this.rec("orders.jsonl", { t: proof ? this.now() : p.t0, mint: p.mint, book: p.signal?.book, xb: p.xb ?? null, action: "buy", sig: p.buySig, result: why, cost, feeLamports: Number.isFinite(cost) ? Math.round(cost * 1e9) : null })) return; this.p = null; if (bal != null) this.flatBal = bal; this.persist(); if (E.pos && E.pos.mint === p.mint) E.buyFailed(why, this.now()); if (cost > 0) E.cost(cost, "failed buy"); }
  // ---------- sell ----------
  /** 15 Dec 12:48 (owner + ChatGPT): INDEPENDENT PumpSwap value of a sale from the official pool's own reserves — RECORD ONLY (poolval.jsonl),
   *  never refuses or delays a sale. Constant product: out = Q·dx/(B+dx), minus fees (assumed 0.30% total; checked against real fills later). */
  async poolValue(mint, raw, slip, minOut, simExp) { if (raw == null) return; const pool = canonicalPool(mint), t = this.now(); const tm = (ms) => new Promise((r) => setTimeout(() => r(null), ms));
    const pi = await Promise.race([Promise.resolve(this.rpc("getAccountInfo", [pool, { encoding: "base64", commitment: "processed" }])), tm(1500)]); const d = pi?.value?.data?.[0] ? Buffer.from(pi.value.data[0], "base64") : null; if (!d || d.length < 203) return this.rec("poolval.jsonl", { t, mint, pool, err: "pool unreadable" });
    const bv = b58(d.subarray(139, 171)), qv = b58(d.subarray(171, 203)), acc = await Promise.race([Promise.resolve(this.rpc("getMultipleAccounts", [[bv, qv], { encoding: "base64", commitment: "processed" }])), tm(1500)]); const amt = (x) => (x?.data?.[0] ? Buffer.from(x.data[0], "base64").readBigUInt64LE(64) : null), B = amt(acc?.value?.[0]), Q = amt(acc?.value?.[1]); if (B == null || Q == null || B <= 0n) return this.rec("poolval.jsonl", { t, mint, pool, err: "reserves unreadable" });
    const dx = BigInt(raw), out = Number((Q * dx) / (B + dx)) * 0.997; this.rec("poolval.jsonl", { t, mint, slip, raw: String(raw), poolOut: Math.floor(out), minOut, simExp, minVsPool: out ? +(minOut / out).toFixed(4) : null, simVsPool: out && simExp != null ? +(simExp / out).toFixed(4) : null, ms: this.now() - t }); }
  sellGaveUp(note, kind = "sale") { const p = this.p; if (!p) return; this.paused = kind === "migration" ? (/^our price check/.test(note || "") ? CHECK_PAUSE : MIG_PAUSE) : SALE_PAUSE; p.coinStuck = kind === "migration" && !p.sellSigs?.length && !p.partSigs?.length; /* 15 Dec 12:48 owner: a sale stuck for a reason proven to be THIS coin only (verified curve-finished proof or our own price check), with nothing ever sent — the only case stuck-coin isolation may keep other slots buying */ this.pauseSince = p.exitT || this.pauseSince || this.now(); /* 15 Dec (ChatGPT): "stuck since" = the original sell decision — it never resets on retries */ this.pauseKind = kind; /* the 5-minute limit counts from the FIRST wait, not each retry */ p.state = "open"; this.persist(); this.rec("orders.jsonl", { t: this.now(), mint: p.mint, action: "sell", result: "SALE FAILED — still held" + (note ? " (" + note + ")" : ""), tries: p.tries }); this.log(`[burst] PAUSED: could not sell ${p.mint} after ${p.tries} tries; the coin is still in the wallet — asking again in ${this.engine.cfg.retrySellMs / 1000} s`); this.engine.exitFailed(this.now(), kind === "migration"); }
  /** 18 Dec EXIT BOOK C: the engine asks once, at the first confirmed 2x; sells 25% of the coins held (= the original amount, nothing sold
   *  before). The request is SAVED before anything is built (partState), so a restart can never sell a second quarter; a full sale asked
   *  meanwhile waits for it (onSell) and then sells whatever is actually left; a failed partial is recorded and never retried, and never
   *  blocks the full exit. Proceeds count in the trade's P&L through partSigs (receipts.mjs). */
  async onPart(pos) { if (!XB_ON.C) return; /* 18 Dec 22:49: Book C postponed — no 25% sale is ever built */ const p = this.p; if (!p || pos.paper || p.mint !== pos.mint || p.xb !== "C" || p.partState || p.state !== "open" || p.exitWhy || pos.exiting) return;
    p.partState = "requested"; p.partAt = this.now(); p.partX = pos.last && pos.entry ? +(pos.last / pos.entry).toFixed(3) : null; if (!this.persist()) { p.partState = "failed"; p.partWhy = "could not save the request — not sold"; return; }
    const amm = p.sellPool === "pump-amm" || p.venue === "amm" || this.venue?.(p.mint)?.venue === "amm"; if (!amm) { p.partState = "skipped"; p.partWhy = "bonding curve: the sale amount cannot be checked in the signed order — no 25% sale (2.1 exits continue)"; this.persist(); this.rec("orders.jsonl", { t: this.now(), mint: p.mint, action: "sell-part", xb: "C", result: p.partWhy }); return; } /* 18 Dec (ChatGPT review 2): Book C partial only where tx.mjs verifies the exact amount */
    let target = null; try { if (p.rawBought != null && BigInt(p.rawBought) > 0n) target = BigInt(p.rawBought) * BigInt(Math.round(XB_CFG.cFrac * 1000)) / 1000n; } catch {}
    if (target == null || target <= 0n) { p.partState = "failed"; p.partWhy = "the amount this buy received is unknown — 25% not sold (never sized from the wallet balance)"; this.persist(); this.rec("orders.jsonl", { t: this.now(), mint: p.mint, action: "sell-part", xb: "C", result: p.partWhy }); return; }
    this.rec("orders.jsonl", { t: this.now(), mint: p.mint, action: "sell-part", xb: "C", result: "2x reached — selling 25% of this buy once", x: p.partX, raw: target.toString() });
    const gen0 = p.holdGen || 0; const cancel = () => (this.p !== p || p.exitWhy || p.state !== "open" || (p.holdGen || 0) !== gen0 || p.hold || (this.engine.pos?.mint === p.mint && (this.engine.pos.exiting || this.engine.pos.hold)) ? "a full exit was decided — the 25% sale is cancelled before sending" : null);
    let r; try { p.partTarget = String(target); r = await this.sellPart(XB_CFG.cFrac, { raw: target, cancel, requireAmm: true }); } catch (e) { r = { ok: false, why: String(e.message).slice(0, 120) }; }
    if (this.p !== p) return; p.partState = r.ok ? "done" : r.unresolved ? "unresolved" : r.cancelled ? "cancelled" : "failed"; p.partWhy = r.why; p.partDoneT = this.now(); this.persist();
    this.rec("orders.jsonl", { t: this.now(), mint: p.mint, action: "sell-part", xb: "C", result: r.ok ? "25% sold" : r.unresolved ? "25% sale unresolved — full sales wait for its outcome" : r.cancelled ? "25% sale cancelled (full exit first)" : "25% sale failed — not retried, the rest stays on the 2.1 exits", why: r.why }); }
  /** 18 Dec (ChatGPT review): a 25% sale whose outcome is unknown must be resolved before ANY other sale of the coin is built. A timeout is never
   *  proof of failure: landed (receipt) → counted; failed on-chain → cleared; blockhash expired and still no receipt → cannot land → cleared;
   *  otherwise "pending" and the caller waits. Saved state survives restarts. */
  /** 18 Dec (ChatGPT review 2): an unresolved 25% sale is re-checked every 5 s in the background (not only when another sale is asked),
   *  so it can't freeze buying across the other books for longer than the chain takes to settle it. One watcher per position. */
  watchPart(p, every = 5e3) { if (p._watch || this.cfg.noWatch) return; const go = async () => { p._watch = null; if (!p.partUnresolved || this.p !== p) return; let st = "pending"; try { st = await this.resolvePart(p); } catch {} if (st === "pending") { p._watch = setTimeout(go, every); p._watch.unref?.(); } }; p._watch = setTimeout(go, every); p._watch.unref?.(); }
  async resolvePart(p) { if (this._resolving) return this._resolving; this._resolving = (async () => { const sig = p.partUnresolved; if (!sig) return "none"; const r = await this.confirmFinal(sig, p.mint, this.now(), p.partSentRaw ?? p.partTarget ?? null); /* 19 Dec (ChatGPT review 5): must match the exact quantity sent */
      if (r && !r.err) { p.got = (p.got || 0) + (r.lamports || 0); if (r.tokensAfter != null) { p.tokens = r.tokensAfter; p.raw = r.rawAfter ?? p.raw; } p.partSlot = r.slot ?? p.partSlot ?? null; p.partRawSold = r.rawSold; p.partUnresolved = null; p.partState = "done"; p.partWhy = "landed (resolved later)"; this.persist(); this.rec("orders.jsonl", { t: this.now(), mint: p.mint, action: "sell-part", sig, result: "resolved: landed" }); return "landed"; }
      if (r?.err) { p.partUnresolved = null; p.partState = "failed"; p.partWhy = "failed on-chain: " + r.err; this.persist(); this.rec("orders.jsonl", { t: this.now(), mint: p.mint, action: "sell-part", sig, result: "resolved: failed on-chain" }); return "failed"; }
      /* 18 Dec (ChatGPT review 2): "cannot land" only on the same proof settlement uses — finalized blockhash invalid at a slot ≥ submission + 160,
         history available back to submission, no transaction and no status at that head. A lagging or failed RPC proves nothing. */
      try { await txExpired((m, a) => this.rpc(m, a), sig, p.sellHashes?.[sig], p.sellSlots?.[sig]); } catch { return "pending"; }
      p.partUnresolved = null; p.partState = "failed"; p.partWhy = "proven expired without landing"; this.persist(); this.rec("orders.jsonl", { t: this.now(), mint: p.mint, action: "sell-part", sig, result: "resolved: proven expired" }); return "failed"; })();
    try { return await this._resolving; } finally { this._resolving = null; } }
  /** 14 Dec 01:39 owner: SELL 50% from the page. Sells half the held coins; the position stays open (stop and quiet exit still run on the
   *  rest). Proceeds are added to p.got, so the final result still counts everything. A stop that fires meanwhile waits for this to finish. */
  async sellPart(frac = 0.5, opt = {}) { const p = this.p, c = this.cfg; if (!p || p.state !== "open" || p.partBusy || p.partUnresolved) return { ok: false, why: !p ? "not held" : p.partBusy ? "already selling half" : "not open (" + p.state + ")" };
    p.partBusy = true; try { const held = await this.tokens(p.mint, Math.max(p.buySlot || 0, p.partSlot || 0) || undefined); if (held == null || held.ui <= DUST) return { ok: false, why: "coin balance unreadable or empty" };
      let raw = opt.raw != null ? BigInt(opt.raw) : BigInt(held.raw) * BigInt(Math.round(frac * 1000)) / 1000n; if (raw > BigInt(held.raw)) raw = BigInt(held.raw); const amount = Number(raw) / 10 ** c.dec; if (raw <= 0n) return { ok: false, why: "nothing to sell" }; /* 18 Dec: a fixed raw amount (Book C: 25% of THIS buy), never more than held */
            const sl = [...c.sellSlips]; for (const slip of sl) { const stop0 = opt.cancel?.(); if (stop0) return { ok: false, cancelled: true, why: stop0 }; let b; try { b = await this.build("sell", p.mint, amount, slip, { expectRaw: raw, pool: opt.requireAmm ? "pump-amm" : p.sellPool || null }); if (opt.requireAmm && b.venue !== "amm") { this.rec("orders.jsonl", { t: this.now(), mint: p.mint, action: "sell-part", slip, result: "not sent: order was not a PumpSwap order (amount cannot be verified)" }); return { ok: false, why: "not a PumpSwap order — 25% not sent" }; } } catch (e) { const m = String(e.message).slice(0, 160), proof = curveDoneProof(e.sim?.err ?? m, e.sim?.logs); if (proof && p.sellPool !== "pump-amm") { p.sellPool = "pump-amm"; p.priceFail = false; this.persist(); /* new venue: earlier price failures on the old venue do not count */ this.rec("orders.jsonl", { t: this.now(), mint: p.mint, action: "sell-part", slip, result: "curve finished — selling on PumpSwap now", proof }); sl.splice(sl.indexOf(slip) + 1, 0, slip); continue; } this.rec("orders.jsonl", { t: this.now(), mint: p.mint, action: "sell-part", slip, result: "not sent", why: m, ...simNote(e) }); await this.wait(300); continue; }
        const stop1 = opt.cancel?.(); if (stop1) return { ok: false, cancelled: true, why: stop1 }; (p.partSigs ??= []).push(b.sig); (p.sellHashes ??= {})[b.sig] = b.blockhash; (p.sellSlots ??= {})[b.sig] = this.head?.() ?? b.simSlot ?? null; p.partUnresolved = b.sig; p.partSentRaw = (b.encodedRaw ?? raw).toString(); /* exact amount in the signed order */ /* 19 Dec (ChatGPT review 5): the exact quantity sent, saved before sending */ if (!this.persist()) { p.partSigs.pop(); p.partUnresolved = null; return { ok: false, why: "could not journal the half sale before sending — not sent" }; } /* 18 Dec (ChatGPT): unresolved from the moment it may be sent until the chain says landed/failed/expired */ /* 15 Dec (ChatGPT): journal BEFORE broadcast so settlement always sees it */
        this.rec("orders.jsonl", { t: this.now(), mint: p.mint, action: "sell-part", slip, sig: b.sig, result: "submitted", raw: raw.toString() }); this.send(b.raw, b.sig);
        const r = await this.confirmFinal(b.sig, p.mint, this.now() + c.sellWaitMs, p.partSentRaw); /* 19 Dec (ChatGPT): confirmed evidence only — a processed result never clears the lock or causes a resend */ if (r && !r.err) { p.got = (p.got || 0) + (r.lamports || 0); if (r.tokensAfter != null) { p.tokens = r.tokensAfter; p.raw = r.rawAfter ?? null; } p.partSlot = r.slot ?? p.partSlot ?? null; p.partRawSold = r.rawSold; p.partUnresolved = null; this.persist(); this.rec("orders.jsonl", { t: this.now(), mint: p.mint, action: "sell-part", sig: b.sig, result: "landed", lamports: r.lamports }); await this.refreshBal(); return { ok: true, why: "half sold" }; }
        if (r?.err) { p.failedTx = (p.failedTx || 0) + 1; p.partUnresolved = null; this.persist(); this.rec("orders.jsonl", { t: this.now(), mint: p.mint, action: "sell-part", sig: b.sig, result: "failed (confirmed): " + r.err + (opt.requireAmm ? " — no second 25% order" : "") }); if (opt.requireAmm) return { ok: false, why: "25% sale failed on-chain (confirmed) — not repeated" }; continue; } /* 19 Dec (ChatGPT): Book C — one 25% submission per buy, ever; the owner's manual 50% may retry after a CONFIRMED failure */
        /* 18 Dec (ChatGPT review 2): a falling balance is NOT proof — only the transaction's own receipt (resolvePart) settles it */
        this.watchPart?.(p); return { ok: false, unresolved: true, why: "25% sale not confirmed yet — nothing else is sent for this coin until the chain shows it landed, failed or can no longer land" }; }
      return { ok: false, why: "could not build the sale" }; } finally { p.partBusy = false; } }
  async onSell(pos, why) { if (this.p?.partBusy && !pos.paper && this.p.mint === pos.mint && !this.p.exitWhy) { const q = this.p; q.exitWhy = why; q.exitT = this.now(); q.exitRef = pos.exitRef ?? null; this.persist(); } /* 19 Dec (ChatGPT review 3, Book C): a full exit decided WHILE the 25% is being sent is saved first, so a restart resumes it */ for (let i = 0; i < 240 && this.p?.partBusy; i++) await this.wait(250); if (pos.paper) return this.paperSell(pos, why); if (this.p?.partBusy) { this.rec("orders.jsonl", { t: this.now(), mint: this.p.mint, action: "sell", result: "half sale still in progress — full sale asked again shortly" }); this.engine.exitFailed(this.now(), true); return; } if (this.p?.partUnresolved && !pos.paper && this.p.mint === pos.mint) { const q = this.p; if (!q.exitWhy) { q.exitWhy = why; q.exitT = this.now(); q.exitRef = pos.exitRef ?? null; this.persist(); } /* 18 Dec (ChatGPT review 2): the full-exit decision is saved BEFORE waiting, so a restart resumes it */ const st = await this.resolvePart(q); if (st === "pending") { this.rec("orders.jsonl", { t: this.now(), mint: this.p.mint, action: "sell", result: "25% sale still unresolved — full sale asked again shortly (never two sales of the same coins)" }); this.engine.exitFailed(this.now(), true); return; } } /* 15 Dec (ChatGPT): never run a full sale on top of an unresolved half sale */ const p = this.p, c = this.cfg, slips = [...(this.p?.priceFail && !this.p?.migProof ? c.retrySlips : c.sellSlips)]; /* 40% is the ceiling while a coin is moving to PumpSwap */ /* 15 Dec (ChatGPT 3rd review): the wider 40/60 slippage only after a real PRICE failure (slippage error or an order that failed on-chain), never for routing, provider or RPC problems */ if (!p || p.mint !== pos.mint || p.state !== "open") return; Object.assign(p, { state: "selling", high: p.highAtExit ?? pos.high ?? p.entry, highAtExit: p.highAtExit ?? pos.high ?? p.entry, exitWhy: p.exitWhy || why, why: p.exitWhy || why, exitT: p.exitT || this.now(), exitRef: p.exitRef ?? pos.exitRef ?? null }); this.persist(); let sold = null, sent = 0, migProof = p.migProof || null, otherFail = false, hint = null, moved = 0, checkOnly = false; /* proof kept on the position (saved); the fast retry still needs NO sale ever sent for this coin */ { const fv = this.venue?.(p.mint); if (!p.sellPool && fv?.venue === "amm" && fv.t > (p.fillT || p.t0 || 0) && this.now() - fv.t < 600e3) { hint = "pump-amm"; this.rec("orders.jsonl", { t: this.now(), mint: p.mint, action: "sell", result: "live feed shows the coin trading on PumpSwap since we bought — trying the official PumpSwap pool first" }); } } /* a HINT for this round only: never saved, and dropped at the first refusal */
    if (p.sellSigs?.length) { const st = await this.waitSales(p); if (st === "pending") return this.sellGaveUp("an earlier sale is not settled yet — no replacement until the chain confirms or proves it expired", "sale"); if (this.mine(p) === 0n) { const tb = await this.tokens(p.mint, undefined, "confirmed"); if (tb) this.keepSurplus(p, tb.raw); sold = { reconciled: true }; } } /* 19 Dec (ChatGPT review 5) */
    if (!sold) for (const slip of slips) { p.tries++; const [held] = await Promise.all([this.tokens(p.mint, Math.max(p.buySlot || 0, p.partSlot || 0) || undefined), Promise.race([this.refreshBal(), new Promise((r) => setTimeout(r, 2000))])]); /* 15 Dec: a slow balance read never holds up a sale more than 2 s */ if (held != null) { if (held.ui <= DUST) { if (await this.flatProof(p)) { sold = { reconciled: true }; break; } this.rec("orders.jsonl", { t: this.now(), mint: p.mint, action: "sell", result: "coin balance read zero with no sale to explain it — ignored, selling the saved amount" }); } else { p.tokens = held.ui; p.raw = held.raw; } } if (this.mine(p) === 0n) { this.keepSurplus(p, p.raw); sold = { reconciled: true }; break; } /* 19 Dec (ChatGPT): nothing of ours left — never another sale */ let raw = p.raw != null ? BigInt(p.raw) : BigInt(Math.round(p.tokens * 10 ** c.dec)); if (p.rawBought) { const left = this.mine(p); /* 19 Dec (ChatGPT): remaining purchased coins from confirmed sale deltas */ if (left > 0n && raw > left) { if (p.keepRaw == null) { p.keepRaw = (raw - left).toString(); this.persist(); this.quarantine(p.mint, "coins in the wallet beyond what this buy received (" + p.keepRaw + " raw) — not sold, not bought again"); } raw = left; } } /* 18 Dec (ChatGPT reviews 2+3): a full sale never sells more than THIS buy's remaining coins; any surplus (deposit, airdrop, stale balance) is left alone and quarantined */ const amount = Number(raw) / 10 ** c.dec; let b;
      try { b = await this.build("sell", p.mint, amount, slip, { expectRaw: raw, pool: p.sellPool || hint || null }); } catch (e) { p.sellErr = String(e.message).slice(0, 160); if (e.walletMoved && moved < 8) { moved++; await this.wait(500); this.rec("orders.jsonl", { t: this.now(), mint: p.mint, action: "sell", slip, result: p.sellErr }); slips.splice(slips.indexOf(slip) + 1, 0, slip); continue; } const proof = curveDoneProof(e.sim?.err ?? p.sellErr, e.sim?.logs), asked = p.sellPool || hint; if (proof) { migProof = p.migProof = proof; this.persist(); } else if (e.priceCheck) checkOnly = true; else if (!(asked === "pump-amm" && /asked PumpPortal for a PumpSwap order but got|not the coin's official pool/.test(p.sellErr))) otherFail = true; /* our own price check refusing = retried FAST (2 s / 5 s), never the 20/60/120 s back-off */ if (!proof && priceError(e.sim?.err, e.sim?.logs)) { p.priceFail = true; this.persist(); } /* only a slippage error from the program that actually failed (simulation logs) — never an HTTP or other error text */ /* anything else (PumpPortal down or rate-limited, wrong amount, cost, signer…) = ordinary failure: slow retry */
      if (hint && !p.sellPool && !proof) { hint = null; this.rec("orders.jsonl", { t: this.now(), mint: p.mint, action: "sell", slip, result: "PumpSwap first try refused — back to normal routing", why: p.sellErr, ...simNote(e) }); slips.splice(slips.indexOf(slip) + 1, 0, slip); continue; }
      if (proof && p.sellPool !== "pump-amm") { p.sellPool = "pump-amm"; p.priceFail = false; this.persist(); /* new venue: earlier price failures on the old venue do not count */ this.rec("orders.jsonl", { t: this.now(), mint: p.mint, action: "sell", slip, result: "curve finished (coin moved to PumpSwap) — selling on the official PumpSwap pool now", proof, why: p.sellErr, ...simNote(e) }); slips.splice(slips.indexOf(slip) + 1, slips.length, ...c.sellSlips.filter((x) => x <= 40)); continue; } /* the rest of this round restarts at 15/25/40 — never 60 on the new venue */ this.rec("orders.jsonl", { t: this.now(), mint: p.mint, action: "sell", slip, result: "not sent", why: p.sellErr, ...simNote(e) }); this.log("[burst] sell attempt not sent: " + p.sellErr); await this.wait(300); continue; }
      p.sellSigs.push(b.sig);
      (p.sellHashes ??= {})[b.sig] = b.blockhash;
      (p.sellSlots ??= {})[b.sig] = this.head?.() ?? b.simSlot ?? null;
      if (!p.sellSentT) p.sellSentT = this.now(); if (!this.persist()) {
        p.sellSigs.pop();
        return this.sellGaveUp("could not journal sale before broadcast");
      } sent++; this.rec("orders.jsonl", { t: this.now(), mint: p.mint, action: "sell", slip, sig: b.sig, result: "submitted", raw: raw.toString() }); this.send(b.raw, b.sig);
      const r0 = await this.confirm(b.sig, p.mint, this.now() + c.sellWaitMs); /* fast (processed) answer — a hint only; nothing is counted from it */
      const r = r0 ? await this.confirmFinal(b.sig, p.mint, this.now() + (c.finalWaitMs ?? 30e3)) : null; /* 19 Dec (ChatGPT review 5): CONFIRMED receipt with real coin evidence before counting, quarantining or retrying */
      if (r && !r.err) { (p.saleDone ??= []).push(b.sig); p.got = (p.got || 0) + (r.lamports || 0); this.countSale(p, b.sig, r); if (!this.stillOurs(p, { ui: r.tokensAfter, raw: r.rawAfter })) { this.keepSurplus(p, r.rawAfter); sold = { ...r0, ...r, sig: b.sig }; break; } p.tokens = r.tokensAfter; p.raw = r.rawAfter ?? null; this.persist(); continue; }
      if (r?.err) { (p.saleDone ??= []).push(b.sig); p.failedTx = (p.failedTx || 0) + 1; if (priceError(r0?.errObj ?? r.err, r0?.logs)) p.priceFail = true; this.persist(); this.rec("orders.jsonl", { t: this.now(), mint: p.mint, action: "sell", slip, sig: b.sig, result: "failed on-chain (confirmed): " + r.err }); continue; }
      // no confirmed answer yet → settle EVERY sale signature so far (confirmed result or strong expiry proof) BEFORE any replacement
      this.rec("orders.jsonl", { t: this.now(), mint: p.mint, action: "sell", slip, sig: b.sig, result: "no confirmed answer yet — no replacement sale until it is settled" }); const st = await this.waitSales(p);
      if (this.mine(p) === 0n) { const tb = await this.tokens(p.mint, undefined, "confirmed"); if (tb) this.keepSurplus(p, tb.raw); sold = { reconciled: true }; break; }
      if (st === "pending") return this.sellGaveUp("a sale was sent and is not settled yet — waiting for its confirmed result before anything else", "sale"); }
    if (!sold) { if (await this.flatProof(p)) sold = { reconciled: true }; else return this.sellGaveUp(migProof ? "waiting for PumpSwap: " + migProof : checkOnly ? "our price check refused — fast retry" : undefined, (migProof || checkOnly) && !otherFail && (migProof ? p.sellPool === "pump-amm" : true) && sent === 0 && !p.sellSigs?.length && !p.partSigs?.length ? "migration" : "sale"); } /* Release 1: "migration" only changes the retry SPEED (2 s / 5 s, no slippage rise) — all buying stays paused either way */
    if (!sold.reconciled) { let left = null; for (let i = 0; i < 6; i++) { if (i) await this.wait(1000); const t = await this.tokens(p.mint, sold.slot || undefined, "confirmed"); if (t != null) { left = t; break; } } if (!left) { this.paused = "a sale landed but the wallet balance could not be CONFIRMED — no new buys until it is"; p.state = "open"; this.persist(); this.rec("orders.jsonl", { t: this.now(), mint: p.mint, action: "sell", result: "sale seen, confirmed balance unreadable — kept open, checking again" }); this.engine.exitFailed(this.now()); return; } if (!this.stillOurs(p, left)) this.keepSurplus(p, left.raw); else if (left.ui > this.dust(p)) { p.tokens = left.ui; p.raw = left.raw; p.state = "open"; this.persist(); this.rec("orders.jsonl", { t: this.now(), mint: p.mint, action: "sell", result: "sale landed but the wallet still holds " + left.ui + " — selling the rest; new buys paused until it is sold" }); this.paused = SALE_PAUSE; this.pauseKind = "sale"; this.engine.exitFailed(this.now()); return; } /* 15 Dec (ChatGPT 3rd review): this path used to leave buying on */ }
    await this.wait(400); const bal = sold.balAfter != null ? Math.min(sold.balAfter / 1e9, (await this.refreshBal(sold.slot)) ?? Infinity) : (await this.refreshBal()) ?? this.bal; return this.settle(p, sold, bal); }
  /** PAPER (not armed, 13 Dec 2026): what the bot WOULD have done. Entry = the first trade print 250 ms or more after the signal (our real buys
   *  landed 143–277 ms after the decision); sale = the latest trade print 300 ms after the exit decision. Result = stake × price change − 0.0016 SOL
   *  (network fees, priority tips and the 0.5% order fee both ways, from tonight's real trades). Written to paper.jsonl, never mixed with real trades. */
  async paperSell(pos, why) { const E = this.engine, c = this.cfg; await this.wait(c.paperSellMs ?? 300); const px = E.pos && E.pos.mint === pos.mint ? E.pos.lastRaw ?? E.pos.last : pos.lastRaw ?? pos.last; const now = this.now(), pct = px && pos.entry ? px * (1 - (c.paperHaircut ?? 0)) / pos.entry - 1 : 0, pnl = c.stake * pct - c.paperFeeSol; /* 20 Dec: sale = latest trade 1.5 s after the decision, 2% below it (the model that matched our real sales) */
    const info = this.info ? await Promise.resolve(this.info(pos.mint)).catch(() => null) : null, rec = { paper: true, t: pos.opened, fillT: pos.fillT, exitT: now, heldMs: now - pos.fillT, mint: pos.mint, sym: info?.sym ?? null, twitter: info?.twitter ?? null, created: info?.created ?? null, xb: pos.xb ?? null, track: pos.sig?.track ?? "main", restored: !!pos.restored, stale: !!pos.paperStale, entry: pos.entry, high: pos.high ?? null, exitRef: pos.exitRef ?? null, sellPrice: px ?? null, haircut: c.paperHaircut ?? 0, sellMs: c.paperSellMs ?? 300, pct: 100 * pnl / c.stake, pnl, why: pos.exitWhy || why, signal: pos.sig, landMs: pos.paperFillLagMs ?? null };
    this.paperClear(); this.rec("paper.jsonl", rec); this.log(`[burst] PAPER ${pos.mint.slice(0, 6)}: ${pnl >= 0 ? "+" : ""}${pnl.toFixed(5)} SOL (${rec.pct.toFixed(1)}%) · ${rec.why}`); if (E.pos && E.pos.mint === pos.mint) E.closed(pnl, now, { paper: true }); }
  async settle(p, sold, bal, note) {
    if (this.p !== p) return;
    if (!p.signal?.book) return this.close(p, sold, bal, note);
    p.state = "settling";
    p.saleSeenAt ??= sold?.at ?? this.now();
    this.persist();
    const proof = await receipts(p, this.address, this.rpc);
    if (proof.error) {
      // A processed sale may disappear. A verified balance on a bank at
      // least as new as the purchase takes priority over bookkeeping.
      const left = await this.tokens(p.mint, Math.max(p.buySlot || 0, sold?.slot || 0), "confirmed");
      if (left && !this.stillOurs(p, left)) this.keepSurplus(p, left.raw); if (left?.ui > this.dust(p) && this.stillOurs(p, left) && this.p === p) {
        p.tokens = left.ui;
        p.raw = left.raw;
        p.state = "open";
        delete p.saleSeenAt;
        this.persist();
        if (this.engine.pos?.mint === p.mint) return this.sellGaveUp("holding reappeared during settlement");
        this.engine.restore({ xb: p.xb ?? null, partReq: !!p.partState, mint: p.mint, buySlot: p.buySlot, entry: p.entry, high: p.high, hold: p.hold, stopMode: p.stopMode ?? null, trailHigh: p.trailHigh,
          fillT: p.fillT, opened: p.t0, sig: p.signal, exitWhy: p.exitWhy || "retry", exitRef: p.exitRef });
        return;
      }
      if (/incomplete token history|unexplained starting or remaining inventory/.test(proof.error) && await this.flatProof(p)) { /* 16 Dec 13:07–14:30 TwEp1d: wallet proved empty, receipt chain could not be matched — settle from the confirmed transactions' own SOL, flagged */
        const flat = await receiptsFlat(p, this.address, this.rpc); if (!flat.error && this.p === p) { p.spent = flat.spent; p.buySlot = flat.buySlot; return this.close(p, { sig: flat.sellSig, slot: flat.sellSlot, price: flat.sellPrice, at: p.saleSeenAt }, bal, (note ? note + " · " : "") + "settled from confirmed SOL (wallet proved flat; token history incomplete)", flat); } }
      return this.deferProof(p, proof.error, () => this.settle(p, sold, bal, note));
    }
    if (this.p !== p) return;
    p.spent = proof.spent;
    p.buySlot = proof.buySlot;
    const last = { sig: proof.sellSig, slot: proof.sellSlot, price: proof.sellPrice, at: p.saleSeenAt };
    return this.close(p, last, bal, note, proof);
  }

  close(p, sold, bal, note, proof) {
    if (p.signal?.book && !Number.isFinite(proof?.pnl)) throw new Error("missing confirmed P&L");
    this.engine.syncDay();
    const now = this.now(), txOk = this.cfg.multi && p.got > 0 && p.spent != null;
    const pnl = proof ? proof.pnl : txOk ? p.got / 1e9 - p.spent - (p.failedTx || 0) * this.cfg.failFeeSol : bal - p.balBefore;
    const pnlFrom = proof ? "confirmed receipts" : txOk ? "transactions" : "wallet";
    const sg = p.signal || {}, soldT = sold?.at ?? now;
    const ep = this.engine.pos?.mint === p.mint ? this.engine.pos : null; const rec = { xb: p.xb ?? null, part: p.partState ? { state: p.partState, why: p.partWhy ?? null, at: p.partAt ?? null, x: p.partX ?? null, sigs: p.partSigs ?? [] } : null, cp: ep?.cp ?? p.cp ?? null, id: p.buySig, high: p.highAtExit ?? p.high ?? null, settledT: now, failedFeesLamports: proof?.failedFeesLamports, t: p.t0, fillT: p.fillT ?? null, mint: p.mint, sym: p.sym ?? null, twitter: p.twitter ?? null, created: p.created ?? null, exitT: soldT, heldMs: p.fillT != null ? soldT - p.fillT : null, landMs: p.fillT != null && sg.recv != null ? p.fillT - sg.recv : null, fillSeenLate: !!p.fillSeenLate, venue: p.venue ?? null, why: note || p.exitWhy || p.why, pnl, pct: (100 * pnl) / (p.stake ?? this.cfg.stake), pnlFrom, balBefore: p.balBefore, balAfter: bal, signal: sg, decideMs: sg.recv != null ? p.t0 - sg.recv : null, buildMs: p.buildMs ?? null, simMs: p.simMs ?? null, buySig: p.buySig, buySlot: p.buySlot ?? null, slotsAfterTrigger: p.buySlot != null && sg.slot != null ? p.buySlot - sg.slot : null, fillMs: p.fillT != null ? p.fillT - p.t0 : null, entry: p.entry, entryFromPrint: !!p.entryFromPrint, tokens: p.tokens, spent: p.spent ?? null, exitRef: p.exitRef ?? null, exitDecidedMs: p.exitT != null && p.fillT != null ? p.exitT - p.fillT : null, sellSigs: p.sellSigs, sellSig: sold?.sig ?? null, sellSlot: sold?.slot ?? null, sellPrice: sold?.price ?? null, exitSlip: sold?.price != null && p.exitRef ? sold.price / p.exitRef - 1 : null, sellMs: p.exitT != null ? soldT - p.exitT : null, tries: p.tries };
    if (!this.rec("trades.jsonl", rec)) return;
    this.p = null; this.flatBal = bal; this.persist(); this.pauseKind = null; if (this.paused === SALE_PAUSE || this.paused === WAIT_PAUSE || this.paused === MIG_PAUSE || this.paused === CHECK_PAUSE || /^(a sale landed but|restart: the coin balance)/.test(this.paused || "")) this.paused = null; this.log(`[burst] DONE ${p.mint.slice(0, 6)}: ${pnl >= 0 ? "+" : ""}${pnl.toFixed(5)} SOL (${rec.pct.toFixed(1)}%) · ${rec.why}`); if (this.engine.pos && this.engine.pos.mint === p.mint) this.engine.closed(pnl, now, { venue: rec.venue }); else { this.engine.dayPnl += pnl; this.engine.fired.set(p.mint, now); } return rec; }
  /** every 30 s while flat: the wallet is this bot's alone, so SOL that has gone missing since the last close is a late cost (e.g. a duplicate
   *  order that failed after the trade was closed) and is added to the day's tally. A higher balance is just noted (a deposit). */
  async settleFlat() { if (this.cfg.multi || this.p || this.flatBal == null) return 0; /* several slots share the wallet: a lower balance is not a late cost */ const bal = await this.refreshBal(this.balSlot || undefined); if (bal == null || this.p) return 0; const short = this.flatBal - bal; this.flatBal = bal; if (short > 1e-6) { this.rec("orders.jsonl", { t: this.now(), action: "late cost", cost: short, result: "wallet lower than at the last close while flat" }); this.engine.cost(short, "late cost after close"); return short; } return 0; }
  // SLOTS (13 Dec 2026): with several slots sharing ONE wallet (cfg.multi), a trade's result is taken from its own transactions (SOL paid by the buy,
  // SOL received by the sale, a network fee for each sale that failed on-chain), not from the wallet before/after — other slots trade in between.
  // ---------- start / restart ----------
  async init() { const E = this.engine, now = this.now(); await this.refreshBal(); this.flatBal = this.bal; const day = new Date(now).toISOString().slice(0, 10); let bad = 0; const rd = (f) => { let txt; try { txt = readFileSync(this.dir + "/" + f, "utf8"); } catch (e) { if (e.code !== "ENOENT") bad++; return []; } return txt.split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { bad++; return null; } }).filter(Boolean); }, trades = rd("trades.jsonl"), orders = rd("orders.jsonl");
    if (bad) { this.fatal = this.paused = `saved history has ${bad} unreadable line(s) — the day's loss tally cannot be trusted`; this.log("[burst] PAUSED: " + this.paused); } let from = 0; try { from = Number(readFileSync(this.flag.replace(/[^/]*$/, "") + "DAYFROM", "utf8").trim()) || 0; } catch {} /* owner can restart the day's loss count from a moment (13 Dec 2026: after topping up) */
    if (this.cfg.primary) { E.dayPnl = trades.filter((r) => new Date(r.settledT ?? r.exitT ?? r.t).toISOString().slice(0, 10) === day && (r.settledT ?? r.exitT ?? r.t) >= from).reduce((s, r) => s + (r.pnl || 0), 0) - orders.filter((r) => r.cost > 0 && new Date(r.t).toISOString().slice(0, 10) === day && r.t >= from).reduce((s, r) => s + r.cost, 0);
    for (const o of orders) if (o.action === "buy" && o.result === "submitted") { if (now - o.t < 3600e3) E.buys.push(o.t); if (now - o.t < E.cfg.cooldownMs) E.fired.set(o.mint, o.t); if (new Date(o.t).toISOString().slice(0, 10) === day) E.perDay.set(o.mint, (E.perDay.get(o.mint) || 0) + 1); } for (const r of trades) {
      const closed = r.settledT ?? r.exitT;
      if (closed && now - closed < E.cfg.cooldownMs && (E.fired.get(r.mint) || 0) < closed) E.fired.set(r.mint, closed);
      if (closed) { const sa = (E.soldAt ||= new Map()); sa.set(r.mint, Math.max(sa.get(r.mint) || 0, closed)); } /* 1.7.6: the 10-min re-buy wait survives a restart */
    } } /* with several slots only the first rebuilds the shared counters */
    let p = null, raw = null; try { raw = readFileSync(this.dir + "/" + this.cfg.posFile, "utf8"); } catch (e) { if (e.code !== "ENOENT") return this.paused = "cannot read the saved position"; } if (raw != null) { try { p = JSON.parse(raw); } catch { this.paused = "the position file is unreadable — check the wallet by hand before trading"; return this.paused; } } if (p && p.partBusy) { delete p.partBusy; this.log("[burst] restart: cleared a stale half-sale lock from the saved position"); } /* 15 Dec: legacy files may carry partBusy:true — it is never a real state after a restart */ if (p == null) return "no open position";
    if (!p.mint || !["buying", "building", "open", "selling", "settling"].includes(p.state) ||
        (p.state !== "building" && !p.buySig)) return this.paused = "invalid saved position — check the wallet";
    if (p.buySig && trades.some((t) => (t.id || t.buySig) === p.buySig)) { this.p = null; this.persist(); return "the saved position was already recorded as closed"; } this.p = p;
    if (p.state === "settling" && p.signal?.book) {
      await this.settle(p, null, this.bal);
      return this.p ? "awaiting sale receipts" : "sale receipts recovered";
    }
    if (p.state === "building") { this.p = null; this.persist(); return "an order was being built at the crash and was never signed"; }
    if (p.state === "buying" && orders.some(o => o.sig === p.buySig && o.cost != null)) {
      this.p = null;
      this.persist();
      return "failed buy already accounted for";
    }
    if (p.state === "buying") { this.log("[burst] restart: a buy was in flight — reconciling " + p.buySig); await this.finishBuy(p, true); return this.p ? "restored a position from a buy in flight" : "the buy in flight did not land"; }
    if (p.partUnresolved) this.watchPart(p); /* 18 Dec (ChatGPT review 2): unresolved 25% re-checked in the background after a restart */
    const tb = await this.tokens(p.mint, p.partSlot || undefined); if (tb == null) { this.paused = "restart: the coin balance could not be read — no new buys; the position is still managed"; const ex = p.state === "selling" || !!p.exitWhy; p.state = "open"; this.persist(); E.restore({ xb: p.xb ?? null, partReq: !!p.partState, mint: p.mint, buySlot: p.buySlot, entry: p.entry, high: p.high, hold: p.hold, stopMode: p.stopMode ?? null, trailHigh: p.trailHigh, fillT: p.fillT, opened: p.t0, sig: p.signal, exitWhy: ex ? p.exitWhy || p.why || "retry" : null, exitRef: p.exitRef }); return this.paused; }
    if (p.partState === "requested") { p.partState = "unknown-after-restart"; p.partWhy = "restart during the 25% sale — not repeated; balance re-read"; this.rec("orders.jsonl", { t: now, mint: p.mint, action: "sell-part", xb: "C", result: p.partWhy }); } /* 18 Dec: never a second quarter */
    if (tb.ui > this.dust(p) && !this.stillOurs(p, tb)) this.keepSurplus(p, tb.raw); if (tb.ui > this.dust(p) && this.stillOurs(p, tb)) { p.tokens = tb.ui; p.raw = tb.raw; const exiting = p.state === "selling" || !!p.exitWhy; p.state = "open"; this.persist(); E.restore({ xb: p.xb ?? null, partReq: !!p.partState, mint: p.mint, buySlot: p.buySlot, entry: p.entry, high: p.high, hold: p.hold, stopMode: p.stopMode ?? null, trailHigh: p.trailHigh, fillT: p.fillT, opened: p.t0, sig: p.signal, exitWhy: exiting ? p.exitWhy || p.why || "retry" : null, exitRef: p.exitRef }); return `restored an open position (${p.mint.slice(0, 6)}, filled ${Math.round((now - p.fillT) / 1000)} s ago${exiting ? ", exit already decided: " + (p.exitWhy || p.why) : ""})`; }
    if (!(await this.flatProof(p))) { this.paused = "restart: the coin balance reads zero but no sale is on record — no new buys; the position is still managed"; const exiting = p.state === "selling" || !!p.exitWhy; p.state = "open"; this.persist(); E.restore({ xb: p.xb ?? null, partReq: !!p.partState, mint: p.mint, buySlot: p.buySlot, entry: p.entry, high: p.high, hold: p.hold, stopMode: p.stopMode ?? null, trailHigh: p.trailHigh, fillT: p.fillT, opened: p.t0, sig: p.signal, exitWhy: exiting ? p.exitWhy || p.why || "retry" : null, exitRef: p.exitRef }); return this.paused; } const bal = (await this.refreshBal()) ?? this.bal; await this.settle(p, null, bal, p.sellSigs?.length && p.exitWhy ? p.exitWhy : "closed while the bot was down (" + (p.exitWhy || p.why || "sale completed") + ")"); /* 19 Dec: our own sale, sent before the restart and confirmed after it, keeps its real reason */
    return this.p ? "awaiting sale receipts" : "the saved position had already been sold"; }
  status() { return { armed: this.armed(), paused: this.fatal || this.paused, bal: this.bal, stake: this.cfg.stake, open: this.p ? { mint: this.p.mint, stuck: this.paused && this.p.state === "open" ? { why: this.paused, kind: this.pauseKind || "sale", since: this.pauseSince || null } : null, book: this.p.signal?.book ?? null,
      signalPrice: this.p.signal?.price ?? null, releaseId: this.p.signal?.releaseId,
      ruleId: this.p.signal?.ruleId, matches: this.p.signal?.matches, entryFromPrint: this.p.entryFromPrint,
      exit: this.p.signal?.exit ?? null, stopMode: this.p.stopMode ?? null, hold: !!this.p.hold, sym: this.p.sym ?? null, twitter: this.p.twitter ?? null, created: this.p.created ?? null, high: this.engine.pos?.mint === this.p.mint ? this.engine.pos.high ?? null : null, last: this.engine.pos?.mint === this.p.mint ? this.engine.pos.last ?? null : null, t: this.p.t0, fillT: this.p.fillT ?? null, entry: this.p.entry ?? null, state: this.p.state, hold: !!(this.engine.pos?.mint === this.p.mint && this.engine.pos.hold), sinceFillMs: this.p.fillT ? this.now() - this.p.fillT : null, xb: this.p.xb ?? null, spent: this.p.spent ?? null, gotSol: (this.p.got || 0) / 1e9, left: this.p.rawBought ? Number(this.mine(this.p) ?? 0n) / Number(this.p.rawBought) : 1 } : null, dayPnl: this.engine.dayPnl }; }
}
