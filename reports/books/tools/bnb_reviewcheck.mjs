// One-shot disarmed check on the BNB host. No active checkout updates, PM2, wallet or order commands.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,symlinkSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const base='/root/bnb-burst', rev='8a2e8c96d7341bcb79d90fa21c9c8599cf7217b2';
let stage='watch-only guard';
try {
  const status=()=>JSON.parse(readFileSync(base+'/data/status.json','utf8'));
  const before=status();
  if(!before.mode.startsWith('WATCH-ONLY') || !(Math.abs(Date.now()-Date.parse(before.at))<15000)) throw Error();
  process.umask(0o077);
  const tmp=mkdtempSync(base+'/probe/check-');
  const run=(file,args,cwd=tmp,timeout=60000)=>execFileSync(file,args,{cwd,timeout,stdio:['ignore','pipe','pipe'],encoding:'utf8',env:{PATH:process.env.PATH,BNB_DIR:base,GIT_TERMINAL_PROMPT:'0'}});
  stage='fetch review tree';
  run('git',['init','-q']);
  run('git',['remote','add','origin','https://github.com/bsc-volume-alert/Top-coins-Bot.git']);
  run('git',['fetch','-q','--depth=1','--filter=blob:none','origin',rev]);
  if(run('git',['rev-parse','FETCH_HEAD']).trim()!==rev) throw Error();
  stage='read pinned modules';
  run('git',['sparse-checkout','init','--cone']);
  run('git',['sparse-checkout','set','reports/books/bnb']);
  run('git',['checkout','-q','--detach',rev]);
  const src=join(tmp,'reports/books/bnb');
  stage='dashboard data';
  for(const name of ['bnb.db','status.json']) symlinkSync(base+'/data/'+name,tmp+'/'+name);
  const {market}=await import(pathToFileURL(src+'/market.mjs'));
  const snap=market(tmp)();
  console.log('viewer',JSON.stringify({node:process.version,healthy:snap.healthy,priced:snap.coins.length,block:snap.feed.lastBlock,behind:snap.feed.behind}));
  stage='router verification';
  process.env.BNB_DIR=base;
  const {A}=await import(pathToFileURL(src+'/config.mjs'));
  const {P,call}=await import(pathToFileURL(src+'/rpc.mjs'));
  for(const [data,want] of [['0xad5c4648',A.WBNB],['0xc45a0155',A.V2_FACTORY]]){
    const actual=await call(P.cs,'eth_call',[{to:A.V2_ROUTER,data},'latest']);
    if(actual.toLowerCase()!=='0x'+want.slice(2).padStart(64,'0')) throw Error();
  }
  console.log('Router WBNB and factory match');
  stage='readiness';
  const report=JSON.parse(run(process.execPath,['--no-warnings','readiness.mjs','3'],src,180000));
  console.log('simulation',JSON.stringify({block:report.block,verifiedV2:report.verifiedV2,passedV2:report.passedV2,passedCurve:report.passedCurve,requests:report.requests}));
  for(const r of report.results) console.log(JSON.stringify({ticker:String(r.symbol||'').replace(/[^\p{L}\p{N}_$-]/gu,'').slice(0,20),graduated:r.graduated,taxBps:r.reportedTaxBps,gas:r.gasUnits,lossPct:r.lossPct,reason:r.reason,passed:r.ok||r.simulationPassed||false}));
  const end=status();
  console.log('after',JSON.stringify({block:end.feed.lastBlock,behind:end.feed.behind,watchOnly:end.mode.startsWith('WATCH-ONLY')}));
} catch { console.log('check incomplete at '+stage);process.exitCode=1; }
