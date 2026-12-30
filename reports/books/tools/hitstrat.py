import csv,json
f=lambda x:float(x) if x not in ('',None) else None
R=sorted([r for r in csv.DictReader(open('all.csv')) if r['book']=='HIT50-NOW' and r['ret_h20']],key=lambda r:int(r['t']))
mid=int(R[len(R)//2]['t']);END=int(R[-1]['t'])
for r in R:
  r['_pk']=f(r['peak_multiple_after_buy']) or 0;r['_t']=int(r['t'])
N=lambda r:f(r['mk_sells']) is not None and f(r['g_top10']) is not None and f(r['mk_sells'])<2500 and f(r['g_top10'])<0.35
curve=lambda r:((f(r['g_pool_opened'])-f(r['g_created']))/60) if f(r['g_pool_opened']) and f(r['g_created']) else None
C={'everything':lambda r:True,'NORMAL':N,
 'A NORMAL & snipers<0.44%':lambda r:N(r) and f(r['g_snipers']) is not None and f(r['g_snipers'])<0.0044,
 'B NORMAL & >=2.4 min on curve':lambda r:N(r) and curve(r) is not None and curve(r)>=2.4,
 'C NORMAL & snipers<0.44% & curve>=2.4':lambda r:N(r) and f(r['g_snipers']) is not None and f(r['g_snipers'])<0.0044 and curve(r) is not None and curve(r)>=2.4,
 'D bundler wallets>=58 & dev<3.1%':lambda r:f(r['g_bundler_wallets']) is not None and f(r['g_bundler_wallets'])>=58 and f(r['g_dev_hold']) is not None and f(r['g_dev_hold'])<0.031,
 'E NORMAL & trade fees>=0.87':lambda r:N(r) and f(r['g_trade_fee_sol']) is not None and f(r['g_trade_fee_sol'])>=0.866,
 'F sells<1740 & trade fees>=0.87':lambda r:f(r['g_sells_1h']) is not None and f(r['g_sells_1h'])<1740 and f(r['g_trade_fee_sol']) is not None and f(r['g_trade_fee_sol'])>=0.866}
EX=['t20','t25','t30','t40','h20','h25','h30','h40','b20','b30','b40','b50']
print(f"HIT50-NOW in the export: {len(R)} buys to {END}; split {mid}")
for n,c in C.items():
  L=[r for r in R if c(r)];a=[r for r in L if r['_t']<mid];b=[r for r in L if r['_t']>=mid]
  sm=lambda S,x:0.5*sum(f(r['ret_'+x]) for r in S if f(r['ret_'+x]) is not None)
  best=max(EX,key=lambda x:sm(a,x))  # chosen on the FIRST half only
  srt=sorted(L,key=lambda r:-(f(r['ret_h20']) or 0))
  print(f"{n:40s} n{len(L):4d} | h20: {sm(a,'h20'):6.2f}/{sm(b,'h20'):6.2f} | best exit on 1st half = {best}: {sm(a,best):6.2f} → 2nd half {sm(b,best):6.2f} | runners {sum(r['_pk']>=3 for r in L):2d} rugs {sum(f(r['ret_h20'])<-0.8 for r in L):2d} | h20 w/o best3 {sm(L,'h20')-0.5*sum(f(r['ret_h20']) for r in srt[:3]):6.2f}")
# FORWARD: buys after the export (entries.json), only rules with readings there (sells, top10, snipers)
E=[e for e in json.load(open('live/entries.json'))['entries'] if e['status']=='filled' and e['fam'][0]=='HIT50-NOW' and e['t']>END and e['ret'].get('h20') is not None]
g=lambda e,k:(e.get('gate') or {}).get(k);s=lambda e:(e.get('mk') or {}).get('sells')
NE=lambda e:s(e) is not None and g(e,'top10') is not None and s(e)<2500 and g(e,'top10')<0.35
for n,c in [('everything',lambda e:True),('NORMAL',NE),('A NORMAL & snipers<0.44%',lambda e:NE(e) and g(e,'snip') is not None and g(e,'snip')<0.0044)]:
  L=[e for e in E if c(e)];print(f"FORWARD after the export ({len(E)} closed HIT50-NOW buys): {n:28s} n{len(L):3d} h20 {0.5*sum(e['ret']['h20'] for e in L):6.2f} SOL · won {sum(e['ret']['h20']>0 for e in L)} · rugs {sum(e['ret']['h20']<-0.8 for e in L)} · " + ', '.join(f"{e['sym']} {100*e['ret']['h20']:+.0f}%" for e in L) if n.startswith('A') else f"FORWARD: {n:28s} n{len(L):3d} h20 {0.5*sum(e['ret']['h20'] for e in L):6.2f} SOL · won {sum(e['ret']['h20']>0 for e in L)} · rugs {sum(e['ret']['h20']<-0.8 for e in L)}")
