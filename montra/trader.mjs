// MONTRA LIVE TRADER (owner 7 Dec 2026 08:44 and 11:46 UK: "start very small, buy and sell, see if it works… Go build everything").
// A separate small program from the recorder. It watches the chain itself, several times a second, for Montra launches whose creator bought
// MIN_DEV+ HYPE in the launch transaction, and trades the paper rule: buy STAKE HYPE at once, sell everything at TARGET× the buy price, or after
// MAX_S seconds, whichever comes first. No stop.
//
// SAFETY, in this order:
//   * It starts in DRY mode: every decision is made and logged, nothing is sent. LIVE trading starts only when the owner presses the button on the
//     page (that writes trader-switch.json) AND a key file exists that only the owner put there (/root/montra-data/trader.key). The key is read
//     into memory, never printed, logged, saved elsewhere or sent anywhere.
//   * It can only send to three kinds of address: the Universal Router (buy / sell), Permit2 (allow the router to take a token we are selling) and
//     a token we hold (approve Permit2). There is no transfer or withdrawal code in this file at all.
//   * Hard caps that settings cannot lift: stake ≤ 1 HYPE, open positions ≤ 5. Daily stop: no new buys once the day's result is −DAY_STOP HYPE.
//   * "off" stops new buys; positions already open are still sold by the rule. "Sell everything" sells all open positions at once.
import { readFileSync, writeFileSync, renameSync, mkdirSync } from "node:fs";
import { UR, PERMIT2, HOOK, CHAIN_ID, buyCall, sellCall, approveCall, permit2ApproveCall, quoteBuy, quoteSell, PM2, VAULT2, ROUTER2, buyCall2, sellCall2 } from "./live.mjs";
import { addressOf, signTx } from "./evm.mjs";

const E = process.env, num = (v, d) => (v == null || v === "" || isNaN(Number(v)) ? d : Number(v));
const RPC = E.ELYS_RPC || "https://rpc.elysium.kinetiq.xyz", PM = "0xe2e105d3f7209a9da11f83ccf3e7398a753823f1", DIR = E.MONTRA_DIR || "/root/montra-data";
const STAKE = Math.min(1, num(E.MONTRA_LIVE_STAKE, 0.17)), MIN_DEV = num(E.MONTRA_LIVE_MIN_DEV, 20), MAX_OPEN = Math.min(5, num(E.MONTRA_LIVE_MAX_OPEN, 3)), DAY_STOP = num(E.MONTRA_LIVE_DAY_STOP, 0); // 0 = no daily stop (owner 8 Dec 04:35 UK: "Don't have any stop loss, let's just see what happens" — the wallet balance is the only limit) · before that: // owner 8 Dec 04:24 UK, after 4 of 4 real test round trips worked: "let's do $10 a trade then, for now" + "20 plus with 1.5x sells" → 0.17 HYPE a buy, sell at 1.5×, day stop 0.5 HYPE
const TARGET = num(E.MONTRA_LIVE_TARGET, 1.5), MAX_S = num(E.MONTRA_LIVE_MAX_S, 1800), POLL_MS = num(E.MONTRA_LIVE_POLL_MS, 400);
const MAX_LATE_BLOCKS = num(E.MONTRA_LIVE_MAX_LATE, 50), MAX_UP = num(E.MONTRA_LIVE_MAX_UP, 1.5); // not bought if seen 5 s+ after launch, or the price is already 1.5× the price right after the creator's buy
const TEST_MIN_DEV = num(E.MONTRA_TEST_MIN_DEV, 0.5), TEST_S = num(E.MONTRA_TEST_S, 30); // 8 Dec 03:29 UK owner go: 0.5+ HYPE and 30 s (was 4+ and 60 s) so the round trips come in minutes — "get the buy and sells going the quickest possible way"
// SECOND LAUNCHPAD (owner 8 Dec 12:00 UK: "as long as we can buy and sell, what's the issue… come in early, buy it, come out"): for now ONLY a button-started test — TEST_STAKE HYPE round trips on launches
// there whose creator bought TEST2_MIN_DEV+ HYPE, bought as soon as the launch is seen, sold at TEST2_TARGET× or after TEST2_S seconds, one at a time. No standing rule trades there yet. Positions carry v: 2.
const TEST_STAKE = Math.min(0.2, num(E.MONTRA_TEST_STAKE, 0.05)), TEST2_MIN_DEV = num(E.MONTRA_TEST2_MIN_DEV, 20), TEST2_S = num(E.MONTRA_TEST2_S, 1800), TEST2_TARGET = num(E.MONTRA_TEST2_TARGET, 3);
// 9 Dec 14:06 UK owner go ("do it live at that price to see what happens"): the launchpad-2 test becomes up to TEST2_MAX real round trips at TEST2_STAKE HYPE, sold at 3× or after 30 min (the paper book's 3x rule),
// up to TEST2_OPEN held at once so 20 trades do not take all day. Before: 4 trades, 0.05 HYPE, 2× or 60 s, one at a time. Still button-started only; no standing rule trades there.
const TEST2_STAKE = Math.min(0.05, num(E.MONTRA_TEST2_STAKE, 0.03)), TEST2_MAX = 20, TEST2_OPEN = Math.min(3, num(E.MONTRA_TEST2_OPEN, 3));
// original note: // owner 8 Dec 02:55 UK: "let's do test 4… make sure the buys are working and the sells are working" — a few real 0.05 HYPE round trips on the busiest signal (creator bought 4+ HYPE), one at a time, sold at the target or after 60 s; started only by his button, ends by itself
const TGT = `${TARGET}x target`;
const SLIP_BUY = 0.15, SLIP_SELL = 0.25, RESERVE = 0.05, MAX_FEE = BigInt(Math.round(num(E.MONTRA_LIVE_MAX_FEE_GWEI, 3) * 1e9)), TIP = BigInt(Math.round(num(E.MONTRA_LIVE_TIP_GWEI, 0) * 1e9));
const T_INIT = "0xdd466e674ea557f56295e2d0218a125ea4b4f0f6f3307b95f85e6110838d6438", T_SWAP = "0x40e9cecb9f5f1f1c5b9c97dec2917b7ee92e57ba5563708daca94dd84ad7112f", T_XFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef", ZERO_T = "0x" + "0".repeat(64);
const nap = (ms) => new Promise((r) => setTimeout(r, ms)), hex = (n) => "0x" + BigInt(n).toString(16), int = (h) => parseInt(h, 16), now = () => Date.now() / 1000;
const words = (d) => { const o = []; for (let i = 2; i < d.length; i += 64) o.push(d.slice(i, i + 64)); return o; }, sInt = (w) => { const v = BigInt("0x" + w); return v >> 255n ? v - (1n << 256n) : v; };
const pad = (a) => a.toLowerCase().replace(/^0x/, "").padStart(64, "0"), toWei = (x) => BigInt(Math.round(x * 1e9)) * 10n ** 9n, tokWei = (x) => BigInt(Math.floor(x)) * 10n ** 18n, fromWei = (w) => Number(BigInt(w)) / 1e18;
const mcOf = (w) => { const p = (Number(BigInt("0x" + w)) / 2 ** 96) ** 2; return p > 0 ? 1e9 / p : null; };
const ukDay = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
let rid = 0;
// Two lines to the chain (owner 8 Dec 11:16 UK "Yeah, I think it's good"): the free public RPC, and — if the owner has put one in rpc.url — a private RPC address with his own key.
// The private line carries what must not be refused: buys, approvals, sells and the reads around them. Watching for launches (block number + logs, 5 requests a second) stays on the public line so
// the private allowance is not used up. Whichever line refuses or fails, the request is tried once on the other. The private address is never logged, saved or sent anywhere else.
let PRIV = null; const LIMITED = /rate limit|too many|quota|exceeded|unauthori[sz]ed|forbidden|api key/i, lineStat = { priv: 0, pub: 0, swap: 0 };
function loadRpc() { try { const v = readFileSync(`${DIR}/rpc.url`, "utf8").trim(); const u = /^(https:\/\/|http:\/\/127\.0\.0\.1)\S+$/.test(v) ? v : /^[A-Za-z0-9_-]{8,}$/.test(v) ? RPC.replace(/\/+$/, "") + "/" + v : null; if (u !== PRIV) { PRIV = u; say(u ? "private RPC line loaded — used for buys, approvals and sells" : "rpc.url is not a web address or a key — staying on the public line"); } } catch (e) { if (PRIV) { PRIV = null; say("private RPC line removed — back on the public line"); } } }
async function ask(url, m, p, ms) { const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++rid, method: m, params: p }), signal: AbortSignal.timeout(ms) }); return r.json(); }
async function raw(m, p, ms = 8000) { if (!PRIV) { lineStat.pub++; return ask(RPC, m, p, ms); } const watch = m === "eth_blockNumber" || m === "eth_getLogs", a = watch ? RPC : PRIV, b = watch ? PRIV : RPC; lineStat[watch ? "pub" : "priv"]++;
  try { const j = await ask(a, m, p, ms); if (!j.error || !LIMITED.test(String(j.error.message))) return j; } catch {} lineStat.swap++; return ask(b, m, p, ms); }
async function rpc(m, p, tries = 2) { for (let i = 0; ; i++) { try { const j = await raw(m, p); if (j.error) throw new Error(String(j.error.message).slice(0, 160)); return j.result; } catch (e) { if (i >= tries - 1) throw e; await nap(250); } } }

// ---------- state ----------
const FILE = `${DIR}/trader.json`, SWITCH = `${DIR}/trader-switch.json`, KEYFILE = `${DIR}/trader.key`;
let S = { v: 1, pos: [], closed: [], log: [], day: { d: ukDay(), pnl: 0, buys: 0, dryPnl: 0, dryBuys: 0 }, stats: { launches: 0, big: 0, bought: 0, skipped: {}, errs: 0 }, total: { pnl: 0, n: 0, won: 0, dryPnl: 0, dryN: 0, dryWon: 0 } };
try { const o = JSON.parse(readFileSync(FILE, "utf8")); if (o && o.v === 1) S = { ...S, ...o }; } catch {}
for (const p of S.pos) { delete p.busy; delete p.nextTry; }
let KEY = null, ADDR = null, nonce = null, chainOk = false, dirty = true, lastSave = 0, lastBal = 0, sw = { mode: "dry" }, cursor = null, head = 0;
const say = (msg) => { const line = `${new Date().toISOString().slice(11, 19)} ${msg}`; console.log(line); S.log.push({ t: now(), msg }); if (S.log.length > 120) S.log.splice(0, S.log.length - 120); dirty = true; };
function save(force) { if (!force && (!dirty || Date.now() - lastSave < 1000)) return; S.t = now(); S.cfg = { stake: STAKE, minDev: MIN_DEV, maxOpen: MAX_OPEN, dayStop: DAY_STOP, target: TARGET, maxS: MAX_S, pollMs: POLL_MS, testMinDev: TEST_MIN_DEV, testS: TEST_S, testStake: TEST_STAKE, test2MinDev: TEST2_MIN_DEV, test2S: TEST2_S, test2Target: TEST2_TARGET, test2Stake: TEST2_STAKE, test2Max: TEST2_MAX, test2Open: TEST2_OPEN }; S.testOn = testOn(); S.line = { priv: !!PRIV, ...lineStat }; S.watch = (S.ban || []).filter((e) => !e.won && now() - e.t < BAN_S).length; S.mode = mode(); S.addr = ADDR; S.hasKey = !!KEY; S.head = head;
  try { mkdirSync(DIR, { recursive: true }); writeFileSync(FILE + ".tmp", JSON.stringify(S)); renameSync(FILE + ".tmp", FILE); dirty = false; lastSave = Date.now(); } catch (e) { console.log("save failed", e.message); } }
function loadKey() { if (KEY) return; try { const k = readFileSync(KEYFILE, "utf8").trim(); ADDR = addressOf(k); KEY = k; nonce = null; say(`wallet key loaded · address ${ADDR}`); } catch (e) { if (e.code !== "ENOENT" && !loadKey.told) { loadKey.told = true; say(`the key file could not be used: ${String(e.message).slice(0, 60)}`); } } }
function readSwitch() { try { const o = JSON.parse(readFileSync(SWITCH, "utf8")); if (o && ["dry", "live", "off"].includes(o.mode)) { if (o.mode !== sw.mode) say(`switch set to ${o.mode.toUpperCase()}`); sw = o; } } catch {}
  if (sw.test?.t && sw.test.t !== S.test?.t && sw.test.n > 0) { S.test = { t: sw.test.t, v: sw.test.v === 2 ? 2 : 1, want: Math.min(sw.test.v === 2 ? TEST2_MAX : 5, Math.floor(sw.test.n)), tries: 0, done: 0, pnl: 0 }; say(`TEST started by the button${S.test.v === 2 ? " · SECOND LAUNCHPAD" : ""} · ${S.test.want} real round trips · ${S.test.v === 2 ? TEST2_STAKE : TEST_STAKE} HYPE each · creator buy ${S.test.v === 2 ? TEST2_MIN_DEV : TEST_MIN_DEV}+ HYPE · ${S.test.v === 2 ? `up to ${TEST2_OPEN} at once` : "one at a time"} · sold at ${S.test.v === 2 ? TEST2_TARGET : TARGET}× or after ${S.test.v === 2 ? TEST2_S : TEST_S} s${KEY && chainOk ? "" : " · waiting: no wallet key loaded"}`); }
  else if (S.test && !S.test.end && !sw.test?.t) endTest("stopped by the button"); }
const test2 = () => S.test?.v === 2;
const testOpen = () => S.pos.some((p) => p.test && p.state !== "closed");
const testOpenN = () => S.pos.filter((p) => p.test && p.state !== "closed").length;
// room for one more test buy: Montra test = one at a time; launchpad-2 test = up to TEST2_OPEN at once, and never more buys than round trips still wanted
const testRoom = (v2) => (v2 ? testOpenN() < TEST2_OPEN && S.test.done + testOpenN() < S.test.want : !testOpen());
const testOn = () => !!(S.test && !S.test.end && sw.test?.t === S.test.t && KEY && chainOk && S.test.done < S.test.want && S.test.tries < S.test.want + 3);
function endTest(why) { if (!S.test || S.test.end) return; S.test.end = now(); say(`TEST ${why} · ${S.test.done} of ${S.test.want} round trips done · ${S.test.tries} buys sent · result ${S.test.pnl >= 0 ? "+" : ""}${S.test.pnl.toFixed(4)} HYPE · the trader is back on its normal rule (${mode().toUpperCase()})`); dirty = true; }
const mode = () => (sw.mode === "live" && (!KEY || !chainOk) ? "dry" : sw.mode); // live needs the key and the right chain; otherwise the trader stays dry
const skip = (why, c) => { S.stats.skipped[why] = (S.stats.skipped[why] || 0) + 1; say(`not bought ${c.token.slice(0, 10)}… (creator ${c.dev.toFixed(1)} HYPE): ${why}`); };
const openPos = () => S.pos.filter((p) => p.state !== "closed"), nm = (p) => p.sym || p.token.slice(0, 10) + "…";
async function symOf(p) { try { const r = await rpc("eth_call", [{ to: p.token, data: "0x95d89b41" }, "latest"], 1), b = Buffer.from(r.slice(2), "hex"); if (b.length >= 96) { p.sym = b.subarray(64, 64 + Number(BigInt("0x" + b.subarray(32, 64).toString("hex")))).toString("utf8").replace(/[^\x20-\x7e]/g, "").slice(0, 20) || undefined; dirty = true; } } catch {} }

// ---------- sending (LIVE only) ----------
async function send(to, data, value, gas, what) { if (!KEY || !chainOk) throw new Error("no key loaded"); if (what === "buy" && mode() !== "live" && !testOn()) throw new Error("not live"); // selling what we hold is allowed in any mode; buying only when live
  const t = to.toLowerCase(), okTo = t === UR || t === PERMIT2 || t === ROUTER2 || (data.startsWith("0x095ea7b3" + pad(PERMIT2)) && S.pos.some((p) => p.token === t && p.state !== "closed" && !p.dry)) || (data.startsWith("0x095ea7b3" + pad(ROUTER2)) && S.pos.some((p) => p.token === t && p.v === 2 && p.state !== "closed" && !p.dry));
  if (!okTo) throw new Error(`refused: ${what} goes to an address the trader may not use`);
  for (let i = 0; i < 4; i++) { if (nonce == null) nonce = int(await rpc("eth_getTransactionCount", [ADDR, "pending"]));
    const tx = signTx({ chainId: CHAIN_ID, nonce, maxPriorityFeePerGas: TIP, maxFeePerGas: MAX_FEE, gas, to: t, value: value || 0n, data }, KEY), j = await raw("eth_sendRawTransaction", [tx.raw]);
    if (!j.error) { nonce++; return j.result || tx.hash; } const m = String(j.error.message); if (/nonce|already known|replacement/i.test(m) && i === 0) { nonce = null; continue; } if (/rate limit|too many/i.test(m) && i < 3) { await nap(350 * (i + 1)); continue; } throw new Error(`${what} not accepted: ${m.slice(0, 120)}`); } }
async function receipt(hash, ms = 20000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { const r = await rpc("eth_getTransactionReceipt", [hash], 1); if (r) return r; } catch {} await nap(200); } return null; }
const gasOf = (r) => (int(r.gasUsed) * int(r.effectiveGasPrice || "0x0")) / 1e18;
async function balance() { if (!ADDR) return null; try { S.bal = fromWei(await rpc("eth_getBalance", [ADDR, "latest"])); lastBal = Date.now(); dirty = true; } catch {} return S.bal; }
const tokenBal = async (token) => BigInt(await rpc("eth_call", [{ to: token, data: "0x70a08231" + pad(ADDR) }, "latest"]));
async function approved(p, amount) { const token = p.token; if (p.v === 2) return BigInt(await rpc("eth_call", [{ to: token, data: "0xdd62ed3e" + pad(ADDR) + pad(ROUTER2) }, "latest"])) >= amount; // second launchpad: one plain approval of its router
  const erc = BigInt(await rpc("eth_call", [{ to: token, data: "0xdd62ed3e" + pad(ADDR) + pad(PERMIT2) }, "latest"])), al = words(await rpc("eth_call", [{ to: PERMIT2, data: "0x927da105" + pad(ADDR) + pad(token) + pad(UR) }, "latest"]));
  return erc >= amount && BigInt("0x" + al[0]) >= amount && int("0x" + al[1]) > now() + 60; }
// 8 Dec 09:47 UK (PNYX): the public RPC refused the second approval with "Rate Limit Exceeded" and nothing retried it until sell time. Now each approval is sent only if it is missing, rate-limited sends are retried, and manage() keeps checking until both are in place.
async function approve(p) { p.apprT = now(); if (p.ms && !p.ms.apprStart) p.ms.apprStart = Date.now(); const need = tokWei(p.tokens || 0) + 10n ** 18n; p.appr = p.appr || [];
  if (p.v === 2) { const e2 = BigInt(await rpc("eth_call", [{ to: p.token, data: "0xdd62ed3e" + pad(ADDR) + pad(ROUTER2) }, "latest"])); if (e2 < need) p.appr.push(await send(p.token, approveCall(ROUTER2, (1n << 256n) - 1n), 0n, 120000, "approve")); else p.apprOk = true; if (p.ms && !p.ms.apprSent) p.ms.apprSent = Date.now(); dirty = true; return; }
  const erc = BigInt(await rpc("eth_call", [{ to: p.token, data: "0xdd62ed3e" + pad(ADDR) + pad(PERMIT2) }, "latest"])); if (erc < need) p.appr.push(await send(p.token, approveCall(PERMIT2, (1n << 256n) - 1n), 0n, 120000, "approve"));
  const al = words(await rpc("eth_call", [{ to: PERMIT2, data: "0x927da105" + pad(ADDR) + pad(p.token) + pad(UR) }, "latest"])); if (!(BigInt("0x" + al[0]) >= need && int("0x" + al[1]) > now() + 60)) p.appr.push(await send(PERMIT2, permit2ApproveCall(p.token, UR, (1n << 160n) - 1n, Math.floor(now()) + 30 * 86400), 0n, 120000, "permit2 approve")); else if (erc >= need) p.apprOk = true;
  if (p.ms && !p.ms.apprSent) p.ms.apprSent = Date.now(); dirty = true; }

// ---------- repeat-launcher guard ----------
// Owner 8 Dec 12:09 UK: "if the first coin is rugged… we should ban that creator… if it's the same creator again and again". The three PORTED coins of 8 Dec 11:42–11:47 came from three DIFFERENT wallets
// with the same name and the same 29.7 HYPE creator buy, so a wallet ban alone would not have stopped them. The rule (standing Montra rule only, not tests): every coin the rule buys goes on a watch list for
// 24 h; until that coin reaches its target, no other launch is bought that shares its creator wallet, its name, or (until 8 Dec 20:25 UK) its creator-buy amount. A coin that reaches the target clears itself.
// 8 Dec 20:25 UK, owner's yes: the creator-buy AMOUNT match is removed — launchpad preset amounts (21.8 / 24.8 / 29.7) repeat across unrelated coins; it blocked ELYSIUMBROKERS (peak $42.8K) and a 21.78 launch and stopped no loser. Creator wallet and name stay.
// 8 Dec 21:34 UK, owner's yes ("remove the name… the statistics prove that it's profitable long term"): the NAME match is removed too — it blocked the ALM copy and the 20:54 AECO (both winners) and stopped no confirmed loser,
// while the paper book that buys every 20+ launch stood at 50 buys / 36 won / +8.68 HYPE at 1.5x. Only the same-creator-wallet match is left (entries seeded from old trades carry no wallet, so they block nothing).
const BAN_S = num(E.MONTRA_BAN_S, 86400), BAN_AMT = 0.02, quick = (pr, ms) => Promise.race([pr.catch(() => null), nap(ms).then(() => null)]);
async function readSym(token) { const r = await rpc("eth_call", [{ to: token, data: "0x95d89b41" }, "latest"], 1), b = Buffer.from(r.slice(2), "hex"); return b.length >= 96 ? b.subarray(64, 64 + Number(BigInt("0x" + b.subarray(32, 64).toString("hex")))).toString("utf8").replace(/[^\x20-\x7e]/g, "").slice(0, 20).trim().toUpperCase() || null : null; }
function banInit() { if (Array.isArray(S.ban)) return; S.ban = []; for (const p of [...(S.closed || []), ...(S.pos || [])]) if (!p.test && p.v !== 2 && now() - p.tIn < BAN_S) S.ban.push({ t: p.tIn, token: p.token, creator: null, sym: (p.sym || "").toUpperCase() || null, dev: p.dev, won: p.state === "closed" && String(p.reason || "").endsWith("x target") }); dirty = true; }
function banHit(creator, sym, dev) { S.ban = S.ban.filter((e) => now() - e.t < BAN_S); for (const e of S.ban) { if (e.won) continue; const what = creator && e.creator === creator ? "creator wallet" : null; if (what) return `same ${what} as ${e.sym || e.token.slice(0, 10) + "…"}, bought ${Math.round((now() - e.t) / 60)} min ago, which has not reached its target`; } return null; }

// ---------- buy ----------
async function buy(c) { const v2 = c.v === 2, tst = testOn() && v2 === test2() && testRoom(v2) && c.dev >= (v2 ? TEST2_MIN_DEV : TEST_MIN_DEV), cur = c.mc || c.e0, late = head - c.block, STK = tst ? (v2 ? TEST2_STAKE : TEST_STAKE) : STAKE, fee = v2 ? 0 : 0.03; if (!tst && (v2 || c.dev < MIN_DEV)) return; // below the rule's minimum: only bought as a test, and only one test position at a time
  const m = tst ? "live" : mode(); if (!v2 && c.dev >= MIN_DEV) S.stats.big++;
  if (m === "off") return skip("trader is switched off", c);
  // 9 Dec 15:35 UK fix: test positions no longer use up the rule's slots (at 15:10 the three launchpad-2 test coins made the trader skip AECO, a 30-HYPE Montra launch)
  if (!tst && openPos().filter((x) => !x.test).length >= MAX_OPEN) return skip(`${MAX_OPEN} positions already open`, c);
  if (late > MAX_LATE_BLOCKS) return skip(`seen ${(late / 10).toFixed(1)} s after launch — too late`, c);
  if (!(cur > 0) || !(c.L > 0)) return skip("no price yet", c);
  if (cur > c.e0 * MAX_UP) return skip(`price already ${(cur / c.e0).toFixed(2)}× the creator's price`, c);
  if (m === "live") { if (DAY_STOP > 0 && S.day.pnl <= -DAY_STOP) return skip(`daily stop reached (${S.day.pnl.toFixed(2)} HYPE today)`, c); if ((S.bal ?? 0) < STK + RESERVE) return skip(`wallet has ${(S.bal ?? 0).toFixed(3)} HYPE — not enough for a ${STK} HYPE buy`, c); }
  let creator = null, symU = null; if (!tst) { const t0 = Date.now(), [txi, sy] = await Promise.all([quick(rpc("eth_getTransactionByHash", [c.tx], 1), 700), quick(readSym(c.token), 700)]); creator = txi?.from ? txi.from.toLowerCase() : null; symU = sy; const hit = banHit(creator, symU, c.dev); if (hit) return skip(hit, c); c.guardMs = Date.now() - t0; }
  const q = quoteBuy(STK, cur, c.L, fee), data = v2 ? buyCall2(c.token, tokWei(q * (1 - SLIP_BUY)), ADDR, Math.floor(now()) + 120) : buyCall(c.token, tokWei(q * (1 - SLIP_BUY)), Math.floor(now()) + 120), TO = v2 ? ROUTER2 : UR;
  const p = { id: `${c.token}.${Math.floor(now())}`, token: c.token, pool: c.id, dev: c.dev, e0: c.e0, mcIn: cur, mc: cur, L: c.L, tIn: now(), lateBlocks: late, hypeIn: STK, gas: 0, state: "open", dry: m !== "live", launchBlock: c.block, qTok: q, ms: { sig: Date.now() } }; if (v2) p.v = 2; if (!tst) { S.ban.push({ t: now(), token: c.token, creator, sym: symU, dev: c.dev, won: false }); p.guardMs = c.guardMs; if (symU) p.sym = symU; } if (tst) { p.test = true; p.maxS = v2 ? TEST2_S : TEST_S; if (v2) p.target = TEST2_TARGET; S.test.tries++; } // ms / qTok / launchBlock: speed and fill measurements only (owner 8 Dec 00:14 UK: "see how quickly we can come in and how quickly we can come out") — they do not change when anything is bought or sold
  if (p.dry) { p.tokens = q; if (ADDR) { try { const j = await raw("eth_call", [{ from: ADDR, to: UR, data, value: hex(toWei(STAKE)) }, "latest"]); p.sim = j.error ? "chain would refuse: " + String(j.error.message).slice(0, 80) : "chain would accept"; } catch (e) { p.sim = "not simulated"; } }
    S.pos.push(p); S.day.dryBuys++; symOf(p); say(`DRY buy ${c.token.slice(0, 10)}… creator ${c.dev.toFixed(1)} HYPE · ${(late / 10).toFixed(1)} s after launch · price ${(cur / c.e0).toFixed(2)}× creator's${p.sim ? " · " + p.sim : ""}`); return; }
  let hash; try { hash = await send(TO, data, toWei(STK), 600000, "buy"); } catch (e) { S.stats.errs++; return skip("buy could not be sent: " + String(e.message).slice(0, 90), c); }
  p.buyTx = hash; p.ms.sent = Date.now(); p.state = "buying"; S.pos.push(p); symOf(p); S.day.buys++; S.stats.bought++; dirty = true; save(true);
  say(`${p.test ? `TEST ${S.test.tries} · ` : ""}LIVE buy sent ${v2 ? "(launchpad 2) " : ""}${c.token.slice(0, 10)}… ${STK} HYPE · creator ${c.dev.toFixed(1)} · ${(late / 10).toFixed(1)} s after launch`); await settleBuy(p); }
async function settleBuy(p) { const r = await receipt(p.buyTx, p.waited ? 600 : 20000); p.waited = true; if (!r) { if (now() - p.tIn > 180) { p.state = "closed"; p.reason = "buy never confirmed"; p.outH = p.hypeIn; p.tOut = now(); nonce = null; say(`buy ${p.token.slice(0, 10)}… never confirmed — dropped`); finish(p); } return; }
  p.gas += gasOf(r); if (r.status !== "0x1") { p.state = "closed"; p.reason = "buy refused by the chain (price moved)"; p.outH = p.hypeIn; p.tOut = now(); say(`buy ${nm(p)} refused by the chain — only gas spent`); finish(p); return; }
  let got = 0n; for (const l of r.logs) if (l.address.toLowerCase() === p.token && l.topics[0] === T_XFER && l.topics[2] === "0x" + pad(ADDR)) got += BigInt(l.data); p.tokens = Number(got) / 1e18; p.state = "open"; p.buyBlock = int(r.blockNumber); if (p.ms) { p.ms.buyOk = Date.now(); p.buyLagBlocks = p.launchBlock != null ? p.buyBlock - p.launchBlock : null; p.fill = p.qTok > 0 ? p.tokens / p.qTok : null; }
  for (const l of r.logs) if (l.address.toLowerCase() === (p.v === 2 ? PM2 : PM) && l.topics[0] === T_SWAP && l.topics[1] === p.pool) { const w = words(l.data), m = mcOf(w[2]); if (m) { p.mc = m; p.L = Number(BigInt("0x" + w[3])) / 1e18; } }
  say(`LIVE bought ${nm(p)} ${Math.round(p.tokens)} tokens in block ${p.buyBlock}${p.buyLagBlocks != null ? ` · landed ${p.buyLagBlocks} blocks (~${(p.buyLagBlocks / 10).toFixed(1)} s) after launch` : ""}${p.ms?.sent ? ` · signal→sent ${p.ms.sent - p.ms.sig} ms · sent→confirmed ${p.ms.buyOk - p.ms.sent} ms` : ""}${p.fill != null ? ` · got ${(p.fill * 100).toFixed(1)}% of the paper quote` : ""}`); try { await approve(p); } catch (e) { say("approvals not sent yet: " + String(e.message).slice(0, 80)); } balance(); dirty = true; }

// ---------- sell ----------
async function sell(p, reason) { if (p.busy) return; p.busy = true; try {
  const fee = p.v === 2 ? 0 : 0.03; if (p.dry) { p.outH = quoteSell(p.tokens, p.mc, p.L, fee); return close(p, reason); }
  const amt = await tokenBal(p.token); if (amt === 0n) { p.outH = 0; return close(p, reason + " (no tokens in the wallet)"); }
  if (!(await approved(p, amt))) { if (!p.apprT || now() - p.apprT > 6) { try { await approve(p); } catch (e) { say("approval failed: " + String(e.message).slice(0, 80)); } } return; }
  const q = quoteSell(Number(amt) / 1e18, p.mc, p.L, fee), fails = p.sellFails || 0; if (p.ms && !p.ms.sellQ) { p.ms.sellQ = Date.now(); p.qOut = q; p.mcSig = p.mc; } const floor = fails >= 2 ? 0 : reason.endsWith("x target") ? q * (1 - SLIP_SELL) : q * 0.5;
  const before = BigInt(await rpc("eth_getBalance", [ADDR, "latest"])); let hash; try { hash = p.v === 2 ? await send(ROUTER2, sellCall2(p.token, amt, toWei(floor), ADDR, Math.floor(now()) + 120), 0n, 600000, "sell") : await send(UR, sellCall(p.token, amt, toWei(floor), Math.floor(now()) + 120), 0n, 600000, "sell"); } catch (e) { S.stats.errs++; p.sellFails = fails + 1; p.nextTry = now() + 3; say("sell could not be sent: " + String(e.message).slice(0, 90)); return; }
  p.sellTx = hash; if (p.ms && !p.ms.sellSent) p.ms.sellSent = Date.now(); const r = await receipt(hash); if (!r) { p.sellFails = fails + 1; p.nextTry = now() + 5; nonce = null; say(`sell ${nm(p)} not confirmed yet`); return; }
  p.gas += gasOf(r); if (r.status !== "0x1") { p.sellFails = fails + 1; p.nextTry = now() + (fails > 5 ? 60 : 2); say(`sell ${nm(p)} refused by the chain (try ${p.sellFails})`); return; }
  const after = BigInt(await rpc("eth_getBalance", [ADDR, "latest"])); p.outH = fromWei(after - before) + gasOf(r); if (p.ms) { p.ms.sellOk = Date.now(); p.sellBlock = int(r.blockNumber); p.sellFill = p.qOut > 0 ? p.outH / p.qOut : null; }
  for (const h of p.appr || []) { try { const ra = await rpc("eth_getTransactionReceipt", [h], 1); if (ra) p.gas += gasOf(ra); } catch {} } // the two approvals are part of the trade's cost
  return close(p, reason); } catch (e) { S.stats.errs++; p.nextTry = now() + 3; say("sell problem: " + String(e.message).slice(0, 100)); } finally { p.busy = false; dirty = true; } }
function close(p, reason) { p.state = "closed"; p.reason = reason; p.tOut = now(); p.mcOut = p.mc; finish(p); balance(); }
function finish(p) { const pnl = (p.outH ?? 0) - p.hypeIn - (p.gas || 0); p.pnl = pnl; if (S.day.d !== ukDay()) S.day = { d: ukDay(), pnl: 0, buys: 0, dryPnl: 0, dryBuys: 0 };
  if (p.dry) { S.day.dryPnl += pnl; S.total.dryPnl += pnl; S.total.dryN++; if (pnl > 0) S.total.dryWon++; if (S.rule && p.tIn >= S.rule.t) { S.rule.pnl += pnl; S.rule.n++; if (pnl > 0) S.rule.won++; } } else { S.day.pnl += pnl; S.total.pnl += pnl; S.total.n++; if (pnl > 0) S.total.won++; }
  if (!p.test && p.v !== 2 && Array.isArray(S.ban)) { const e = S.ban.find((x) => x.token === p.token); if (e) e.won = String(p.reason || "").endsWith("x target"); }
  const tt = p.test && S.test && !S.test.end ? S.test : null; if (tt) { tt.pnl += pnl; if (p.sellTx || p.outH === 0) tt.done++; }
  S.pos = S.pos.filter((x) => x !== p); S.closed.push(p); if (S.closed.length > 300) S.closed.splice(0, S.closed.length - 300);
  say(`${p.dry ? "DRY" : "LIVE"} sold ${nm(p)} ${p.reason} · ${pnl >= 0 ? "+" : ""}${pnl.toFixed(4)} HYPE (${((pnl / p.hypeIn) * 100).toFixed(0)}%)${!p.dry && p.ms?.sellOk && p.ms.sellSig ? ` · sell signal→confirmed ${((p.ms.sellOk - p.ms.sellSig) / 1000).toFixed(1)} s${p.sellFill != null ? ` · got ${(p.sellFill * 100).toFixed(1)}% of the quote at the signal` : ""}${p.sellFails ? ` · ${p.sellFails} failed tries` : ""}` : ""}`); dirty = true;
  if (tt && (tt.done >= tt.want || tt.tries >= tt.want + 3)) endTest(tt.done >= tt.want ? "finished" : "ended: too many buys failed"); }
async function manage() { for (const p of [...S.pos]) { if (p.state === "buying") { await settleBuy(p); continue; } if (p.state !== "open" || (p.nextTry && now() < p.nextTry)) continue;
    if (!p.dry && !p.apprOk && KEY && now() - (p.apprT || 0) > 3) { try { await approve(p); } catch (e) { p.apprT = now(); if (!p.apprWarn) { p.apprWarn = true; say(`approvals for ${nm(p)} still not in place, retrying: ${String(e.message).slice(0, 70)}`); } } }
    const reason = p.mc >= p.mcIn * (p.target || TARGET) ? (p.target ? `${p.target}x target` : TGT) : now() - p.tIn >= (p.maxS || MAX_S) ? "time limit" : sw.sellAll && sw.sellAll > p.tIn ? "sold by hand" : null; if (reason) { if (p.ms && !p.ms.sellSig) p.ms.sellSig = Date.now(); await sell(p, p.reasonWant || (p.reasonWant = reason)); } } }

// ---------- chain reading ----------
const cand = new Map();
async function poll() { head = int(await rpc("eth_blockNumber", [])); if (cursor == null) cursor = head; if (head <= cursor) return;
  if (head - cursor > 600) { say(`fell ${((head - cursor) / 10).toFixed(0)} s behind the chain — skipping ahead`); cursor = head - 100; }
  const watch2 = (testOn() && test2()) || S.pos.some((p) => p.v === 2); // the second launchpad is only read while its test runs or one of its coins is held
  const logs = await rpc("eth_getLogs", [{ address: watch2 ? [PM, PM2] : PM, topics: [[T_INIT, T_SWAP]], fromBlock: hex(cursor + 1), toBlock: hex(head) }]); cursor = head;
  logs.sort((a, b) => int(a.blockNumber) - int(b.blockNumber) || int(a.logIndex) - int(b.logIndex)); const held = new Map(S.pos.map((p) => [p.pool, p]));
  for (const l of logs) { const w = words(l.data), id = l.topics[1];
    if (l.topics[0] === T_INIT) { if (l.address.toLowerCase() === PM2) { if ("0x" + w[2].slice(24) === VAULT2 && l.topics[2] === ZERO_T) cand.set(id, { id, v: 2, token: "0x" + l.topics[3].slice(26), block: int(l.blockNumber), tx: l.transactionHash, dev: 0, e0: mcOf(w[3]), mc: null, L: 0 }); continue; }
      if ("0x" + w[2].slice(24) === HOOK && l.topics[2] === ZERO_T) { cand.set(id, { id, token: "0x" + l.topics[3].slice(26), block: int(l.blockNumber), tx: l.transactionHash, dev: 0, e0: mcOf(w[3]), mc: null, L: 0 }); S.stats.launches++; } continue; }
    const mc = mcOf(w[2]), L = Number(BigInt("0x" + w[3])) / 1e18, c = cand.get(id), p = held.get(id);
    if (c) { if (l.transactionHash === c.tx) { const a0 = fromWei(sInt(w[0])); if (a0 < 0) c.dev += -a0; if (mc) c.e0 = mc; } else if (mc) c.mc = mc; if (L > 0) c.L = L; }
    if (p && mc) { p.mc = mc; if (L > 0) p.L = L; if (mc > (p.peak || 0)) p.peak = mc; dirty = true; } }
  for (const c of [...cand.values()]) { cand.delete(c.id); if (c.v === 2 ? c.dev >= TEST2_MIN_DEV && testOn() && test2() : c.dev >= MIN_DEV || (c.dev >= TEST_MIN_DEV && testOn() && !test2())) await buy(c); } }

async function main() { if (S.rule?.minDev !== MIN_DEV || (S.rule.stake ?? 0.2) !== STAKE || (S.rule.target ?? 2) !== TARGET) { S.rule = { minDev: MIN_DEV, stake: STAKE, target: TARGET, t: now(), pnl: 0, n: 0, won: 0 }; dirty = true; } // owner 8 Dec 01:47 UK: "$50 maximum… room for 10–15 coins" → 0.05 HYPE a buy, day stop 0.3 HYPE // dry-run tally of the current rule only, restarted whenever the creator-buy minimum changes
  say(`trader started · ${STAKE} HYPE a buy · creator buy ${MIN_DEV}+ HYPE · sell at ${TARGET}× or after ${MAX_S / 60} min · at most ${MAX_OPEN} open · ${DAY_STOP > 0 ? `daily stop −${DAY_STOP} HYPE` : "no daily stop"} · looks at the chain every ${POLL_MS} ms`);
  banInit();
  try { chainOk = int(await rpc("eth_chainId", [])) === CHAIN_ID; } catch {} if (!chainOk) say("the RPC did not confirm chain 99901 — live trading stays off until restart");
  let lastKey = 0; for (;;) { const t0 = Date.now(); try { if (Date.now() - lastKey > 15000) { lastKey = Date.now(); loadKey(); loadRpc(); } readSwitch(); if (ADDR && Date.now() - lastBal > 30000) await balance();
      if (S.day.d !== ukDay()) { S.day = { d: ukDay(), pnl: 0, buys: 0, dryPnl: 0, dryBuys: 0 }; dirty = true; }
      await poll(); await manage(); } catch (e) { S.stats.errs++; if (!main.lastErr || Date.now() - main.lastErr > 30000) { main.lastErr = Date.now(); say("problem: " + String(e.message).slice(0, 120)); } await nap(500); }
    save(); if (Date.now() - lastSave > 5000) { dirty = true; save(); } await nap(Math.max(50, POLL_MS - (Date.now() - t0))); } }
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => { save(true); process.exit(0); });
process.on("unhandledRejection", (e) => { console.log("unhandled", String(e && e.message).slice(0, 200)); });
main();
