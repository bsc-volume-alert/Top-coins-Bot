const fs=require("fs");const H="at,hour,dev,sold,devHold,nb,nbuy,nsell,nb10,b0,infl,q,m0,top1,top10,held,tax,dex,r15,r2,r3,rh,rd,rc50,best,t15,sym".split(",");
const load=(f,day)=>fs.readFileSync("out/"+f,"utf8").split("\n").filter(l=>/^(30|60),/.test(l)).map(l=>{const p=l.split(","),o={day};H.forEach((h,i)=>o[h]=h==="sym"?p[i]:Number(p[i]));o.k=(1-o.tax/100)**2*0.99**2;return o});
const D=[...load("fr1.txt","Fri"),...load("fr0.txt","Sat")];const avg=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:1;
const show=(name,fn,at)=>{for(const day of["Fri","Sat","both"]){const xs=D.filter(x=>x.at===at&&(day==="both"||x.day===day)&&fn(x));if(!xs.length){console.log(name,day,"n 0");continue}
 const o=["r15","r2","r3","rh","rd","rc50"].map(e=>{const v=xs.map(x=>x[e]*x.k);const s=[...v].sort((a,b)=>b-a);return `${e} ${((avg(v)-1)*100).toFixed(0)}%/${((avg(s.slice(1))-1)*100).toFixed(0)}%/${((avg(s.slice(3))-1)*100).toFixed(0)}%`}).join(" · ");
 console.log(`${name} at${at} ${day} | n ${xs.length} | ${o} | stop20 hit ${(100*xs.filter(x=>x.rh<=0.8).length/xs.length).toFixed(0)}% | rh winners ${xs.filter(x=>x.rh*x.k>1).length} | dex ${xs.filter(x=>x.dex).length}`)}};
console.log("format per exit: avg / avg without best trade / avg without best 3");
show("DEV10+ not sold, 5+ buyers",x=>x.dev>=10&&!x.sold&&x.nb>=5,30);show("DEV10+ not sold, 5+ buyers",x=>x.dev>=10&&!x.sold&&x.nb>=5,60);
show("DEV3+ not sold, 5+ buyers",x=>x.dev>=3&&!x.sold&&x.nb>=5,30);show("DEV3+ not sold, 5+ buyers",x=>x.dev>=3&&!x.sold&&x.nb>=5,60);
const C=x=>x.b0===0&&x.m0>=1.2&&x.nsell>=2;show("CAND no same-block buys, price>=1.2x first, sells>=2",C,30);show("CAND",C,60);
show("CAND + dev3+",x=>C(x)&&x.dev>=3,30);show("CAND + dev<3",x=>C(x)&&x.dev<3,30);
const xs=D.filter(x=>x.at===30&&C(x));console.log("CAND at30 winners (rh net>1):",xs.filter(x=>x.rh*x.k>1).map(x=>`${x.sym||"?"} ${x.day} rh ${(x.rh*x.k).toFixed(1)}x best ${x.best}x dev ${x.dev}% nb ${x.nb}`).join(" | "));
console.log("CAND at30 loss sizes: median",[...xs.filter(x=>x.rh*x.k<=1).map(x=>x.rh*x.k)].sort((a,b)=>a-b)[Math.floor(xs.filter(x=>x.rh*x.k<=1).length/2)].toFixed(2));
// simple: every coin with N+ buyers, stop 20
for(const nb of[5,10])show(`ANY ${nb}+ buyers`,x=>x.nb>=nb,60);
