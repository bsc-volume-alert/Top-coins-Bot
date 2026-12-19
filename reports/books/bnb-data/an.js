const fs=require("fs");const H="at,hour,dev,sold,devHold,nb,nbuy,nsell,nb10,b0,infl,q,m0,top1,top10,held,tax,dex,r15,r2,r3,rh,rd,rc50,best,t15,sym".split(",");
const load=(f,day)=>fs.readFileSync("out/"+f,"utf8").split("\n").filter(l=>/^(30|60),/.test(l)).map(l=>{const p=l.split(","),o={day};H.forEach((h,i)=>o[h]=h==="sym"?p[i]:Number(p[i]));o.k=(1-o.tax/100)**2*0.99**2;return o});
const D=[...load("fr1.txt","Fri"),...load("fr0.txt","Sat")];
const avg=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:0,med=a=>{const s=[...a].sort((x,y)=>x-y);return s.length?s[s.length>>1]:0},pct=v=>((v-1)*100).toFixed(0)+"%";
console.log("rows",D.length,"Fri",D.filter(x=>x.day==="Fri").length,"Sat",D.filter(x=>x.day==="Sat").length);
for(const day of["Fri","Sat"]){const hrs={};D.filter(x=>x.day===day&&x.at===60).forEach(x=>hrs[x.hour]=(hrs[x.hour]||0)+1);console.log(day,"rows by UTC hour (60s):",JSON.stringify(hrs))}
const EX=["r15","r2","r3","rh","rd","rc50"];
const line=(name,xs)=>{if(!xs.length)return name+" | 0";return `${name} | n ${xs.length} | `+EX.map(e=>`${e} ${pct(avg(xs.map(x=>x[e]*x.k)))}`).join(" · ")+` | stop20 hit ${(100*xs.filter(x=>x.r2<=0.8).length/xs.length).toFixed(0)}% med stopfill ${med(xs.filter(x=>x.r2<=0.8).map(x=>x.r2)).toFixed(2)} | 2x ${(100*xs.filter(x=>x.r2===2).length/xs.length).toFixed(0)}% | dex ${(100*xs.filter(x=>x.dex).length/xs.length).toFixed(0)}%`};
for(const at of[30,60])for(const day of["Fri","Sat"])console.log(line(`BASE at${at} ${day}`,D.filter(x=>x.at===at&&x.day===day)));
// univariate
const feats={dev:[0.01,1,3,6,10,20],nb:[5,8,10,15,20,30],nb10:[1,2,3,5,8],b0:[1,2,3,5],m0:[1.05,1.2,1.5,2,3],top1:[2,4,6,10,20],top10:[10,20,30,40,60],held:[5,10,20,30,50],tax:[1.01,2.01,4.01,9.01],nsell:[1,2,4,8],infl:[0.2,0.5,1,2,5]};
for(const at of[30,60]){console.log(`\n== univariate, entry ${at}s, both days, net avg by exit (bucket = value >= lower bound and < next) ==`);const X=D.filter(x=>x.at===at);
 for(const[f,cuts]of Object.entries(feats)){const b=[-1e9,...cuts,1e9];for(let i=0;i<b.length-1;i++){const xs=X.filter(x=>x[f]>=b[i]&&x[f]<b[i+1]);if(xs.length>=15)console.log(line(`${f} ${b[i]<-1e8?"<"+b[i+1]:b[i]+(b[i+1]>1e8?"+":"–"+b[i+1])}`,xs))}}
 console.log(line("dev sold",X.filter(x=>x.sold)));console.log(line("dev not sold",X.filter(x=>!x.sold)));console.log(line("quote BNB",X.filter(x=>x.q===1)));console.log(line("quote other",X.filter(x=>x.q===0)));}
