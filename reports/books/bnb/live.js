const $=s=>document.querySelector(s);
const uk=t=>new Date(t).toLocaleTimeString('en-GB',{timeZone:'Europe/London'});
const fmt=(n,d=0)=>Number.isFinite(n)?n.toLocaleString('en-GB',{maximumFractionDigits:d,minimumFractionDigits:d}):'—';
const usd=n=>'$'+fmt(n);
const color=n=>n>0?'up':n<0?'down':'';
const sign=(x,s)=>'<span class="'+color(x)+'">'+(x>0?'+':'')+s+'</span>';
const symbol=c=>'<a class="gold" target="_blank" rel="noreferrer" href="https://bscscan.com/token/'+c.token+'">'+c.symbol.replace(/[<>&"]/g,'')+' ↗</a>';
function spark(a){
 if(a.length<2)return '—';
 const low=Math.min(...a), span=Math.max(...a)-low||1;
 return '<svg class="spark '+color(a.at(-1)-a[0])+'" viewBox="0 0 120 36"><polyline fill="none" stroke="currentColor" stroke-width="2" points="'+a.map((v,i)=>i*120/(a.length-1)+','+(33-30*(v-low)/span)).join(' ')+'"/></svg>';
}
function table(title,headers,rows,note){
 return '<section class="panel"><div class="row"><h2>'+title+'</h2></div><div class="scroll"><table><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+(rows.length?'':'<div class="empty">No matching events in this window.</div>')+'<div class="note">'+note+'</div></section>';
}
let last,failed=true;
function health(){
 const stale=failed||!last||Date.now()-last.at>30000||last.at-Date.now()>5000;
 $('#status').className=stale?'down':'up';
 $('#status').textContent=stale?'Feed unavailable':'Market live';
 $('#alert').textContent=stale?(last?'Updates interrupted. Showing the last snapshot.':'Waiting for a current block. Retrying automatically.'):'';
}
function render(d){
 $('#when').textContent=uk(d.from)+' – '+uk(d.at)+' UK · '+fmt((d.at-d.from)/1000)+'s';
 const stats=[['BNB / USDT','$'+fmt(d.bnb,2)],['Block',fmt(d.block)],['Active pools',d.coins.length+' / 8'],['V2 swaps',fmt(d.coins.reduce((a,c)=>a+c.count,0))],['Flap coins',fmt(d.assets)]];
 const offsets=[...document.querySelectorAll('.scroll')].map(x=>x.scrollLeft);
 $('#content').innerHTML='<div class="strip">'+stats.map(([label,value])=>'<div><small>'+label+'</small><strong>'+value+'</strong></div>').join('')+'</div>'+
 table('Top 5 · PancakeSwap V2',['Coin','Est. cap','Recent swaps','Change','Volume','Net buying','Swaps'],
 d.coins.slice(0,5).map(c=>[symbol(c),usd(c.cap),spark(c.series),c.move==null?'—':sign(c.move,fmt(c.move,1)+'%'),usd(c.volume),sign(c.net,usd(c.net)),fmt(c.count)]),
 'Ranked by volume over the window above. USD estimates use the end-of-window BNB price and $1 per USDT. Cap uses total supply and the latest swap. Charts show up to 100 swaps.')+
 table('Top 5 · Flap buying activity',['Coin','Buy events','Sell events','Buy addresses'],
 d.hot.map(c=>[symbol(c),fmt(c.buys),fmt(c.sells),fmt(c.addresses)]),
 'Addresses may include routers. Quote currencies vary, so these counts carry no USD estimate. Select a coin to inspect its contract on BscScan.');
 document.querySelectorAll('.scroll').forEach((x,i)=>x.scrollLeft=offsets[i]||0);
}
async function poll(){
 try{
   const res=await fetch('/api/market',{signal:AbortSignal.timeout(15000)});
   if(!res.ok)throw Error();
   const d=await res.json();
   if(!last||d.block!==last.block)render(d);
   last=d;failed=false;
 }catch{failed=true;}
 health();setTimeout(poll,5000);
}
setInterval(health,1000);poll();
