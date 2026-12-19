import csv,statistics as st,time
R=[r for r in csv.DictReader(open('all.csv')) if r['book'].startswith('HIT') and r['ret_h20']]
f=lambda x:float(x) if x not in ('',None) else None
for r in R:
  r['_r']=f(r['ret_h20']);r['_pk']=f(r['peak_multiple_after_buy']) or 0;r['_t']=int(r['t'])
  r['kind']='rug' if r['_r']<-0.8 else 'runner' if r['_pk']>=3 else 'dud' if r['_pk']<1.5 else 'mid'
X={'fees SOL (total)':lambda r:f(r['g_fees_sol']),'trade fees SOL':lambda r:f(r['g_trade_fee_sol']),'fees per $10K vol 1h':lambda r:(f(r['g_fees_sol'])/f(r['g_vol_1h'])*1e4) if f(r['g_fees_sol']) is not None and f(r['g_vol_1h']) else None,
 'dev holding':lambda r:f(r['g_dev_hold']),'creator holding':lambda r:f(r['g_creator_hold']),'creator still holds (1/0)':lambda r:1 if r['creator_status']=='creator_hold' else 0 if r['creator_status']=='creator_close' else None,
 'sniper wallets #':lambda r:f(r['g_sniper_wallets']),'insider wallets #':lambda r:f(r['g_insider_wallets']),'bundler wallets #':lambda r:f(r['g_bundler_wallets']),'bot/degen share':lambda r:f(r['g_bot_degen']),
 'organic vol 1h $':lambda r:f(r['mk_org']),'organic share of vol':lambda r:(f(r['mk_org'])/f(r['mk_vol'])) if f(r['mk_org']) is not None and f(r['mk_vol']) else None,
 'liquidity / market cap':lambda r:(f(r['liq_buy'])/f(r['mc'])) if f(r['liq_buy']) and f(r['mc']) else None,'min on bonding curve':lambda r:((f(r['g_pool_opened'])-f(r['g_created']))/60) if f(r['g_pool_opened']) and f(r['g_created']) else None,
 'coin age at buy (min)':lambda r:((r['_t']-f(r['g_created']))/60) if f(r['g_created']) else None,'buys/sells 1h':lambda r:(f(r['g_buys_1h'])/f(r['g_sells_1h'])) if f(r['g_buys_1h']) and f(r['g_sells_1h']) else None,
 'vol 5m / vol 1h':lambda r:(f(r['g_vol_5m'])/f(r['g_vol_1h'])) if f(r['g_vol_5m']) is not None and f(r['g_vol_1h']) else None,'hour UK':lambda r:time.gmtime(r['_t']).tm_hour,
 'top10':lambda r:f(r['g_top10']),'snipers':lambda r:f(r['g_snipers']),'sells 1h (GMGN)':lambda r:f(r['g_sells_1h'])}
K={k:[r for r in R if r['kind']==k] for k in('runner','rug','dud')}
print(f"HIT buys in the export (to 06:06 UK): {len(R)} · runners {len(K['runner'])} rugs {len(K['rug'])} duds {len(K['dud'])}")
print("\nMEDIAN AT THE BUY            runner      rug      dud")
for n,g in X.items():
  v=[[g(r) for r in K[k] if g(r) is not None] for k in ('runner','rug','dud')]
  print(f"{n:28s}"+''.join(f"{(st.median(x) if x else float('nan')):>10.3g}" for x in v))
sol=lambda L:0.5*sum(r['_r'] for r in L)
def splits(L,label):
  L=sorted(L,key=lambda r:r['_t']);mid=L[len(L)//2]['_t'];h1=[r for r in L if r['_t']<mid];h2=[r for r in L if r['_t']>=mid]
  print(f"\nSPLITS on {label}: {len(L)} buys, halves {sol(h1):.2f}/{sol(h2):.2f} (line = first-half median)")
  for n,g in X.items():
    if n=='hour UK': continue
    v=[g(r) for r in h1 if g(r) is not None]
    if len(v)<15: continue
    md=st.median(v);out=[]
    for lo in (True,False):
      S1=[r for r in h1 if g(r) is not None and ((g(r)<md) if lo else (g(r)>=md))];S2=[r for r in h2 if g(r) is not None and ((g(r)<md) if lo else (g(r)>=md))]
      out.append((sol(S1),sol(S2),sum(r['kind']=='runner' for r in S1+S2),sum(r['kind']=='rug' for r in S1+S2),len(S1+S2)))
    flag=' <- LOW +both' if out[0][0]>0 and out[0][1]>0 else ' <- HIGH +both' if out[1][0]>0 and out[1][1]>0 else ''
    print(f"{n:28s} line {md:<8.3g} low {out[0][0]:6.2f}/{out[0][1]:6.2f} run{out[0][2]:3d} rug{out[0][3]:3d} n{out[0][4]:3d} | high {out[1][0]:6.2f}/{out[1][1]:6.2f} run{out[1][2]:3d} rug{out[1][3]:3d} n{out[1][4]:3d}{flag}")
N=lambda r:f(r['mk_sells']) is not None and f(r['g_top10']) is not None and f(r['mk_sells'])<2500 and f(r['g_top10'])<0.35
H=[r for r in R if r['book']=='HIT50-NOW'];splits(H,'HIT50-NOW');splits([r for r in H if N(r)],'HIT50-NOW NORMAL coins')
