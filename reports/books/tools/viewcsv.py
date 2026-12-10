exec(open('viewrev.py').read().split('rep=[]')[0])
import csv
keep=set(NEW)|set(HIT)|{'BACK50','BACK100','FARM-21K','FAST-3M','FAST-5M'}
rs=sorted([e for e in E if set(e['fam'])&keep],key=lambda e:e['t'])
mem={}
for name,of,first,test,t0 in V:
  for e in rows(of,first,test): mem.setdefault(e['id'],[]).append(name)
firstnew=set(e['id'] for e in rows(NEW,True))
cols=['id','time_uk','sym','mint','books','first_new_buy_of_coin','views','mc_at_buy','peak_multiple','peak_mc','runner_3x','reached_100k','rug_t20_le_-50pct','g_top10','g_bundlers','g_snipers','g_insiders','g_phishing','g_bot','g_fresh','g_fees_sol','fees_per_10k_vol','g_holders','g_liq','g_ath','g_twitter','g_reading_in_time','mk_vol_1h','mk_buys_1h','mk_sells_1h','mk_traders','mk_net_buyers','mk_organic','mk_holders','mk_liq','mk_vol_5m','mk_vol_mc','h50_class','hand_sold']+['ret_'+k for k in ['t20','t25','t30','t40','t50','t60','t70','h20','h25','h30','h40','h50','b20','b30','b50']]
w=csv.writer(open('ALL_live_buys_with_views_3011.csv','w',newline='')); w.writerow(cols)
for e in rs:
  G=e.get('gate') or {}; M=e.get('mk') or {}
  w.writerow([e['id'],UK(e['t']),e.get('sym') or '',e['mint'],'+'.join(e['fam']),int(e['id'] in firstnew),'+'.join(mem.get(e['id'],[])),e.get('mc'),e.get('max'),round((e.get('max') or 0)*(e.get('mc') or 0)),int(R3(e)),int(R100(e)),int(RUG(e)),G.get('top10'),G.get('bund'),G.get('snip'),G.get('ins'),G.get('phish'),G.get('bot'),G.get('fresh'),G.get('fees'),p10k(e),G.get('holders'),G.get('gliq'),G.get('ath'),G.get('tw'),G.get('timely'),M.get('vol'),M.get('buys'),M.get('sells') if M.get('win')=='1h' else None,M.get('traders'),M.get('netb'),M.get('org'),M.get('holders'),M.get('liq'),M.get('v5'),M.get('vmc'),h50(e) if 'HIT50-NOW' in e['fam'] else '',int(bool(e.get('sale')))]+[e['ret'].get(k) for k in ['t20','t25','t30','t40','t50','t60','t70','h20','h25','h30','h40','h50','b20','b30','b50']])
print(len(rs))
