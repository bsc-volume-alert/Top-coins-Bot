import csv,statistics as st,random,itertools,datetime
f=lambda x:float(x) if x not in ('',None,'None') else None
A=list(csv.DictReader(open('wt/reports/books/exports/ALL_books_buys_3011.csv')))
P=[r for r in A if 'FARM-90K' in r['all_books_on_buy'].split('+') and f(r['ret_h20']) is not None]
P.sort(key=lambda r:int(r['id']))
LIVE={'NEW-5M','NEW-10M','NEW-15M','NEW-20M','HIT50-NOW','HIT100-NOW','BACK50','BACK100'}
livecoins={r['mint'] for r in A if set(r['all_books_on_buy'].split('+'))&LIVE}
EX=[p+s for p in 'thb' for s in ['20','25','30','40','50','60','70']]
def tot(S,k): return sum(f(r['ret_'+k]) for r in S if f(r['ret_'+k]) is not None)*.5
def line(S,k='h20'):
  v=[f(r['ret_'+k]) for r in S if f(r['ret_'+k]) is not None]
  if not v: return '0'
  t3=[v[i*len(v)//3:(i+1)*len(v)//3] for i in range(3)]; s=sorted(v); t=sum(v)*.5
  return f"{len(v):3d} buys {t:+6.2f} thirds {'/'.join(f'{sum(x)*.5:+.2f}' for x in t3)} no-best3 {t-sum(s[-3:])*.5:+6.2f} runners {sum((f(r['peak_multiple_after_buy']) or 0)>=3 for r in S):2d} rugs {sum(x<=-0.5 for x in v):2d} wins {sum(x>0 for x in v)}"
print("FARM-90K:",len(P),"buys,",P[0]['time_uk'],"→",P[-1]['time_uk'],"| coins also bought by a live book:",sum(r['mint'] in livecoins for r in P))
print("\n== 1. EXITS (ret_* include FARM's own target sale at $90K) ==")
for t,k in sorted(((tot(P,k),k) for k in EX),reverse=True)[:8]: print(f"  {k}: {line(P,k)}")
print("  worst:",min((tot(P,k),k) for k in EX))
print("\n== 2. OUTCOMES (h20) ==")
for lab,fn in (("runner >=3x",lambda r:(f(r['peak_multiple_after_buy']) or 0)>=3),("1.5-3x",lambda r:1.5<=(f(r['peak_multiple_after_buy']) or 0)<3),("never 1.5x",lambda r:(f(r['peak_multiple_after_buy']) or 0)<1.5),("rug (h20<=-50%)",lambda r:f(r['ret_h20'])<=-0.5)):
  S=[r for r in P if fn(r)]; v=[f(r['ret_h20']) for r in S]
  if S: print(f"  {lab:16s} {len(S):3d}  h20 {sum(v)*.5:+.2f}  avg {st.mean(v)*100:+.1f}%")
print("  runners NOT bought by any live book:",sum(1 for r in P if (f(r['peak_multiple_after_buy']) or 0)>=3 and r['mint'] not in livecoins))
F={'mc at buy':'mc_at_buy','top10':'g_top10','bundlers':'g_bund','insiders':'g_ins','snipers':'g_snip','fees SOL':'g_fees','phishing':'g_phish','holders(GMGN)':'g_holders','bot wallets':'g_bot','fresh wallets':'g_fresh','liquidity(GMGN)':'g_gliq','Jup vol 1h':'mk_vol','Jup buys':'mk_buys','Jup sells':'mk_sells','traders':'mk_traders','net buyers':'mk_netb','organic vol':'mk_org','Jup holders':'mk_holders','Jup liq':'mk_liq','vol 5m':'mk_v5','vol/mc':'mk_vmc'}
for r in P:
  r['hour']=r['time_uk'][-5:-3]; fe=f(r['g_fees']); v=f(r['mk_vol']); h=f(r['mk_holders'])
  r['x_fee10k']=str(1e4*fe/v) if fe and v else ''; r['x_vol_per_holder']=str(v/h) if v and h else ''
F.update({'hour UK':'hour','fees per $10K vol':'x_fee10k','vol per holder $':'x_vol_per_holder'})
print("\n== 3. RUNNERS vs RUGS vs DUDS — medians ==")
G={'runners':[r for r in P if (f(r['peak_multiple_after_buy']) or 0)>=3],'1.5-3x':[r for r in P if 1.5<=(f(r['peak_multiple_after_buy']) or 0)<3],'never 1.5x':[r for r in P if (f(r['peak_multiple_after_buy']) or 0)<1.5],'rugs':[r for r in P if f(r['ret_h20'])<=-0.5]}
print("  "+"reading".ljust(22)+"".join(k.rjust(13) for k in G))
for n,k in F.items():
  out=[]
  for S in G.values():
    v=[f(r[k]) for r in S if f(r[k]) is not None]; out.append(f"{st.median(v):.3g}" if v else '-')
  print("  "+n.ljust(22)+"".join(x.rjust(13) for x in out))
print("\n== 4. QUINTILES: range · buys · runners · rugs · h20 ==")
for n,k in F.items():
  v=sorted([(f(r[k]),r) for r in P if f(r[k]) is not None],key=lambda x:x[0])
  if len(v)<60: continue
  q=[v[i*len(v)//5:(i+1)*len(v)//5] for i in range(5)]
  print(f"  {n:20s} | "+" | ".join(f"{b[0][0]:.3g}–{b[-1][0]:.3g}: {len(b)}b {sum((f(r['peak_multiple_after_buy']) or 0)>=3 for _,r in b)}R {sum(f(r['ret_h20'])<=-.5 for _,r in b)}rug {sum(f(r['ret_h20']) for _,r in b)*.5:+.2f}" for b in q))
# 5. rules chosen on first half, tested on second, with a real shuffle of the whole search
h=len(P)//2; TR,TE=P[:h],P[h:]
conds=[]
for n,k in F.items():
  vs=sorted(f(r[k]) for r in TR if f(r[k]) is not None)
  if len(vs)<40: continue
  for q in (0.25,0.5,0.75):
    t=vs[int(q*len(vs))]
    conds.append((f"{n}<{t:.3g}",lambda r,k=k,t=t:f(r[k]) is not None and f(r[k])<t)); conds.append((f"{n}>={t:.3g}",lambda r,k=k,t=t:f(r[k]) is not None and f(r[k])>=t))
EXS=['h20','t20','h30','t30','h40','t40','b30','b50']
def search(TR):
  best=[]
  for c in conds:
    S=[r for r in TR if c[1](r)]
    if len(S)>=18:
      for k in EXS: best.append((tot(S,k),c[0],None,k,c[1],None))
  for c1,c2 in itertools.combinations(conds,2):
    S=[r for r in TR if c1[1](r) and c2[1](r)]
    if len(S)>=18:
      for k in EXS: best.append((tot(S,k),c1[0],c2[0],k,c1[1],c2[1]))
  return sorted(best,key=lambda x:-x[0])
B=search(TR)
print(f"\n== 5. RULES chosen on the FIRST half ({len(TR)} buys, to {TR[-1]['time_uk']}) → SECOND half ({len(TE)} buys). base h20 {tot(TR,'h20'):+.2f} → {tot(TE,'h20'):+.2f}")
ok=0
for t,a,b,k,f1,f2 in B[:12]:
  S2=[r for r in TE if f1(r) and (f2 is None or f2(r))]; v=sorted(f(r['ret_'+k]) for r in S2 if f(r['ret_'+k]) is not None)
  print(f"  {a}{' & '+b if b else ''} [{k}] first {t:+.2f} → second {tot(S2,k):+.2f} ({len(S2)}) no-best3 {tot(S2,k)-sum(v[-3:])*.5:+.2f}")
top=B[:100]; pos=sum(1 for t,a,b,k,f1,f2 in top if tot([r for r in TE if f1(r) and (f2 is None or f2(r))],k)>0)
print(f"  of the top 100 first-half rules, {pos} stayed positive on the second half")
# shuffle: how many of top-100 stay positive when second-half outcomes are randomly reassigned (whole search repeated on shuffled first half)
cnt=[]
for seed in range(10):
  random.seed(seed); keys=['ret_'+k for k in EXS]+['peak_multiple_after_buy']
  rows=[dict(r) for r in P]; outs=[{k:r[k] for k in keys} for r in rows]; random.shuffle(outs)
  for r,o in zip(rows,outs): r.update(o)
  tr,te=rows[:h],rows[h:]; Bs=search(tr)[:100]
  cnt.append(sum(1 for t,a,b,k,f1,f2 in Bs if tot([r for r in te if f1(r) and (f2 is None or f2(r))],k)>0))
print(f"  SHUFFLE (outcomes randomly reassigned, whole search repeated, 10 runs): top-100 rules staying positive: {cnt} (real data: {pos})")

print("\n== 6. THE CLEAREST SINGLE SPLITS, over time thirds (h20) ==")
for lab,fn in (("all",lambda r:True),("mc at buy < $21K",lambda r:(f(r['mc_at_buy']) or 1e9)<21000),("mc at buy < $25K",lambda r:(f(r['mc_at_buy']) or 1e9)<25000),("traders >= 2,000",lambda r:(f(r['mk_traders']) or 0)>=2000),("net buyers >= 2,000",lambda r:(f(r['mk_netb']) or 0)>=2000),("Jup sells < 250",lambda r:(f(r['mk_sells']) or 1e9)<250),("hour UK >= 07",lambda r:int(r['hour'])>=7),("bundlers < 30%",lambda r:(f(r['g_bund']) or 0)<0.30),("fees < 0.76 SOL",lambda r:(f(r['g_fees']) or 9)<0.76)):
  S=[r for r in P if fn(r)]
  for k in ('h20','t20'): print(f"  {lab:22s} {k}: {line(S,k)}")
# cluster check: traders >= 2000
C=[r for r in P if (f(r['mk_traders']) or 0)>=2000]
print("\n  traders>=2000 cluster:",len(C),"buys; times",[r['time_uk'] for r in C][:6],"...; syms",[r['sym'] for r in C][:12])
