// Independent display-only BSC public reads. No recorder, credentials, wallet or transaction path.
import {A,T} from './config.mjs';
const pools=["0xc137fed4cbe87be6b1e02a0911404241b9ce99f6","0x84574e02d86e986da94c3b964fa5a33949847317","0x969352a6fd5f4cdc7ce4cd6193b274e9415e7e7c","0xe20a8ef13782cd4b20ce2f30866f5f839eefaf8b","0xb320e11a2a14d2683085d22e4ad62522f24af1c5","0xc4d1a13c9acd98706334877efa0f7ca038a81607","0x1c54bb53bc2958e33f88d2a69dfa34480f900c4d","0xc2874b942b2f330c00116a891ccfbef575bd1a2e"];
const hex=n=>'0x'+n.toString(16);
const pad=s=>s.slice(2).padStart(64,'0');
const address=x=>/^0x0{24}[0-9a-f]{40}$/i.test(x)?'0x'+x.slice(-40).toLowerCase():null;
const word=(s,i)=>BigInt('0x'+s.slice(2+64*i,66+64*i));
function check(ok){if(!ok)throw Error('Incomplete public market data');}
async function rpc(method,params){
  const res=await fetch('https://bsc-rpc.publicnode.com',{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({method,params,id:1,jsonrpc:'2.0'}),signal:AbortSignal.timeout(7000)});
  check(res.ok);
  const j=await res.json();check(!j.error&&j.result!=null);return j.result;
}
const call=(to,data,tag)=>rpc('eth_call',[{to,data},tag]);
const factoryPair=async(a,b,tag)=>address(await call(A.V2_FACTORY,'0xe6a43905'+pad(a)+pad(b),tag));
const header=tag=>rpc('eth_getBlockByNumber',[tag,false]);
const ms=b=>b.milliTimestamp?Number(b.milliTimestamp):Number(b.timestamp)*1000;
const names=new Map();
async function ticker(token,tag){
  if(names.has(token))return names.get(token);
  let name=token.slice(0,8)+'…'+token.slice(-4);
  try{
    const s=await call(token,'0x95d89b41',tag);
    if(word(s,0)===32n&&word(s,1)<=128n){
      const text=Buffer.from(s.slice(130,130+Number(word(s,1))*2),'hex').toString('utf8').replace(/[^\p{L}\p{N}_$.-]/gu,'').slice(0,22);
      if(text)name=text;
    }
  }catch{}
  if(names.size>1500)names.clear();
  names.set(token,name);return name;
}
let meta;
async function metadata(tag){
  check(BigInt(await rpc('eth_chainId',[]))===56n);
  const result=new Map();
  for(const pool of [A.V2_WBNB_USDT,...pools]){
    const [a,b,f]=await Promise.all(['0x0dfe1681','0xd21220a7','0xc45a0155'].map(async s=>address(await call(pool,s,tag))));
    check(a&&b&&a<b&&[a,b].includes(A.WBNB)&&f===A.V2_FACTORY&&await factoryPair(a,b,tag)===pool);
    const token=a===A.WBNB?b:a;
    if(pool===A.V2_WBNB_USDT){check(token===A.USDT&&a===token);continue;}
    const decimals=Number(await call(token,'0x313ce567',tag));
    check(decimals===18);
    const supply=Number(BigInt(await call(token,'0x18160ddd',tag)))/1e18;
    result.set(pool,{pool,token,zero:a===token,symbol:await ticker(token,tag),supply});
  }
  return result;
}
export function swap(l,zero){
  check(/^0x[0-9a-f]{256}$/i.test(l.data));
  const [ti,qi,to,qo]=(zero?[0,1,2,3]:[1,0,3,2]).map(i=>word(l.data,i));
  if(!((ti>0n&&qo>0n&&!qi&&!to)||(qi>0n&&to>0n&&!ti&&!qo)))return null;
  return {flow:Number(qi-qo)/1e18,price:Number(qi+qo)/Number(ti+to)};
}
function unique(logs,from,to){
  const seen=new Map();
  for(const l of logs){
    check(!l.removed&&Number(l.blockNumber)>=from&&Number(l.blockNumber)<=to&&l.blockHash&&l.transactionHash);
    seen.set(l.blockHash+':'+l.logIndex,l);
  }
  return [...seen.values()].sort((a,b)=>a.blockNumber-b.blockNumber||a.logIndex-b.logIndex);
}
export async function readMarket(){
  const latest=await header('latest');
  check(Math.abs(Date.now()-ms(latest))<30000);
  const end=Number(latest.number)-3, start=end-665,tag=hex(end);
  meta??=await metadata(tag);
  const logs=(address,topics)=>rpc('eth_getLogs',[{address,topics,fromBlock:hex(start),toBlock:tag}]);
  const [first,last,price,v2,flap]=await Promise.all([header(hex(start)),header(tag),
    call(A.V2_WBNB_USDT,'0x0902f1ac',tag),logs(pools,[T.v2Swap]),logs(A.FLAP,[[T.flapBuy,T.flapSell]])]);
  const bnb=Number(word(price,0))/Number(word(price,1));check(bnb>0&&Number.isFinite(bnb));
  const coins=new Map(),curve=new Map();
  for(const l of unique(v2,start,end)){
    const pool=l.address.toLowerCase(),m=meta.get(pool);
    check(m&&l.topics[0]===T.v2Swap);
    const x=swap(l,m.zero);if(!x)continue;
    if(!coins.has(pool))coins.set(pool,{...m,net:0,volume:0,series:[]});
    const c=coins.get(pool);
    c.net+=x.flow*bnb;c.volume+=Math.abs(x.flow)*bnb;
    c.series.push(x.price*bnb);
  }
  for(const l of unique(flap,start,end)){
    check(l.address.toLowerCase()===A.FLAP&&[T.flapBuy,T.flapSell].includes(l.topics[0]));
    const token=address('0x'+l.data.slice(66,130)),who=address('0x'+l.data.slice(130,194));
    if(!token||!who)continue;
    if(!curve.has(token))curve.set(token,{token,buys:0,sells:0,wallets:new Set()});
    const c=curve.get(token);
    if(l.topics[0]===T.flapBuy){c.buys++;c.wallets.add(who);}else c.sells++;
  }
  const hot=[...curve.values()].sort((a,b)=>b.buys-a.buys).slice(0,5);
  for(const c of hot){c.symbol=await ticker(c.token,tag);c.addresses=c.wallets.size;delete c.wallets;}
  const active=[...coins.values()].sort((a,b)=>b.volume-a.volume);
  for(const c of active){
    c.count=c.series.length;c.cap=c.supply*c.series.at(-1);
    c.move=c.count>1?(c.series.at(-1)/c.series[0]-1)*100:null;
    c.series=c.series.slice(-100);
  }
  check((await header(tag)).hash===last.hash&&ms(last)>ms(first));
  return {block:end,at:ms(last),from:ms(first),bnb,coins:active,hot,assets:curve.size};
}
