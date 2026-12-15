import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {evaluate,filterReasons,exitState} from './books.mjs';
import {journal} from './ledger.mjs';
import {follow} from './outcomes.mjs';
import {market} from './market.mjs';
import {existsSync,mkdtempSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';

const now=1800000000000,token='0x'+'a'.repeat(40),ctx={now,created:now-3600000,readyFrom:now-300000,depthUsd:5000};
const rows=Array.from({length:10},(_,i)=>({ts_ms:now-900+i*100,n:11+i,li:1,side:'buy',trader:'w'+i,usd:120,price_usd:100+i*2,tx:'t'+i,live:1}));
test('book priority and overlaps',()=>{
 const s=evaluate(rows,ctx);
 assert.equal(s.book,'Momentum');assert.deepEqual(s.overlaps,['Classic','Slow Climb','Momentum 5']);
 assert.equal(s.flowDepth,.24);
 assert.equal(evaluate(rows,{...ctx,evidence:{complete:true,seconds:3,historyMinutes:30,otherCoins:2,groups:8,largestShare:.25,establishedHolding:3,retained:6,holderGrowth:5}}).book,'Independent Growth');
});
test('reject reversal, stale, recovered or incomplete history',()=>{
 for(const change of [{price_usd:99},{live:0},{ts_ms:now-10},{usd:null}])
   assert.equal(evaluate([...rows.slice(0,-1),{...rows.at(-1),...change}],ctx),null);
 assert.equal(evaluate(rows,{...ctx,readyFrom:now-1000}),null);
 assert.equal(evaluate(rows,{...ctx,created:now-1799999}),null);
});
test('classic and momentum 5 boundaries',()=>{
 assert.equal(evaluate(rows.map(r=>({...r,usd:85.5})),ctx).book,'Classic');
 assert.equal(evaluate(rows.slice(5).map((r,i)=>({...r,usd:228,price_usd:100+3*i})),ctx).book,'Momentum 5');
});
test('slow climb only below one day',()=>{
 const a=rows.map((r,i)=>({...r,ts_ms:i<7?now-70000:r.ts_ms}));
 assert.equal(evaluate(a,ctx).book,'Slow Climb');
 assert.equal(evaluate(a,{...ctx,created:now-86400000}),null);
});
test('strict tax and missing GMGN',()=>{
 const data={buyTax:3,sellTax:3,top10:14,bundlers:5,twitter:true};
 assert.deepEqual(filterReasons(1800,data),[]);
 assert.equal(filterReasons(1800,{...data,sellTax:3.01}).length,1);
 assert.equal(filterReasons(1800,{}).length,5);
});
const pos={entry:100,fillMs:now-62000,n:10,li:0};
test('quiet clock only runs during continuous health',()=>{
 assert.ok(!exitState(pos,[],now,null).exit);
 assert.ok(!exitState(pos,[],now,now-50000).exit);
 assert.ok(exitState(pos,[],now,now-60000).exit);
});
test('post-fill upper median, dedupe, ignore self and sticky exit',()=>{
 const ts=[100,110,120,130,50,40,30].map((price_usd,i)=>({...rows[i],price_usd,own:false}));
 const p=exitState(pos,ts.slice(0,4),now,null);
 assert.equal(p.high,120);
 assert.equal(exitState(p,[...ts.slice(0,4),{...ts[5],own:true}],now,null).prices.length,4);
 const done=exitState(p,ts,now,null);
 assert.equal(done.exit,'35% trailing stop'); assert.equal(exitState(done,[],now,null).exit,done.exit);
});
test('isolated spike never sets peak',()=>{
 const s={startBlock:10,price:100,at:now-1000};
 for(const r of rows.slice(0,3)) follow(s,r);
 follow(s,{...rows[3],price_usd:50000});
 assert.ok(s.peak<1.1);
});
const state={pending:1,confirmed:1,walletKnown:true,gasReserved:true,exitWaiting:false,feedReady:true,checksPassed:true,lossUsd:0};
const intent={id:'buy',token,nonce:1,usd:3,side:'buy',created:now};
const hash='0x'+'b'.repeat(64),hash2='0x'+'c'.repeat(64);
test('restart, replacement, original confirms, daily stop still allows exits',()=>{
 const path=mkdtempSync(tmpdir()+'/bnb-')+'/db';
 const db=new DatabaseSync(path),j=journal(db);
 assert.throws(()=>j.reserve(intent,{...state,lossUsd:4}));
 j.reserve(intent,state);j.attempt('buy',1,hash,10n,20n);db.close();
 const k=journal(new DatabaseSync(path));
 assert.equal(k.pending().length,1);
 assert.throws(()=>k.reserve(intent,state));
 assert.throws(()=>k.attempt('buy',2,hash2,12n,20n));
 assert.throws(()=>k.attempt('buy',1,hash2,21n,20n));
 k.attempt('buy',1,hash2,12n,20n);
 const receipt={hash,confirmed:2,balanceVerified:true,success:true,position:{id:hash,token,raw:'9999999999999999999999'}};
 k.reconcile(receipt);assert.throws(()=>k.reconcile(receipt));
 k.reserve({...intent,id:'sale',nonce:2,side:'sell',percent:100,positionId:hash},{confirmed:2,pending:2,lossUsd:6});
});
test('reader uses recorder schema, de-duplicates and observes outage',()=>{
 const dir=mkdtempSync(tmpdir()+'/bnb-'),db=new DatabaseSync(dir+'/bnb.db');
 db.exec('CREATE TABLE tokens(token,symbol,created_ts,tax_bps,graduated); CREATE TABLE trades(n,li,tx,ts_ms,token,venue,side,trader,tok,quote_amt,usd,price_usd,live)');
 db.prepare('INSERT INTO tokens VALUES(?,?,?,?,?)').run(token,'TEST',ctx.created/1000,100,0);
 const status=t=>writeFileSync(dir+'/status.json',JSON.stringify({at:new Date(t),feed:{lastBlock:30,lastEmitAgoMs:100,behind:0,csHealthy:true,reorgs:0}}));
 const viewer=mkdtempSync(tmpdir()+'/viewer-');
 const snapshot=market(dir,viewer);
 assert.equal(existsSync(dir+'/platform.db'),false);
 assert.equal(existsSync(viewer+'/platform.db'),true);
 status(now-310000);snapshot(now-310000);
 for(const r of rows)db.prepare('INSERT INTO trades VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').run(r.n,1,r.tx,r.ts_ms,token,'flap','buy',r.trader,1,1,r.usd,r.price_usd,1);
 status(now);assert.equal(snapshot(now).coins[0].buyers,10);
 assert.equal(snapshot(now+1000).signals.length,1);
 assert.equal(snapshot(now+20000).healthy,false);
});

import {swap} from './public-market.mjs';
test('public V2 amounts respect pool ordering and preserve flow direction',()=>{
 const event=values=>({data:'0x'+values.map(n=>BigInt(n).toString(16).padStart(64,'0')).join('')});
 const q=10n**18n,t=q*10n;
 assert.deepEqual(swap(event([0,q,t,0]),true),{flow:1,price:.1});
 assert.deepEqual(swap(event([0,t,q,0]),false),{flow:-1,price:.1});
 assert.equal(swap(event([q,q,q,q]),true),null);
 assert.throws(()=>swap({data:'0x'},false));
});
