exec(open('viewrev.py').read().split('rep=[]')[0])
import itertools
out=[];P=lambda *a: out.append(' '.join(str(x) for x in a))
FE={'top10':lambda e:g(e,'top10'),'bundlers':lambda e:g(e,'bund'),'snipers':lambda e:g(e,'snip'),'insiders':lambda e:g(e,'ins'),'phishing':lambda e:g(e,'phish'),'bot wallets':lambda e:g(e,'bot'),'fresh wallets':lambda e:g(e,'fresh'),'fees SOL':lambda e:g(e,'fees'),'fees/$10K vol':p10k,'GMGN holders':lambda e:g(e,'holders'),'GMGN liq':lambda e:g(e,'gliq'),'mc at buy':lambda e:e.get('mc'),'Jup vol 1h':lambda e:m(e,'vol'),'Jup sells 1h':lambda e:m(e,'sells') if m(e,'win')=='1h' else None,'Jup buys/sells':lambda e:(m(e,'buys')/m(e,'sells')) if m(e,'buys') and m(e,'sells') else None,'traders':lambda e:m(e,'traders'),'net buyers':lambda e:m(e,'netb'),'organic score':lambda e:m(e,'org'),'Jup holders':lambda e:m(e,'holders'),'Jup liq':lambda e:m(e,'liq'),'vol 5m':lambda e:m(e,'v5'),'vol/mc':lambda e:m(e,'vmc'),'twitter':lambda e:(1 if g(e,'tw') else 0) if g(e,'tw') is not None else None,'hour UK':lambda e:dt.datetime.utcfromtimestamp(e['t']).hour}
def study(name,rs):
  rs=sorted(rs,key=lambda e:e['t']); n=len(rs); pr=sum(map(R3,rs)); pu=sum(map(RUG,rs)); p1=sum(map(R100,rs))
  P(f"\n######## {name}: {n} buys {UK(rs[0]['t'])} → {UK(rs[-1]['t'])} · {line(rs)}")
  th=[rs[i*n//3:(i+1)*n//3] for i in range(3)]
  P("  time thirds h20:",' / '.join(f"{S(x):+.2f} ({sum(map(R3,x))}R {sum(map(RUG,x))}rug)" for x in th))
  P("  MEDIANS            runners(3x+)   rugs        rest")
  for k,fn in FE.items():
    def md(S_):
      v=[fn(e) for e in S_ if fn(e) is not None]; return f"{st.median(v):.3g}" if v else '-'
    P(f"   {k:16s} {md([e for e in rs if R3(e)]):>12s} {md([e for e in rs if RUG(e)]):>10s} {md([e for e in rs if not R3(e) and not RUG(e)]):>10s}")
  P("  QUINTILES: range | buys | runners kept | rugs | h20  (book: runner rate %.0f%%, rug rate %.0f%%)"%(100*pr/n,100*pu/n))
  for k,fn in FE.items():
    v=sorted([(fn(e),e) for e in rs if fn(e) is not None],key=lambda x:x[0])
    if len(v)<50 or k=='twitter': continue
    q=[v[i*len(v)//5:(i+1)*len(v)//5] for i in range(5)]
    P(f"   {k:15s}| "+" | ".join(f"{b[0][0]:.3g}–{b[-1][0]:.3g}: {len(b)} {sum(R3(e) for _,e in b)}R {sum(RUG(e) for _,e in b)}rug {S([e for _,e in b]):+.1f}" for b in q))
  tw=[e for e in rs if g(e,'tw') is not None]
  for lab,S_ in (("twitter yes",[e for e in tw if g(e,'tw')]),("twitter no",[e for e in tw if not g(e,'tw')])): P(f"   {lab}: {line(S_)}")
  # rule search: first half fit, second half test, with shuffle
  h=n//2; TR,TE=rs[:h],rs[h:]
  conds=[]
  for k,fn in FE.items():
    vs=sorted(fn(e) for e in TR if fn(e) is not None)
    if len(vs)<40 or k=='twitter': continue
    for q in (0.2,0.4,0.6,0.8):
      t=vs[int(q*len(vs))]
      conds.append((f"{k}<{t:.3g}",lambda e,fn=fn,t=t:fn(e) is not None and fn(e)<t)); conds.append((f"{k}>={t:.3g}",lambda e,fn=fn,t=t:fn(e) is not None and fn(e)>=t))
  def search(TR):
    best=[]
    for c in conds:
      s=[e for e in TR if c[1](e)]
      if len(s)>=max(15,len(TR)//10): best.append((S(s),c[0],None,c[1],None))
    for c1,c2 in itertools.combinations(conds,2):
      s=[e for e in TR if c1[1](e) and c2[1](e)]
      if len(s)>=max(15,len(TR)//10): best.append((S(s),c1[0],c2[0],c1[1],c2[1]))
    return sorted(best,key=lambda x:-x[0])
  B=search(TR)
  P(f"  RULES fitted on first half ({len(TR)} buys, to {UK(TR[-1]['t'])}) → second half ({len(TE)}); base h20 {S(TR):+.2f} → {S(TE):+.2f}")
  for t,a,b,f1,f2 in B[:8]:
    s2=[e for e in TE if f1(e) and (f2 is None or f2(e))]
    P(f"   {a}{' & '+b if b else ''}: first {t:+.2f} → second {line(s2)}")
  pos=sum(1 for t,a,b,f1,f2 in B[:50] if S([e for e in TE if f1(e) and (f2 is None or f2(e))])>0)
  import random
  cnt=[]
  for seed in range(5):
    random.seed(seed); outs=[(e['ret'],e.get('max')) for e in rs]; random.shuffle(outs)
    sh=[dict(e,ret=o[0],max=o[1]) for e,o in zip(rs,outs)]
    Bs=search(sh[:h])[:50]; cnt.append(sum(1 for t,a,b,f1,f2 in Bs if S([e for e in sh[h:] if f1(e) and (f2 is None or f2(e))])>0))
  P(f"   of the top 50 first-half rules, {pos} positive on the second half; shuffled outcomes (5 runs): {cnt}")
NEWF=rows(NEW,True); H50=rows(['HIT50-NOW'],False)
study("NEW books, each coin's first new-coin buy",NEWF)
study("HIT50-NOW, every buy",H50)
# HIT: screen and fee combos, after 27 Nov 16:25
P("\n######## HIT50-NOW: the live SLEEP screen and fee combinations (all history / since 29 Nov 03:44)")
scr=lambda e:(m(e,'sells') is not None and m(e,'win')=='1h' and m(e,'sells')<2500) and (g(e,'top10') is not None and 0.14<=g(e,'top10')<0.35)
for lab,fn in (("all",lambda e:True),("SLEEP screen (sells<2,500, top10 14–35%)",scr),("screen + fees>=2 SOL",lambda e:scr(e) and (g(e,'fees') or 0)>=2),("fees>=2 SOL only",lambda e:(g(e,'fees') or 0)>=2),("fees<2 SOL",lambda e:g(e,'fees') is not None and g(e,'fees')<2),("screen but fees<2",lambda e:scr(e) and g(e,'fees') is not None and g(e,'fees')<2)):
  a=[e for e in H50 if fn(e)]; b=[e for e in a if e['t']>=T(29,3,44)]
  P(f"   {lab:42s} all: {line(a)}\n   {'':42s} since 29 Nov 03:44: {line(b)}")
open('reading_research.txt','w').write('\n'.join(out)); print('\n'.join(out))
