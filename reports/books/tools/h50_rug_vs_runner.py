import csv,itertools
R=list(csv.DictReader(open('/tmp/claude-0/-home-claude/b095fca5-f260-503e-ace1-32c9da5e522a/scratchpad/HIT50-NOW_buys.csv')))
def f(r,k):
  v=r.get(k,''); return None if v=='' else float(v)
pk=lambda r: f(r,'peak_multiple_after_buy') or 0
rug=lambda r: r['rug']=='1'
run3=lambda r: pk(r)>=3 and not rug(r); run2=lambda r: pk(r)>=2 and not rug(r)
both=[r['symbol'] for r in R if rug(r) and pk(r)>=2]
print("rugs",sum(map(rug,R)),"runners>=3x (not rug)",sum(map(run3,R)),">=2x",sum(map(run2,R)),"| rugs that ALSO peaked >=2x:",len(both),both)
F=['mc_at_buy_usd','liq_at_buy_usd','holders','holder_growth_5m_pct','traders_5m','buys_1m','buys_5m','vol_5m_usd','top5_share','h1_liq_usd','h1_vol_usd','h1_vol_to_mc','h1_buys','h1_sells','h1_traders','h1_net_buy_usd','h1_organic','secs_since_migration','vol_since_migration_usd','top10_share','bundlers_share','insiders_share','snipers_share','total_fees_sol','phishing_share','bot_share','fresh_wallet_share','ath_usd','audit_ok_of_4']
cut=[]
for k in F:
  vals=sorted(set(f(r,k) for r in R if f(r,k) is not None))
  for th in vals:
    for side in ('>=','<'):
      skip=[r for r in R if f(r,k) is not None and (f(r,k)>=th if side=='>=' else f(r,k)<th)]
      if not skip: continue
      cut.append((k,side,th,sum(map(rug,skip)),sum(map(run3,skip)),sum(map(run2,skip)),len(skip),sum(float(r['ret_t20']) for r in skip)*0.5))
print("\nSINGLE SKIP RULES losing 0 runners>=3x (and best on rugs):")
for c in sorted([c for c in cut if c[4]==0],key=lambda c:(-c[3],c[5]))[:8]: print(f"skip {c[0]} {c[1]} {c[2]:g}: rugs removed {c[3]}/36, 3x lost {c[4]}, 2x lost {c[5]}, buys skipped {c[6]}, t20 SOL of skipped {c[7]:.2f}")
print("\nlosing <=1 runner>=3x:")
for c in sorted([c for c in cut if c[4]<=1],key=lambda c:(-c[3],c[5]))[:8]: print(f"skip {c[0]} {c[1]} {c[2]:g}: rugs removed {c[3]}/36, 3x lost {c[4]}, 2x lost {c[5]}, skipped {c[6]}, t20 SOL {c[7]:.2f}")
# pairs (AND) skip both conditions, from top single candidates
top=sorted(cut,key=lambda c:-(c[3]-3*c[4]))[:300]
best=[]
for a,b in itertools.combinations(top,2):
  if a[0]==b[0]: continue
  skip=[r for r in R if all(f(r,c[0]) is not None and (f(r,c[0])>=c[2] if c[1]=='>=' else f(r,c[0])<c[2]) for c in (a,b))]
  if not skip: continue
  best.append((sum(map(rug,skip)),sum(map(run3,skip)),sum(map(run2,skip)),len(skip),a[:3],b[:3],sum(float(r['ret_t20']) for r in skip)*0.5))
print("\nPAIR SKIP RULES (skip when BOTH true), 0 runners>=3x lost:")
for x in sorted([x for x in best if x[1]==0],key=lambda x:(-x[0],x[2]))[:8]: print(x)
