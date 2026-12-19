// SELLABILITY CHECK — real stateful simulation with OUR wallet before any buy (ChatGPT must-have; owner's condition for curve coins).
// eth_simulateV1 (works on Chainstack and Alchemy, BEP/geth implementation): block 1 = buy → read exact tokens received (after tax) → approve that
// amount → sell it; a second run sells in the NEXT simulated block. Every call must succeed; BNB back is measured with a read-only balance helper
// that exists only inside the simulation (state override), so the round-trip loss includes the real buy and sell tax. Nothing is sent on-chain.
// Routes: Flap curve (Portal swapExactInput, native BNB in/out) and PancakeSwap V2 graduated pools with WBNB (fee-on-transfer-safe functions).
import { A } from "./config.mjs"; import { P, call, hex } from "./rpc.mjs";
const SEL = { swapExactInput: "ef7ec2e7", buyV2: "b6f9de95", sellV2: "791ac947", approve: "095ea7b3", balanceOf: "70a08231" };
const NATIVE = "0x0000000000000000000000000000000000000000", HELPER = "0x00000000000000000000000000000000000ba1a5";
const HELPER_CODE = "0x6000353160005260206000f3"; // returns BALANCE(address in calldata) — exists only in the simulation
const pad = (x) => BigInt(x).toString(16).padStart(64, "0"), padA = (a) => a.toLowerCase().replace("0x", "").padStart(64, "0");
function flapSwap(inTok, outTok, amt, minOut = 0n) { // swapExactInput((address,address,uint256,uint256,bytes)) — dynamic tuple: offset, fields, bytes offset, empty bytes
  return "0x" + SEL.swapExactInput + pad(32) + padA(inTok) + padA(outTok) + pad(amt) + pad(minOut) + pad(160) + pad(0); }
const v2Buy = (minOut, token, to, deadline) => "0x" + SEL.buyV2 + pad(minOut) + pad(128) + padA(to) + pad(deadline) + pad(2) + padA(A.WBNB) + padA(token);
const v2Sell = (amt, minOut, token, to, deadline) => "0x" + SEL.sellV2 + pad(amt) + pad(minOut) + pad(160) + padA(to) + pad(deadline) + pad(2) + padA(token) + padA(A.WBNB);
const approve = (spender, amt) => "0x" + SEL.approve + padA(spender) + pad(amt), balOf = (w) => "0x" + SEL.balanceOf + padA(w);
const uint = value => typeof value==='bigint' && value>0n && value<2n**256n;
const address = value => typeof value==='string' && /^0x[0-9a-f]{40}$/i.test(value) && BigInt(value)>0n;
function check(ok,reason){if(!ok) throw new Error(reason);}
function readWord(c){
  check(/^0x[0-9a-f]{64}$/i.test(c?.returnData),'invalid return data');
  return BigInt(c.returnData);
}

// Use one provider per run. Retry the whole diagnostic on transport errors only.
async function probe(opts,request){
  const {route,token,wallet,stakeWei,minTokens=0n,minWei=0n,expectedHash}=opts;
  check(['flap','v2'].includes(route) && address(token) && address(wallet) &&
    new Set([token.toLowerCase(),wallet.toLowerCase(),HELPER,A.FLAP,A.V2_ROUTER,A.WBNB]).size===6 &&
    uint(stakeWei) && [minTokens,minWei].every(v=>v===0n||uint(v)),'invalid simulation inputs');
  check(BigInt(await request('eth_chainId',[]))===56n,'wrong chain');
  const header=await request('eth_getBlockByNumber',[opts.blockNumber??'latest',false]);
  const tag=header?.number;
  check(/^0x[0-9a-f]+$/i.test(tag)&&(!opts.blockNumber||tag===opts.blockNumber)&&
    /^0x[0-9a-f]{64}$/i.test(header.hash)&&BigInt(header.hash)>0n&&
    (!expectedHash||header.hash===expectedHash),'invalid snapshot');
  const gasPrice=BigInt(await request('eth_gasPrice',[]));
  check(uint(gasPrice),'no gas quote');
  const fund=stakeWei*4n+10n**17n;
  check(uint(fund),'invalid funding override');
  const deadline=BigInt(header.timestamp)+600n;
  const spender=route==='flap'?A.FLAP:A.V2_ROUTER;
  const buy={to:spender,value:hex(stakeWei),data:route==='flap'?
    flapSwap(NATIVE,token,stakeWei,minTokens):v2Buy(minTokens,token,wallet,deadline)};
  const bal={to:HELPER,data:'0x'+padA(wallet)};
  const tok={to:token,data:balOf(wallet)};
  const allowance={to:token,data:'0xdd62ed3e'+padA(wallet)+padA(spender)};
  const prefix=[tok,bal,buy,tok,bal];
  async function simulate(blocks){
    const stateOverrides={ [wallet]:{balance:hex(fund)},[HELPER]:{code:HELPER_CODE} };
    const blockStateCalls=blocks.map((calls,i)=>({
      ...(i===0?{stateOverrides}:{}),
      calls:calls.map(c=>({from:wallet,value:'0x0',gas:hex(1500000),...c}))
    }));
    const r=await request('eth_simulateV1',[{blockStateCalls,validation:false},tag]);
    check(Array.isArray(r)&&r.length===blocks.length,'missing simulated block');
    return r.flatMap((b,i)=>{
      check(Array.isArray(b?.calls)&&b.calls.length===blocks[i].length,'missing operation');
      for(const c of b.calls) check(!c?.error && (c?.status==='0x1'||c?.status===1),'operation failed');
      return b.calls;
    });
  }
  const first=await simulate([prefix]);
  const start=readWord(first[0]), got=readWord(first[3])-start;
  check(uint(got)&&got>=minTokens,'insufficient tokens received');
  const sell={to:spender,data:route==='flap'?flapSwap(token,NATIVE,got,minWei):v2Sell(got,minWei,token,wallet,deadline)};
  const before=[...prefix,{to:token,data:approve(spender,got)},allowance,bal];
  const after=[sell,tok,bal];
  async function roundTrip(next){
    const c=await simulate(next?[before,after]:[[...before,...after]]);
    check(readWord(c[0])===start && readWord(c[3])===start+got,'inconsistent token fill');
    check(readWord(c[1])===fund && readWord(c[4])===fund-stakeWei &&
      readWord(c[7])===fund-stakeWei,'unexpected native movement');
    check(readWord(c[5])===1n&&readWord(c[6])===got,'approval unverified');
    check(readWord(c[9])===start,'residual or excess tokens sold');
    const back=readWord(c[10])-readWord(c[7]);
    check(back>0n&&back>=minWei,'insufficient sale proceeds');
    const gas=[2,5,8].reduce((sum,i)=>{
      const used=BigInt(c[i].gasUsed);
      check(used>0n&&used<=1500000n,'invalid gas usage');
      return sum+used;
    },0n);
    return {back,gas,loss:stakeWei-back+gas*gasPrice};
  }
  const same=await roundTrip(false), next=await roundTrip(true);
  const end=await request('eth_getBlockByNumber',[tag,false]);
  check(end?.hash===header.hash && end.number===tag,'snapshot replaced');
  const worst=same.loss>next.loss?same:next;
  return {ok:true,canBuy:false,route,blockHash:header.hash,blockNumber:tag,
    tokensOut:String(got),bnbBack:String(worst.back),gasUnits:Number(worst.gas),
    gasPriceWei:String(gasPrice),estimatedGasWei:String(worst.gas*gasPrice),
    lossPct:Number(worst.loss*1000000n/stakeWei)/10000,sameBlock:true,nextBlock:true,
    sameBackWei:String(same.back),nextBackWei:String(next.back)};
}

export async function sellCheck(opts,providers=[P.cs,P.alc].filter(Boolean)){
  for(const p of providers){
    let transport=false;
    try {
      return await probe(opts,async(method,params)=>{
        try{return await call(p,method,params,12000);}
        catch{transport=true;throw new Error('RPC unavailable');}
      });
    }catch(e){
      if(!transport) return {ok:false,canBuy:false,reason:'simulation rejected or inconsistent'};
    }
  }
  return {ok:false,canBuy:false,reason:'provider unavailable'};
}
