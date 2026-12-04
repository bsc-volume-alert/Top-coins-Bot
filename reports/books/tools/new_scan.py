import json,sys
j=json.load(open('/tmp/claude-0/-home-claude/b095fca5-f260-503e-ace1-32c9da5e522a/scratchpad/ent2.json'))
B=sys.argv[1]; K=sys.argv[2] if len(sys.argv)>2 else 'h20'
E=sorted([e for e in j['entries'] if e['status']=='filled' and e['fam'][0]==B and e['ret'].get(K) is not None],key=lambda e:e['t'])
H=len(E)//2
for i,e in enumerate(E): e['_h']=0 if i<H else 1
def g(e,p):
  o=e
  for k in p.split('.'):
    if not isinstance(o,dict): return None
    o=o.get(k)
  return o if isinstance(o,(int,float)) and not isinstance(o,bool) else None
F=['mc','holders','liq_buy','liq0','hc5','traders5','b1','b5','v5','top5','mk.liq','mk.vol','mk.vmc','mk.buys','mk.sells','mk.traders','mk.netb','mk.holders','mk.org','mk.v5','gate.top10','gate.bund','gate.ins','gate.snip','gate.fees','gate.phish','gate.bot','gate.fresh','gate.gliq','gate.ath','gate.holders','audit.ok','delay']
base=sum(e['ret'][K] for e in E)*.5; R3=sum(1 for e in E if (e.get('max') or 0)>=3)
print(B,K,'n',len(E),'base',round(base,2),'runners3x',R3)
print('field coverage:',{f:sum(1 for e in E if g(e,f) is not None) for f in F})
rows=[]
for f in F:
  v=sorted([(g(e,f),e) for e in E if g(e,f) is not None],key=lambda x:x[0])
  if len(v)<len(E)*0.6: continue
  for q in (0.2,0.33,0.5,0.67,0.8):
    th=v[int(len(v)*q)][0]
    for side in ('<','>='):
      keep=[e for x,e in v if (x<th if side=='<' else x>=th)]
      if len(keep)<len(E)*0.25: continue
      h=[sum(e['ret'][K] for e in keep if e['_h']==k)*.5 for k in (0,1)]
      lost3=sum(1 for x,e in v if (e.get('max') or 0)>=3 and not (x<th if side=='<' else x>=th))
      rows.append((h[0]+h[1],f,side,round(th,4),len(keep),round(h[0],2),round(h[1],2),lost3,round((h[0]+h[1])/len(keep)/.5*100,1)))
rows.sort(reverse=True)
print('total|field|side|thr|kept|h1|h2|3x runners dropped|avg%')
for r in [r for r in rows if r[5]>0 and r[6]>0][:15]: print(r)
print('-- best regardless of halves --')
for r in rows[:8]: print(r)
