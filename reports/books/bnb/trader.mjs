// BNB ORDER SENDER — the BNB twin of burst/trader.mjs. The engine (engine.mjs, copied unchanged from Solana) says BUY / SELL; this file does it
// on-chain from the bot's own wallet. Real orders ONLY while /root/bnb-burst/LIVE holds "on" (the owner's arming step) and a wallet file exists.
// ROUTES: Flap bonding curve (Portal swapExactInput, native BNB in/out) and PancakeSwap V2 token/WBNB pairs (fee-on-transfer-safe router calls).
// BEFORE EVERY BUY (owner 15 Dec: "only buy … whose sale route has been successfully tested"):
//   · curve coins: BNB-quoted, not graduated, migrator in the verified set (graduations seen so far: migrator 1 → PancakeSwap V2 WBNB pair),
//     tax ≤ 3% · graduated coins: pool must be PancakeSwap V2's own token/WBNB pair (factory getPair) · GMGN filter (gmgn.mjs) ·
//   · a full buy → approve → sell simulation FROM OUR OWN WALLET on the live chain (sim.mjs: same block and next block) must pass with a total
//     round-trip loss ≤ maxLossPct. Any failure → no buy, reason recorded.
// SELLING: always the whole coin balance; minimum BNB back = a fresh simulated sale × (1 − slippage), slippage 15% → 25% → 40% → 60% across tries
// (Solana: 15/25/40 then 40/60). If the curve sale fails because the coin has graduated, the next try goes through PancakeSwap V2 (approval first).
// NONCES (one wallet, one queue): every transaction goes through one sender; a slow transaction is REPLACED with the same nonce at a higher gas price
// (bounded), never followed by a new nonce while it is unresolved. A buy that is still unmined after 3 tries is cancelled (0-value to ourselves).
import { readFileSync, writeFileSync, renameSync, appendFileSync, existsSync } from "node:fs";
import { A } from "./config.mjs"; import { P, call, rpc, hex, word, big, addr } from "./rpc.mjs"; import { px } from "./prices.mjs"; import { sellCheck } from "./sim.mjs";
import { T } from "./config.mjs"; import { decode } from "./flap.mjs";
export const MIG_PAUSE = "a sale is waiting for the coin's PancakeSwap pool (Flap curve finished) — coin still held";
export const CHECK_PAUSE = "a sale was refused by our own price check — retrying; coin still held";
export const TCFG = { stakeUsd: 3, buySlip: 20, sellSlips: [15, 25, 40, 60], maxTaxBps: 300, maxLossPct: 9, reserveBnb: 0.004, gasMult: 1.2, sellGasMult: 1.5, minGwei: 0.1, maxGwei: 3,
  replaceAfterMs: 8000, maxReplace: 3, txMaxMs: 60000, pollMs: 300, entryDeadlineMs: 3000, posFile: "position.json", migratorOk: ["1"] };
const NATIVE = "0x0000000000000000000000000000000000000000", HELPER = "0x00000000000000000000000000000000000ba1a5", HELPER_CODE = "0x6000353160005260206000f3";
const pad = (x) => BigInt(x).toString(16).padStart(64, "0"), padA = (a) => a.toLowerCase().replace("0x", "").padStart(64, "0");
const flapSwap = (inTok, outTok, amt, minOut) => "0x" + "ef7ec2e7" + pad(32) + padA(inTok) + padA(outTok) + pad(amt) + pad(minOut) + pad(160) + pad(0);
const v2Buy = (minOut, token, to, dl) => "0x" + "b6f9de95" + pad(minOut) + pad(128) + padA(to) + pad(dl) + pad(2) + padA(A.WBNB) + padA(token);
const v2Sell = (amt, minOut, token, to, dl) => "0x" + "791ac947" + pad(amt) + pad(minOut) + pad(160) + padA(to) + pad(dl) + pad(2) + padA(token) + padA(A.WBNB);
const approveData = (spender, amt) => "0x" + "095ea7b3" + padA(spender) + pad(amt);
const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const bnbOf = (wei) => Number(BigInt(wei)) / 1e18;

/** one wallet → one sender: nonce order, broadcasting to Chainstack + Alchemy, same-nonce replacement */
export class Sender {
  constructor(wallet, log) { this.w = wallet; this.address = wallet.address.toLowerCase(); this.log = log; this.nonce = null; this.chain = Promise.resolve(); this.stuck = null; }
  async sync() { this.nonce = Number(BigInt(await rpc("eth_getTransactionCount", [this.address, "pending"], { pub: false }))); return this.nonce; }
  async gasPrice(mult) { let g = 0n; try { g = BigInt(await rpc("eth_gasPrice", [], { pub: false })); } catch {} const min = BigInt(Math.round(TCFG.minGwei * 1e9)), max = BigInt(Math.round(TCFG.maxGwei * 1e9));
    g = (g * BigInt(Math.round(mult * 100))) / 100n; return g < min ? min : g > max ? max : g; }
  async broadcast(raw) { const outs = await Promise.allSettled([P.cs, P.alc].filter(Boolean).map((p) => call(p, "eth_sendRawTransaction", [raw], 6000)));
    const ok = outs.find((o) => o.status === "fulfilled"); if (ok) return ok.value; const msg = outs.map((o) => String(o.reason?.message || "")).join(" | ");
    if (/already known|known transaction/i.test(msg)) return null; const e = new Error(msg.slice(0, 200)); e.nonceLow = /nonce too low/i.test(msg); throw e; }
  async receipt(hash) { try { return await rpc("eth_getTransactionReceipt", [hash], { pub: false, timeout: 4000 }); } catch { return null; } }
  /** send a transaction and wait for it to be mined; returns { receipt, hash, nonce, gasWei, hashes } or throws. Calls are queued (one nonce at a time). */
  send(tx, { mult = TCFG.gasMult, cancelBuy = false, label = "tx" } = {}) { const run = this.chain.then(() => this._send(tx, { mult, cancelBuy, label })); this.chain = run.catch(() => {}); return run; }
  async _send(tx, { mult, cancelBuy, label }) {
    if (this.nonce == null) await this.sync(); const nonce = this.nonce; let gp = await this.gasPrice(mult); const hashes = [], t0 = Date.now(); let cur = tx, lastSent = 0, tries = 0;
    const sign = async (t, g) => this.w.signTransaction({ type: 0, chainId: 56, nonce, to: t.to, data: t.data || "0x", value: BigInt(t.value || 0), gasLimit: BigInt(t.gas || 900000), gasPrice: g });
    while (true) {
      if (Date.now() - lastSent >= TCFG.replaceAfterMs && tries <= TCFG.maxReplace) {
        if (tries) { gp = (gp * 13n) / 10n; const max = BigInt(Math.round(TCFG.maxGwei * 1e9)); if (gp > max) gp = max; if (cancelBuy && tries === TCFG.maxReplace) cur = { to: this.address, value: 0, data: "0x", gas: 21000 }; }
        const raw = await sign(cur, gp); const h = (await import("ethers")).keccak256(raw);
        try { await this.broadcast(raw); } catch (e) { if (e.nonceLow) { /* nonce already used: one of our earlier hashes may be mined */ if (!hashes.length) { await this.sync(); throw new Error("nonce too low before sending (resynced) — " + label); } } else if (!hashes.length) throw new Error("broadcast failed: " + e.message); }
        hashes.push(h); lastSent = Date.now(); tries++; this.log(`[tx] ${label} nonce ${nonce} sent${tries > 1 ? " (replacement " + (tries - 1) + ")" : ""} gas ${(Number(gp) / 1e9).toFixed(3)} gwei`); }
      for (const h of hashes) { const r = await this.receipt(h); if (r && r.blockNumber) { this.nonce = nonce + 1; this.stuck = null; const gasWei = BigInt(r.gasUsed) * BigInt(r.effectiveGasPrice || gp); return { receipt: r, hash: h, nonce, gasWei, hashes, cancelled: cur.to === this.address && h === hashes.at(-1) && cancelBuy }; } }
      if (Date.now() - t0 > TCFG.txMaxMs) { const latest = Number(BigInt(await rpc("eth_getTransactionCount", [this.address, "latest"], { pub: false }).catch(() => "0x0")));
        if (latest > nonce) { await wait(1500); for (const h of hashes) { const r = await this.receipt(h); if (r && r.blockNumber) { this.nonce = nonce + 1; this.stuck = null; return { receipt: r, hash: h, nonce, gasWei: BigInt(r.gasUsed) * BigInt(r.effectiveGasPrice || gp), hashes }; } } this.nonce = latest; throw new Error("nonce used by a transaction we do not recognise — check the wallet"); }
        this.stuck = `transaction ${label} (nonce ${nonce}) not mined after ${Math.round(TCFG.txMaxMs / 1000)} s`; tries = Math.min(tries, TCFG.maxReplace); if (Date.now() - t0 > TCFG.txMaxMs * 5) throw new Error(this.stuck); }
      await wait(TCFG.pollMs); } }
}

export class Trader {
  constructor({ wallet, sender, engine, dir, flag, log = () => {}, cfg = {}, db, gmgn, ageOf, tokenRow, extra = {} }) {
    Object.assign(this, { w: wallet, tx: sender, engine, dir, flag, log, cfg: { ...TCFG, ...cfg }, db, gmgn, ageOf, tokenRow, extra }); this.address = sender.address; this.p = null; this.bal = null; this.balSlot = 0; this.paused = this.fatal = null; this.pauseKind = null;
    engine.onBuy = (pos) => this.onBuy(pos).catch((e) => { this.log("[bnb] buy path error: " + String(e.message).slice(0, 160)); if (this.p?.state === "checking") { this.p = null; this.persist(); } if (engine.pos && engine.pos.entry == null) engine.buyFailed("internal error: " + String(e.message).slice(0, 60)); });
    engine.onSell = (pos, why) => this.onSell(pos, why).catch((e) => { this.log("[bnb] sell path error: " + String(e.message).slice(0, 160)); this.retrySell("error in the sell path: " + String(e.message).slice(0, 80)); });
    engine.cfg.self = this.address; }
  armed() { try { return existsSync(this.flag) && readFileSync(this.flag, "utf8").trim() === "on"; } catch { return false; } }
  persist() { try { const f = this.dir + "/" + this.cfg.posFile; writeFileSync(f + ".tmp", JSON.stringify(this.p, (k, v) => (typeof v === "bigint" ? v.toString() : v))); renameSync(f + ".tmp", f); return true; } catch (e) { this.log("[bnb] could not save position: " + e.message); this.paused ||= "position file write failed — no new buys"; return false; } }
  rec(file, o) { try { appendFileSync(this.dir + "/" + file, JSON.stringify(o, (k, v) => (typeof v === "bigint" ? v.toString() : v)) + "\n"); return true; } catch (e) { this.fatal = this.paused = "trade history could not be written — no new buys"; return false; } }
  async refreshBal() { try { const b = BigInt(await rpc("eth_getBalance", [this.address, "latest"], { pub: false })); this.balWei = b; this.bal = bnbOf(b); this.balAt = Date.now(); } catch {} return this.bal; }
  async tokenBal(token) { const r = await rpc("eth_call", [{ to: token, data: "0x70a08231" + padA(this.address) }, "latest"], { pub: false }); return big(word(r, 0)); }
  async allowance(token, spender) { const r = await rpc("eth_call", [{ to: token, data: "0xdd62ed3e" + padA(this.address) + padA(spender) }, "latest"], { pub: false }); return big(word(r, 0)); }
  /** which way can this coin be traded right now? { route, pool } or { why } */
  async routeOf(token, buying) { const r = this.tokenRow(token); if (!r) return { why: "coin not in the token database" };
    if (buying && r.tax_bps != null && r.tax_bps > this.cfg.maxTaxBps) return { why: `coin tax ${(r.tax_bps / 100).toFixed(1)}% (max ${this.cfg.maxTaxBps / 100}%)` }; /* Flap's tax also applies on PancakeSwap after graduation */
    if (r.graduated) { const pair = addr(word(await rpc("eth_call", [{ to: A.V2_FACTORY, data: "0xe6a43905" + padA(token) + padA(A.WBNB) }, "latest"], { pub: false }), 0));
      if (pair === NATIVE) return { why: "graduated, but no PancakeSwap V2 WBNB pair (other DEX not enabled yet)" }; if (r.pool && pair !== r.pool) return { why: "graduated pool is not PancakeSwap V2's own WBNB pair" }; return { route: "v2", pool: pair, spender: A.V2_ROUTER }; }
    if (buying) { if ((r.quote || NATIVE) !== NATIVE) return { why: "curve coin not quoted in BNB" }; if (!this.cfg.migratorOk.includes(String(r.migrator ?? ""))) return { why: `graduation route not verified (migrator ${r.migrator ?? "unknown"})` };
      if (r.tax_bps == null) return { why: "coin tax not known" }; if (r.tax_bps > this.cfg.maxTaxBps) return { why: `coin tax ${(r.tax_bps / 100).toFixed(1)}% (max ${this.cfg.maxTaxBps / 100}%)` }; }
    return { route: "flap", spender: A.FLAP }; }
  status() { const p = this.p, ep = this.engine.pos; return { armed: this.armed(), paused: this.paused || this.tx.stuck, bal: this.bal, address: this.address, dayPnl: this.engine.dayPnl,
    open: p ? { mint: p.mint, sym: p.sym, state: p.state, route: p.route, entry: ep?.entry ?? p.entry, last: ep?.last ?? null, high: ep?.high ?? null, fillT: p.fillT, stakeBnb: p.spentWei ? bnbOf(p.spentWei) : null, stakeUsd: p.stakeUsd, tokens: p.tokens, book: p.signal?.early ? p.signal.book + "+early" : p.signal?.book, exitWhy: ep?.exitWhy || p.exitWhy || null, created: p.created, buyHash: p.buyHash } : null }; }

  async onBuy(pos) { const sg = pos.sig, now = Date.now(), mint = pos.mint;
    if (this.p) return this.engine.buyFailed("slot busy");
    if (this.paused || this.tx.stuck) return this.engine.buyFailed("wallet paused: " + (this.paused || this.tx.stuck));
    this.p = { mint, state: "checking", signal: sg, t0: now, created: sg.created ?? null, stakeUsd: this.cfg.stakeUsd }; const p = this.p;
    const fail = (why, extra = {}) => { this.rec("orders.jsonl", { kind: "buy-refused", mint, t: Date.now(), why, book: sg.early ? sg.book + "+early" : sg.book, early: sg.early ? sg.early : undefined, ...extra }); if (this.p === p) this.p = null; this.engine.buyFailed("not sent: " + why); return null; };
    /* 21 Dec 2026 15:45 OWNER "go": drop the slow+early book (paper 24 h: 19 trades, 3 won, −$9.50). A young coin's slow signal still buys if another
       book also matched it (that book's name is used); a slow-only signal on a coin under 30 min is refused. Older coins' slow book is unchanged. */
    if (sg.early && sg.book === "slow" && this.cfg.dropSlowEarly) { const other = (sg.matches || []).find((b) => b !== "slow" && !this.engine.suspended?.has?.(b)); if (!other) return fail("slow+early book dropped (owner 21 Dec)"); sg.book = other; }
    const rt = await this.routeOf(mint, true); if (!rt.route) return fail(rt.why); p.route = rt.route; p.pool = rt.pool ?? null; p.spender = rt.spender;
    if (!(px.bnb > 0)) return fail("BNB price unknown"); const stakeWei = BigInt(Math.round((this.cfg.stakeUsd / px.bnb) * 1e18)); const armed = this.armed(), paper = !armed && !!this.cfg.paper; await this.refreshBal();
    if (armed && !(this.balWei >= stakeWei + BigInt(Math.round(this.cfg.reserveBnb * 1e18)))) return fail(`wallet too low (${this.bal?.toFixed(4)} BNB; needs stake + ${this.cfg.reserveBnb} BNB for fees)`);
    const ageH = sg.created ? (now - sg.created) / 3600e3 : 999; const t1 = Date.now();
    const [gm, sim] = await Promise.all([sg.manual || (sg.early && !paper) ? null : this.gmgn.check(mint, ageH) /* 20 Dec owner: paper → the GMGN filter applies to every coin, young ones too */, sellCheck({ route: rt.route, token: mint, wallet: this.address, stakeWei })]); p.simMs = Date.now() - t1;
    if (gm) return fail("GMGN: " + gm, { gmgn: true, simOk: !!sim?.ok, simLossPct: sim?.lossPct ?? null, simReason: sim?.reason ?? null, route: rt.route }); if (!sim?.ok) return fail("sale test failed: " + (sim?.reason || "no answer"), { sim });
    /* 17 Dec 11:25 fault fix: 祥绵绵 was bought at 18.4x the signal price (the price jumped between signal and buy) and lost 73% in 8 s. Refuse when the price
       our buy would actually get is more than 30% above the signal price. */
    { const tok = Number(BigInt(sim.tokensOut ?? 0)) / 1e18, paid = tok > 0 ? this.cfg.stakeUsd / tok : null;
      if (sg.price > 0 && paid && paid > sg.price * 1.3) return fail(`price already ${Math.round((paid / sg.price - 1) * 100)}% above the signal (max 30%)`, { sim, paidVsSignal: +(paid / sg.price).toFixed(2) }); }
    if (sim.lossPct > this.cfg.maxLossPct) return fail(`sale test: buy+sell would lose ${sim.lossPct.toFixed(1)}% (max ${this.cfg.maxLossPct}%)`, { sim });
    if (Date.now() - (sg.recv ?? now) > this.cfg.entryDeadlineMs) return fail(`checks took too long (${Date.now() - (sg.recv ?? now)} ms; max ${this.cfg.entryDeadlineMs})`);
    if (paper) { /* 20 Dec 2026 OWNER 18:56: "go paper trading and go for all coins" — every check above passed, so open a PAPER position instead of sending.
       Entry = the first trade print ≥250 ms after the signal (engine.mark); sale = the latest print 300 ms after the exit decision, minus this coin's own
       simulated round-trip loss (fees + price impact, measured from our wallet just now) and $0.06 network fees. Written to paper*.jsonl only. */
      const w4 = this.cfg.features ? (() => { try { return this.cfg.features(mint, sg.recv ?? now); } catch { return null; } })() : null;
      /* 21 Dec 2026 15:45 OWNER "go" (paper 24 h: buy pressure 60%+ → +$18.00 on 39 trades, under 60% → −$12.18 on 17): skip a paper buy when buy USD
         was under 60% of all USD traded on the coin in the 60 s before the signal. */
      if (this.cfg.minPressure > 0 && w4 && !((w4.pressure ?? 0) >= this.cfg.minPressure)) return fail(`buy pressure ${w4.pressure ?? 0}% in the 60 s before the signal (needs ${this.cfg.minPressure}%+)`, { w4, paper: true });
      Object.assign(pos, { paper: true, paperFrom: Date.now(), paperSim: sim.lossPct, paperRoute: rt.route, w4, nw: !!this.cfg.nwExit });
      /* 21 Dec 15:45 OWNER: "do different parameters… $50 and $100 per coin as well" — the same buy→sell simulation from our wallet at $50 and $100
         (the simulation funds the wallet itself), so each paper trade also carries that size's own round-trip loss (fees + price impact). */
      if (this.cfg.paperStakes?.length) { pos.paperSims = {}; for (const usd of this.cfg.paperStakes) { const w = BigInt(Math.round((usd / px.bnb) * 1e18));
        sellCheck({ route: rt.route, token: mint, wallet: this.address, stakeWei: w }).then((r) => { pos.paperSims[usd] = r?.ok ? { lossPct: r.lossPct, tokensOut: r.tokensOut } : { fail: r?.reason || "no answer" }; }).catch(() => { pos.paperSims[usd] = { fail: "error" }; }); } } this.engine.bought(mint, Date.now()); /* 20 Dec 21:25 fault fix: paper obeys the same once-per-coin-per-day and hourly limits as a real buy (BIBI was paper-bought 4 times) */
      this.rec("paper-open.jsonl", { t: Date.now(), mint, sym: this.tokenRow(mint)?.symbol || null, book: sg.early ? sg.book + "+early" : sg.book, early: sg.early || undefined, created: sg.created ?? null, sigPrice: sg.price, route: rt.route, simLossPct: sim.lossPct, w4 });
      if (this.p === p) this.p = null; this.log(`[bnb] PAPER BUY ${this.tokenRow(mint)?.symbol || mint.slice(0, 8)} · ${sg.book}${sg.early ? "+early" : ""}${w4?.all4 ? " · 4-way" : ""}`);
      setTimeout(() => { if (this.engine.pos === pos && pos.entry == null) this.engine.buyFailed("paper: no trade print in 5 min after the signal"); }, 300e3); return null; }
    if (!armed) return fail("NOT ARMED — every check passed; would have bought (dry run)", { dry: true, route: rt.route, simLossPct: sim.lossPct, simMs: p.simMs });
    const minOut = (BigInt(sim.tokensOut) * BigInt(100 - this.cfg.buySlip)) / 100n, dl = Math.floor(Date.now() / 1000) + 120;
    const data = rt.route === "flap" ? flapSwap(NATIVE, mint, stakeWei, minOut) : v2Buy(minOut, mint, this.address, dl);
    p.state = "buying"; p.stakeWei = stakeWei; p.simLossPct = sim.lossPct; p.balBefore = this.bal; this.persist(); this.engine.bought(mint, Date.now());
    let res; try { res = await this.tx.send({ to: rt.spender, data, value: stakeWei, gas: 900000 }, { cancelBuy: true, label: "buy " + mint.slice(0, 8) }); }
    catch (e) { this.rec("orders.jsonl", { kind: "buy-error", mint, t: Date.now(), why: String(e.message).slice(0, 200) }); this.paused = /recognise/.test(e.message) ? e.message : this.paused; this.p = null; this.persist(); this.engine.buyFailed("not sent: " + String(e.message).slice(0, 80)); return; }
    p.buyHash = res.hash; p.buyHashes = res.hashes; p.gasWei = res.gasWei; p.buySlot = Number(BigInt(res.receipt.blockNumber));
    if (res.receipt.status !== "0x1" || res.cancelled) { this.rec("orders.jsonl", { kind: "buy-failed", mint, t: Date.now(), hash: res.hash, cancelled: !!res.cancelled, gasBnb: bnbOf(res.gasWei) });
      this.engine.cost((bnbOf(res.gasWei) * px.bnb) / 57, "failed buy fees"); this.p = null; this.persist(); this.engine.buyFailed(res.cancelled ? "buy too slow — cancelled" : "buy reverted on chain"); return; }
    const got = this.fromReceipt(res.receipt, mint); p.tokensRaw = got.tokensRaw; p.tokens = Number(got.tokensRaw) / 1e18; p.spentWei = stakeWei; p.entry = got.price ?? (p.tokens > 0 ? (bnbOf(stakeWei) * px.bnb) / p.tokens : null);
    p.fillT = Date.now(); p.state = "open"; p.sym = this.tokenRow(mint)?.symbol || null; this.persist();
    this.rec("orders.jsonl", { kind: "buy", mint, t: p.fillT, hash: res.hash, route: p.route, tokens: p.tokens, entry: p.entry, spentBnb: bnbOf(stakeWei), gasBnb: bnbOf(res.gasWei), landMs: p.fillT - (sg.recv ?? p.t0), simMs: p.simMs, book: sg.early ? sg.book + "+early" : sg.book, early: sg.early ? sg.early : undefined });
    this.log(`[bnb] BOUGHT ${p.sym || mint.slice(0, 8)} via ${p.route} · ${p.tokens.toFixed(0)} tokens · $${(bnbOf(stakeWei) * px.bnb).toFixed(2)} · ${p.fillT - (sg.recv ?? p.t0)} ms from signal`);
    this.engine.filled(p.entry, p.fillT, { buySlot: p.buySlot }); this.approve(p).catch(() => {}); }
  /** tokens we received (Transfer logs to us) and the trade price, computed the same way as the feed's prints */
  fromReceipt(r, mint) { let tokensRaw = 0n, price = null; const me = padA(this.address);
    for (const l of r.logs || []) { if (l.address.toLowerCase() === mint && l.topics?.[0] === TRANSFER && l.topics[2]?.toLowerCase().endsWith(me)) tokensRaw += big(l.data.slice(2, 66));
      const ev = decode({ ...l, blockNumber: r.blockNumber, transactionHash: r.transactionHash, blockHash: r.blockHash });
      if (ev?.k === "buy" && ev.token === mint && px.bnb > 0) { const tok = Number(ev.tokRaw) / 1e18; if (tok > 0) price = ((Number(ev.qRaw) / 1e18) * px.bnb) / tok; }
      if (ev?.k === "v2swap" && this.p?.pool === ev.pool && px.bnb > 0) { const is0 = mint < A.WBNB, tok = Number(is0 ? ev.a0Out : ev.a1Out) / 1e18, bnb = Number(is0 ? ev.a1In : ev.a0In) / 1e18; if (tok > 0) price = (bnb * px.bnb) / tok; } }
    return { tokensRaw, price }; }
  async approve(p, spender = p.spender) { if (!p?.tokensRaw) return; const have = await this.allowance(p.mint, spender).catch(() => 0n); if (have >= BigInt(p.tokensRaw)) { p.approved = spender; return; }
    const res = await this.tx.send({ to: p.mint, data: approveData(spender, BigInt(p.tokensRaw) * 2n), gas: 120000 }, { label: "approve " + p.mint.slice(0, 8) }); p.gasWei = BigInt(p.gasWei || 0) + res.gasWei; if (res.receipt.status === "0x1") p.approved = spender; this.persist(); }
  retrySell(why, fast = false) { const p = this.p; if (p) { p.lastSellErr = why; p.state = "open"; this.persist(); } this.engine.exitFailed(Date.now(), fast); }
  /** simulated BNB back for selling `amt` now, from our wallet (no overrides except a read-only balance helper) */
  async quoteSell(route, token, amt) { const dl = Math.floor(Date.now() / 1000) + 120, spender = route === "flap" ? A.FLAP : A.V2_ROUTER;
    const data = route === "flap" ? flapSwap(token, NATIVE, amt, 0n) : v2Sell(amt, 0n, token, this.address, dl), bal = { to: HELPER, data: "0x" + padA(this.address) };
    const r = await rpc("eth_simulateV1", [{ blockStateCalls: [{ stateOverrides: { [HELPER]: { code: HELPER_CODE } }, calls: [bal, { to: spender, data }, bal].map((c) => ({ from: this.address, value: "0x0", gas: hex(1500000), ...c })) }], validation: false }, "latest"], { pub: false });
    const c = r?.[0]?.calls; if (!c || c.length !== 3 || c[1].error || !(c[1].status === "0x1" || c[1].status === 1)) return null; return BigInt(c[2].returnData) - BigInt(c[0].returnData); }

  async paperSell(pos, why) { await wait(300); const E = this.engine, now = Date.now(); const pxNow = E.pos && E.pos.mint === pos.mint ? E.pos.lastRaw ?? E.pos.last : pos.lastRaw ?? pos.last;
    const ratio = pxNow > 0 && pos.entry > 0 ? pxNow / pos.entry : 1, loss = Math.max(0, pos.paperSim ?? 3) / 100, pnlUsd = this.cfg.stakeUsd * (ratio * (1 - loss) - 1) - 0.06, sg = pos.sig || {};
    const rec = { paper: true, t: pos.opened, fillT: pos.fillT, exitT: now, heldMs: pos.fillT ? now - pos.fillT : null, mint: pos.mint, sym: this.tokenRow(pos.mint)?.symbol || null, created: sg.created ?? null, book: sg.early ? sg.book + "+early" : sg.book,
      early: sg.early || undefined, entry: pos.entry, high: pos.high ?? null, sellPrice: pxNow ?? null, highX: pos.high && pos.entry ? +(pos.high / pos.entry).toFixed(2) : null, simLossPct: pos.paperSim ?? null, route: pos.paperRoute ?? null,
      pnlUsd: +pnlUsd.toFixed(3), pct: +((100 * pnlUsd) / this.cfg.stakeUsd).toFixed(1), why: pos.exitWhy || why, landMs: pos.paperFillLagMs ?? null, w4: pos.w4 ?? null, sigPrice: sg.price ?? null, nw: pos.nwLog ?? undefined };
    /* $50 / $100 what-if: same entry and sale prices, that size's own simulated round-trip loss, same $0.06 fees. null = that size's simulation failed
       or had not answered (the coin could not take that size at the time). */
    if (pos.paperSims) { rec.stakes = {}; for (const [usd, s] of Object.entries(pos.paperSims)) rec.stakes[usd] = s?.lossPct != null ? { lossPct: s.lossPct, pnlUsd: +(Number(usd) * (ratio * (1 - Math.max(0, s.lossPct) / 100) - 1) - 0.06).toFixed(2) } : { fail: s?.fail || "no answer" };
      for (const usd of this.cfg.paperStakes || []) rec.stakes[usd] ??= { fail: "simulation still running at the sale" }; }
    this.rec("paper.jsonl", rec); this.log(`[bnb] PAPER SOLD ${rec.sym || pos.mint.slice(0, 8)}: ${pnlUsd >= 0 ? "+" : ""}$${pnlUsd.toFixed(2)} (${rec.pct}%) · ${rec.why}`);
    if (E.pos && E.pos.mint === pos.mint) E.closed(pnlUsd / 57, now, { paper: true, pnlUsd }); }
  async onSell(pos, why, part = 1) { if (pos?.paper) return part >= 1 ? this.paperSell(pos, why) : undefined; const p = this.p; if (!p) { if (part >= 1 && this.engine.pos) this.engine.closed(0, Date.now(), { note: "no position record" }); return; }
    if (p.state !== "open") { if (part >= 1) this.engine.exitFailed(Date.now(), true); return; } /* a sale (or half sale) already running: ask again in 2 s */
    p.state = "selling"; if (part >= 1) p.exitWhy = why; this.persist(); const t0 = Date.now();
    const retry = (w, fast = false) => { if (part >= 1) return this.retrySell(w, fast); p.state = "open"; p.lastSellErr = w; this.persist(); this.log("[bnb] half sale not done: " + w); };
    let rt = await this.routeOf(p.mint, false); if (!rt.route) { this.paused = MIG_PAUSE; this.pauseKind = "migration"; return retry(rt.why, true); }
    if (rt.route !== p.route) { this.log(`[bnb] ${p.sym || p.mint.slice(0, 8)} graduated while held → selling on PancakeSwap V2`); p.route = rt.route; p.pool = rt.pool; p.spender = rt.spender; p.migrated = true; }
    const held = await this.tokenBal(p.mint); if (held === 0n) return this.finish(p, 0n, 0n, "no coins left in the wallet");
    const amt = part >= 1 ? held : (held * BigInt(Math.round(part * 1000))) / 1000n;
    if ((await this.allowance(p.mint, rt.spender).catch(() => 0n)) < amt) { p.tokensRaw = held; try { await this.approve(p, rt.spender); } catch (e) { return retry("approval failed: " + e.message.slice(0, 60), true); } }
    const k = Math.min(p.sellTries || 0, this.cfg.sellSlips.length - 1), slip = this.cfg.sellSlips[k];
    let quote = null; try { quote = await this.quoteSell(rt.route, p.mint, amt); } catch {}
    if (quote == null || quote <= 0n) { p.sellTries = (p.sellTries || 0) + 1; if (rt.route === "flap") { /* curve may have just finished: let the feed register the graduation */ this.paused = MIG_PAUSE; this.pauseKind = "migration"; }
      else { this.paused = CHECK_PAUSE; this.pauseKind = "migration"; } this.rec("orders.jsonl", { kind: "sell-sim-failed", mint: p.mint, t: Date.now(), route: rt.route }); return retry("sale simulation failed", true); }
    const minOut = (quote * BigInt(100 - slip)) / 100n, dl = Math.floor(Date.now() / 1000) + 120; const balBefore = BigInt(await rpc("eth_getBalance", [this.address, "latest"], { pub: false }));
    const data = rt.route === "flap" ? flapSwap(p.mint, NATIVE, amt, minOut) : v2Sell(amt, minOut, p.mint, this.address, dl);
    let res; try { res = await this.tx.send({ to: rt.spender, data, gas: 900000 }, { mult: this.cfg.sellGasMult, label: "sell " + p.mint.slice(0, 8) }); }
    catch (e) { p.sellTries = (p.sellTries || 0) + 1; this.rec("orders.jsonl", { kind: "sell-error", mint: p.mint, t: Date.now(), why: String(e.message).slice(0, 200) }); return retry("send failed: " + e.message.slice(0, 60)); }
    p.gasWei = BigInt(p.gasWei || 0) + res.gasWei; (p.sellHashes ||= []).push(res.hash);
    if (res.receipt.status !== "0x1") { p.sellTries = (p.sellTries || 0) + 1; this.rec("orders.jsonl", { kind: "sell-reverted", mint: p.mint, t: Date.now(), hash: res.hash, slip }); this.persist(); return retry(`sale reverted (slippage ${slip}%)`); }
    const balAfter = BigInt(await rpc("eth_getBalance", [this.address, res.receipt.blockNumber], { pub: false }).catch(() => hex(balBefore)));
    const backWei = balAfter - balBefore + res.gasWei; this.paused = this.pauseKind ? null : this.paused; this.pauseKind = null;
    this.rec("orders.jsonl", { kind: part >= 1 ? "sell" : "sell-part", mint: p.mint, t: Date.now(), hash: res.hash, route: rt.route, backBnb: bnbOf(backWei), slip, sellMs: Date.now() - t0, why });
    if (part < 1) { p.partBackWei = BigInt(p.partBackWei || 0) + backWei; p.state = "open"; this.persist(); return; }
    return this.finish(p, backWei, BigInt(res.receipt.blockNumber), why); }
  sellPart(frac) { const p = this.p; if (!p || p.state !== "open") return { ok: false, why: "no open coin" }; this.onSell(this.engine.pos, "sold half by hand", frac).catch((e) => this.log("[bnb] half sale error: " + e.message)); return { ok: true, why: "half sale sent" }; }
  finish(p, backWei, block, why) { const totalBack = backWei + BigInt(p.partBackWei || 0), spent = BigInt(p.spentWei || 0), gas = BigInt(p.gasWei || 0);
    const pnlBnb = bnbOf(totalBack) - bnbOf(spent) - bnbOf(gas), pnlUsd = pnlBnb * px.bnb, ep = this.engine.pos, now = Date.now(), sg = p.signal || {};
    const rec = { id: p.buyHash, t: p.t0, fillT: p.fillT, exitT: now, mint: p.mint, sym: p.sym, created: p.created, route: p.route, migrated: !!p.migrated, why, entry: p.entry, high: ep?.high ?? null, exitRef: ep?.exitRef ?? null,
      spentBnb: bnbOf(spent), backBnb: bnbOf(totalBack), gasBnb: bnbOf(gas), pnlBnb, pnlUsd, pct: spent > 0n ? (100 * pnlBnb) / bnbOf(spent) : null, bnbUsd: px.bnb, heldMs: p.fillT ? now - p.fillT : null,
      landMs: p.fillT && sg.recv ? p.fillT - sg.recv : null, simLossPct: p.simLossPct, buyHash: p.buyHash, sellHashes: p.sellHashes, buySlot: p.buySlot, sellBlock: Number(block), tokens: p.tokens, signal: sg };
    if (!this.rec("trades.jsonl", rec)) return; this.log(`[bnb] SOLD ${p.sym || p.mint.slice(0, 8)}: ${pnlUsd >= 0 ? "+" : ""}$${pnlUsd.toFixed(2)} (${rec.pct?.toFixed(1)}%) · ${why}`);
    this.p = null; this.persist(); if (this.engine.pos && this.engine.pos.mint === p.mint) this.engine.closed(pnlUsd / 57, now, { pnlUsd }); else this.engine.dayPnl += pnlUsd / 57; return rec; }
  /** after a restart: settle a half-finished buy, or put the held coin back under the engine's exit rules */
  async init() { const f = this.dir + "/" + this.cfg.posFile; if (!existsSync(f)) return "no open position"; let p; try { p = JSON.parse(readFileSync(f, "utf8")); } catch { this.paused = "position file unreadable — no new buys"; return this.paused; } if (!p) return "no open position";
    this.p = p; await this.tx.sync().catch(() => {});
    if (p.state === "checking") { this.p = null; this.persist(); return "an unsent buy was dropped"; }
    if (p.state === "buying") { for (const h of p.buyHashes || [p.buyHash].filter(Boolean)) { const r = await this.tx.receipt(h); if (r?.status === "0x1") { const got = this.fromReceipt(r, p.mint); p.tokensRaw = got.tokensRaw; p.tokens = Number(got.tokensRaw) / 1e18; p.entry = got.price; p.fillT = Date.now(); p.state = "open"; p.buySlot = Number(BigInt(r.blockNumber)); } }
      if (p.state === "buying") { const held = await this.tokenBal(p.mint).catch(() => 0n); if (held > 0n) { p.tokensRaw = held; p.tokens = Number(held) / 1e18; p.state = "open"; p.fillT = Date.now(); p.entry ||= (bnbOf(p.stakeWei || 0) * px.bnb) / p.tokens; } else { this.p = null; this.persist(); return "a buy in flight at restart did not land"; } } }
    if (p.state === "selling") p.state = "open";
    this.persist(); this.engine.restore({ mint: p.mint, sig: p.signal, entry: p.entry, fillT: p.fillT, buySlot: p.buySlot, exitWhy: p.exitWhy || null, opened: p.t0 }); this.approve(p).catch(() => {});
    return `holding ${p.sym || p.mint.slice(0, 8)} — exit rules active`; }
  observe() {}
}
