// Bounded BNB-only diagnostic. Public output contains pool metadata and counts only.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
const root='/root/bnb-burst',src=root+'/repo/reports/books/bnb/';
process.env.BNB_DIR=root;
const {call,P,hex}=await import(src+'rpc.mjs');
const {A,STABLES,T}=await import(src+'config.mjs');
const addr=x=>/^0x0{24}[a-f0-9]{40}$/i.test(x)?'0x'+x.slice(-40).toLowerCase():null;
const zero='0x'+'0'.repeat(40);
const label=q=>q===A.WBNB?'WBNB':STABLES[q]||q;
const word=a=>a.slice(2).padStart(64,'0');
async function main(){
 const status=JSON.parse(readFileSync(root+'/data/status.json'));
 if(!status.mode.startsWith('WATCH-ONLY')||!status.feed.csHealthy||status.feed.behind!==0||Math.abs(Date.now()-Date.parse(status.at))>15000)throw Error();
 const db=new DatabaseSync(root+'/data/bnb.db',{readOnly:true});
 const stats=db.prepare('SELECT count(*) n,count(distinct pool) pools,count(cl_pool_id) cl,count(dexpref) pref,count(migrator) migrator FROM tokens WHERE graduated=1').get();
 console.log(JSON.stringify(stats));
 const rows=db.prepare('SELECT symbol,token,pool,quote,grad_n,cl_pool_id,dexpref,migrator FROM tokens WHERE graduated=1 ORDER BY grad_n DESC LIMIT 8').all();
 db.close();
 const req=(method,params)=>call(P.cs,method,params,4000);
 if(BigInt(await req('eth_chainId',[]))!==56n)throw Error();
 const tag=await req('eth_blockNumber',[]);
 for(const r of rows){
  const item={ticker:String(r.symbol).replace(/[^\p{L}\p{N}_$-]/gu,'').slice(0,20),cl:!!r.cl_pool_id,curveQuote:label(r.quote||zero),pref:r.dexpref,migrator:r.migrator,pool:r.pool};
  try{
   if(!/^0x[a-f0-9]{40}$/.test(r.pool)||r.pool===zero)throw Error();
   const read=async(to,data)=>addr(await req('eth_call',[{to,data},tag]));
   const code=await req('eth_getCode',[r.pool,tag]);
   item.codeBytes=(code.length-2)/2;
   if(item.codeBytes){
    const a=await read(r.pool,'0x0dfe1681'),b=await read(r.pool,'0xd21220a7');
    item.factory=await read(r.pool,'0xc45a0155');
    const q=a===r.token?b:b===r.token?a:null;
    item.quote=q?label(q):null;
    if(q) item.v2=r.pool===await read(A.V2_FACTORY,'0xe6a43905'+word(r.token)+word(q));
   }
  }catch{item.incomplete=true;}
  try{
   const n=hex(r.grad_n);
   const logs=await call(P.alc||P.cs,'eth_getLogs',[{fromBlock:n,toBlock:n,topics:[[T.flapDex,T.flapCLPool,T.v2Pair,T.v3Pool,T.infClInit,T.infBinInit]]}],5000);
   const event=logs.find(l=>l.address.toLowerCase()===A.FLAP&&l.topics[0]===T.flapDex&&l.data.slice(2,66).toLowerCase()===word(r.token));
   if(event)item.events=logs.filter(l=>l.transactionHash===event.transactionHash).map(l=>[Object.keys(T).find(k=>T[k]===l.topics[0]),l.address]).slice(0,8);
  }catch{item.logsUnavailable=true;}
  console.log(JSON.stringify(item));
  await new Promise(resolve=>setTimeout(resolve,500));
 }
}
main().catch(()=>{console.log('Unavailable or watch-only health guard failed');process.exitCode=1;});
