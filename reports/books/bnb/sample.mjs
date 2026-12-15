// Explicit local design preview only. Never imported by the recorder or production viewer.
import { books,ageBands } from './books.mjs';
export function sample(){
 const now=Date.now(),tick=Math.floor(now/1000);
 const coins=['MANGO','FIZZY','BOLT','TIGR','NOVA','LUMA','BUN','KITE','MOCHI','WISP'].map((symbol,i)=>{
  const base=[482100,214700,98300,1250000,391000,73100,95100,201000,123000,90510][i];
  const series=Array.from({length:50},(_,j)=>100+Math.sin(j*.32+i)*7+Math.sin(j*1.91+i)*3+Math.cos(j*2.48)*2+(i===2?-1:1)*(j*.55+(j>28?10:0)));
  series[49]+=Math.sin(tick/4+i)*3;
  return {symbol,token:'sample-'+i,series,cap:base*series.at(-1)/100,price:base*series.at(-1)/1e11,
    buyers:[83,61,48,39,27,21,18,14,8,6][i],volume:[32190,24470,18405,13200,8219,7310,6250,5103,3100,2100][i]+tick%60,
    net:[12410,8350,-1950,4982,3625,1200,910,604,501,250][i],tax:100*(1+i%3),
    changes:[[38.2,128.6,244.1],[21.4,78.5,null],[-8.4,32.2,-12.7],[18.7,-6.8,51.3],[12.3,41.8,96.7]][i]||[2,17,null]};
 });
 const results=Array.from({length:32},(_,i)=>{
   const usd=[1.28,-.61,2.36,-.78,-.42,.26,-.12,.98][i%8];
   return {...coins[(i+1)%10],id:String(i),positionId:String(i),at:now-(i+1)**2*120000,book:books[i%5][0],age:ageBands[i%4],usd,bnb:usd/625,reason:i%3?'35% trailing stop':'60s inactivity'};
 });
 return {now,version:'Preview',bnb:625,healthy:true,sourceAt:new Date().toISOString(),coins,results,
  positions:[{...coins[0],id:'test',book:books[1][0],entry:coins[0].price*.76,value:3.72,stake:3,high:coins[0].price*1.03,fillMs:now-94000}],
  signals:coins.slice(2,8).map((c,i)=>({...c,id:'s'+i,at:now-120000*(i+1),book:books[i%5][0],reason:['Tax above 3%','GMGN unavailable','Unsupported pool'][i%3],overlaps:[],move:.14,seconds:10})),
  costs:[],pending:0,tokens:{known:68605,graduated:333},feed:{lastBlock:139500000+tick%50000,liveAgeMs:{p50:200,p95:450},csHealthy:true,behind:0,reorgs:0,csDrops:0},usage:{chainstackRequests:18904,alchemyCU:1050}};
}
