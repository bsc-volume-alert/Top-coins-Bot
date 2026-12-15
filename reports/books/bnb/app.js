const $=s=>document.querySelector(s);
const tabs={overview:'Overview',market:'Fast coins',positions:'Positions',trades:'Trades',books:'Trading books',blocked:'Blocked',performance:'Performance',health:'System health'};
const esc=x=>String(x??'—').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const uk=(x,day=false)=>new Date(x).toLocaleString('en-GB',{timeZone:'Europe/London',...(day?{day:'2-digit',month:'short'}:{}),hour:'2-digit',minute:'2-digit',second:'2-digit'});
const fmt=(x,d=2)=>Number.isFinite(x)?x.toLocaleString('en-GB',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
const compact=x=>Number.isFinite(x)?'$'+Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1}).format(x):'—';
const tone=x=>x>0?'up':x<0?'down':'';
const signed=(x,s)=>'<span class="'+tone(x)+'">'+(x>0?'+':'')+s+'</span>';
const pct=x=>Number.isFinite(x)?signed(x,fmt(x,1)+'%'):'—';
let data, page, unit, sort='volume', desc=true, detail, lost=false;
const money=(x,b)=>unit==='BNB'?(Number.isFinite(b)?fmt(b,6)+' BNB':'—'):Number.isFinite(x)?'$'+fmt(x):'—';
const sum=(rows,k)=>rows.every(r=>Number.isFinite(r[k]))?rows.reduce((a,r)=>a+r[k],0):null;
function profit(rows,costs=[]){
 const net=k=>sum(rows,k)==null||sum(costs,k)==null?null:sum(rows,k)-sum(costs,k);
 return signed(net(unit.toLowerCase()),money(net('usd'),net('bnb')));
}
const metrics=o=>'<dl>'+Object.entries(o).map(([k,v])=>'<dt>'+esc(k)+'</dt><dd>'+v+'</dd>').join('')+'</dl>';
const card=(title,html)=>'<div><h2>'+esc(title)+'</h2>'+html+'</div>';
const grid=html=>'<div class="grid">'+html+'</div>';
const go=(tab,label)=>'<a class="gold" href="#'+tab+'">'+label+' →</a>';
const panel=(title,html,action='',note='')=>'<section class="panel"><div class="row"><h2>'+title+'</h2>'+action+'</div>'+html+(note?'<div class="note">'+note+'</div>':'')+'</section>';
function table(headers,rows,empty){
 if(!rows.length)return '<div class="empty">'+empty+'</div>';
 return '<div class="scroll"><table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
function spark(a=[],big=false){
 if(a.length<2)return '—';
 const lo=Math.min(...a),span=Math.max(...a)-lo||1;
 return '<svg class="'+(big?'large':'spark')+' '+tone(a.at(-1)-a[0])+'" viewBox="0 0 120 36" preserveAspectRatio="none" aria-label="Recent prices"><polyline fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" points="'+a.map((x,i)=>i*120/(a.length-1)+','+(33-30*(x-lo)/span)).join(' ')+'"/></svg>';
}
const symbol=(c,i)=>'<button class="symbol" data-token="'+esc(c.token)+'"><span class="icon c'+i%5+'">'+esc(c.symbol?.slice(0,1))+'</span>'+esc(c.symbol)+'</button>';
const match=c=>[c.symbol,c.token,c.book,c.reason].join(' ').toLowerCase().includes($('#search').value.trim().toLowerCase());
function strip(){
 return '<div class="strip">'+[1,4,8,12,24].map(h=>{
   const recent=r=>r.at>data.now-h*3600000;
   const a=data.results.filter(recent);
   return '<div><span class="muted">'+h+'h realised P&amp;L</span><strong>'+(data.error?'—':profit(a,data.costs.filter(recent)))+'</strong><small>'+a.length+' sales</small></div>';
 }).join('')+'</div>';
}
function market(short){
 const list=data.coins.filter(match).sort((a,b)=>(desc?1:-1)*((b[sort]||0)-(a[sort]||0))).slice(0,short?5:50);
 const by=(name,k)=>short?name:'<button class="link" data-sort="'+k+'">'+name+(sort===k?(desc?' ↓':' ↑'):'')+'</button>';
 return panel('<b class="bolt">ϟ</b>Fast-moving coins',table(['Coin',by('Est. cap','cap'),'5m trend','1h','24h','7d',by('5m volume','volume'),by('Net flow','net'),by('Buyers','buyers')],
 list.map((c,i)=>[symbol(c,i),compact(c.cap),spark(c.series),...c.changes.map(pct),compact(c.volume),signed(c.net,compact(c.net)),fmt(c.buyers,0)]),'No matching priced trades in the last five minutes.'),
 short?go('market','View all'):'<small>Top 50 by volume</small>','USD market data · Cap assumes 1 billion tokens. Buyers are observed addresses. Missing history is shown as —.');
}
function positions(){
 return panel('Open positions <span class="tag">'+data.positions.length+' / 1</span>',table(['Coin','Book','Held since','Stake','Est. exit','High price','Actions'],
 data.positions.filter(match).map((p,i)=>[symbol(p,i),esc(p.book),uk(p.fillMs,true),money(p.stake,p.stakeBnb),money(p.value,p.valueBnb),compact(p.high),'<button disabled>Sell 50%</button> <button disabled>Sell 100%</button>']),
 'No open positions. Trading is disarmed.'),'<small>Read only</small>');
}
function trades(short){
 const rows=data.results.filter(match);
 return panel('Completed trades',table(['Coin','Sold · UK','Book','Age at entry','Exit','Net USD','Net BNB'],rows.slice(0,short?5:rows.length).map((t,i)=>
 [symbol(t,i),uk(t.at,true),esc(t.book),esc(t.age),esc(t.reason),signed(t.usd,'$'+fmt(t.usd)),signed(t.bnb,fmt(t.bnb,6))]),'No matching completed sales.'),short?go('trades','Trade history'):'');
}
function stats(rows){
 const k=unit.toLowerCase(),sorted=[...rows].sort((a,b)=>b[k]-a[k]),wins=rows.filter(x=>x[k]>0),losses=rows.filter(x=>x[k]<0);
 let peak=0,total=0,dd=0;
 for(const x of [...rows].reverse()){total+=x[k];peak=Math.max(peak,total);dd=Math.max(dd,peak-total);}
 return metrics({'Positions sold':new Set(rows.map(r=>r.positionId)).size,'Wins / losses':wins.length+' / '+losses.length,'Win rate':rows.length?fmt(100*wins.length/rows.length,1)+'%':'—','Gross profit':profit(wins),'Gross losses':profit(losses),'Net sales':profit(rows),'Best sale':rows.length?profit(sorted.slice(0,1)):'—','Worst sale':rows.length?profit(sorted.slice(-1)):'—','Excl. best':profit(sorted.slice(Math.min(1,wins.length))),'Excl. best 3':profit(sorted.slice(Math.min(3,wins.length))),'Realised drawdown':fmt(dd,unit==='USD'?2:6)+' '+unit});
}
function books(){
 return grid(data.books.map(([name,rule])=>{
  const rows=data.results.filter(r=>r.book===name);
  return card(name,'<p>'+esc(rule)+'</p>'+(page==='books'?stats(rows):metrics({'Net sales':profit(rows),'Sales':rows.length})));
 }).join(''));
}
function blocked(short){
 return panel('Blocked opportunities',table(['Coin','UK time','Book','Window','Buyers','Net flow','Move','Est. peak','Reason'],data.signals.filter(match).slice(0,short?5:200).map((r,i)=>
 [symbol(r,i),uk(r.at,true),esc(r.book),esc(r.seconds)+'s',fmt(r.buyers,0),compact(r.net),pct(r.move*100),r.peak?fmt(r.peak)+'×':r.done?'Incomplete':'Tracking',esc(r.reason)]),'No recorded matches.'),short?go('blocked','View all'):'','Provisional signals from the recorder. Estimated peaks require three trades, two addresses and two blocks in five seconds. They do not measure executable profit.');
}
function health(){
 const f=data.feed||{}, u=data.usage||{}, t=data.tokens||{};
 return grid(card('Block feed',metrics({'Status':data.healthy?'Healthy':'Unavailable','Provider':f.fallbackOn?'Alchemy':f.csHealthy?'Chainstack':'—','Last block':fmt(f.lastBlock,0),'Behind':fmt(f.behind,0),'Median / p95':fmt(f.liveAgeMs?.p50,0)+' / '+fmt(f.liveAgeMs?.p95,0)+' ms','Reconnects':fmt(f.csDrops,0),'Reorganisations':fmt(f.reorgs,0)}))+
 card('Market coverage',metrics({'Tokens':fmt(t.known,0),'Graduations':fmt(t.graduated,0),'BNB / USD':data.bnb>0?'$'+fmt(data.bnb):'—','Chainstack calls':fmt(u.chainstackRequests,0),'Alchemy CU':fmt(u.alchemyCU,0),'GMGN':'Unavailable','Release':esc(data.version)}))+
 card('Commissioning limits',metrics({'Purchases':'Disarmed','Wallet':'Disconnected','Pending orders':fmt(data.pending,0),'Stake / hourly cap':'$3 / 3 buys','Daily loss cap':'$6','Tax each way':'≤3%','Exit':'35% trail · 60s quiet'})));
}
function performance(){
 return strip()+grid(card('All recorded sales',stats(data.results))+card('Operating result',metrics({'Trading net':profit(data.results,data.costs),'Infrastructure':'Unreported','Business net':'Unavailable','Open value':money(sum(data.positions,'value'),sum(data.positions,'valueBnb'))}))+data.ageBands.map(b=>card(b,stats(data.results.filter(r=>r.age===b)))).join(''));
}
function render(){
 if(!data)return;
 page=Object.hasOwn(tabs,location.hash.slice(1))?location.hash.slice(1):'overview';
 unit=$('#currency').value;
 $('nav').innerHTML=Object.entries(tabs).map(([id,n])=>'<a href="#'+id+'" class="'+(page===id?'active':'')+'">'+n+'</a>').join('');
 $('h1').textContent=tabs[page];
 $('#search').hidden=['health','performance','books'].includes(page);
 $('#mode').textContent=data.demo?'Demo · disarmed':'Watch only';
 $('#status').textContent=lost?'Disconnected':data.demo?'Sample':data.healthy?'Feed online':'Feed offline';
 $('#status').className=lost||!data.healthy?'down':data.demo?'gold':'up';
 $('#time').textContent=uk(data.now)+' UK';
 $('#alert').textContent=lost?'Connection lost. Showing the last snapshot.':data.demo?'Illustrative data only. No wallet or live orders.':data.error?'Recorder unavailable. Market data and account totals cannot be verified.':!data.healthy?'Feed interrupted. Quotes may be stale.':'';
 const pages={overview:()=>strip()+market(true)+positions()+trades(true)+books()+blocked(true)+health(),market,positions,trades,books,blocked,performance,health};
 const scroll=[...document.querySelectorAll('.scroll')].map(x=>x.scrollLeft);
 $('#content').innerHTML=(data.error&&page!=='health'?health():pages[page]())+'<footer>BNB Chain · News-Burst · Read only · UK time · '+esc(data.version)+'</footer>';
 document.querySelectorAll('.scroll').forEach((x,i)=>x.scrollLeft=scroll[i]||0);
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');
 if(!b)return;
 if(b.id==='close')return $('dialog').close();
 if(b.dataset.sort){desc=sort===b.dataset.sort?!desc:true;sort=b.dataset.sort;render();}
 if(b.dataset.token){
   const token=b.dataset.token,c=[...data.coins,...data.positions,...data.results,...data.signals].find(x=>x.token===token);
   if(!c)return;
   $('article').innerHTML='<h2>'+esc(c.symbol)+'</h2><p class="mono">'+esc(token)+'</p>'+spark(c.series,true)+metrics({'Est. market cap':compact(c.cap),'5m net USD':compact(c.net),'Reported tax':Number.isFinite(c.tax)?fmt(c.tax/100)+'%':'—','1h / 24h / 7d':c.changes?.map(pct).join(' / ')||'—','Sales':data.results.filter(r=>r.token===token).length,'Recent signals':data.signals.filter(r=>r.token===token).length})+'<p>Snapshot at '+uk(data.now)+' UK</p>';
   $('dialog').showModal();
 }
});
window.onhashchange=()=>{$('#search').value='';render();window.scrollTo(0,0);};
$('#search').oninput=render;$('#currency').onchange=render;
async function refresh(){
 try{const response=await fetch('/api/state',{signal:AbortSignal.timeout(4000)});if(!response.ok)throw Error();data=await response.json();lost=false;}
 catch{lost=true;$('#alert').textContent='Cannot reach the dashboard.';}
 render();setTimeout(refresh,1000);
}
refresh();
