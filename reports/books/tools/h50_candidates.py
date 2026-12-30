import csv
R=list(csv.DictReader(open('/tmp/claude-0/-home-claude/b095fca5-f260-503e-ace1-32c9da5e522a/scratchpad/HIT50-NOW_buys.csv')))
H=123
def f(r,k):
  v=r.get(k,''); return None if v=='' else float(v)
for i,r in enumerate(R): r['_h']=0 if i<H else 1
def res(L,k):
  v=[(r,f(r,'ret_'+k)) for r in L if f(r,'ret_'+k) is not None]
  tot=sum(x for _,x in v)*0.5; h=[sum(x for r,x in v if r['_h']==j)*0.5 for j in (0,1)]
  s=sorted([x for _,x in v],reverse=True); nob3=(sum(s)-sum(s[:3]))*0.5
  cat=sum(1 for _,x in v if x<-0.8)
  return dict(n=len(L),done=len(v),won=sum(1 for _,x in v if x>0),sol=round(tot,5),h1=round(h[0],5),h2=round(h[1],5),nob3=round(nob3,5),cat80=cat,rugT20=sum(1 for r in L if r['rug']=='1'))
def keep(cond): return [r for r in R if cond(r)]
def lt(k,t): return lambda r: f(r,k) is not None and f(r,k)<t
def ge(k,t): return lambda r: f(r,k) is not None and f(r,k)>=t
A=lambda r: lt('h1_sells',1700)(r) and ge('fresh_wallet_share',0.12)(r)
B=lambda r: ge('h1_liq_usd',6600)(r) and lt('h1_sells',1700)(r) and lt('vol_since_migration_usd',52000)(r)
C=lambda r: lt('h1_sells',1700)(r) and lt('vol_since_migration_usd',52000)(r) and f(r,'h1_vol_usd') is not None and (f(r,'h1_traders') or 0)>0 and f(r,'h1_vol_usd')/f(r,'h1_traders')>=48
print("halves:",R[H-1]['time_uk'],"|",R[H]['time_uk'])
print("ALL T20",res(R,'t20')); print("ALL H20",res(R,'h20'))
print("sells<2500 T20",res(keep(lt('h1_sells',2500)),'t20'))
for nm,c,k in [("A",A,'t20'),("B",B,'h30'),("C",C,'h30')]: print(nm,k,res(keep(c),k))
for s,fr in [(1500,.12),(1700,.10),(1800,.12)]: print("A var",s,fr,res(keep(lambda r: lt('h1_sells',s)(r) and ge('fresh_wallet_share',fr)(r)),'t20'))
print("sells<1700 alone",res(keep(lt('h1_sells',1700)),'t20'),"fresh>=.12 alone",res(keep(ge('fresh_wallet_share',0.12)),'t20'))
# missing counts
for k in ['h1_sells','fresh_wallet_share','h1_liq_usd','vol_since_migration_usd','h1_vol_usd','h1_traders']: print(k,"missing",sum(1 for r in R if r[k]==''))
# runners
big=sorted([r for r in R if f(r,'peak_multiple_after_buy') is not None and f(r,'peak_multiple_after_buy')>=3],key=lambda r:-f(r,'peak_multiple_after_buy'))
print("\nrunner|peak|h1_sells|fresh|t20|h30|A|B|C")
for r in big: print(r['symbol'],round(f(r,'peak_multiple_after_buy'),2),r['h1_sells'],r['fresh_wallet_share'],r['ret_t20'],r['ret_h30'],int(A(r)),int(B(r)),int(C(r)))
print("retain 3x:",[sum(1 for r in big if c(r)) for c in (A,B,C)],"of",len(big))
