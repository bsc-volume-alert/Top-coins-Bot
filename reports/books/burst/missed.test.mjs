import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { Missed, legacyReason } from "./missed.mjs";
import { Recorder } from "./record.mjs";

const T = 1_800_000_000_000;
const signal = {mint:"tok",slot:22,index:1,ruleId:"rules",releaseId:"release1",book:"momentum",
  trigger:"sig:0:tok", matches:["momentum","classic"], armed:true, price:100, t:T-200, recv:T};
const notice = {code:"timeout",reason:"GMGN timeout"};
function fixture(t) {
  const dir=mkdtempSync(tmpdir()+"/blocked-");
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const load = (now=T) => new Missed({dir,ruleId:"rules",now});
  const tr = load();
  let seq=0;
  const print = (price,dt,opts={}) => tr.trade({mint:"tok",t:T+dt,recv:T+dt,slot:23+(seq++),sol:.05,price,...opts});
  const block = (s=signal) => tr.decision(tr.begin(s),notice,s.recv+1400);
  const log = (file,items) => writeFileSync(dir+"/"+file+".jsonl",items.map(x=>JSON.stringify(x)).join("\n")+"\n");
  return {tr,dir,load,print,block,log};
}

test("waiting for GMGN already captures a runner. Threshold failures and passes do not count", async t => {
  for (const [data,expected] of [[{stat:{top_10_holder_rate:.15,top_bundler_trader_percentage:.06},total_fee:5},0],
    [{stat:{top_10_holder_rate:.01}},0],[null,1]]) {
    const {tr,print}=fixture(t);
    const w=tr.begin(signal);
    const rec=new Recorder({key:"test",write(){},fetchFn:async()=>({status:200,text:async()=>JSON.stringify({code:0,data})})});
    let missing=null;
    const check=rec.check624("tok",{top10:.14,bundle:.05,fees:5},info=>{missing=info;});
    print(180,100); print(151,200); print(102,300);
    assert.equal(tr.report().total,0);
    await check;
    tr.decision(w,missing,T+500);
    const g=tr.report();
    assert.equal(g.total,expected);
    assert.equal(g.runners,expected);
    if (expected) {
      assert.equal(g.rows[0].peak,151);
      assert.equal(g.rows[0].hitT,T+300);
      assert.equal(g.rows[0].code,"token_missing");
    } else assert.equal(tr.active.size,0);
  }
});

test("one anomalous print cannot invent a runner. Complete requires three prices in each minute", t => {
  const {tr,print,block,load}=fixture(t);
  block();
  for(let minute=0;minute<5;minute++) {
    const dt=minute*60000;
    print(9000,dt+2000); print(120,dt+3000); print(105,dt+4000); print(110,dt+5000); print(105,dt+6000);
  }
  tr.tick(T+301999);
  assert.equal(tr.report().rows[0].status,"watching");
  tr.tick(T+302000);
  const row=tr.report().rows[0];
  assert.equal(row.peak,120);
  assert.equal(row.status,"complete");
  assert.equal(tr.report().runners,0);
  assert.equal(tr.active.size,0);
  assert.deepEqual(load(T+303000).report().rows[0],row);
});

test("repeated blocks have independent prices and watches. One coin reaching the target counts once", t => {
  const {tr,print,block,load}=fixture(t);
  block();
  block({...signal,trigger:"sig2",recv:T+65000,slot:40,price:300,book:"independent"});
  for(let i=0;i<3;i++)print(500,69000+i,{slot:50+i});
  tr.bought("tok",T+72000);
  for(let i=0;i<4;i++)print(1500,75000+i,{slot:80+i});
  const g=load(T+90000).report();
  assert.deepEqual([g.total,g.coins,g.laterBought,g.runners,g.unknown],[2,1,1,1,2]);
  assert.deepEqual(g.counts,{classic:0,momentum:1,independent:1});
  assert.equal(g.rows[0].price,300);
  assert(g.rows.every(r=>r.peak===500 && r.boughtAt===T+72000 && r.status==="incomplete"));
  assert.equal(tr.active.size,0);
});

test("freshness and ordering exclude duplicates, old slots, dust and prints beyond the five-minute window", t=>{
  const {tr,print,block}=fixture(t);
  block();
  for (let i=0;i<4;i++) {
    print(700,2000,{sol:.049});print(800,2500,{late:true});print(800,2600,{recv:T+4600});
    print(800,3000,{slot:22,index:1});print(800,3000,{slot:21});print(800,3000,{slot:80,index:2});
    print(800,300001);
  }
  tr.tick(T+302000);
  assert.deepEqual([tr.report().runners,tr.report().rows[0].status],[0,"unknown"]);
});

test("gaps clear the median and restarts preserve observed peaks without claiming full coverage",t=>{
  const {tr,print,block,load}=fixture(t);
  block();
  print(180,2000); print(200,2100); tr.gap(); print(300,2200);
  assert.equal(tr.report().runners,0);
  print(160,2400); print(170,2500);
  const resumed=load(T+25000);
  assert.equal(resumed.report().runners,1);
  resumed.tick(T+302001);
  assert.equal(resumed.report().rows[0].status,"incomplete");
});

test("legacy matching uses only same-rule GMGN order refusals. A later fill cannot substitute for a missed price",t=>{
  const {log,load}=fixture(t);
  const o={action:"buy",result:"not sent",why:"filter: GMGN did not answer (GMGN took over 1.5 s)",
    ruleId:"rules",releaseId:"release1",book:"momentum",mint:"tok",t:T+2};
  log("signals",[signal,{...signal,armed:false},{...signal,ruleId:"prior"}]);
  log("orders",[o,{...o,why:"filter: fees 1.0 SOL (needs 5+)"},{...o,why:"router refused"},{...o,ruleId:"prior"},
    {...o,action:"sell"},{...o,result:"confirmed",sig:"tx",t:T+65000}]);
  for(let i=0;i<2;i++) {
    const g=load(T+360000).report();
    assert.equal(g.total,1);
    const r=g.rows[0];
    assert.equal(r.price,100);
    assert.equal(r.boughtAt,T+65000);
    assert.equal(r.status,"unknown");
    assert.equal(r.historical,true);
    assert.equal(r.peak,null);
    assert.equal(g.runners,0);
    assert.match(r.reason,/timed out/);
  }
  assert.equal(legacyReason("filter: top 10 hold 0.0% (needs 14%+)"),null);
  assert(!legacyReason("filter: GMGN did not answer (sensitive data)").includes("sensitive"));
});

test("ambiguous historical matches keep the blocked mint but no guessed signal price",t=>{
  const {log,load}=fixture(t);
  log("signals",[signal,{...signal,price:222,trigger:"other"}]);
  log("orders",[{action:"buy",result:"not sent",why:"filter: GMGN gave no top 10 / bundle / fee figure",
    ruleId:"rules",releaseId:"release1",book:"momentum",mint:"tok",t:T+3}]);
  const r=load().report().rows[0];
  assert.equal(r.price,null);
  assert.equal(r.mint,"tok");
});

test("a damaged analytics journal reports the problem, keeps usable records and cannot stop the next observation",t=>{
  const {tr,block,dir,load}=fixture(t);
  block();
  const path=dir+"/blocked_gmgn.jsonl";
  writeFileSync(path,readFileSync(path,"utf8")+"{torn");
  const restored=load(T+310000);
  assert.equal(restored.report().error,true);
  assert.equal(restored.report().total,1);
  assert.equal(load(T+310001).report().total,1);
});

test("a later purchase invalidates prices at or after the fill and saved coin names survive a restart",t=>{
  const {tr,block,print,load}=fixture(t);
  block();
  tr.label(signal,"COIN");
  for (let i=0;i<3;i++)print(250,7000+i);
  assert.equal(tr.report().runners,1);
  tr.bought("tok",T+5000);
  const g=load(T+25000).report();
  assert.equal(g.rows[0].sym,"COIN");
  assert.equal(g.rows[0].peak,null);
  assert.equal(g.runners,0);
  assert.equal(g.laterBought,1);
});

test("recover a missing journal entry from a structured order without counting it again at restart",t=>{
  const {tr,block,dir,log,load}=fixture(t);
  block();
  const {id,code,reason}=tr.report().rows[0];
  log("signals",[signal]);
  log("orders",[{action:"buy",result:"not sent",gmgnMissing:{id,code,reason},
    ruleId:"rules",releaseId:"release1",book:"momentum",mint:"tok",t:T+1}]);
  assert.equal(load(T+310000).report().total,1);
  writeFileSync(dir+"/blocked_gmgn.jsonl","");
  const g=load(T+310001).report();
  assert.equal(g.total,1);
  assert.equal(g.rows[0].price,100);
  assert.equal(g.rows[0].status,"unknown");
  assert.equal(load(T+310002).report().total,1);
});
