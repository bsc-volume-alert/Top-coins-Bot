import runpy, random, collections, sys, io, contextlib
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    g = runpy.run_path('earlymig_analyze.py', run_name='x')
R, S, BAND, at, fl, day, EXN = g['R'], g['S'], g['BAND'], g['at'], g['fl'], g['day'], g['EXN']
devsold20 = g['devsold20']; T1, T2 = g['T1'], g['T2']; d2060 = g['d2060']
rows = [r for r in R if r['cut'] == 60 and BAND(r)]
filt = lambda r: r['c']['tw'] == 'link' and devsold20(r) == 'sold nothing'
trig = lambda r: filt(r) and d2060(r) is not None and d2060(r)[0] >= T1 and d2060(r)[1] >= T2
tr = [r for r in rows if trig(r)]
print('TRIGGER n', len(tr), 'scored', sum(r['ex']['A0'] is not None for r in tr), 'unscored why', collections.Counter(r['k'].get('exit_why') for r in tr if r['ex']['A0'] is None))
for ex in EXN:
    print(ex, ' '.join(f"{h}:{100*(S([r for r in tr if h=='all' or r['half']==h], ex, 0.07)['net'] or 0):+.1f}%" for h in ('early','late','all')))
byd = collections.defaultdict(list)
for r in tr: byd[day(r['c'])].append(r)
print('by day @7% A0:', ' · '.join(f"{d} n{len(v)} {100*(S(v)['net'] or 0):+.0f}%" for d, v in sorted(byd.items(), key=lambda x: x[0][3:]+x[0][:2])))
# unweighted stats
sc = [r for r in tr if r['ex']['A0'] is not None]
un = [r['ex']['A0']*(1-0.035)-1.035 for r in sc]
print('unweighted mean net@7%', round(100*sum(un)/len(un),1), 'median', round(100*sorted(un)[len(un)//2],1), 'wins', sum(x>0 for x in un), 'of', len(un))
print('graduated (unweighted)', sum(r['grad'] for r in tr), 'of', len(tr), '· pool-seen', sum(r['c']['pool'] for r in tr))
# bootstrap by day-cluster and coin
random.seed(1)
days = list(byd)
bs=[]
for _ in range(2000):
    pick=[r for d in random.choices(days,k=len(days)) for r in byd[d]]
    s=S(pick); bs.append(s['net'] if s and s['net'] is not None else 0)
bs.sort(); print('bootstrap by day 90% CI net@7%:', round(100*bs[100],1), '→', round(100*bs[1900],1))
bs=[]
for _ in range(2000):
    pick=random.choices(tr,k=len(tr)); s=S(pick); bs.append(s['net'] if s and s['net'] is not None else 0)
bs.sort(); print('bootstrap by coin 90% CI net@7%:', round(100*bs[100],1), '→', round(100*bs[1900],1))
# without the 5 best trades
best=sorted(sc,key=lambda r:-r['ex']['A0'])[:5]; rest=[r for r in tr if r not in best]
print('without the 5 best:', round(100*(S(rest)['net'] or 0),1))
# weighted only among non-pool coins (the heavy weights)
print('non-pool coins in trigger', sum(not r['c']['pool'] for r in tr), 'net@7%', round(100*(S([r for r in tr if not r['c']['pool']])['net'] or 0),1), '· pool coins', round(100*(S([r for r in tr if r['c']['pool']])['net'] or 0),1))
