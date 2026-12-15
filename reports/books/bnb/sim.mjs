// SELLABILITY CHECK — real stateful simulation with OUR wallet before any buy (ChatGPT must-have; owner's condition for curve coins).
// eth_simulateV1 (works on Chainstack and Alchemy, BEP/geth implementation): block 1 = buy → read exact tokens received (after tax) → approve that
// amount → sell it; a second run sells in the NEXT simulated block. Every call must succeed; BNB back is measured with a read-only balance helper
// that exists only inside the simulation (state override), so the round-trip loss includes the real buy and sell tax. Nothing is sent on-chain.
// Routes: Flap curve (Portal swapExactInput, native BNB in/out) and PancakeSwap V2 graduated pools with WBNB (fee-on-transfer-safe functions).
import { A } from "./config.mjs"; import { rpc, word, big, hex } from "./rpc.mjs";
const SEL = { swapExactInput: "ef7ec2e7", buyV2: "b6f9de95", sellV2: "791ac947", approve: "095ea7b3", balanceOf: "70a08231" };
const NATIVE = "0x0000000000000000000000000000000000000000", HELPER = "0x00000000000000000000000000000000000ba1a5";
const HELPER_CODE = "0x6000353160005260206000f3"; // returns BALANCE(address in calldata) — exists only in the simulation
const pad = (x) => BigInt(x).toString(16).padStart(64, "0"), padA = (a) => a.toLowerCase().replace("0x", "").padStart(64, "0");
function flapSwap(inTok, outTok, amt, minOut = 0n) { // swapExactInput((address,address,uint256,uint256,bytes)) — dynamic tuple: offset, fields, bytes offset, empty bytes
  return "0x" + SEL.swapExactInput + pad(32) + padA(inTok) + padA(outTok) + pad(amt) + pad(minOut) + pad(160) + pad(0); }
const v2Buy = (minOut, token, to, deadline) => "0x" + SEL.buyV2 + pad(minOut) + pad(128) + padA(to) + pad(deadline) + pad(2) + padA(A.WBNB) + padA(token);
const v2Sell = (amt, minOut, token, to, deadline) => "0x" + SEL.sellV2 + pad(amt) + pad(minOut) + pad(160) + padA(to) + pad(deadline) + pad(2) + padA(token) + padA(A.WBNB);
const approve = (spender, amt) => "0x" + SEL.approve + padA(spender) + pad(amt), balOf = (w) => "0x" + SEL.balanceOf + padA(w);
async function simulate(blocks, wallet, fund) { const overrides = { [wallet]: { balance: hex(fund) }, [HELPER]: { code: HELPER_CODE } };
  const bsc = blocks.map((calls, i) => ({ ...(i === 0 ? { stateOverrides: overrides } : {}), calls: calls.map((c) => ({ from: wallet, to: c.to, data: c.data, value: c.value ? hex(c.value) : "0x0", gas: hex(c.gas || 1_500_000) })) }));
  const r = await rpc("eth_simulateV1", [{ blockStateCalls: bsc, validation: false }, "latest"], { timeout: 12000, pub: false }); if (!Array.isArray(r)) throw new Error("simulation returned nothing"); return r.map((b) => b.calls); }
const ok = (c) => c && (c.status === "0x1" || c.status === 1) , ret = (c) => (c?.returnData && c.returnData.length >= 66 ? big(word(c.returnData, 0)) : null);
/** route: "flap" | "v2". Returns { ok, reason, tokensOut, bnbBack, lossPct, gas, sameBlock, nextBlock } */
export async function sellCheck({ route, token, wallet, stakeWei }) {
  const spender = route === "flap" ? A.FLAP : A.V2_ROUTER, deadline = BigInt(Math.floor(Date.now() / 1000) + 600), fund = stakeWei * 4n + 10n ** 17n;
  const buy = route === "flap" ? { to: A.FLAP, data: flapSwap(NATIVE, token, stakeWei), value: stakeWei } : { to: A.V2_ROUTER, data: v2Buy(0n, token, wallet, deadline), value: stakeWei };
  const bal = { to: HELPER, data: "0x" + padA(wallet) }, tokBal = { to: token, data: balOf(wallet) };
  // 1. buy + read tokens received after tax
  const [b1] = await simulate([[bal, buy, tokBal, bal]], wallet, fund);
  if (!ok(b1[1])) return { ok: false, reason: "buy fails in simulation" };
  const got = ret(b1[2]); if (!got || got === 0n) return { ok: false, reason: "no tokens received" };
  const bnb0 = ret(b1[0]);
  const sell = route === "flap" ? { to: A.FLAP, data: flapSwap(token, NATIVE, got) } : { to: A.V2_ROUTER, data: v2Sell(got, 0n, token, wallet, deadline) };
  // 2. same block: buy, approve exact amount, sell, read BNB · 3. next block: sell after a block has passed
  const [s1] = await simulate([[buy, { to: token, data: approve(spender, got) }, sell, bal]], wallet, fund);
  const [n1, n2] = await simulate([[buy, { to: token, data: approve(spender, got) }], [sell, bal]], wallet, fund);
  const same = ok(s1[0]) && ok(s1[1]) && ok(s1[2]), next = ok(n1[0]) && ok(n1[1]) && ok(n2[0]);
  if (!same) return { ok: false, reason: `sell fails in the same block (approve ${ok(s1[1])}, sell ${ok(s1[2])})`, tokensOut: got.toString() };
  if (!next) return { ok: false, reason: "sell fails in the next block", tokensOut: got.toString() };
  const back = ret(n2[1]), spent = bnb0 - back; // BNB lost over buy+sell incl. both taxes (gas not charged by simulation → added from gasUsed below)
  const gas = [n1[0], n1[1], n2[0]].reduce((a, c) => a + BigInt(c.gasUsed || 0), 0n);
  return { ok: true, route, tokensOut: got.toString(), lossPct: Number(spent * 10000n / stakeWei) / 100, gasUnits: Number(gas), sameBlock: same, nextBlock: next };
}
