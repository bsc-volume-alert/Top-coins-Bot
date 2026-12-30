import json,statistics as st,random,collections,datetime
E=json.load(open('live/entries.json')); L=E['entries'] if isinstance(E,dict) else E
FB=['CONFIRM-15','CONFIRM-20','CONFIRM-30','WAIT5-UP']
A=sorted([e for e in L if e['status']=='filled' and e['fam'][0] in FB and (e.get('ret') or {}).get('h20') is not None],key=lambda e:int(e['id']))
def num(v): return float(v) if isinstance(v,(int,float)) and not isinstance(v,bool) else None
def g(e,path):
  d=e
  for k in path.split('.'):
    d=d.get(k) if isinstance(d,dict) else None
  return num(d)
for e in A:
  f=e.get('fol') or {}; lk=f.get('look') or {}
  e['x']={'fv':num(f.get('fv')),'paid':num(f.get('paid')),'ratio':(1e4*g(e,'gate.fees')/g(e,'mk.vol')) if g(e,'gate.fees') and g(e,'mk.vol') else None,
    'look5':1.0 if lk.get('book')=='NEW-5M' else 0.0,'lookage':num(lk.get('age_s')),'since':num(f.get('since_look_s')),'mcbuy':num(e.get('mc')),
    'bs':(g(e,'mk.buys')/g(e,'mk.sells')) if g(e,'mk.buys') and g(e,'mk.sells') else None,'hour':float(datetime.datetime.fromtimestamp(int(e['t']),datetime.timezone.utc).hour)}
EX=[p+s for p in 'thb' for s in ['20','25','30','40','50','60','70']]
def tot(P,k='h20'): return sum(e['ret'][k] for e in P if e['ret'].get(k) is not None)*.5
def line(P,k='h20'):
  v=[e['ret'][k] for e in P if e['ret'].get(k) is not None]; h=len(v)//2; s=sorted(v); t=sum(v)*.5
  return f"{len(v):4d} buys {t:+7.2f} halves {sum(v[:h])*.5:+6.2f}/{sum(v[h:])*.5:+6.2f} no-best3 {t-sum(s[-3:])*.5:+7.2f} runners {sum((e.get('max') or 0)>=3 for e in P):3d} rugs {sum(x<=-.5 for x in v):2d}"
first={}
for e in A: first.setdefault(e['mint'],e)
W=list(first.values())
print(f"FOLLOW-UP books: {len(A)} buys, {len(W)} coins (first follow-up buy per coin), {datetime.datetime.fromtimestamp(int(A[0]['t']),datetime.timezone.utc):%d %b %H:%M} → {datetime.datetime.fromtimestamp(int(A[-1]['t']),datetime.timezone.utc):%d %b %H:%M} UK")
print("\n== 1. EXITS (0.5 SOL a buy), best 5 and h20 ==")
for lab,P in [('first buy per coin',W)]+[(b,[e for e in A if e['fam'][0]==b]) for b in FB]:
  r=sorted(((tot(P,k),k) for k in EX),reverse=True); print(' ',lab, '| '.join(f"{k} {t:+.2f}" for t,k in r[:5]),f"| h20 {tot(P):+.2f} | worst {r[-1][1]} {r[-1][0]:+.2f}")
print("\n== 2. OUTCOMES (first buy per coin, h20) ==")
for lab,fn in (("runner >=3x",lambda e:(e.get('max') or 0)>=3),("1.5-3x",lambda e:1.5<=(e.get('max') or 0)<3),("never 1.5x",lambda e:(e.get('max') or 0)<1.5),("rug (h20 <= -50%)",lambda e:e['ret']['h20']<=-.5)):
  S=[e for e in W if fn(e)]; v=[e['ret']['h20'] for e in S]
  if S: print(f"  {lab:18s} {len(S):3d} coins  h20 {sum(v)*.5:+.2f}  avg {st.mean(v)*100:+.1f}%")
F={'top10':'gate.top10','bundlers':'gate.bund','insiders':'gate.ins','snipers':'gate.snip','fees SOL':'gate.fees','phishing':'gate.phish','holders(GMGN)':'gate.holders','bot wallets':'gate.bot','fresh wallets':'gate.fresh',
   'Jup vol 1h':'mk.vol','Jup buys':'mk.buys','Jup sells':'mk.sells','traders':'mk.traders','net buyers':'mk.netb','organic vol':'mk.org','Jup holders':'mk.holders','vol 5m':'mk.v5','vol/mc':'mk.vmc','liquidity':'mk.liq',
   'fees/$10K at look (fv)':'x.fv','fees/$10K 1h (ratio)':'x.ratio','look = NEW-5M':'x.look5','look age s':'x.lookage','secs after look':'x.since','mc at buy':'x.mcbuy','buys/sells':'x.bs','hour UK':'x.hour'}
print("\n== 3. RUNNERS vs RUGS vs DUDS — median reading (first buy per coin) ==")
grp={'runners':[e for e in W if (e.get('max') or 0)>=3],'1.5-3x':[e for e in W if 1.5<=(e.get('max') or 0)<3],'never 1.5x':[e for e in W if (e.get('max') or 0)<1.5],'rugs':[e for e in W if e['ret']['h20']<=-.5]}
print("  "+"reading".ljust(24)+"".join(k.rjust(13) for k in grp))
for n,k in F.items():
  vals=[]
  for G in grp.values():
    v=[g(e,k) for e in G if g(e,k) is not None]; vals.append(f"{st.median(v):.3g}" if v else "-")
  print("  "+n.ljust(24)+"".join(x.rjust(13) for x in vals))
print("\n== 4. QUINTILES (first buy per coin): range · buys · runners · rugs · h20 SOL ==")
for n,k in F.items():
  v=sorted([(g(e,k),e) for e in W if g(e,k) is not None],key=lambda x:x[0])
  if len(v)<80 or n=='look = NEW-5M': continue
  q=[v[i*len(v)//5:(i+1)*len(v)//5] for i in range(5)]
  print(f"  {n:24s} | "+" | ".join(f"{b[0][0]:.3g}–{b[-1][0]:.3g}: {len(b)}b {sum((e.get('max') or 0)>=3 for _,e in b)}R {sum(e['ret']['h20']<=-.5 for _,e in b)}rug {sum(e['ret']['h20'] for _,e in b)*.5:+.2f}" for b in q))
for lab,val in (("look NEW-5M",1.0),("look 10/15/20M",0.0)): print(f"  {lab}: {line([e for e in W if g(e,'x.look5')==val])}")
# 5. RULE SEARCH: choose on FIRST half of time, test on SECOND half (true out-of-sample), first buy per coin
h=len(W)//2; TR,TE=W[:h],W[h:]
cands=[]
for n,k in F.items():
  vs=sorted(g(e,k) for e in TR if g(e,k) is not None)
  if len(vs)<60: continue
  for q in (0.2,0.3,0.4,0.5,0.6,0.7,0.8):
    thr=vs[int(q*len(vs))]
    for side in ('<','>='):
      fn=(lambda e,k=k,t=thr:g(e,k) is not None and g(e,k)<t) if side=='<' else (lambda e,k=k,t=thr:g(e,k) is not None and g(e,k)>=t)
      S=[e for e in TR if fn(e)]
      if len(S)>=30: cands.append((tot(S),f"{n} {side} {thr:.4g}",fn))
cands.sort(key=lambda c:-c[0])
print(f"\n== 5. SINGLE RULES chosen on the FIRST half ({len(TR)} coins, to {datetime.datetime.fromtimestamp(int(TR[-1]['t']),datetime.timezone.utc):%d %b %H:%M}) and tested on the SECOND half ({len(TE)} coins) ==")
print("  base: first half",f"{tot(TR):+.2f}","| second half",f"{tot(TE):+.2f}")
for t,lab,fn in cands[:12]:
  S2=[e for e in TE if fn(e)]; print(f"  {lab:34s} first {t:+6.2f} ({sum(1 for e in TR if fn(e))}) → second {tot(S2):+6.2f} ({len(S2)})")
# shuffle audit for best first-half rule
best=cands[0][0]; hits=0; rets=[e['ret']['h20'] for e in TR]
for i in range(60):
  random.seed(i); sh=rets[:]; random.shuffle(sh); orig=[e['ret']['h20'] for e in TR]
  for e,r in zip(TR,sh): e['ret']['h20']=r
  m=max(tot([e for e in TR if c[2](e)]) for c in cands); hits+= m>=best
  for e,r in zip(TR,orig): e['ret']['h20']=r
print(f"  shuffle audit on the first half: random labels matched the best rule {hits}/60 times")
import pickle; pickle.dump(None,open('/dev/null','wb'))
