import json,random,datetime as dt,statistics as st
L=json.load(open('live/entries.json'))['entries']
E=[e for e in L if e.get('status')=='filled' and e.get('ret')]
for e in E: e['fam']=e.get('fam') or []
UK=lambda t: dt.datetime.utcfromtimestamp(t).strftime('%d %b %H:%M')
NEW=['NEW-5M','NEW-10M','NEW-15M','NEW-20M']; HIT=['HIT50-NOW','HIT50-5M','HIT50-10M','HIT100-NOW','HIT100-5M','HIT100-10M']
def g(e,k): return (e.get('gate') or {}).get(k)
def m(e,k): return (e.get('mk') or {}).get(k)
def has(*v): return all(x is not None for x in v)
def p10k(e):
  f,v=g(e,'fees'),m(e,'vol'); return 1e4*f/v if f is not None and v else None
def h50(e):
  s=m(e,'sells') if m(e,'win')=='1h' else None; t=g(e,'top10')
  a=s is not None and s>=2500; b=t is not None and t>=0.35
  if (s is not None and s>=5000) or (a and b): return 'danger'
  if a or b or s is None or t is None: return 'risky'
  return 'normal'
T=lambda d,h,mi=0: dt.datetime(2026,11,d,h,mi).timestamp()+0  # UK=UTC in Nov
V=[('TOP10-16-20',NEW,False,lambda e:has(g(e,'top10')) and g(e,'top10')<0.20,T(27,14,31)),
 ('5M-H300',['NEW-5M'],False,lambda e:has(m(e,'holders')) and m(e,'holders')>=300,T(27,14,31)),
 ('20M-FEE1',['NEW-20M'],False,lambda e:(p10k(e) or -1)>=1,T(27,14,31)),
 ('5M-LOWCONC',['NEW-5M'],False,lambda e:has(g(e,'top10'),g(e,'bund')) and g(e,'top10')<0.22 and g(e,'bund')<0.35,T(27,14,31)),
 ('5M-LOWCONC-SNIP',['NEW-5M'],False,lambda e:has(g(e,'top10'),g(e,'bund'),g(e,'snip')) and g(e,'top10')<0.22 and g(e,'bund')<0.35 and g(e,'snip')>0.07,T(27,14,31)),
 ('LIQUID-SMALLCAP',NEW,True,lambda e:has(e.get('mc'),m(e,'liq'),g(e,'top10')) and 10000<e['mc']<20000 and m(e,'liq')>=6000 and 0.20<=g(e,'top10')<0.24,T(27,14,31)),
 ('BUNDLED-RUNNER',NEW,True,lambda e:has(g(e,'bund'),g(e,'ins'),m(e,'buys')) and (m(e,'sells') or 0)>0 and g(e,'bund')<0.40 and g(e,'ins')>=0.01 and m(e,'buys')/m(e,'sells')<1.4,T(27,14,31)),
 ('5M-FEE107',['NEW-5M'],False,lambda e:(p10k(e) or -1)>=1.07,T(30,0,51)),
 ('5M-FEE100',['NEW-5M'],False,lambda e:(p10k(e) or -1)>=1.0,T(30,0,51)),
 ('HIT50-NOW-FEE2',['HIT50-NOW'],False,lambda e:has(g(e,'fees')) and g(e,'fees')>=2,T(27,16,25)),
 ('HIT-ALL-FEE2',HIT,False,lambda e:has(g(e,'fees')) and g(e,'fees')>=2,T(27,16,25)),
 ('HIT50-NORMAL',['HIT50-NOW'],False,lambda e:h50(e)=='normal',T(29,3,44)),
 ('HIT50-RISKY',['HIT50-NOW'],False,lambda e:h50(e)=='risky',T(29,3,44)),
 ('HIT50-DANGER',['HIT50-NOW'],False,lambda e:h50(e)=='danger',T(29,3,44)),
 ('HIT50-A-TEST',['HIT50-NOW'],False,lambda e:h50(e)=='normal' and has(g(e,'snip')) and g(e,'snip')<0.0044,T(29,23,40)),
]
R3=lambda e:(e.get('max') or 0)>=3
R100=lambda e:(e.get('max') or 0)*(e.get('mc') or 0)>=100000
RUG=lambda e:(e['ret'].get('t20') if e['ret'].get('t20') is not None else 0)<=-0.5
r=lambda e,k='h20':e['ret'].get(k)
def rows(of,first,test=None):
  out=[];seen=set()
  for e in sorted([e for e in E if set(e['fam'])&set(of)],key=lambda e:e['t']):
    if test and not test(e): continue
    if first:
      if e['mint'] in seen: continue
      seen.add(e['mint'])
    out.append(e)
  return out
def S(rs,k='h20'): v=[r(e,k) for e in rs if r(e,k) is not None]; return sum(v)*.5
def line(rs):
  if not rs: return "0 buys"
  v=sorted(r(e,'h20') for e in rs if r(e,'h20') is not None)
  return f"{len(rs)} buys h20 {S(rs):+.2f} t20 {S(rs,'t20'):+.2f} (no best3 {S(rs)-sum(v[-3:])*.5:+.2f}) | 3x+ {sum(map(R3,rs))} | $100K {sum(map(R100,rs))} | rugs {sum(map(RUG,rs))}"
rep=[]
P=lambda *a: rep.append(' '.join(str(x) for x in a))
P("VIEW REVIEW — live data to",UK(max(e['t'] for e in E)),"UK;",len(E),"filled buys. runner = peak ≥3× after the buy (also: reached $100K); rug = lost ≥50% even on the 20% trailing stop. 0.5 SOL a buy; h20 = half at 2× + 20% trail (wallet rule).")
P("A view is a SUBSET of its book: it can never catch a runner its book did not buy. The questions are: of the book's runners, how many does it KEEP; of the book's rugs, how many does it CUT; and is that better than a random pick of the same size?")
for name,of,first,test,t0 in V:
  par=rows(of,first); vw=rows(of,first,test); out=[e for e in par if e not in vw]
  P(f"\n== {name} (of {'+'.join(of)}{', first buy per coin' if first else ''}; made {UK(t0)}) ==")
  for lab,lo,hi in (("whole history",0,9e12),("before it was made",0,t0),("AFTER it was made (the real test)",t0,9e12)):
    pp=[e for e in par if lo<=e['t']<hi]; vv=[e for e in vw if lo<=e['t']<hi]; oo=[e for e in out if lo<=e['t']<hi]
    if not pp: continue
    kr=sum(map(R3,vv)); pr=sum(map(R3,pp)); ku=sum(map(RUG,vv)); pu=sum(map(RUG,pp)); share=len(vv)/len(pp)
    # random baseline: chance a random subset of same size keeps >= kr runners and <= ku rugs
    random.seed(1); better=0
    for _ in range(2000):
      s=random.sample(pp,len(vv)); 
      if sum(map(R3,s))>=kr and sum(map(RUG,s))<=ku and S(s)>=S(vv): better+=1
    P(f"  {lab}: view {line(vv)}")
    P(f"     rest {line(oo)}")
    P(f"     keeps {len(vv)}/{len(pp)} buys ({share*100:.0f}%), runners {kr}/{pr} ({(kr/pr*100 if pr else 0):.0f}%), rugs {ku}/{pu} ({(ku/pu*100 if pu else 0):.0f}%) · random picks of the same size as good or better: {better/20:.1f}%")
  if name in ('LIQUID-SMALLCAP','BUNDLED-RUNNER','5M-LOWCONC-SNIP','HIT50-A-TEST','5M-H300','20M-FEE1'):
    P("     after-made buys:",[(e.get('sym') or e['mint'][:6],UK(e['t'])[3:],f"{(e.get('max') or 0):.1f}x",f"{r(e)*100:+.0f}%") for e in vw if e['t']>=t0][:25])
open('view_review.txt','w').write('\n'.join(rep)); print('\n'.join(rep))
