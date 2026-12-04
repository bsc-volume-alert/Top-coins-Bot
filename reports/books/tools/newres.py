import json,datetime,statistics as st,random,sys
E=json.load(open('live/entries.json')); L=E['entries'] if isinstance(E,dict) else E
CUT=datetime.datetime(2026,11,27,14,34,tzinfo=datetime.timezone.utc).timestamp()
N=sorted([e for e in L if e['status']=='filled' and any(f.startswith('NEW-') for f in e['fam']) and e.get('ret',{}).get('h20') is not None],key=lambda e:e['t'])
R=[e for e in N if e['t']>=CUT]
first={}
for e in R: first.setdefault(e['mint'],e)
W=list(first.values())
def g(e,k):
  src,key=k.split('.'); d=e.get(src) or {}; v=d.get(key)
  return float(v) if isinstance(v,(int,float)) and not isinstance(v,bool) else None
EX=[p+s for p in 'thb' for s in ['20','25','30','40','50','60','70']]
def sol(L,k='h20'):
  v=[e['ret'][k] for e in L if e['ret'].get(k) is not None]; return sum(v)*0.5,v
def line(L,k='h20'):
  t,v=sol(L,k); h=len(v)//2; s=sorted(v)
  return f"{len(v):4d} buys {t:+7.2f} SOL halves {sum(v[:h])*.5:+6.2f}/{sum(v[h:])*.5:+6.2f} no-best3 {t-sum(s[-3:])*.5:+7.2f} run {sum((e.get('max') or 0)>=3 for e in L):3d} rug {sum(e['ret'][k]<=-0.5 for e in L if e['ret'].get(k) is not None):3d}"
print("NEW buys since the 27 Nov 14:34 rule change:",len(R),"| coins (first buy):",len(W),"| all since 25 Nov:",len(N))
print("\n== EXITS (0.5 SOL a buy) ==")
for lab,P in [('ALL four books',R),('first buy per coin',W)]+[(b,[e for e in R if e['fam'][0]==b]) for b in ('NEW-5M','NEW-10M','NEW-15M','NEW-20M')]:
  print(' ',lab)
  res=sorted(((sol(P,k)[0],k) for k in EX),reverse=True)
  for t,k in res[:4]: print(f"    best {k}: {line(P,k)}")
  print(f"    h20  : {line(P,'h20')}")
  print(f"    worst {res[-1][1]}: {res[-1][0]:+.2f}")
F={'top10':'gate.top10','bundlers':'gate.bund','insiders':'gate.ins','snipers':'gate.snip','fees SOL':'gate.fees','phishing':'gate.phish','holders(GMGN)':'gate.holders','bot wallets':'gate.bot','fresh wallets':'gate.fresh','liquidity':'gate.gliq','ATH $':'gate.ath',
   'Jup vol 1h':'mk.vol','Jup buys 1h':'mk.buys','Jup sells 1h':'mk.sells','traders':'mk.traders','net buyers':'mk.netb','organic vol':'mk.org','Jup holders':'mk.holders','vol 5m':'mk.v5','vol/mc':'mk.vmc','mc at buy':'x.mc'}
for e in R:
  e['x']={'mc':e.get('mc'),'bs':(g(e,'mk.buys')/g(e,'mk.sells')) if g(e,'mk.buys') and g(e,'mk.sells') else None,
          'athr':(e['mc']/g(e,'gate.ath')) if g(e,'gate.ath') else None,'feeper10k':(1e4*g(e,'gate.fees')/g(e,'mk.vol')) if g(e,'gate.fees') and g(e,'mk.vol') else None,
          'hour':datetime.datetime.fromtimestamp(e['t'],datetime.timezone.utc).hour}
F.update({'buys/sells':'x.bs','mc / ATH':'x.athr','fees per $10K vol':'x.feeper10k','hour UK':'x.hour'})
P=W  # coins: first buy each — independent of how many books bought it
print("\n== READINGS, first buy per coin, quintiles low→high: buys/runners≥3×/rugs(h20≤−50%)/h20 SOL ==")
spread=[]
for name,k in F.items():
  v=[(g(e,k),e) for e in P if g(e,k) is not None]
  if len(v)<100: continue
  v.sort(key=lambda x:x[0]); n=len(v); q=[v[i*n//5:(i+1)*n//5] for i in range(5)]
  parts=[]; sols=[]
  for b in q:
    t=sum(e['ret']['h20'] for _,e in b)*.5; sols.append(t)
    parts.append(f"{b[0][0]:.3g}–{b[-1][0]:.3g}: {len(b)}b {sum((e.get('max') or 0)>=3 for _,e in b)}R {sum(e['ret']['h20']<=-.5 for _,e in b)}rug {t:+.2f}")
  spread.append((max(sols)-min(sols),name)); print(f"  {name:18s} | "+" | ".join(parts))
print("\nbiggest spread between quintiles:",[f"{n} {s:.1f}" for s,n in sorted(spread,reverse=True)[:8]])
# single thresholds search with halves + shuffle audit
def evalrule(P,fn):
  S=[e for e in P if fn(e)]; 
  if len(S)<40: return None
  v=[e['ret']['h20'] for e in S]; h=len(v)//2
  return sum(v)*.5,sum(v[:h])*.5,sum(v[h:])*.5,len(S),S
cands=[]
for name,k in F.items():
  vals=sorted(g(e,k) for e in P if g(e,k) is not None)
  if len(vals)<100: continue
  for qq in (0.2,0.3,0.4,0.5,0.6,0.7,0.8):
    thr=vals[int(qq*len(vals))]
    for side in ('<','>='):
      fn=(lambda e,k=k,thr=thr:g(e,k) is not None and g(e,k)<thr) if side=='<' else (lambda e,k=k,thr=thr:g(e,k) is not None and g(e,k)>=thr)
      r=evalrule(P,fn)
      if r: cands.append((r[0],r[1],r[2],r[3],f"{name} {side} {thr:.4g}",fn))
both=[c for c in cands if c[1]>0 and c[2]>0]
print("\n== single-reading rules on first-buy coins (h20), both halves positive, best 10 ==")
for c in sorted(both,reverse=True)[:10]: print(f"  {c[4]:34s} buys {c[3]:3d} {c[0]:+6.2f} halves {c[1]:+.2f}/{c[2]:+.2f}")
print("  base (all first buys):",line(P))
# shuffle audit: how often a random relabelling finds a rule this good
best=max(c[0] for c in cands); hits=0; T=60
rets=[e['ret']['h20'] for e in P]
for i in range(T):
  random.seed(i); sh=rets[:]; random.shuffle(sh)
  for e,r in zip(P,sh): e['_r']=r
  m=-1e9
  for c in cands:
    S=[e for e in P if c[5](e)]; t=sum(e['_r'] for e in S)*.5; m=max(m,t)
  hits+= m>=best
print(f"  shuffle audit: best rule {best:+.2f}; random labels found as good {hits}/{T} times")
