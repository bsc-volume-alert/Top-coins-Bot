exec(open('newres.py').read().split('F={')[0])
def fp(e):
  f,v=g(e,'gate.fees'),g(e,'mk.vol'); return 1e4*f/v if f and v else None
OLD=[e for e in N if e['t']<CUT]; oldfirst={}
for e in OLD: oldfirst.setdefault(e['mint'],e)
OW=list(oldfirst.values())
def rep(lab,P,fn):
  S=[e for e in P if fn(e)]; X=[e for e in P if not fn(e)]
  print(f"  {lab:44s} kept: {line(S)}\n  {'':44s} out : {line(X)}")
for thr in (1.0,1.07):
  r=lambda e,t=thr:(fp(e) or 0)>=t
  print(f"\n### fees per $10K of 1-h volume >= {thr}")
  rep("since rule change, first buy per coin",W,r)
  rep("since rule change, every buy (4 books)",R,r)
  rep("BEFORE rule change (25–27 Nov), first buy",OW,r)
  for b in ('NEW-5M','NEW-10M','NEW-15M','NEW-20M'): rep("  "+b+" since rule change",[e for e in R if e['fam'][0]==b],r)
  # exits on kept
  S=[e for e in W if r(e)]
  print("  exits on kept first buys:",", ".join(f"{k} {sol(S,k)[0]:+.2f}" for k in ('h20','t20','h25','h30','t30','h40','b20','b30')))
r=lambda e:(fp(e) or 0)>=1.0
print("\n### combos on first buys since the rule change (fees/10K >= 1.0 plus):")
for lab,fn in [("+ bundlers >= 41%",lambda e:(g(e,'gate.bund') or 0)>=0.41),("+ bot wallets >= 54%",lambda e:(g(e,'gate.bot') or 0)>=0.54),("+ fresh wallets < 12.6%",lambda e:(g(e,'gate.fresh') or 1)<0.126),("+ snipers < 22%",lambda e:(g(e,'gate.snip') or 0)<0.22)]:
  print(" ",lab); rep("",W,lambda e,fn=fn:r(e) and fn(e)); rep("(before rule change)",OW,lambda e,fn=fn:r(e) and fn(e))
# where does the money go: runners vs losers summary on first buys
print("\n### first buys since rule change by outcome (h20):")
for lab,fn in [("runner >=3x",lambda e:(e.get('max') or 0)>=3),("1.5–3x",lambda e:1.5<=(e.get('max') or 0)<3),("never 1.5x",lambda e:(e.get('max') or 0)<1.5)]:
  S=[e for e in W if fn(e)]; v=[e['ret']['h20'] for e in S]
  print(f"  {lab:12s} {len(S):3d} coins  h20 {sum(v)*.5:+.2f} SOL  avg {st.mean(v)*100:+.1f}%  median fees/10K {st.median([fp(e) for e in S if fp(e)]):.2f}  median top10 {st.median([g(e,'gate.top10') for e in S if g(e,'gate.top10') is not None])*100:.1f}%  median bundlers {st.median([g(e,'gate.bund') for e in S if g(e,'gate.bund') is not None])*100:.0f}%")
d=[e for e in W if (e.get('max') or 0)<1.5]; print("  never-1.5x: max while held median",st.median([e['max'] for e in d]),"| share that never rose 10%:",sum(e['max']<1.1 for e in d),"/",len(d))
