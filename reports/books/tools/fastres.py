import csv,json,statistics as st,itertools,random
f=lambda x:float(x) if x not in ('',None,'None') else None
A=list(csv.DictReader(open('wt/reports/books/exports/ALL_books_buys_3011.csv')))
L=json.load(open('live/entries.json'))['entries']; LI={str(e['id']):e for e in L}
FB=['FAST-1M','FAST-3M','FAST-5M']
P=[r for r in A if set(r['all_books_on_buy'].split('+'))&set(FB) and f(r['ret_h20']) is not None]; P.sort(key=lambda r:int(r['id']))
LIVE={'NEW-5M','NEW-10M','NEW-15M','NEW-20M','HIT50-NOW','HIT100-NOW','BACK50','BACK100'}
live={r['mint'] for r in A if set(r['all_books_on_buy'].split('+'))&LIVE}
pk=lambda r:f(r['peak_multiple_after_buy']) or 0
for r in P:
  e=LI.get(r['id'],{}); ms=e.get('move_s'); r['x_move_s']=min(ms.values()) if isinstance(ms,dict) and ms else ms; r['x_hc5']=e.get('hc5'); r['x_age_h']=None
  b1,b5=e.get('b1'),e.get('b5'); r['x_b1share']=(b1/b5) if b1 and b5 else None
  v5=f(r['mk_v5']); v=f(r['mk_vol']); r['x_v5share']=v5/v if v5 and v else None
  fe=f(r['g_fees']); r['x_fee10k']=1e4*fe/v if fe and v else None
  r['hour']=r['time_uk'][-5:-3]
g=lambda r,k: r[k] if k.startswith('x_') else f(r[k])
EX=[p+s for p in 'thb' for s in ['20','25','30','40','50','60','70']]
def tot(S,k): return sum(f(r['ret_'+k]) for r in S if f(r['ret_'+k]) is not None)*.5
def line(S,k='h20'):
  S=[r for r in S if f(r['ret_'+k]) is not None]; v=[f(r['ret_'+k]) for r in S]
  if not v: return '0'
  t3=[v[i*len(v)//3:(i+1)*len(v)//3] for i in range(3)]; s=sorted(v); t=sum(v)*.5
  return f"{len(v):3d} buys {t:+6.2f} thirds {'/'.join(f'{sum(x)*.5:+.2f}' for x in t3)} no-best3 {t-sum(s[-3:])*.5:+6.2f} 3x+ {sum(pk(r)>=3 for r in S):2d} rugs {sum(x<=-0.5 for x in v):2d} wins {sum(x>0 for x in v)}"
print("FAST-1M/3M/5M:",len(P),"buys (a buy shared by two FAST books counted once),",len({r['mint'] for r in P}),"coins,",P[0]['time_uk'],"→",P[-1]['time_uk'],"| coins also bought by a live book:",sum(r['mint'] in live for r in P))
print("\n== 1. EACH BOOK, best exits ==")
for b in FB+['ALL']:
  S=P if b=='ALL' else [r for r in P if b in r['all_books_on_buy'].split('+')]
  ex=sorted(((tot(S,k),k) for k in EX),reverse=True)
  print(f" {b}: h20 {line(S,'h20')}"); print(f"   t25 {line(S,'t25')}"); print(f"   best {ex[0][1]} {line(S,ex[0][1])}; 2nd {ex[1][1]} {ex[1][0]:+.2f}; worst {ex[-1][1]} {ex[-1][0]:+.2f}")
O=[];seen=set()
for r in P:
  if r['mint'] not in seen: seen.add(r['mint']); O.append(r)
print(f"\n ONE BUY PER COIN (first FAST buy): h20 {line(O,'h20')}\n   t30 {line(O,'t30')}")
print("\n== 2. OUTCOMES (all FAST buys, h20) ==")
G={'3x+ runners':[r for r in P if pk(r)>=3],'1.5-3x':[r for r in P if 1.5<=pk(r)<3],'never 1.5x':[r for r in P if pk(r)<1.5],'rugs h20<=-50%':[r for r in P if f(r['ret_h20'])<=-0.5]}
for k,S in G.items(): v=[f(r['ret_h20']) for r in S]; print(f"  {k:16s} {len(S):3d} h20 {sum(v)*.5:+.2f} avg {st.mean(v)*100 if v else 0:+.1f}%")
print("  3x+ coins not bought by a live book:",len({r['mint'] for r in G['3x+ runners'] if r['mint'] not in live}))
print("  runners:",[(r['sym'] or r['mint'][:6],r['id'],round(f(r['mc_at_buy'])/1e3),round(pk(r),1),round(f(r['ret_h20'])*100),round(f(r['ret_t30'] or 0)*100)) for r in G['3x+ runners']])
F={'mc at buy':'mc_at_buy','top10':'g_top10','bundlers':'g_bund','snipers':'g_snip','insiders':'g_ins','fees SOL':'g_fees','phishing':'g_phish','holders GMGN':'g_holders','fresh':'g_fresh','bot':'g_bot','ath':'g_ath','Jup vol 1h':'mk_vol','Jup sells':'mk_sells','traders':'mk_traders','Jup holders':'mk_holders','Jup liq':'mk_liq','vol 5m':'mk_v5','vol/mc':'mk_vmc','move s':'x_move_s','holder chg 5m':'x_hc5','1m/5m buyers':'x_b1share','5m/1h vol':'x_v5share','fees/10K':'x_fee10k','hour':'hour'}
print("\n== 3. MEDIANS ==\n  "+"reading".ljust(16)+"".join(k.rjust(15) for k in G))
for n,k in F.items():
  out=[]
  for S in G.values():
    v=[float(g(r,k)) for r in S if g(r,k) is not None]; out.append(f"{st.median(v):.3g}" if v else '-')
  print("  "+n.ljust(16)+"".join(x.rjust(15) for x in out))
print("\n== 4. THIRDS by reading: range · buys · 3x+ · rugs · h20 · t30 ==")
for n,k in F.items():
  v=sorted([(float(g(r,k)),r) for r in P if g(r,k) is not None],key=lambda x:x[0])
  if len(v)<30: continue
  q=[v[i*len(v)//3:(i+1)*len(v)//3] for i in range(3)]
  print(f"  {n:14s} | "+" | ".join(f"{b[0][0]:.3g}–{b[-1][0]:.3g}: {len(b)}b {sum(pk(r)>=3 for _,r in b)}R {sum(f(r['ret_h20'])<=-.5 for _,r in b)}rug {tot([r for _,r in b],'h20'):+.2f} {tot([r for _,r in b],'t30'):+.2f}" for b in q))
h=len(P)//2; TR,TE=P[:h],P[h:]
conds=[]
for n,k in F.items():
  vs=sorted(float(g(r,k)) for r in TR if g(r,k) is not None)
  if len(vs)<20: continue
  for q in (0.33,0.5,0.67):
    t=vs[int(q*len(vs))]
    conds.append((f"{n}<{t:.3g}",lambda r,k=k,t=t:g(r,k) is not None and float(g(r,k))<t)); conds.append((f"{n}>={t:.3g}",lambda r,k=k,t=t:g(r,k) is not None and float(g(r,k))>=t))
EXS=['h20','t20','t30','h30','t40','b30']
def search(TR):
  best=[]
  for c in conds:
    S=[r for r in TR if c[1](r)]
    if len(S)>=10:
      for k in EXS: best.append((tot(S,k),c[0],None,k,c[1],None))
  for c1,c2 in itertools.combinations(conds,2):
    S=[r for r in TR if c1[1](r) and c2[1](r)]
    if len(S)>=10:
      for k in EXS: best.append((tot(S,k),c1[0],c2[0],k,c1[1],c2[1]))
  return sorted(best,key=lambda x:-x[0])
B=search(TR)
print(f"\n== 5. RULES fitted on FIRST half ({len(TR)} buys, to {TR[-1]['time_uk']}) → SECOND half ({len(TE)}). base h20 {tot(TR,'h20'):+.2f} → {tot(TE,'h20'):+.2f}")
for t,a,b,k,f1,f2 in B[:10]:
  S2=[r for r in TE if f1(r) and (f2 is None or f2(r))]; v=sorted(f(r['ret_'+k]) for r in S2 if f(r['ret_'+k]) is not None)
  print(f"  {a}{' & '+b if b else ''} [{k}] first {t:+.2f} → second {tot(S2,k):+.2f} ({len(S2)}) no-best3 {tot(S2,k)-sum(v[-3:])*.5:+.2f}")
pos=sum(1 for t,a,b,k,f1,f2 in B[:100] if tot([r for r in TE if f1(r) and (f2 is None or f2(r))],k)>0)
cnt=[]
for seed in range(10):
  random.seed(seed); keys=['ret_'+k for k in EXS]+['peak_multiple_after_buy']
  rows=[dict(r) for r in P]; outs=[{k:r[k] for k in keys} for r in rows]; random.shuffle(outs)
  for r,o in zip(rows,outs): r.update(o)
  Bs=search(rows[:h])[:100]; cnt.append(sum(1 for t,a,b,k,f1,f2 in Bs if tot([r for r in rows[h:] if f1(r) and (f2 is None or f2(r))],k)>0))
print(f"  top 100 first-half rules positive on the second half: {pos}; SHUFFLE 10 runs: {cnt}")
print("\n== 6. THE FOUR FAST EXPERIMENT RULES (fitted to 28 Nov 09:40) — buys after the fit only ==")
X=json.load(open('live/state.json')) if False else None
post=[r for r in O if int(r['id'])>0 and r['time_uk']>='28 Nov 09:40']
def has(r,k,op,t):
  v=g(r,k); return None if v is None else (float(v)<t if op=='<' else float(v)>=t)
R={'FLOW (bund<10%, move<240s, 1m/5m buyers<60%)':[('g_bund','<',.10),('x_move_s','<',240),('x_b1share','<',.6)],'SPEED (bund<10%, top10<26%, move<240s)':[('g_bund','<',.10),('g_top10','<',.26),('x_move_s','<',240)],'ACTIVE (bund<10%, top10<35%, 5m/1h vol>=10%)':[('g_bund','<',.10),('g_top10','<',.35),('x_v5share','>=',.10)],'QUIET (fees<35, holder chg<5, vol1h<$100K)':[('g_fees','<',35),('x_hc5','<',5),('mk_vol','<',1e5)]}
def okd(d): return all(x is True for x in d)
for n,cs in R.items():
  S=[r for r in O if okd([has(r,*c) for c in cs])]; Sb=[r for r in S if r['time_uk']<'28 Nov 09:40' and r['time_uk'][:2] in ('25','26','27','28')]
  pre=[r for r in S if int(r['id'])<=0]
  print(f"  {n}: all {line(S,'t30')} | t20 {tot(S,'t20'):+.2f}")
print("\n== 7. THE FOUR RULES: fitted period vs after the fit (one buy per coin) ==")
from datetime import datetime
ts=lambda r: datetime.strptime('2026 '+r['time_uk'],'%Y %d %b %H:%M')
FIT=datetime(2026,11,28,9,40)
print(f"  every coin: before {line([r for r in O if ts(r)<FIT],'t30')}\n              after  {line([r for r in O if ts(r)>=FIT],'t30')}")
for n,cs in R.items():
  S=[r for r in O if okd([has(r,*c) for c in cs])]
  for lab,SS in (("before",[r for r in S if ts(r)<FIT]),("after",[r for r in S if ts(r)>=FIT])):
    print(f"  {n[:6]} {lab:6s} t30 {line(SS,'t30')} | t20 {tot(SS,'t20'):+.2f}")
  print("     after-fit coins:",[(r['sym'] or r['mint'][:6],round(f(r['ret_t30'] or 0)*100)) for r in S if ts(r)>=FIT])
print("\n== 8. FEES PER $10K VOLUME < 1 (all FAST buys) ==")
for lab,fn in (("fees/10K < 1",lambda r:r['x_fee10k'] is not None and r['x_fee10k']<1),("fees/10K >= 1",lambda r:r['x_fee10k'] is not None and r['x_fee10k']>=1),("unknown",lambda r:r['x_fee10k'] is None)):
  S=[r for r in P if fn(r)]
  for k in ('h20','t30'): print(f"  {lab:14s} {k}: {line(S,k)}")
  print("    before/after fit h20:",f"{tot([r for r in S if ts(r)<FIT],'h20'):+.2f} ({sum(ts(r)<FIT for r in S)}) / {tot([r for r in S if ts(r)>=FIT],'h20'):+.2f} ({sum(ts(r)>=FIT for r in S)})")
