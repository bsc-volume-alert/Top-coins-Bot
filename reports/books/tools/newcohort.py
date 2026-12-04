# FROZEN COHORT: NEW-book filled entries with id <= 2940 (last buy 29 Nov 23:29 UK). One list; every table from it.
import json,datetime,statistics as st
E=json.load(open('live/entries.json')); L=E['entries'] if isinstance(E,dict) else E
CUT=datetime.datetime(2026,11,27,14,34,tzinfo=datetime.timezone.utc).timestamp(); MAXID=2940
N=sorted([e for e in L if int(e['id'])<=MAXID and e['status']=='filled' and any(f.startswith('NEW-') for f in e['fam']) and e.get('ret',{}).get('h20') is not None],key=lambda e:int(e['id']))
def f(e,s,k):
  v=(e.get(s) or {}).get(k); return float(v) if isinstance(v,(int,float)) and not isinstance(v,bool) else None
def fp(e):
  a,b=f(e,'gate','fees'),f(e,'mk','vol'); return 1e4*a/b if a and b else None
def firsts(P):
  d={}
  for e in P: d.setdefault(e['mint'],e)
  return list(d.values())
def row(lab,P):
  v=[e['ret']['h20'] for e in P]; s=sorted(v); h=len(v)//2; t=sum(v)*.5
  run=sum((e.get('max') or 0)>=3 for e in P)
  print(f"  {lab:34s} {len(P):4d} {t:+7.2f} halves {sum(v[:h])*.5:+6.2f}/{sum(v[h:])*.5:+6.2f} no-best3 {t-sum(s[-3:])*.5:+7.2f} avg {st.mean(v)*100 if v else 0:+6.1f}% runners {run:3d} ({run/len(P)*100 if P else 0:.1f}%) rugs {sum(x<=-.5 for x in v)}")
for per,P in (("AFTER rule change",[e for e in N if e['t']>=CUT]),("BEFORE rule change",[e for e in N if e['t']<CUT])):
  W=firsts(P); nr=[e for e in W if fp(e) is None]
  print(f"\n== {per}: first NEW buy per coin = {len(W)} coins (ratio unknown {len(nr)}); every buy = {len(P)}")
  row("all",W); row("ratio >= 1.07",[e for e in W if (fp(e) or 0)>=1.07]); row("ratio < 1.07 (incl. unknown)",[e for e in W if (fp(e) or 0)<1.07])
  row("ratio >= 1.0",[e for e in W if (fp(e) or 0)>=1.0]); row("band 1.0 to <1.07",[e for e in W if 1.0<=(fp(e) or 0)<1.07])
  for b in ('NEW-5M','NEW-10M','NEW-15M','NEW-20M'):
    B=[e for e in P if e['fam'][0]==b]; row(b+" every buy >=1.07",[e for e in B if (fp(e) or 0)>=1.07]); row(b+" every buy <1.07",[e for e in B if (fp(e) or 0)<1.07])
  for lab,fn in (("runners",lambda e:(e.get('max') or 0)>=3),("1.5-3x",lambda e:1.5<=(e.get('max') or 0)<3),("never 1.5x",lambda e:(e.get('max') or 0)<1.5)):
    k=[e for e in W if (fp(e) or 0)>=1.07 and fn(e)]; r=[e for e in W if (fp(e) or 0)<1.07 and fn(e)]
    print(f"  {lab:11s} kept n={len(k):3d} avg {st.mean([e['ret']['h20'] for e in k])*100:+.1f}% | rejected n={len(r):3d} avg {st.mean([e['ret']['h20'] for e in r])*100:+.1f}%")
  from collections import Counter
  print("  first NEW buy per coin, by book:",dict(Counter(e['fam'][0] for e in W)))
print("\ncohort ids:",int(N[0]['id']),"…",int(N[-1]['id']),"| entries:",len(N))
json.dump([int(e['id']) for e in N],open('wt/reports/books/exports/NEW_cohort_ids_2940.json','w'))
