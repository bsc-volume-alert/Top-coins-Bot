import json,statistics as st,collections
A=json.load(open('live/entries.json'))['entries']
E=[e for e in A if e['status']=='filled' and e['fam'][0].startswith(('HIT50','HIT100')) and e['ret'].get('h20') is not None]
g=lambda e,k:(e.get('gate') or {}).get(k)
m=lambda e,k:(e.get('mk') or {}).get(k) if (e.get('mk') or {}).get('win')=='1h' else None
F={'top10':lambda e:g(e,'top10'),'bundlers':lambda e:g(e,'bund'),'snipers':lambda e:g(e,'snip'),'insiders':lambda e:g(e,'ins'),'phishing':lambda e:g(e,'phish'),'bot wallets':lambda e:g(e,'bot'),'fresh wallets':lambda e:g(e,'fresh'),
 'fees SOL':lambda e:g(e,'fees'),'holders':lambda e:g(e,'holders'),'GMGN liq $':lambda e:g(e,'gliq'),'sells 1h':lambda e:m(e,'sells'),'buys 1h':lambda e:m(e,'buys'),'traders 1h':lambda e:m(e,'traders'),'net buyers 1h':lambda e:m(e,'netb'),
 'vol 1h $':lambda e:m(e,'vol'),'min since migration':lambda e:((e.get('hit') or {}).get('since_mig_s') or 0)/60 if (e.get('hit') or {}).get('since_mig_s') is not None else None,'vol since mig $':lambda e:(e.get('hit') or {}).get('vol_since_mig_usd'),'buyers 5m':lambda e:e.get('b5'),'top5 share':lambda e:e.get('top5'),'twitter':lambda e:(1 if g(e,'tw') else 0) if g(e,'tw') is not None else None}
sol=lambda L:0.5*sum(e['ret']['h20'] for e in L)
def kind(e):
  if e['ret']['h20']<-0.8: return 'rug'
  if e['max']>=3: return 'runner'
  if e['max']<1.5: return 'dud'
  return 'mid'
print('ALL HIT BUYS (bot alone, half at 2x + 20%, 0.5 SOL):',len(E),'%.2f'%sol(E))
for b in ['HIT50-NOW','HIT50-5M','HIT50-10M','HIT100-NOW','HIT100-5M','HIT100-10M']:
  L=[e for e in E if e['fam'][0]==b];c=collections.Counter(kind(e) for e in L)
  print(f"{b:11s} {len(L):4d} buys {sol(L):7.2f} SOL  runners {c['runner']:3d} rugs {c['rug']:3d} duds {c['dud']:3d} won {sum(e['ret']['h20']>0 for e in L)}")
print('\nMEDIAN READING AT THE BUY: runners (peak >=3x) vs rugs (lost >80%) vs the rest — all HIT buys')
K={k:[e for e in E if kind(e)==k] for k in ('runner','rug','dud','mid')}
for n,f in F.items():
  row=[]
  for k in ('runner','rug','dud'):
    v=[f(e) for e in K[k] if f(e) is not None];row.append(('%.3g'%st.median(v)) if v else '-')
  print(f"{n:20s} runner {row[0]:>9s} | rug {row[1]:>9s} | dud {row[2]:>9s}")
# split test on HIT50-NOW + all HIT: line at first-half median, keep low or high side, judged on second half
def test(L,label):
  L=sorted(L,key=lambda e:e['t']);mid=L[len(L)//2]['t'];h1=[e for e in L if e['t']<mid];h2=[e for e in L if e['t']>=mid]
  print(f'\nSPLITS — {label} ({len(L)} buys, halves {sol(h1):.2f} / {sol(h2):.2f}); line = first-half median; SOL / runners / rugs per side')
  out=[]
  for n,f in F.items():
    v=[f(e) for e in h1 if f(e) is not None]
    if len(v)<20: continue
    md=st.median(v)
    def side(H,lo):
      S=[e for e in H if f(e) is not None and ((f(e)<md) if lo else (f(e)>=md))];return S
    r=[]
    for lo in (True,False):
      a,b=side(h1,lo),side(h2,lo);r.append((sol(a),sol(b),sum(kind(e)=='runner' for e in a+b),sum(kind(e)=='rug' for e in a+b),len(a)+len(b)))
    both=[('LOW',r[0]),('HIGH',r[1])];
    good=[s for s,x in both if x[0]>0 and x[1]>0]
    print(f"{n:20s} line {md:<9.3g} low: {r[0][0]:6.2f}/{r[0][1]:6.2f} run {r[0][2]:2d} rug {r[0][3]:2d} n{r[0][4]:3d} | high: {r[1][0]:6.2f}/{r[1][1]:6.2f} run {r[1][2]:2d} rug {r[1][3]:2d} n{r[1][4]:3d}"+(f"   <- {good[0]} side positive in BOTH halves" if good else ''))
test([e for e in E if e['fam'][0]=='HIT50-NOW'],'HIT50-NOW')
test(E,'ALL HIT books')
srt=sorted(E,key=lambda e:-e['ret']['h20'])
print('\nBEST 12:');[print(f"  {e['sym']:12s} {e['fam'][0]:10s} {100*e['ret']['h20']:+5.0f}% peak {e['max']:.2f}x top10 {g(e,'top10')} snip {g(e,'snip')} bund {g(e,'bund')} fees {g(e,'fees') and round(g(e,'fees'),1)} sells {m(e,'sells')}") for e in srt[:12]]
print('WORST 12:');[print(f"  {e['sym']:12s} {e['fam'][0]:10s} {100*e['ret']['h20']:+5.0f}% peak {e['max']:.2f}x top10 {g(e,'top10')} snip {g(e,'snip')} bund {g(e,'bund')} fees {g(e,'fees') and round(g(e,'fees'),1)} sells {m(e,'sells')}") for e in srt[-12:]]
print('\nCOMBINATIONS on HIT50-NOW (both halves, runners kept of 38, rugs kept of 41, without best 3)')
H=sorted([e for e in E if e['fam'][0]=='HIT50-NOW'],key=lambda e:e['t']);mid=H[len(H)//2]['t']
def nz(x):return x is not None
R={'everything':lambda e:True,
 'NORMAL (sells<2500 & top10<35%)':lambda e:nz(m(e,'sells')) and nz(g(e,'top10')) and m(e,'sells')<2500 and g(e,'top10')<0.35,
 'NORMAL & snipers<0.58%':lambda e:nz(m(e,'sells')) and nz(g(e,'top10')) and nz(g(e,'snip')) and m(e,'sells')<2500 and g(e,'top10')<0.35 and g(e,'snip')<0.0058,
 'sells<1700':lambda e:nz(m(e,'sells')) and m(e,'sells')<1700,
 'fresh>=6.3%':lambda e:nz(g(e,'fresh')) and g(e,'fresh')>=0.063,
 'NORMAL & fresh>=6.3%':lambda e:nz(m(e,'sells')) and nz(g(e,'top10')) and nz(g(e,'fresh')) and m(e,'sells')<2500 and g(e,'top10')<0.35 and g(e,'fresh')>=0.063,
 'NORMAL & fees>=1.46':lambda e:nz(m(e,'sells')) and nz(g(e,'top10')) and nz(g(e,'fees')) and m(e,'sells')<2500 and g(e,'top10')<0.35 and g(e,'fees')>=1.46,
 'NORMAL & bot wallets>=47%':lambda e:nz(m(e,'sells')) and nz(g(e,'top10')) and nz(g(e,'bot')) and m(e,'sells')<2500 and g(e,'top10')<0.35 and g(e,'bot')>=0.47,
 'sells<2500 & phishing<6.7%':lambda e:nz(m(e,'sells')) and nz(g(e,'phish')) and m(e,'sells')<2500 and g(e,'phish')<0.0666,
}
for n,f in R.items():
  L=[e for e in H if f(e)];a=[e for e in L if e['t']<mid];b=[e for e in L if e['t']>=mid];s=sorted(L,key=lambda e:-e['ret']['h20'])
  print(f"{n:36s} n{len(L):4d} {sol(L):7.2f} SOL  halves {sol(a):6.2f}/{sol(b):6.2f}  runners {sum(kind(e)=='runner' for e in L):2d}/38 rugs {sum(kind(e)=='rug' for e in L):2d}/41  w/o best3 {sol(L)-sol(s[:3]):6.2f}  per buy {sol(L)/max(1,len(L)):+.3f}")
