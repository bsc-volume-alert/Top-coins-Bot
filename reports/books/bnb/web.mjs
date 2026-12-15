import http from 'node:http';
import https from 'node:https';
import { readFileSync, mkdirSync } from 'node:fs';
import { timingSafeEqual,createHash } from 'node:crypto';
import { market } from './market.mjs';
import { books, ageBands } from './books.mjs';
import { DATA } from './config.mjs';

const viewerDir=process.env.BNB_VIEW_DATA||DATA;
const demo=process.argv.includes('--demo');
const local=demo||process.argv.includes('--local');
const user=process.env.BNB_VIEW_USER, password=process.env.BNB_VIEW_PASSWORD;
if (!local && (!user||!password||password.length<20)) throw Error('Set private viewer credentials and TLS paths');
const digest=x=>createHash('sha256').update(x).digest();
const auth=digest('Basic '+Buffer.from(user+':'+password).toString('base64'));
const assets=new Map([['/','index.html'],['/style.css','style.css'],['/app.js','app.js']].map(([path,file])=>
  [path,readFileSync(new URL(file,import.meta.url))]));
let sample, snapshot, body, previous;
if (demo) sample=(await import('./sample.mjs')).sample;
else mkdirSync(viewerDir,{recursive:true,mode:0o700});
function refresh(){
  let data;
  try {
    if(!demo) snapshot??=market(DATA,viewerDir);
    data=demo?sample():snapshot();
  }catch{
    data={now:Date.now(),error:'Recorder unavailable',healthy:false,coins:[],positions:[],results:[],signals:[],costs:[]};
  }
  const health=data.healthy?'healthy':'offline';
  if (!demo && (health!==previous||new Date().getUTCMinutes()===0 && new Date().getUTCSeconds()===0))
    console.log(JSON.stringify({health,uk:new Date().toLocaleString('en-GB',{timeZone:'Europe/London'}),
      armed:false,block:data.feed?.lastBlock,p95:data.feed?.liveAgeMs?.p95,usage:data.usage,
      pending:data.pending,positions:data.positions.length,version:data.version}));
  previous=health;
  body=JSON.stringify({...data,books,ageBands,demo,armed:false});
}
refresh();setInterval(refresh,1000);
function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
  if(local && !/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host||'')){
    res.writeHead(403);return res.end();
  }
  if(!local && !timingSafeEqual(auth,digest(req.headers.authorization||''))){
    res.writeHead(401,{'WWW-Authenticate':'Basic realm="BNB News-Burst"'});return res.end();
  }
  if(req.method!=='GET'){res.writeHead(405);return res.end();}
  const path=req.url;
  if(path==='/api/state'){res.writeHead(200,{'Content-Type':'application/json'});return res.end(body);}
  if(!assets.has(path)){res.writeHead(404);return res.end();}
  res.setHeader('Content-Type',({'/':'text/html','/style.css':'text/css','/app.js':'text/javascript'})[path]+'; charset=utf-8');
  res.end(assets.get(path));
}
const server=local?http.createServer(handler):https.createServer({
  key:readFileSync(process.env.BNB_TLS_KEY),cert:readFileSync(process.env.BNB_TLS_CERT),minVersion:'TLSv1.2'},handler);
server.listen(Number(process.env.BNB_PORT||8795),local?'127.0.0.1':'0.0.0.0',()=>console.log('Read-only dashboard ready'));
