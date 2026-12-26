import json,sys,csv,datetime,zoneinfo
j=json.load(open(sys.argv[1])); uk=zoneinfo.ZoneInfo("Europe/London")
E=[e for e in j['entries'] if e['fam'][0]=='HIT50-NOW' and e['status']=='filled']; E.sort(key=lambda e:e['t'])
def g(e,p):
  o=e
  for k in p.split('.'):
    if not isinstance(o,dict): return ''
    o=o.get(k)
  if isinstance(o,bool): return int(o)
  if isinstance(o,float): return round(o,4)
  return '' if o is None else o
cols=[('id','id'),('time_uk',None),('symbol','sym'),('mint','mint'),('mc_at_buy_usd','mc'),('liq_at_buy_usd','liq_buy'),('holders','holders'),('holder_growth_5m_pct','hc5'),('traders_5m','traders5'),('buys_1m','b1'),('buys_5m','b5'),('vol_5m_usd','v5'),('top5_share','top5'),
('h1_liq_usd','mk.liq'),('h1_vol_usd','mk.vol'),('h1_vol_to_mc','mk.vmc'),('h1_buys','mk.buys'),('h1_sells','mk.sells'),('h1_traders','mk.traders'),('h1_net_buy_usd','mk.netb'),('h1_organic','mk.org'),
('secs_since_migration','hit.since_mig_s'),('vol_since_migration_usd','hit.vol_since_mig_usd'),('unbroken_climb','hit.unbroken_since_first'),
('top10_share','gate.top10'),('bundlers_share','gate.bund'),('insiders_share','gate.ins'),('snipers_share','gate.snip'),('total_fees_sol','gate.fees'),('phishing_share','gate.phish'),('bot_share','gate.bot'),('fresh_wallet_share','gate.fresh'),('ath_usd','gate.ath'),('audit_ok_of_4','audit.ok'),
('peak_multiple_after_buy','max')]
rk=[p+s for p in 'thb' for s in ['20','25','30','40','50','60','65','70']]
with open(sys.argv[2],'w',newline='') as f:
  w=csv.writer(f); w.writerow([c for c,_ in cols]+['ret_'+k for k in rk]+['rug'])
  for e in E:
    row=[]
    for c,p in cols:
      if c=='time_uk': row.append(datetime.datetime.fromtimestamp(e['t'],uk).strftime('%d %b %H:%M'))
      else: row.append(g(e,p))
    r=[('' if e['ret'].get(k) is None else round(e['ret'][k],4)) for k in rk]
    t20=e['ret'].get('t20'); w.writerow(row+r+['' if t20 is None else int(t20<-0.8)])
print(len(E))
