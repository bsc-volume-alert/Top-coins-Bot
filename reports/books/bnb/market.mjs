import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { DATA } from './config.mjs';
import { evaluate } from './books.mjs';
import { follow } from './outcomes.mjs';
import { journal } from './ledger.mjs';

export function market(dir=DATA,viewerDir=dir) {
  const db=new DatabaseSync(dir+'/bnb.db',{readOnly:true});
  const out=new DatabaseSync(viewerDir+'/platform.db');
  out.exec('PRAGMA journal_mode=WAL');
  const log=journal(out);
  db.exec('PRAGMA busy_timeout=250');
  const rows=db.prepare(`SELECT tr.*,k.symbol,k.created_ts,k.tax_bps,k.graduated FROM trades tr
    LEFT JOIN tokens k ON tr.token=k.token WHERE tr.n>=? AND tr.ts_ms>=? ORDER BY n,li`);
  const past=db.prepare('SELECT price_usd,ts_ms FROM trades WHERE token=? AND ts_ms<=? AND ts_ms>=? AND price_usd>0 ORDER BY ts_ms DESC LIMIT 1');
  const save=out.prepare('INSERT OR IGNORE INTO signals VALUES(?,?,?)');
  const history=new Map();
  const tracking=out.prepare('SELECT id,payload FROM signals WHERE at>=? AND at<?');
  const update=out.prepare('UPDATE signals SET payload=? WHERE id=?');
  let trackedAt=0;
  let last=0, ready=0, reorgs;
  return function snapshot(now=Date.now()) {
    const s=JSON.parse(readFileSync(dir+'/status.json','utf8'));
    const f=s.feed;
    const healthy=now-Date.parse(s.at)<12000 && now-Date.parse(s.at)>=0 &&
      f.lastEmitAgoMs<3000 && f.behind===0 && (f.csHealthy||f.fallbackOn);
    if (!healthy || reorgs!==f.reorgs || f.lastBlock<last) ready=0;
    reorgs=f.reorgs;
    if (healthy && !ready) ready=now;
    last=f.lastBlock;
    const byToken=new Map();
    // Recorder emits status every 5s. Receipts in its last block may still be queued.
    for(const r of rows.all(Math.max(0,last-1800),now-306000)){
      if (r.n>=last || r.ts_ms>now) continue;
      if (!byToken.has(r.token)) byToken.set(r.token,[]);
      byToken.get(r.token).push(r);
    }
    const coins=[];
    for(const [token,a] of byToken) {
      const recent=a.filter(r=>r.ts_ms>=now-300000);
      if(!recent.length) continue;
      const r=recent.at(-1), price=r.price_usd;
      const symbol=r.symbol||token.slice(0,8);
      const buys=recent.filter(t=>t.side==='buy');
      const volume=recent.reduce((s,t)=>s+(t.usd||0),0);
      const net=2*buys.reduce((s,t)=>s+(t.usd||0),0)-volume;
      if (healthy && buys.length>=3) {
        for(let i=a.length-1;i>=0 && a[i].ts_ms>=now-15000;i--){
          const t=a[i];
          if (a[i+1]?.n===t.n) continue;
          const hit=evaluate(a.slice(0,i+1),{now:t.ts_ms,created:t.created_ts*1000,readyFrom:ready});
          if(hit){
            const id=t.tx+'-'+t.li;
            save.run(id,t.ts_ms,JSON.stringify({...hit,startBlock:t.n,token,symbol,at:t.ts_ms,id,
              reason:t.graduated?'Graduated route unverified':'Watch only · attribution unverified'}));
          }
        }
      }
      if(volume>0) coins.push({token,symbol,price,volume,net,buyers:new Set(buys.map(t=>t.trader)).size,
        cap:price>0?price*1e9:null,tax:r.tax_bps,series:recent.map(t=>t.price_usd).filter(x=>x>0).slice(-80)});
    }
    coins.sort((a,b)=>b.volume-a.volume);
    for(const c of coins.slice(0,50)){
      let prev=history.get(c.token);
      if(!prev||now-prev.at>60000) {
        prev={at:now,prices:[1,24,168].map(h=>past.get(c.token,now-h*3600000,now-h*3600000-300000)?.price_usd)};
        history.set(c.token,prev);
      }
      c.changes=prev.prices.map(p=>p&&c.price?(c.price/p-1)*100:null);
    }
    for(const [key,v] of history) if(now-v.at>600000) history.delete(key);
    if(now-trackedAt>=5000){
      const prints=db.prepare('SELECT * FROM trades WHERE token=? AND ts_ms>=? AND ts_ms<=? ORDER BY n,li');
      for(const saved of tracking.all(now-86400000-300000,now)){
        const item=JSON.parse(saved.payload);
        if(item.done) continue;
        const end=Math.min(now,item.at+86400000);
        for(const t of prints.all(item.token,Math.max(item.at,(item.scanned??item.at)-15000),end)){
          if(t.n<last) follow(item,t);
        }
        item.scanned=end;
        item.done=now>item.at+86400000+15000;
        update.run(JSON.stringify(item),saved.id);
      }
      trackedAt=now;
    }
    const signals=out.prepare('SELECT payload FROM signals ORDER BY at DESC LIMIT 200').all().map(r=>{const {window,...rest}=JSON.parse(r.payload);return rest;});
    return {now,healthy,sourceAt:s.at,version:s.version,feed:f,usage:s.usage,tokens:s.tokens,bnb:s.bnbUsd,
      coins:coins.slice(0,50),signals,positions:log.payloads('positions'),results:log.payloads('results').sort((a,b)=>b.at-a.at),
      pending:log.pending().length,costs:out.prepare('SELECT * FROM costs').all()};
  };
}
