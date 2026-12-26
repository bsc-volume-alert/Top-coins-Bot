import csv,json,io,statistics as st,collections,datetime,zoneinfo
S='/tmp/claude-0/-home-claude/b095fca5-f260-503e-ace1-32c9da5e522a/scratchpad/'
pub={e['id']:e for e in json.load(open(S+'ent2.json'))['entries']}
UK=zoneinfo.ZoneInfo('Europe/London')
def load(fn):
  L=[l for l in open(S+fn).read().splitlines() if l and not l.startswith('job ') and not l.startswith('finished')]
  R=list(csv.DictReader(io.StringIO('\n'.join(L))))
  out=[]
  for r in R:
    p=pub.get(int(r['id']))
    if not p or p['ret'].get('h20') is None: continue
    r['_max']=p.get('max') or 0; r['_h20']=p['ret']['h20']; r['_t20']=p['ret'].get('t20')
    rows=[x for x in (p.get('sale') or {}).get('rows',[]) if x.get('k')=='t20']
    r['_pk']=rows[0].get('peak') if rows else None; r['_hold']=rows[0].get('hold_s') if rows else None
    r['_t']=p['t']; out.append(r)
  return sorted(out,key=lambda r:r['_t'])
def f(r,k):
  v=r.get(k,''); 
  try: return float(v) if v!='' else None
  except: return None
def cls(r): return 'runner3x' if r['_max']>=3 else ('mid1.5-3' if r['_max']>=1.5 else 'dud<1.5')
def summary(R,name):
  c=collections.Counter(cls(r) for r in R)
  print(f"\n##### {name}: {len(R)} buys · runners≥3× {c['runner3x']} · 1.5–3× {c['mid1.5-3']} · under 1.5× {c['dud<1.5']} · h20 {sum(r['_h20'] for r in R)*.5:+.2f} SOL")
  for k in ('runner3x','mid1.5-3','dud<1.5'):
    G=[r for r in R if cls(r)==k]
    if G: print(f"  {k}: n{len(G)} h20 {sum(r['_h20'] for r in G)*.5:+.2f} SOL, avg {st.mean(r['_h20'] for r in G)*100:+.1f}%, won {sum(1 for r in G if r['_h20']>0)}")
FEAT=[('mc','market cap at buy'),('liq_buy','liquidity at buy'),('g_holders','holders'),('g_top10','top 10'),('g_bundlers','bundlers'),('g_bundler_wallets','bundler wallets'),('g_snipers','snipers'),('g_sniper_wallets','sniper wallets'),('g_insiders','insiders'),('g_insider_wallets','insider wallets'),('g_dev_hold','dev holds'),('g_creator_hold','creator holds'),('g_phishing','phishing'),('g_bot_degen','bot wallets'),('g_fresh_wallets','fresh wallets'),('g_fees_sol','total fees SOL'),('g_trade_fee_sol','trade fees SOL'),('g_vol_1m','vol 1m'),('g_vol_5m','vol 5m'),('g_vol_1h','vol 1h'),('g_buys_1h','buys 1h'),('g_sells_1h','sells 1h'),('g_swaps_5m','swaps 5m'),('mk_traders','traders 1h'),('mk_netbuyers','net buyers'),('mk_org','organic vol'),('delay','buy delay s')]
def quint(R,k,lab):
  v=[(f(r,k),r) for r in R if f(r,k) is not None]
  if len(v)<len(R)*0.5: return None
  v.sort(key=lambda x:x[0]); n=len(v); out=[]
  for i in range(5):
    G=v[i*n//5:(i+1)*n//5]
    if not G: continue
    rs=[r for _,r in G]
    out.append((G[0][0],G[-1][0],len(rs),sum(1 for r in rs if r['_max']>=3),sum(1 for r in rs if r['_h20']<-0.15),round(sum(r['_h20'] for r in rs)*.5,2)))
  spread=max(o[5] for o in out)-min(o[5] for o in out)
  return spread,lab,k,len(v),out
def ratio(R,k,grp):
  return
for fn,B in (('n5.txt','NEW-5M'),('n10.txt','NEW-10M')):
  R=load(fn); summary(R,B)
  res=[q for q in (quint(R,k,l) for k,l in FEAT) if q]
  res.sort(reverse=True)
  print(" QUINTILES (low→high): range · buys · runners≥3× · lost >15% · h20 SOL")
  for sp,lab,k,n,out in res:
    print(f"  {lab} [{n}]: "+" | ".join(f"{a:g}–{b:g}: {nn}b {ru}R {lo}L {s:+.2f}" for a,b,nn,ru,lo,s in out))
  for k in ('creator_status','twitter','launchpad'):
    c=collections.defaultdict(list)
    for r in R: c[r.get(k) or '?'].append(r)
    print(f" {k}: "+" | ".join(f"{a}: {len(g)}b {sum(1 for r in g if r['_max']>=3)}R {sum(r['_h20'] for r in g)*.5:+.2f}" for a,g in sorted(c.items(),key=lambda x:-len(x[1]))))
  hs=[r for r in R if int(r.get('hand_sales') or 0)>0]
  print(f" HAND SALES on {B}: {len(hs)} buys sold by him · minutes after buy: {[round(f(r,'hand_first_min') or 0) for r in hs]} · multiples: {[round(f(r,'hand_mult_avg') or 0,2) for r in hs]} · their peaks: {[round(r['_max'],1) for r in hs]}")
  hold=[r['_hold'] for r in R if r['_hold'] is not None]; pk=[r['_pk'] for r in R if r['_pk'] is not None]
  if hold: print(f" 20% trail: hold median {st.median(hold)} s · peak while held median {st.median(pk) if pk else None} · runners stopped out with held peak <1.3×: {sum(1 for r in R if r['_max']>=3 and (r['_pk'] or 9)<1.3)}")
  hr=collections.defaultdict(list)
  for r in R: hr[datetime.datetime.fromtimestamp(r['_t'],UK).hour].append(r)
  print(" by UK hour (buys / runners / h20): "+" ".join(f"{h:02d}:{len(g)}/{sum(1 for r in g if r['_max']>=3)}/{sum(x['_h20'] for x in g)*.5:+.1f}" for h,g in sorted(hr.items())))
