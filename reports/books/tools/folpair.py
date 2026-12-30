exec(open('folres.py').read().split('# 5. RULE SEARCH')[0])
import itertools, math
P=A  # every follow-up buy (488), time-ordered
h=len(P)//2; TR,TE=P[:h],P[h:]
FS={n:k for n,k in F.items() if n not in ('look = NEW-5M',)}
def thr(PP,k):
  vs=sorted(g(e,k) for e in PP if g(e,k) is not None)
  return [vs[int(q*len(vs))] for q in (0.25,0.5,0.75)] if len(vs)>40 else []
conds=[]
for n,k in FS.items():
  for t in thr(TR,k):
    conds.append((f"{n}<{t:.3g}",lambda e,k=k,t=t:g(e,k) is not None and g(e,k)<t))
    conds.append((f"{n}>={t:.3g}",lambda e,k=k,t=t:g(e,k) is not None and g(e,k)>=t))
conds.append(("look NEW-5M",lambda e:g(e,'x.look5')==1)); conds.append(("look later",lambda e:g(e,'x.look5')==0))
for b in FB: conds.append((b,lambda e,b=b:e['fam'][0]==b))
EXS=['h20','t20','h25','t25','h30','t30','h40','t40','b20','b30','b40','b50']
best=[]
for (n1,f1),(n2,f2) in itertools.combinations(conds,2):
  S=[e for e in TR if f1(e) and f2(e)]
  if len(S)<25: continue
  for k in EXS:
    t=tot(S,k)
    if t>0: best.append((t,n1,n2,k,f1,f2,len(S)))
best.sort(key=lambda x:-x[0])
print("pair rules found on the FIRST half:",len(best),"profitable combos (rule × exit)")
print("top 15 → how they did on the SECOND half (same rule, same exit):")
for t,n1,n2,k,f1,f2,n in best[:15]:
  S2=[e for e in TE if f1(e) and f2(e)]; v=sorted(e['ret'][k] for e in S2 if e['ret'].get(k) is not None)
  print(f"  {n1} & {n2} [{k}] first {t:+.2f} ({n}) → second {tot(S2,k):+.2f} ({len(S2)}) no-best3 {tot(S2,k)-sum(v[-3:])*.5:+.2f}")
pos=sum(1 for t,n1,n2,k,f1,f2,n in best[:200] if tot([e for e in TE if f1(e) and f2(e)],k)>0)
print(f"of the top 200 first-half combos, {pos} stayed positive on the second half")
# how many second-half-positive would chance give? shuffle once
import random
random.seed(1); 
# runner model: simple score = count of readings on the runner side of the median (learned on first half), test second half
W1=[e for e in TR]; run=lambda e:(e.get('max') or 0)>=3
sides=[]
for n,k in FS.items():
  a=[g(e,k) for e in W1 if run(e) and g(e,k) is not None]; b=[g(e,k) for e in W1 if not run(e) and g(e,k) is not None]
  if len(a)>5 and len(b)>20: sides.append((k,st.median(a),st.median(b)))
def score(e): return sum(1 for k,ma,mb in sides if g(e,k) is not None and ((g(e,k)>=(ma+mb)/2) == (ma>mb)))
for cut in range(len(sides)//2, len(sides)):
  S1=[e for e in TR if score(e)>=cut]; S2=[e for e in TE if score(e)>=cut]
  if len(S1)<20: break
  print(f"  runner-score >= {cut}: first {tot(S1,'h20'):+.2f} ({len(S1)}, runners {sum(run(e) for e in S1)}) → second {tot(S2,'h20'):+.2f} ({len(S2)}, runners {sum(run(e) for e in S2)})")
print("\nthe ones that stayed positive:")
for t,n1,n2,k,f1,f2,n in best[:200]:
  S2=[e for e in TE if f1(e) and f2(e)]; v=sorted(e['ret'][k] for e in S2 if e['ret'].get(k) is not None); t2=tot(S2,k)
  if t2>0: print(f"  {n1} & {n2} [{k}] first {t:+.2f} ({n}) → second {t2:+.2f} ({len(S2)}) no-best3 {t2-sum(v[-3:])*.5:+.2f}")
