import csv,statistics as st
f=lambda x:float(x) if x not in ('',None) else None
R=[r for r in csv.DictReader(open('all.csv')) if r['book'] in ('HIT50-NOW','HIT100-NOW') and r['ret_h20']]
for r in R: r['_r']=f(r['ret_h20']);r['_pk']=f(r['peak_multiple_after_buy']) or 0;r['_t']=int(r['t'])
run=[r for r in R if r['_pk']>=3];rug=[r for r in R if r['_r']<-0.8];oth=[r for r in R if r not in run and r not in rug]
X={'top10 %':('g_top10',100),'bundlers %':('g_bundlers',100),'snipers %':('g_snipers',100),'insiders %':('g_insiders',100),'phishing %':('g_phishing',100),'dev holding %':('g_dev_hold',100),
 'fresh wallets %':('g_fresh_wallets',100),'bot wallets %':('g_bot_degen',100),'total fees SOL':('g_fees_sol',1),'trade fees SOL':('g_trade_fee_sol',1),'holders':('g_holders',1),'sells 1h':('g_sells_1h',1),'bundler wallets #':('g_bundler_wallets',1)}
def q(L,p): L=sorted(L);return L[int(p*(len(L)-1))] if L else None
print(f"HIT50-NOW + HIT100-NOW (to 06:06 UK): {len(R)} buys · runners (peak ≥3×) {len(run)} · rugs (lost >80%) {len(rug)}")
print(f"{'reading':20s} {'RUNNERS: middle half':>24s} {'RUGS: middle half':>24s}")
for n,(c,m) in X.items():
  a=[f(r[c])*m for r in run if f(r[c]) is not None];b=[f(r[c])*m for r in rug if f(r[c]) is not None]
  print(f"{n:20s} {q(a,.25):>10.3g} – {q(a,.75):<10.3g}  {q(b,.25):>10.3g} – {q(b,.75):<10.3g}")
R.sort(key=lambda r:r['_t']);mid=R[len(R)//2]['_t']
sol=lambda L:0.5*sum(r['_r'] for r in L)
def ev(name,keep):
  K=[r for r in R if keep(r)];a=[r for r in K if r['_t']<mid];b=[r for r in K if r['_t']>=mid];s=sorted(K,key=lambda r:-r['_r'])
  print(f"{name:58s} buys {len(K):3d} | runners {sum(r in run for r in K):2d}/{len(run)} rugs {sum(r in rug for r in K):2d}/{len(rug)} | {sol(K):6.2f} SOL (halves {sol(a):5.2f}/{sol(b):5.2f}) w/o best3 {sol(K)-sol(s[:3]):6.2f}")
g=lambda r,c:f(r[c])
flags=lambda r:[('sells',g(r,'g_sells_1h') is not None and g(r,'g_sells_1h')>=2500),('top10',g(r,'g_top10') is not None and g(r,'g_top10')>=0.35),('snipers',g(r,'g_snipers') is not None and g(r,'g_snipers')>=0.05),('phishing',g(r,'g_phishing') is not None and g(r,'g_phishing')>=0.10),('dev',g(r,'g_dev_hold') is not None and g(r,'g_dev_hold')>=0.03),('tradefee',g(r,'g_trade_fee_sol') is not None and g(r,'g_trade_fee_sol')<0.4),('holders',g(r,'g_holders') is not None and g(r,'g_holders')>=1500)]
nf=lambda r:sum(1 for _,v in flags(r) if v)
print()
ev('everything',lambda r:True)
ev('NORMAL (sells<2500 & top10<35%)',lambda r:not flags(r)[0][1] and not flags(r)[1][1])
for k in range(0,4): ev(f'RUG SCREEN: at most {k} red flag(s) of 7',lambda r,k=k:nf(r)<=k)
for i,(nm,_) in enumerate(flags(R[0])): ev(f'  single flag removed: {nm}',lambda r,i=i:not flags(r)[i][1])
print()
S=lambda r:g(r,'g_sells_1h') is not None and g(r,'g_sells_1h')<2500
ev('sells<2500 only',S)
ev('sells<2500 & top10<40%',lambda r:S(r) and (g(r,'g_top10') or 0)<0.40)
ev('sells<2500 & phishing<12%',lambda r:S(r) and (g(r,'g_phishing') or 0)<0.12)
ev('sells<2500 & NOT(fresh<2% & phishing>=9%)',lambda r:S(r) and not ((g(r,'g_fresh_wallets') or 0)<0.02 and (g(r,'g_phishing') or 0)>=0.09))
ev('sells<2500 & NOT(top10>=35% & phishing>=9%)',lambda r:S(r) and not ((g(r,'g_top10') or 0)>=0.35 and (g(r,'g_phishing') or 0)>=0.09))
ev('sells<3000 & top10<35%',lambda r:g(r,'g_sells_1h') is not None and g(r,'g_sells_1h')<3000 and (g(r,'g_top10') or 0)<0.35)
