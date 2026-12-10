// Montra live-trading helpers: builds the exact calls real traders send to the Uniswap Universal Router on Elysium (format copied word for word
// from real transactions 0x3bac0749… (buy) and 0xabc97a3a… (sell), see reports/books/ELYSIUM.md, 7 Dec 2026). PURE FUNCTIONS ONLY: this file holds
// no key, signs nothing and sends nothing.
export const UR = "0x1b341fdd55d56f8e08409a2c25ddfad93eb03c1a", PERMIT2 = "0x000000000022d473030f116ddee9f6b43ac78ba3", HOOK = "0x6b1216a40b65c83e9c9e18a562c446697b8cf8ec", CHAIN_ID = 99901;
const w = (v) => BigInt(v).toString(16).padStart(64, "0"), a = (addr) => addr.toLowerCase().replace(/^0x/, "").padStart(64, "0"), r = (hex) => hex.padEnd(64, "0");
const poolKey = (token) => w(0) + a(token) + w(0x800000) + w(200) + a(HOOK); // currency0 = native HYPE, dynamic-fee flag, tick spacing 200, Montra hook
const execute = (input0, deadline) => "0x3593564c" + w(0x60) + w(0xa0) + w(deadline) + w(1) + r("10") + w(1) + w(0x20) + w(input0.length / 2) + input0; // execute(bytes commands = V4_SWAP, bytes[] inputs, uint256 deadline)
// BUY: send HYPE as the transaction's value. Actions SETTLE (router's balance) → SWAP_EXACT_IN_SINGLE (all of it) → TAKE (tokens to the sender).
export function buyCall(token, minTokensWei, deadline) {
  const p0 = w(0x60) + w(0) + "8" + "0".repeat(63) + w(0), p1 = w(0x180) + w(0x20) + poolKey(token) + w(1) + w(0) + w(minTokensWei) + w(0) + w(0x140) + w(0), p2 = w(0x60) + a(token) + w(1) + w(0);
  return execute(w(0x40) + w(0x80) + w(3) + r("0b060e") + w(3) + w(0x60) + w(0xe0) + w(0x280) + p0 + p1 + p2, deadline); }
// SELL: value 0; the tokens are pulled through Permit2 (needs token.approve(Permit2) and Permit2.approve(token, router) first). Actions SWAP_EXACT_IN_SINGLE → SETTLE_ALL → TAKE_ALL.
export function sellCall(token, tokensWei, minHypeWei, deadline) {
  const p0 = w(0x180) + w(0x20) + poolKey(token) + w(0) + w(tokensWei) + w(minHypeWei) + w(0) + w(0x140) + w(0), p1 = w(0x40) + a(token) + w(tokensWei), p2 = w(0x40) + w(0) + w(minHypeWei);
  return execute(w(0x40) + w(0x80) + w(3) + r("060c0f") + w(3) + w(0x60) + w(0x200) + w(0x260) + p0 + p1 + p2, deadline); }
export const approveCall = (spender, amountWei) => "0x095ea7b3" + a(spender) + w(amountWei); // ERC20 approve(spender, amount) — sent to the token, spender = Permit2
export const permit2ApproveCall = (token, spender, amountWei, expiration) => "0x87517c45" + a(token) + a(spender) + w(amountWei) + w(expiration); // Permit2 approve(token, spender, uint160 amount, uint48 expiration)
// pool arithmetic (same as the recorder's paper fills): fee is the Montra hook's cut of the HYPE side
export const quoteBuy = (hype, mcH, L, fee = 0.03) => { const sp = Math.sqrt(1e9 / mcH), dx = hype * (1 - fee); return L > 0 ? L * (sp - (L * sp) / (L + dx * sp)) : dx * sp * sp; };
export const quoteSell = (tok, mcH, L, fee = 0.03) => { const sp = Math.sqrt(1e9 / mcH); return (L > 0 ? L * (1 / sp - 1 / (sp + tok / L)) : tok / (sp * sp)) * (1 - fee); };
// ---- SECOND LAUNCHPAD (PoolManager 0x5c54a729…): calls copied word for word from real transactions 0x78ceaa1b… (buy) and 0x9bf79f98… (sell), verified 8 Dec 2026 (reports/books/ELYSIUM.md).
// Router 0x787344f1…: buy 0xc727282f(poolManager, currency0, currency1, fee, tickSpacing, hooks, minTokensOut, recipient, deadline) with HYPE as the value;
// sell 0xa7fee01b(poolManager, currency0, currency1, fee, tickSpacing, hooks, tokensIn, minHypeOut, recipient, deadline) after a plain token.approve(router). Fee field 0, tick spacing 200.
export const PM2 = "0x5c54a7293d96b11a29a0256ee8dfdbc3059637da", VAULT2 = "0x8680965555dcea2a4c0ed3a29e59a8aa424e6acc", ROUTER2 = "0x787344f1ac74d78772b5d9314551b3b727ee914b";
const key2 = (token) => a(PM2) + w(0) + a(token) + w(0) + w(200) + a(VAULT2);
export const buyCall2 = (token, minTokensWei, recipient, deadline) => "0xc727282f" + key2(token) + w(minTokensWei) + a(recipient) + w(deadline);
export const sellCall2 = (token, tokensWei, minHypeWei, recipient, deadline) => "0xa7fee01b" + key2(token) + w(tokensWei) + w(minHypeWei) + a(recipient) + w(deadline);
