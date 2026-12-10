import csv,io,json,datetime,zoneinfo
S='/tmp/claude-0/-home-claude/b095fca5-f260-503e-ace1-32c9da5e522a/scratchpad/'
pub={e['id']:e for e in json.load(open(S+'ent2.json'))['entries']}
allf=sorted([e for e in pub.values() if e['status']=='filled'],key=lambda e:e['id'])
first={}
for e in allf: first.setdefault(e['mint'],e['id'])
EX=[p+s for p in 'thb' for s in ['20','25','30','40','50','60','65','70']]
UK=zoneinfo.ZoneInfo('Europe/London'); rows=[]
for fn in ('ax1','ax2','ax3','ax4','ax5','ax6','ax7'):
  L=[l for l in open(S+fn+'.txt').read().splitlines() if l and not l.startswith('job ') and not l.startswith('finished')]
  for r in csv.DictReader(io.StringIO('\n'.join(L))):
    p=pub.get(int(r['id']))
    if not p: continue
    d={'book':r['book'],'id':r['id'],'time_uk':datetime.datetime.fromtimestamp(int(r['t']),UK).strftime('%d %b %H:%M'),'sym':r['sym'],'mint':p['mint'],'wallet_first':int(first[p['mint']]==p['id']),'peak_multiple_after_buy':p.get('max')}
    for k,v in r.items():
      if k in ('book','id','mint','sym','max','t20','h20','peak_held_t20','hold_s_t20','hand_net_sol'): continue
      d[k]=v
    rows_=[x for x in (p.get('sale') or {}).get('rows',[]) if x.get('k')=='t20']
    d['t20_peak_while_held']=rows_[0].get('peak') if rows_ else ''; d['t20_hold_s']=rows_[0].get('hold_s') if rows_ else ''
    for k in EX: d['ret_'+k]=p['ret'].get(k)
    rows.append(d)
rows.sort(key=lambda d:int(d['t']))
keys=list(rows[0].keys())
with open(S+'ALL_books_buys.csv','w',newline='') as f:
  w=csv.DictWriter(f,fieldnames=keys,extrasaction='ignore'); w.writeheader()
  for d in rows: w.writerow({k:('' if d.get(k) is None else d.get(k)) for k in keys})
print(len(rows),'rows',len(keys),'cols')
# per-book summary
import collections
fl=lambda v: None if v in ('',None) else float(v)
by=collections.defaultdict(list)
for d in rows: by[d['book']].append(d)
print('book|buys|first|3x+|duds<1.5|rugs t20<-80%|t20 (h1/h2)|h20 (h1/h2)|best exit|wallet-first h20|hand sold (mult range)')
for b,L in sorted(by.items(),key=lambda x:-len(x[1])):
  H=len(L)//2; s=lambda k,LL: sum(fl(d['ret_'+k]) for d in LL if fl(d['ret_'+k]) is not None)*.5
  best=max(EX,key=lambda k:s(k,L)); pk=lambda d: fl(d['peak_multiple_after_buy']) or 0
  hs=[d for d in L if int(d['hand_sales'] or 0)>0]; mm=[fl(d['hand_mult_avg']) for d in hs if fl(d['hand_mult_avg'])]
  print(f"{b}|{len(L)}|{sum(d['wallet_first'] for d in L)}|{sum(1 for d in L if pk(d)>=3)}|{sum(1 for d in L if pk(d)<1.5)}|{sum(1 for d in L if (fl(d['ret_t20']) or 0)<-0.8)}|{s('t20',L):+.2f} ({s('t20',L[:H]):+.2f}/{s('t20',L[H:]):+.2f})|{s('h20',L):+.2f} ({s('h20',L[:H]):+.2f}/{s('h20',L[H:]):+.2f})|{best} {s(best,L):+.2f}|{s('h20',[d for d in L if d['wallet_first']]):+.2f}|{len(hs)} ({min(mm) if mm else 0:.1f}-{max(mm) if mm else 0:.1f}x)")
W=[d for d in rows if d['wallet_first']]; H=len(W)//2
print('WALLET first buys',len(W),'h20',round(sum(fl(d['ret_h20']) or 0 for d in W)*.5,2),'halves',round(sum(fl(d['ret_h20']) or 0 for d in W[:H])*.5,2),round(sum(fl(d['ret_h20']) or 0 for d in W[H:])*.5,2))
