import test from 'node:test';
import assert from 'node:assert/strict';
import {sellCheck} from './sim.mjs';
import {Interface} from 'ethers';

const stakeWei=10n**16n, got=2n**90n, start=45n, fund=stakeWei*4n+10n**17n;
const input={route:'v2',token:'0x'+'1'.repeat(40),wallet:'0x'+'2'.repeat(40),stakeWei};
const head={number:'0x9',hash:'0x'+'3'.repeat(64),timestamp:'0x12345'};
const providers=[{id:'cs',http:'mock:primary'},{id:'alc',http:'mock:backup'}];
const abi=new Interface(['function swapExactETHForTokensSupportingFeeOnTransferTokens(uint256,address[],address,uint256)',
  'function swapExactTokensForETHSupportingFeeOnTransferTokens(uint256,uint256,address[],address,uint256)',
  'function approve(address,uint256)','function swapExactInput((address,address,uint256,uint256,bytes))']);
function fixture(t,change=()=>{}){
 const trace=[];
 t.mock.method(globalThis,'fetch',async(url,{body})=>{
  const {method,params}=JSON.parse(body);
  const record={url,method,params};
  trace.push(record);
  let result;
  if(method==='eth_chainId')result='0x38';
  if(method==='eth_gasPrice')result='0xa';
  if(method==='eth_getBlockByNumber')result={...head};
  if(method==='eth_simulateV1'){
    const blocks=params[0].blockStateCalls;
    const back=blocks.length===2?stakeWei*9n/10n:stakeWei*95n/100n;
    const values=[start,fund,0n,start+got,fund-stakeWei,1n,got,fund-stakeWei,0n,start,fund-stakeWei+back];
    result=blocks.map(b=>({calls:b.calls.map(()=>({gasUsed:'0x5208',status:'0x1',
       returnData:'0x'+values.shift().toString(16).padStart(64,'0')}))}));
  }
  change(record,result,trace);
  return new Response(JSON.stringify({result}));
 });
 return trace;
}
for(const route of ['flap','v2'])test(route+' pinned amount, ABI and gas',async t=>{
 const trace=fixture(t);
 const result=await sellCheck({...input,route,minTokens:9n,minWei:8n},providers);
 assert.equal(result.ok,true);assert.equal(result.canBuy,false);
 assert.equal(result.tokensOut,String(got));assert.equal(result.estimatedGasWei,'630000');
 assert.equal(result.bnbBack,String(stakeWei*9n/10n));
 const sims=trace.filter(r=>r.method==='eth_simulateV1');
 assert.equal(sims.length,3);assert.ok(sims.every(r=>r.params[1]===head.number));
 const calls=sims[1].params[0].blockStateCalls[0].calls;
 const decoded=i=>abi.parseTransaction(calls[i]).args;
 assert.equal(decoded(5)[1],got);
 assert.equal(route==='v2'?decoded(2)[0]:decoded(2)[0][3],9n);
 assert.equal(route==='v2'?decoded(8)[0]:decoded(8)[0][2],got);
 assert.equal(route==='v2'?decoded(8)[1]:decoded(8)[0][3],8n);
});
for(let i=0;i<11;i++) test('reject failed operation '+i,async t=>{
 fixture(t,({method},r)=>{if(method==='eth_simulateV1'&&r.length===2)r.flatMap(b=>b.calls)[i].status='0x0';});
 assert.equal((await sellCheck(input,providers)).ok,false);
});
for(const index of [0,1,3,4,5,6,7,9,10])test('reject inconsistent read '+index,async t=>{
 fixture(t,({method},r)=>{if(method==='eth_simulateV1'&&r.length===2)
  r.flatMap(b=>b.calls)[index].returnData='0x'+'0'.repeat(64);});
 assert.equal((await sellCheck(input,providers)).ok,false);
});
test('reorg invalidates both simulations',async t=>{
 fixture(t,({method},r,trace)=>{if(method==='eth_getBlockByNumber'&&trace.length>3)r.hash='0x'+'4'.repeat(64);});
 assert.equal((await sellCheck(input,providers)).ok,false);
});
test('fallback starts from scratch',async t=>{
 const trace=fixture(t,({url,method})=>{if(url==='mock:primary'&&method==='eth_simulateV1')throw Error('offline');});
 assert.equal((await sellCheck(input,providers)).ok,true);
 assert.equal(trace.filter(r=>r.url==='mock:backup'&&r.method==='eth_simulateV1').length,3);
});
test('refuse unsupported routes and inadequate next-block payout',async t=>{
 const trace=fixture(t);
 assert.equal((await sellCheck({...input,route:'v3'},providers)).ok,false);
 assert.equal(trace.length,0);
 assert.equal((await sellCheck({...input,minWei:stakeWei*91n/100n},providers)).ok,false);
});
