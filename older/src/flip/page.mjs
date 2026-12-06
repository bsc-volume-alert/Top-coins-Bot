// FLIP page — the main page of the site since 6 Dec 2026 (owner 14:35 UK): the six flipski-style books. The old pages are small links.
export const FLIP_PAGE = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FLIP books</title>
<style>
body{margin:0;background:#0d1117;color:#e6edf3;font:14px -apple-system,system-ui,sans-serif}
.w{max-width:1100px;margin:0 auto;padding:12px}
h1{font-size:20px;margin:4px 0 2px}.mut{color:#8b949e}.small{font-size:12px}
.card{background:#161b22;border:1px solid #30363d;border-radius:10px;padding:10px 12px;margin:10px 0}
.tbl{overflow-x:auto}table{border-collapse:collapse;width:100%;white-space:nowrap}th,td{padding:5px 7px;border-bottom:1px solid #21262d;text-align:right}th{color:#8b949e;font-weight:500;font-size:12px}
td:first-child,th:first-child{text-align:left;position:sticky;left:0;background:#161b22}
.g{color:#3ddc97}.r{color:#ff6b6b}.y{color:#ffb020}.pill{display:inline-block;padding:1px 7px;border-radius:9px;background:#21262d;font-size:12px;margin-right:4px}
a{color:#58a6ff;text-decoration:none}.live{background:#3a2a00;color:#ffb020}.paper{background:#0f2a1d;color:#3ddc97}
.links{font-size:12px;float:right}.links a{margin-left:10px;color:#8b949e}
</style></head><body><div class="w">
<div class="links"><a id="lo" href="/old">old books page</a><a id="lt" href="/table">old table</a></div>
<h1>FLIP books <span class="pill paper">REHEARSAL · paper only</span></h1>
<div class="mut small">Six books copy flipski's style: decide within 20 s of a pump.fun launch, 0.01 SOL, filled 1 / 2 / 3.5 s later on the coin's real curve, fees in. EARLY-FLOW is the book that will trade real money once the checklist passes — nothing is live yet.</div>
<div id="st" class="card">loading…</div>
<div class="card"><b>The six books</b> <span class="mut small">· fill at +2 s · main exit (COPY: flipski's sells) · SOL</span><div class="tbl" id="prim"></div>
<div class="mut small" style="margin-top:6px">net = profit after fees on 0.01 SOL buys · roi = net ÷ staked · win = share of buys in profit · without best 3 = net minus the 3 best coins · one-at-a-time = what this book would have made holding one coin at a time (the live book's limit)</div></div>
<div class="card"><b>Data check: PumpPortal vs the chain</b> <span class="mut small">· pump.fun's own trade records read from Helius 2 min after launch (again at 5 min), first 20 s compared · recording only</span><div id="val" class="small"></div></div>
<div class="card"><b>Latest buys</b> <span class="mut small">(+2 s fill, main exit)</span><div class="tbl" id="rec"></div></div>
<details class="card"><summary><b>Every book × delay × exit</b> <span class="mut small">research</span></summary><div class="tbl" id="all"></div></details>
<div class="card small mut" id="defs">Exits — P: sell all at 0.8× cost; after 180 s sell all if no partial sale and ≤1.10×; half at 1.5×; trail the rest 30%; close at 24 h · P0: P without the 180 s rule · R2: stake back at 2×, trail the rest 30% · T70: plain 70% trail · SRC: flipski's sell fractions.<br>Estimates from the trade stream: holders and top 10 from observed trades; bundle = buy within 0.4 s of launch; sniper = buy within 2 s; fees = 1.25% of traded SOL. A fill is MISSED if the price ran to 1.3× the decision price.</div>
</div><script>
var Q=new URLSearchParams(location.search),K=Q.get('k')||Q.get('key')||'',KQ=K?'?k='+encodeURIComponent(K):'';
document.getElementById('lo').href='/old'+KQ;document.getElementById('lt').href='/table'+KQ;
function S(x,d){if(x==null)return '<span class="mut">–</span>';var s=(x>0?'+':'')+x.toFixed(d==null?4:d);return '<span class="'+(x>0?'g':x<0?'r':'')+'">'+s+'</span>'}
function P(x){if(x==null)return '<span class="mut">–</span>';return '<span class="'+(x>0?'g':x<0?'r':'')+'">'+(x>0?'+':'')+(x*100).toFixed(0)+'%</span>'}
function T(t){var d=new Date(t);return d.toLocaleTimeString('en-GB',{timeZone:'Europe/London',hour:'2-digit',minute:'2-digit',second:'2-digit'})}
function ago(t){var s=Math.round((Date.now()-t)/1000);return s<60?s+' s':s<3600?Math.round(s/60)+' min':Math.round(s/3600)+' h'}
function AX(m){return '<a href="https://axiom.trade/t/'+m+'" target="_blank">Axiom</a> <a href="https://fomo.family/tokens/solana/'+m+'" target="_blank">FOMO</a>'}
function KF(n){return n==null?'?':n>=1e6?(n/1e6).toFixed(1)+'M':n>=1e3?(n/1e3).toFixed(1)+'K':String(n)}
function TWX(x){if(!x)return '<span class="mut">–</span>';var t=x.tweet;if(t){var s='@'+(t.author||'?')+' '+KF(t.author_followers);s+=' · '+(t.type==='original'?'post':t.type==='reply'?'reply'+(t.of?' to @'+t.of.user:''):t.type+(t.of?' of @'+t.of.user+(t.of.followers!=null?' '+KF(t.of.followers):''):''));return '<span title="'+String(t.text||'').replace(/"/g,'&quot;')+'">'+s+'</span>'}if(x.kind==='community')return 'community link';if(x.best)return 'profile @'+x.best.user+' '+KF(x.best.followers);return '<span class="mut">'+(x.kind||'unread')+'</span>'}
function draw(v){var s=v.st;
 document.getElementById('val').innerHTML=VAL(v.val);
 document.getElementById('st').innerHTML='<span class="pill '+(s.connected?'paper':'live')+'">PumpPortal '+(s.connected?'connected':'DOWN')+'</span>'+
 '<span class="pill">since '+T(v.since)+' ('+ago(v.since)+')</span><span class="pill">launches '+s.creates+'</span><span class="pill">dev ≥1 SOL '+s.dev1+'</span><span class="pill">signals '+s.signals+'</span>'+
 '<span class="pill">flipski trades seen '+s.flipMsgs+(s.helius?' · Helius on':' · Helius off')+'</span><span class="pill">watching '+s.subs+'</span><span class="pill">data spent ≈'+v.data_sol+' SOL</span><span class="pill">migrations '+s.migrations+'</span>'+
 (s.pp?'<div class="small y" style="margin-top:4px">PumpPortal: '+s.pp+'</div>':'')+(s.lastErr?'<div class="small r">last error: '+s.lastErr+'</div>':'')+
 '<div class="small mut" style="margin-top:4px">Twitter read: '+s.tw_ok+' found · '+s.tw_fail+' unreadable · paper stake filled '+v.stake_filled+' SOL</div>';
 var h='<table><thead><tr><th>book</th><th>signals</th><th>bought</th><th>missed</th><th>open</th><th>net SOL</th><th>roi</th><th>median</th><th>win</th><th>best coin</th><th>without best 3</th><th>max drop</th><th>1st half</th><th>2nd half</th><th>one-at-a-time</th></tr></thead><tbody>';
 v.prim.forEach(function(r){h+='<tr><td>'+(r.book==='EARLY-FLOW'?'<b class="y">EARLY-FLOW</b> <span class="small mut">future live · 5–20 s · dev ≤30%</span>':r.book==='EF-ANYTIME'?'EF-ANYTIME <span class="small mut">old EARLY-FLOW</span>':r.book)+'</td><td>'+r.signals+'</td><td>'+r.filled+'</td><td>'+r.missed+'</td><td>'+r.open+'</td><td>'+S(r.net)+'</td><td>'+P(r.roi)+'</td><td>'+P(r.median)+'</td><td>'+(r.win==null?'–':Math.round(r.win*100)+'%')+'</td><td>'+S(r.best)+'</td><td>'+S(r.without3)+'</td><td>'+S(r.maxdd)+'</td><td>'+S(r.half1)+'</td><td>'+S(r.half2)+'</td><td>'+r.one.trades+' · '+S(r.one.net)+'</td></tr>'});
 if(v.bench&&v.bench.filled)h+='<tr><td class="mut">COPY at 0 s (benchmark)</td><td>'+v.bench.signals+'</td><td>'+v.bench.filled+'</td><td>'+v.bench.missed+'</td><td>'+v.bench.open+'</td><td>'+S(v.bench.net)+'</td><td>'+P(v.bench.roi)+'</td><td>'+P(v.bench.median)+'</td><td>'+(v.bench.win==null?'–':Math.round(v.bench.win*100)+'%')+'</td><td colspan="6"></td></tr>';
 document.getElementById('prim').innerHTML=h+'</tbody></table>';
 var r='<table><thead><tr><th>coin</th><th>book</th><th>time</th><th>age at buy</th><th>state</th><th>now ×</th><th>result SOL</th><th>exits</th><th>Twitter</th><th>at decision</th></tr></thead><tbody>';
 v.recent.forEach(function(p){var f=p.f||{};r+='<tr><td><b>'+(p.sym||'?')+'</b> '+AX(p.mint)+'</td><td>'+p.book+'</td><td>'+T(p.t)+'</td><td>'+p.age_s+' s</td><td>'+(p.state==='missed'?'<span class="y">missed</span>':p.state)+'</td><td>'+(p.x==null?'–':p.x.toFixed(2)+'×')+'</td><td>'+S(p.res)+'</td><td class="small">'+(p.exits||[]).map(function(e){return e.why}).join(', ')+(p.why?' '+p.why:'')+'</td><td class="small">'+TWX(p.twx)+'</td><td class="small mut">'+(f.dev!=null?'dev '+f.dev+' SOL ('+f.devPct+'%) · buyers '+f.buyers+' · in '+f.inflow+' · holders '+f.holders+' · top10 '+f.top10+'% · '+f.px+'×':f.flip_age_s!=null?'flipski bought at '+f.flip_age_s+' s · dev '+f.dev+' SOL':'')+'</td></tr>'});
 document.getElementById('rec').innerHTML=r+'</tbody></table>';
 var a='<table><thead><tr><th>book</th><th>exit</th><th>delay</th><th>bought</th><th>missed</th><th>net SOL</th><th>roi</th><th>win</th><th>without best 3</th></tr></thead><tbody>';
 v.rows.forEach(function(x){a+='<tr><td>'+x.book+'</td><td>'+x.pol+'</td><td>'+x.delay+' s</td><td>'+x.filled+'</td><td>'+x.missed+'</td><td>'+S(x.net)+'</td><td>'+P(x.roi)+'</td><td>'+(x.win==null?'–':Math.round(x.win*100)+'%')+'</td><td>'+S(x.without3)+'</td></tr>'});
 document.getElementById('all').innerHTML=a+'</tbody></table>';}
function VAL(x){var P=function(v){return v==null?'–':(v*100).toFixed(1)+'%'};if(!x||!x.n)return '<span class="mut">waiting for the first checks (each coin is checked 2 minutes after launch)'+(x&&x.asked?' · '+x.asked+' asked, '+(x.failed||0)+' failed, '+(x.incomplete||0)+' left out'+(x.why?' ('+JSON.stringify(x.why).replace(/[{}"]/g,'')+')':'')+', '+(x.truncated||0)+' too busy'+(x.lastErr?' · '+x.lastErr:''):'')+'</span>';
 var h='<div>coins compared <b>'+x.n+'</b> (asked '+x.asked+', failed '+(x.failed||0)+', no creation found '+(x.incomplete||0)+', too busy '+(x.truncated||0)+') · pump.fun trade records in the first 20 s: '+x.chain_events+'</div>'+
 '<div>PumpPortal delivered <b>'+P(x.coverage)+'</b> of them · by 20 s <b>'+P(x.by20)+'</b>, by 40 s '+P(x.by40)+', by 60 s '+P(x.by60)+' · missed '+x.missed+' (s after launch: 0–1 '+(x.missed_when.s0_1||0)+', 1–3 '+(x.missed_when.s1_3||0)+', 3–10 '+(x.missed_when.s3_10||0)+', 10–20 '+(x.missed_when.s10_20||0)+') · wrong wallet '+x.wrong_user+' · could not tell apart '+(x.ambiguous||0)+' · PumpPortal messages matching no chain trade '+(x.pp_unmatched||0)+' · dev launch amount differs '+(x.dev_tok_mismatch||0)+' · SOL gap total '+x.sol_gap+' <span class="mut">(* = PumpPortal did send that signature)</span></div>'+
 '<div>feature gaps PumpPortal vs chain (median / p95 / max): buyers '+x.gaps.buyers.median+' / '+x.gaps.buyers.p95+' / '+x.gaps.buyers.max+' · inflow '+x.gaps.inflow.median+' / '+x.gaps.inflow.p95+' / '+x.gaps.inflow.max+' SOL · holders '+x.gaps.holders.median+' / '+x.gaps.holders.p95+' / '+x.gaps.holders.max+' · top10 '+(x.gaps.top10.median*100).toFixed(2)+' / '+(x.gaps.top10.p95*100).toFixed(2)+' / '+(x.gaps.top10.max*100).toFixed(2)+' pts</div>'+
 '<div class="mut">chain facts: a buy in the launch slot on '+x.same_slot+' coins · within 2 slots on '+x.early_2_slots+' · inside the creation transaction on '+x.in_create_tx+' · Helius calls '+x.calls+' ('+x.mb+' MB)</div>';
 h+='<div class="tbl" style="margin-top:6px"><table><thead><tr><th>coin</th><th>chain trades</th><th>PP delivered</th><th>in time</th><th>buyers PP/chain</th><th>inflow PP/chain</th><th>holders PP/chain</th><th>top10 PP/chain</th><th>launch slot</th><th>missed trades (Solscan)</th><th>biggest SOL gaps</th></tr></thead><tbody>';
 (x.recent||[]).forEach(function(r){h+='<tr><td><b>'+r.sym+'</b> '+AX(r.mint)+'</td><td>'+r.chain_events+'</td><td>'+r.seen+(r.missed?' <span class="y">(−'+r.missed+')</span>':'')+'</td><td>'+r.by.s20+'</td><td>'+r.pp.buyers+' / '+r.chain.buyers+'</td><td>'+r.pp.inflow+' / '+r.chain.inflow+'</td><td>'+r.pp.holders+' / '+r.chain.holders+'</td><td>'+(r.pp.top10*100).toFixed(1)+' / '+(r.chain.top10*100).toFixed(1)+'%</td><td>'+(r.facts.same_slot?'buy in launch slot':'–')+'</td><td class="small">'+(r.missed_sigs||[]).map(function(m){return '<a target="_blank" href="https://solscan.io/tx/'+m.sig+'">'+m.s+'s'+(m.raw?'*':'')+'</a>'}).join(' ')+'</td><td class="small mut">'+(r.gaps||[]).map(function(g){return g.pp+' vs '+g.chain}).join('; ')+'</td></tr>'});
 return h+'</tbody></table></div>'}
function load(){fetch('/api/flip'+KQ).then(function(r){return r.json()}).then(draw).catch(function(e){document.getElementById('st').textContent='could not load: '+e});}
load();setInterval(load,5000);
</script></body></html>`;
