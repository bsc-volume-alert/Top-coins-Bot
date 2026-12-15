// Read-only commissioning evidence. Run separately from the feed. No signer or job queue.
import { DatabaseSync } from 'node:sqlite';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DATA } from './config.mjs';
import { P, meter } from './rpc.mjs';
import { checkGraduation } from './grad.mjs';
import { sellCheck } from './sim.mjs';

async function main(){
  const count=Number(process.argv[2]??3);
  if(!Number.isSafeInteger(count)||count<1||count>20)throw Error();
  const s=JSON.parse(readFileSync(DATA+'/status.json','utf8'));
  const now=Date.now(), age=now-Date.parse(s.at);
  if(!P.cs || !(age>=0&&age<=12000) || s.feed.behind!==0 ||
     !(s.feed.lastEmitAgoMs>=0&&s.feed.lastEmitAgoMs<3000) || !s.feed.csHealthy ||
     !s.mode.startsWith('WATCH-ONLY') || !(s.bnbUsd>50&&s.bnbUsd<100000))throw Error();
  const db=new DatabaseSync(DATA+'/bnb.db',{readOnly:true});
  let graduated,curve;
  try{
    graduated=db.prepare('SELECT * FROM tokens WHERE graduated=1 ORDER BY grad_n DESC,token LIMIT ?').all(count);
    curve=db.prepare(`SELECT t.* FROM tokens t JOIN trades r USING(token)
      WHERE t.graduated=0 AND t.quote_known=1 AND t.tax_bps BETWEEN 0 AND 300
      AND r.live=1 AND r.venue='flap' AND r.ts_ms>=? AND t.created_ts<=?
      GROUP BY t.token ORDER BY MAX(r.ts_ms) DESC LIMIT ?`).all(now-900000,(now-1800000)/1000,count);
  }finally{db.close();}
  const wallet='0x'+randomBytes(20).toString('hex');
  const stakeWei=3n*10n**20n/BigInt(Math.round(s.bnbUsd*100));
  const results=[];
  for(const row of [...graduated,...curve]){
    let result;
    try{
      result=row.graduated?await checkGraduation(row,{wallet,stakeWei}):
        await sellCheck({route:'flap',token:row.token,wallet,stakeWei});
    }catch{result={reason:'check unavailable'};}
    results.push({symbol:row.symbol,token:row.token,graduated:!!row.graduated,
      reportedTaxBps:row.tax_bps,...result,canBuy:false});
  }
  console.log(JSON.stringify({uk:new Date().toLocaleString('en-GB',{timeZone:'Europe/London'}),
    version:s.version,block:s.feed.lastBlock,stakeWei:String(stakeWei),priceSource:'recorder estimate',
    verifiedV2:results.filter(x=>x.destinationVerified).length,
    passedV2:results.filter(x=>x.simulationPassed).length,passedCurve:results.filter(x=>x.ok).length,
    results,requests:meter.byMethod,canBuy:false},null,2));
}
main().catch(()=>{console.error('Readiness unavailable. Check watch-only status, database, primary provider and count (1–20).');process.exitCode=1;});
