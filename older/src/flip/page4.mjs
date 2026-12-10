// The four story books — the main page since 10 Dec 2026 (owner 17:44 UK: "every separate book, what the book entails, number of trades,
// number of successes, and profit margins"). Layout and colours copied from the old paper-books page (src/page.mjs): one card per book,
// an "about" box, then the profit cells: today / last 6 hours / last 24 hours / total. The working detail page is at /flip.
export const BOOKS4_PAGE = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Story books</title>
<style>
:root{--new:#c8ff4d;--grp:#c58bff;--card:rgba(14,10,40,.72);--line:#3a2a6a;--tx:#e9e6ff;--mut:#9a8fd0;--up:#39ff9c;--dn:#ff4d7a;--acc:#4ad8ff;--mag:#ff3ea5;--amb:#ffb84d}
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:linear-gradient(180deg,#1b0b3a 0%,#2a0f5a 30%,#0e1f5a 70%,#071a3f 100%) fixed;color:var(--tx);font:14px/1.45 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
header{padding:14px 16px;border-bottom:1px solid var(--line);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;position:sticky;top:0;background:rgba(18,10,42,.85);backdrop-filter:blur(8px);z-index:2}
h1{font-size:24px;margin:0;color:var(--mag);letter-spacing:.02em;font-weight:800;text-shadow:0 0 18px rgba(255,62,165,.35)}h1 a,.lk a{font-size:12px;color:var(--acc);margin-left:10px;font-weight:500;text-decoration:none}#sub{font-size:12px;margin-top:2px;color:var(--mut)}
main{padding:12px 16px;max-width:1280px;margin:0 auto}.mut{color:var(--mut)}.up{color:var(--up)}.dn{color:var(--dn)}.amb{color:var(--amb)}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px;box-shadow:0 0 0 1px rgba(255,62,165,.08),0 10px 30px rgba(0,0,0,.35);margin-bottom:12px}
.bn{font-size:19px;font-weight:800;color:var(--acc)}.bn span{color:var(--tx)}.pill{display:inline-block;padding:2px 8px;border-radius:4px;font-weight:700;font-size:12px;background:rgba(57,255,156,.12);color:var(--up);margin-left:8px}
.about{font-size:13px;line-height:1.5;margin:6px 0 10px;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:rgba(255,255,255,.03)}.about div{margin:2px 0}.about b{color:var(--acc)}
.grid4{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:8px 0 4px}.grid4>div{border:1px solid var(--line);border-radius:10px;padding:8px 10px;background:rgba(0,0,0,.18)}.grid4 .tot{border-color:var(--new);background:rgba(200,255,77,.06)}
.lab{color:var(--new);font-size:12px}.big{font-size:26px;font-weight:800}.small{font-size:12px;opacity:.85}
.tbl{overflow-x:auto;background:rgba(0,0,0,.18);border:1px solid var(--line);border-radius:10px;margin-top:6px}table{width:100%;border-collapse:collapse;font-size:12.5px}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--line);white-space:nowrap}th{color:var(--mut);font-weight:500}
a.coin{color:var(--grp);font-weight:700;text-decoration:none}td a{color:var(--acc);text-decoration:none}
details{margin-top:8px}summary{cursor:pointer;color:var(--acc);font-size:13px}
.sum th,.sum td{font-size:13.5px}.sum td b{font-size:15px}
</style></head><body>
<header><div><h1>Story books <span class="lk"><a id="lf" href="/flip">working detail →</a><a id="lo" href="/old">old books page →</a></span></h1><div id="sub">loading…</div></div><div class="mut small" id="tick"></div></header>
<main><div id="sumc"></div><div id="books"></div></main>
<script>
var Q=new URLSearchParams(location.search),K=Q.get('k')||Q.get('key')||'',KQ=K?'?k='+encodeURIComponent(K):'';
document.getElementById('lf').href='/flip'+KQ;document.getElementById('lo').href='/old'+KQ;
function esc(x){return String(x==null?'':x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function KF(n){return n==null?'?':n>=1e6?(n/1e6).toFixed(1)+'M':n>=1e3?(n/1e3).toFixed(1)+'K':String(n)}
function sl(v){return (v>0?'+':'')+v.toFixed(4)+' SOL'}
function cls(v){return v>0?'up':v<0?'dn':''}
function mg(s){return s.staked?((s.net/s.staked>0?'+':'')+(100*s.net/s.staked).toFixed(1)+'%'):'—'}
function UKT(t){return new Date(t).toLocaleString('en-GB',{timeZone:'Europe/London',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}
function cell(lab,s,tot){return '<div'+(tot?' class="tot"':'')+'><div class="lab">'+lab+'</div><div class="big '+(s.n?cls(s.net):'')+'">'+(s.n?sl(s.net):'—')+'</div><div class="small">'+s.n+' trades · '+s.won+' won'+(s.n?' ('+Math.round(100*s.won/s.n)+'%)':'')+'</div><div class="small">profit margin <b class="'+(s.n?cls(s.net):'')+'">'+mg(s)+'</b></div></div>'}
function row(r){var e=r.E,who='—',tw='—',st='—';if(e){who=(e.author?'@'+esc(e.author):'?')+' <span class="mut">'+KF(e.followers)+'</span>';tw=(e.link?'<a target="_blank" href="'+esc(e.link)+'">tweet</a> · ':'')+KF(e.views)+' views';st=esc((e.grade||'?')+' · '+(e.cat||'?'))+(e.subject?' <span class="mut">· '+esc(e.subject)+'</span>':'')}else if(r.top){st=esc(r.top.story||'')+' <span class="mut">· '+r.top.holders+' holders · top 10 '+r.top.top10+'%</span>'}
 return '<tr><td><a class="coin" target="_blank" href="https://pump.fun/coin/'+esc(r.mint)+'">'+esc(r.sym)+'</a></td><td>'+UKT(r.t)+'</td><td>'+(r.mc==null?'—':'$'+KF(r.mc))+'</td><td>'+who+'</td><td>'+tw+'</td><td style="white-space:normal;min-width:220px">'+st+'</td><td class="'+cls(r.pct)+'">'+(r.pct==null?'—':(r.pct>0?'+':'')+(100*r.pct).toFixed(0)+'%')+'</td><td class="'+cls(r.res)+'">'+(r.res==null?'—':(r.res>0?'+':'')+r.res.toFixed(4))+'</td><td>'+esc(r.state==='open'?'OPEN'+(r.x?' · now '+r.x+'×':''):(r.exit||r.why||''))+'</td></tr>'}
function draw(v){var x=v.books4;document.getElementById('tick').textContent='updated '+new Date().toLocaleTimeString('en-GB',{timeZone:'Europe/London'})+' UK';if(!x||!x.books){document.getElementById('sub').textContent='no book data yet';return}
 document.getElementById('sub').innerHTML='PAPER ONLY — pretend buys of 0.01 SOL, no real money · counting since '+UKT(x.since)+' UK';
 var h='<div class="card"><div class="bn"><span>All four books at a glance</span></div><div class="tbl"><table class="sum"><tr><th>book</th><th>what it buys</th><th>trades</th><th>won</th><th>win rate</th><th>profit / loss</th><th>profit margin</th><th>open now</th></tr>';
 x.books.forEach(function(b){var s=b.all;h+='<tr><td><b>Book '+b.n+'</b> · '+esc(b.name)+'</td><td style="white-space:normal">'+esc(b.short)+'</td><td><b>'+s.n+'</b></td><td><b>'+s.won+'</b></td><td>'+(s.n?Math.round(100*s.won/s.n)+'%':'—')+'</td><td class="'+(s.n?cls(s.net):'')+'"><b>'+(s.n?sl(s.net):'—')+'</b></td><td class="'+(s.n?cls(s.net):'')+'"><b>'+mg(s)+'</b></td><td>'+s.open+'</td></tr>'});
 document.getElementById('sumc').innerHTML=h+'</table></div></div>';var o='';
 x.books.forEach(function(b){var op=document.getElementById('d'+b.n),was=op&&op.open;
  o+='<div class="card"><div class="bn">Book '+b.n+' <span>· '+esc(b.name)+'</span><span class="pill">PAPER</span></div><div class="about"><div><b>What it is:</b> '+esc(b.why)+'</div><div><b>Buys when:</b></div>'+b.rules.map(function(r,i){return '<div>'+(i+1)+'. '+esc(r)+'</div>'}).join('')+'<div><b>Sells:</b> '+esc(b.exit)+'</div></div>';
  o+='<div class="grid4">'+cell('today (UK)',b.today)+cell('last 6 hours',b.h6)+cell('last 24 hours',b.h24)+cell('total',b.all,1)+'</div>';
  o+='<div class="small mut">open now: '+b.all.open+(b.all.open?' (currently '+sl(b.all.openNet)+')':'')+' · reached 2×: '+b.all.x2+' · buys that could not be filled: '+b.all.missed+'</div>';
  var rows=b.open.concat(b.closed);o+='<details id="d'+b.n+'"'+(was?' open':'')+'><summary>show the '+rows.length+' most recent trades</summary>'+(rows.length?'<div class="tbl"><table><tr><th>coin</th><th>bought (UK)</th><th>market cap</th><th>who posted</th><th>tweet at launch</th><th>story</th><th>result</th><th>SOL</th><th>how it ended</th></tr>'+rows.map(row).join('')+'</table></div>':'<div class="mut small">no trades yet</div>')+'</details></div>'});
 document.getElementById('books').innerHTML=o}
function load(){fetch('/api/flip'+KQ).then(function(r){return r.json()}).then(draw).catch(function(e){document.getElementById('sub').textContent='could not load: '+e})}
load();setInterval(load,10000);
</script></body></html>`;
