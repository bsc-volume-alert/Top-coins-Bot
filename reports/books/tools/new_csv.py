import csv,io,json
S='/tmp/claude-0/-home-claude/b095fca5-f260-503e-ace1-32c9da5e522a/scratchpad/'
pub={e['id']:e for e in json.load(open(S+'ent2.json'))['entries']}
allf=sorted([e for e in pub.values() if e['status']=='filled'],key=lambda e:e['id'])
first={}
for e in allf: first.setdefault(e['mint'],e['id'])
NEWB=['NEW-5M','NEW-10M','NEW-15M','NEW-20M']
newfirst={}
for e in sorted([e for e in allf if e['fam'][0] in NEWB],key=lambda e:(e.get('t'),e['id'])): newfirst.setdefault(e['mint'],e['id'])
EX=[p+s for p in 'thb' for s in ['20','25','30','40','50','60','65','70']]
rows=[];hdr=None
for B,fn in (('NEW-5M','n5.txt'),('NEW-10M','n10.txt'),('NEW-15M','n15.txt'),('NEW-20M','n20.txt')):
  L=[l for l in open(S+fn).read().splitlines() if l and not l.startswith('job ') and not l.startswith('finished')]
  for r in csv.DictReader(io.StringIO('\n'.join(L))):
    p=pub.get(int(r['id']))
    if not p: continue
    r.pop('mint',None)
    rows.append({'book':B,'id':r['id'],'mint':p['mint'],'wallet_first':int(first[p['mint']]==p['id']),'new_combined':int(newfirst.get(p['mint'])==p['id']),'peak_multiple_after_buy':p.get('max'),**{k:v for k,v in r.items() if k not in ('id','max','t20','h20','peak_held_t20','hold_s_t20')},**{'ret_'+k:p['ret'].get(k) for k in EX}})
import datetime,zoneinfo
for r in rows: r['time_uk']=datetime.datetime.fromtimestamp(int(r['t']),zoneinfo.ZoneInfo('Europe/London')).strftime('%d %b %H:%M')
keys=['book','id','time_uk','sym','mint','wallet_first','new_combined']+[k for k in rows[0] if k not in ('book','id','time_uk','sym','mint','wallet_first','new_combined')]
with open(S+'NEW_books_buys.csv','w',newline='') as f:
  w=csv.DictWriter(f,fieldnames=keys,extrasaction='ignore'); w.writeheader()
  for r in sorted(rows,key=lambda r:int(r['t'])): w.writerow({k:('' if r.get(k) is None else r.get(k)) for k in keys})
print(len(rows),'rows', keys[:12], len(keys),'cols')
