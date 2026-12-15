// Temporary owner-only Cloud preview. Never expose on a public server without authentication.
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {readMarket} from './public-market.mjs';
const assets=new Map(Object.entries({'/':'live.html','/live.js':'live.js','/style.css':'style.css','/demo':'BNB-preview.html','/report':'BNB-report.html'}).map(([url,name])=>[url,readFileSync(new URL(name,import.meta.url))]));
let snapshot,refreshing,attempt=0;
async function snapshotNow(){
 if(!refreshing && Date.now()-attempt>=4000){
   attempt=Date.now();
   refreshing=readMarket().then(data=>{snapshot=data;},()=>{snapshot=null;}).finally(()=>{refreshing=null;});
 }
 await refreshing;
 return snapshot;
}
createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 res.setHeader('Referrer-Policy','no-referrer');
 res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method!=='GET'){res.writeHead(405);return res.end();}
 if(req.url==='/api/market'){
   const data=await snapshotNow();
   res.writeHead(data?200:503,{'Content-Type':'application/json'});
   return res.end(JSON.stringify(data));
 }
 if(!assets.has(req.url)){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type',req.url.endsWith('.js')?'text/javascript':req.url.endsWith('.css')?'text/css':'text/html; charset=utf-8');
 res.end(assets.get(req.url));
}).listen(Number(process.env.PORT||3000),process.argv.includes('--cloud-preview')?'0.0.0.0':'127.0.0.1');
