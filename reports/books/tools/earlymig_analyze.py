"""EARLYMIG v3 analysis. Reads emdata/em*.txt (early_mig.mjs v3 outputs, gzip blocks) + twdata/*.txt (earlymig_tw.mjs).
usage: python3 -I analyze3.py [out_dir]"""
import glob, sys, os, csv, re, math, base64, gzip, collections, statistics as st
D = os.path.dirname(os.path.abspath(__file__)); OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(D, 'emout3'); os.makedirs(OUT, exist_ok=True)
def fl(x):
    try:
        v = float(x); return v if math.isfinite(v) else None
    except Exception: return None
C, K = {}, collections.defaultdict(dict); pop = None
def lines_of(f):
    for line in open(f, encoding='utf-8'):
        line = line.rstrip('\n')
        if line.startswith('Z,'):
            try: yield from gzip.decompress(base64.b64decode(line[2:])).decode('utf-8').split('\n')
            except Exception: pass
        else: yield line
for f in sorted(glob.glob(os.path.join(D, 'emdata', 'em*.txt'))):
    ch = kh = None
    for line in lines_of(f):
        if line.startswith('== EARLY-MIG') and 'population' in line:
            m = re.search(r'migrated (\d+), not (\d+)', line); pop = (int(m.group(1)), int(m.group(2)))
        if line.startswith('C,mint'): ch = line.split(',')[1:]; continue
        if line.startswith('K,mint'): kh = line.split(',')[1:]; continue
        if line.startswith('C,') and ch: p = line.split(',')[1:]; d = dict(zip(ch, p)); C[d['mint']] = d
        elif line.startswith('K,') and kh: p = line.split(',')[1:]; d = dict(zip(kh, p)); K[d['mint']][int(d['cut_s'])] = d
TW = {}
for f in glob.glob(os.path.join(D, 'twdata', '*.txt')):
    for l in open(f, encoding='utf-8'):
        p = l.strip().split(',')
        if len(p) >= 3 and re.match(r'^[1-9A-HJ-NP-Za-km-z]{32,44}$', p[0]) and p[2] in ('link', 'none', 'unread'): TW[p[0]] = (p[2], p[3] if len(p) > 3 else '')
REP = []
def P(*a):
    s = ' '.join(str(x) for x in a); print(s); REP.append(s)
P(f'# EARLY-MIG v3 — {len(C)} coins read (sample of {sum(pop) if pop else "?"} pump.fun launches, 26 Nov–6 Dec 2026)')
P('status:', dict(collections.Counter(c['status'].split('_')[0] for c in C.values())))
for c in C.values():
    c['pool'] = c['migrated'] == '1'
    v = fl(c.get('last_vS')); ce = c.get('curve_complete_evt_s')
    mm = fl(c.get('mig_mc_sol')) or fl(c.get('max_mc_sol')) or 0
    if ce not in (None, '', 'no_field'):
        c['complete_any'] = ce != 'none'; c['grad'] = c['complete_any'] and mm >= 300; c['grad_src'] = 'event'  # completion at standard size (~410 SOL); small-curve completions (MC < 300 SOL) are not runs
    else: c['grad'] = bool(c['pool'] and v is not None and v >= 100); c['grad_src'] = 'proxy'
    t = TW.get(c['mint']); c['tw'] = t[0] if t else 'not_checked'; c['twtype'] = t[1] if t else ''
nP = sum(c['pool'] for c in C.values()); nN = len(C) - nP; wP = pop[0] / max(1, nP); wN = pop[1] / max(1, nN)
for c in C.values(): c['w'] = wP if c['pool'] else wN
G = [c for c in C.values() if c['grad']]
P('graduation evidence:', dict(collections.Counter(c.get('grad_src') for c in C.values())), '· completion events at small size (MC < 300 SOL, not counted as graduation):', sum(1 for c in C.values() if c.get('complete_any') and not c['grad']))
P(f'pool-seen sampled {nP}, real curve completions {len(G)} ({100*len(G)/max(1,nP):.0f}%) → real graduation ≈ {100*pop[0]*len(G)/max(1,nP)/sum(pop):.2f}% of launches · Twitter states', dict(collections.Counter(c['tw'] for c in C.values())))
day = lambda c: c['created_uk'][:6]
su = collections.defaultdict(list)
for c in G:
    x = fl(c.get('sol_usd_at_mig'))
    if x and 30 < x < 300: su[day(c)].append(x)
SU = {d: st.median(v) for d, v in su.items()}; allsu = st.median([x for v in su.values() for x in v]) if su else 70.0
P('SOL/USD (median at completion):', {d: round(v) for d, v in sorted(SU.items())}, 'overall', round(allsu, 1))
usd = lambda c, sol: None if sol is None else sol * SU.get(day(c), allsu)
EARLY_DAYS = {'26 Nov', '27 Nov', '28 Nov', '29 Nov', '30 Nov', '01 Dec'}
half = lambda c: 'early' if day(c) in EARLY_DAYS else 'late'
PFX = {m[:10]: m for m in C}
EXN = ['A0', 'A10', 'A20', 'B0', 'B10', 'B20', 'C0', 'C10', 'C20']
R = []
for m, cuts in K.items():
    c = C.get(m) or C.get(PFX.get(m, ''))
    if not c: continue
    for cut, k in cuts.items():
        r = {'c': c, 'cut': cut, 'w': c['w'], 'half': half(c), 'grad': c['grad'], 'k': k}
        r['entry_ok'] = k.get('entry') == 'ok'
        r['entry_usd'] = usd(c, fl(k.get('entry_mc_sol')))
        g = (k.get('exits_A0_A10_A20_B0_B10_B20_C0_C10_C20') or '').split('|')
        r['ex'] = {n: fl(g[i]) if i < len(g) else None for i, n in enumerate(EXN)}
        r['x2h'] = k.get('x2_before_half'); r['mxa'] = fl(k.get('max_x_after_entry'))
        R.append(r)
byc = collections.defaultdict(dict)
for r in R: byc[r['c']['mint']][r['cut']] = r
BAND = lambda r: r['entry_ok'] and r['entry_usd'] is not None and 5000 <= r['entry_usd'] <= 15000
def S(rows, ex='A0', cost=0.07):
    ok = [r for r in rows if r['ex'].get(ex) is not None]
    W = sum(r['w'] for r in rows)
    if not W: return None
    wo = sum(r['w'] for r in ok)
    net = sum(r['w'] * (r['ex'][ex] * (1 - cost / 2) - (1 + cost / 2)) for r in ok) / wo if wo else None  # cost split on buy and sell
    gross = sum(r['w'] * (r['ex'][ex] - 1) for r in ok) / wo if wo else None
    win = sum(r['w'] for r in ok if r['ex'][ex] * (1 - cost / 2) > 1 + cost / 2) / wo if wo else None
    grad = sum(r['w'] for r in rows if r['grad']) / W
    lab = [r for r in rows if r['x2h'] in ('win', 'loss', 'neither')]; x2 = sum(r['w'] for r in lab if r['x2h'] == 'win') / max(1e-9, sum(r['w'] for r in lab)) if lab else None
    r15 = [r for r in rows if r['mxa'] is not None and r['entry_usd']]; h15 = sum(r['w'] for r in r15 if r['entry_usd'] * r['mxa'] >= 15000) / max(1e-9, sum(r['w'] for r in r15)) if r15 else None
    h40 = sum(r['w'] for r in r15 if r['entry_usd'] * r['mxa'] >= 40000) / max(1e-9, sum(r['w'] for r in r15)) if r15 else None
    days = len({day(r['c']) for r in rows}) or 1
    return dict(n=len(rows), n_ok=len(ok), per_day=W / 10.5, grad=grad, gross=gross, net=net, win=win, x2=x2, h15=h15, h40=h40)
def F(s):
    if not s: return 'n 0'
    pc = lambda v: '-' if v is None else f'{100*v:.1f}%'
    sg = lambda v: '-' if v is None else f'{100*v:+.1f}%'
    return f"n {s['n']:>4} ({s['n_ok']} scored) · ~{s['per_day']:.0f}/day · graduated {pc(s['grad'])} · reach $15K {pc(s['h15'])} · $40K {pc(s['h40'])} · 2x-before-0.5x {pc(s['x2'])} · gross {sg(s['gross'])} · net@7% {sg(s['net'])} · wins {pc(s['win'])}"
def k_(r, name):  # feature of a cut row
    return fl(r['k'].get(name))
def cf(r, name): return fl(r['c'].get(name))
def at(r, cut): return byc[r['c']['mint']].get(cut)
# ---------------- BASE
P('\n## 1. Buy every coin at $5–15K (exit A = 2x / −30% / 30 min; 7% round-trip cost unless stated)')
for cut in (10, 20, 30, 60, 90, 120, 180):
    rows = [r for r in R if r['cut'] == cut and BAND(r)]
    P(f'  {cut:>3}s  all: {F(S(rows))}')
    if cut in (20, 60, 120):
        for h in ('early', 'late'): P(f'        {h}: {F(S([r for r in rows if r["half"] == h]))}')
P('\n## 2. Exit and cost comparison at 20/60/120 s, $5–15K (net per trade)')
for cut in (20, 60, 120):
    rows = [r for r in R if r['cut'] == cut and BAND(r)]
    cells = []
    for ex in EXN:
        for cost in (0.0, 0.03, 0.07):
            s = S(rows, ex, cost); cells.append(f"{ex}@{int(cost*100)}% {100*(s['net'] or 0):+.1f}")
    P(f'  {cut}s: ' + ' · '.join(cells))
# ---------------- SPLITS
def split(title, cut, keyf, order=None):
    rows = [r for r in R if r['cut'] == cut and BAND(r)]
    groups = collections.defaultdict(list)
    for r in rows: groups[keyf(r)].append(r)
    P(f'\n### {title} — cut {cut}s, entry $5–15K')
    for g in (order or sorted(groups, key=str)):
        if g in groups: P(f'  {str(g):<22} {F(S(groups[g]))}')
twk = lambda r: r['c']['tw']
twt = lambda r: (r['c']['twtype'] or r['c']['tw'])
def devband(r):
    v = cf(r, 'dev_buy_sol')
    if v is None: return '?'
    for lo, hi, n in [(0, 1e-9, 'none'), (1e-9, 1, '<1'), (1, 2, '1-2'), (2, 3, '2-3'), (3, 5, '3-5'), (5, 20, '5-20'), (20, 1e9, '>20')]:
        if lo <= v < hi: return n
def devpct(r):
    v = cf(r, 'dev_buy_pct')
    return '?' if v is None else '<15%' if v < 15 else '15-30%' if v < 30 else '>30%'
def devsold20(r):
    k = at(r, 20); v = fl(k['k'].get('dev_sold_share')) if k else None
    if k is None: return 'no 20s reading'
    if v is None: return 'no dev buy'
    return 'sold nothing' if v == 0 else 'sold <half' if v < 0.5 else 'sold half+' if v < 0.999 else 'sold all'
P('\n## 3. Splits')
for cut in (20, 60):
    split('Twitter link', cut, twk, ['link', 'none', 'unread', 'not_checked'])
    split('Twitter link type', cut, twt, ['tweet', 'profile', 'community', 'search', 'none', 'unread', 'not_checked'])
    split('Dev buy in create tx (SOL)', cut, devband, ['none', '<1', '1-2', '2-3', '3-5', '5-20', '>20', '?'])
    split('Dev share of supply', cut, devpct, ['<15%', '15-30%', '>30%', '?'])
    split('Dev sold by 20 s', cut, devsold20, ['sold nothing', 'sold <half', 'sold half+', 'sold all', 'no dev buy', 'no 20s reading'])
    split('Twitter × dev sold by 20 s', cut, lambda r: f"{twk(r)} / {devsold20(r)}", None)
# also the FLIP chat's population: dev bought ≥1 SOL, target reach $15K (any time after entry)
P('\n### FLIP-chat check: dev bought ≥1 SOL in the create tx — share reaching $15K after a 20 s entry (any entry price), by Twitter')
for t in ('link', 'none', 'unread'):
    rows = [r for r in R if r['cut'] == 20 and r['entry_ok'] and (cf(r, 'dev_buy_sol') or 0) >= 1 and r['c']['tw'] == t]
    s = S(rows); P(f'  {t:<7} {F(s)}')
# ---------------- FEATURE QUARTILES (diagnostic)
def feats(r):
    c, k = r['c'], r['k']; g = lambda n: fl(k.get(n)); gc = lambda n: fl(c.get(n))
    b, sl = g('buys'), g('sells')
    d = {'buyers': g('buyers'), 'new_buyers_since_prev': g('new_buyers_since_prev_cut'), 'buy_sol': g('buy_sol'), 'net_sol': g('net_sol'), 'net_sol_ex_dom': g('net_sol_ex_dom'),
         'largest_buyer_share': g('largest_buyer_share'), 'sell_sol_share': (g('sell_sol') / g('buy_sol')) if g('buy_sol') else None, 'holders': g('holders'), 'top10_pct': g('top10_pct'),
         'top1_pct': g('top1_pct'), 'dev_held_pct': g('dev_held_pct'), 'dev_sold_share': g('dev_sold_share'), 'repeat_buyers': g('repeat_buyers'),
         'sameslot_w': gc('sameslot_w'), 'sameslot_pct': gc('sameslot_pct'), 'snip2_w': gc('snip2_w'), 'cre_age_h': gc('cre_age_h')}
    if r['cut'] >= 60: d.update({'fresh24_sol_share': gc('fresh_buysol_share'), 'cluster_sol_share': gc('max_funder_cluster_buysol_share'), 'funded_by_creator_n': gc('funded_by_creator_n')})
    else: d.update({'fresh24_sol_share': gc('w20_fresh24_sol_share'), 'cluster_sol_share': gc('w20_cluster_sol_share')})
    fs_ = gc('first_sell_s')
    if fs_ is not None and fs_ + 22 <= r['cut'] and r['cut'] >= 60:
        rec = gc('recovery_s'); d.update({'sell_shock': gc('sell_shock_vs_prev20s_buys'), 'firsttime_net_after_sell': gc('firsttime_net_sol_next20s'), 'recovered_already': 1.0 if rec is not None and fs_ + rec <= r['cut'] else 0.0})
    return d
P('\n## 4. Single readings in quartiles (thresholds from the early half; cell = early → late: graduated% · net@7%)')
FROWS = []
for cut in (20, 60, 120):
    rows = [r for r in R if r['cut'] == cut and BAND(r)]; E = [r for r in rows if r['half'] == 'early']; L = [r for r in rows if r['half'] == 'late']
    P(f'\n### cut {cut}s')
    for name in feats(rows[0]).keys() if rows else []:
        v = sorted(x for x in (feats(r).get(name) for r in E) if x is not None)
        if len(v) < 60: continue
        qs = sorted(set(v[int(len(v) * q / 4)] for q in (1, 2, 3)))
        def b(x):
            if x is None: return '?'
            for i, q in enumerate(qs):
                if x < q: return i
            return len(qs)
        cells = []
        for bi in list(range(len(qs) + 1)) + ['?']:
            e = [r for r in E if b(feats(r).get(name)) == bi]; l = [r for r in L if b(feats(r).get(name)) == bi]
            if len(e) < 15 or len(l) < 10: continue
            se, sl = S(e), S(l)
            lo = '-inf' if bi == 0 else '?' if bi == '?' else f'{qs[bi-1]:g}'; hi = '?' if bi == '?' else 'inf' if bi == len(qs) else f'{qs[bi]:g}'
            cells.append(f"[{lo},{hi}) {len(e)}/{len(l)}: {100*se['grad']:.0f}→{100*sl['grad']:.0f}% · {100*(se['net'] or 0):+.0f}→{100*(sl['net'] or 0):+.0f}%")
            FROWS.append(dict(cut=cut, feature=name, band=f'{lo}..{hi}', n_early=len(e), n_late=len(l), grad_early=se['grad'], grad_late=sl['grad'], net7_early=se['net'], net7_late=sl['net'], reach15k_early=se['h15'], reach15k_late=sl['h15']))
        if cells: P(f'  {name}: ' + ' | '.join(cells))
# ---------------- RULES (frozen on early half)
P('\n## 5. Named rules — thresholds frozen on the early half (26 Nov–1 Dec), tested on the late half (2–6 Dec); entry $5–15K; exit A; 7% cost')
def thr(rows, f, q):
    v = sorted((f(r), r['w']) for r in rows if f(r) is not None)
    if not v: return None
    tot = sum(w for _, w in v); acc = 0
    for x, w in v:
        acc += w
        if acc >= q * tot: return x
    return v[-1][0]
RULES = {}
for cut in (20, 60, 120):
    rows = [r for r in R if r['cut'] == cut and BAND(r)]; E = [r for r in rows if r['half'] == 'early']
    if len(E) < 50: continue
    fz = lambda n: (lambda r: feats(r).get(n))
    T = {n: (thr(E, fz(n), 2/3), thr(E, fz(n), 1/3)) for n in ['buyers', 'net_sol', 'largest_buyer_share', 'new_buyers_since_prev', 'sell_sol_share', 'net_sol_ex_dom', 'cluster_sol_share']}
    hi = lambda r, n: feats(r).get(n) is not None and T[n][0] is not None and feats(r)[n] >= T[n][0]
    lo = lambda r, n: feats(r).get(n) is not None and T[n][1] is not None and feats(r)[n] <= T[n][1]
    link = lambda r: r['c']['tw'] == 'link'; hold20 = lambda r: devsold20(r) == 'sold nothing'
    def dem2060(r):  # demand between 20 and 60 s (only valid at 60 s+): new buyers and non-creator net SOL in the window
        a, b = at(r, 20), at(r, 60)
        if not a or not b: return None
        return ((fl(b['k'].get('buyers')) or 0) - (fl(a['k'].get('buyers')) or 0), (fl(b['k'].get('net_sol')) or 0) - (fl(a['k'].get('net_sol')) or 0))
    E60 = [r for r in R if r['cut'] == 60 and BAND(r) and r['half'] == 'early']
    tb = thr(E60, lambda r: dem2060(r)[0] if dem2060(r) else None, 2/3); tn = thr(E60, lambda r: dem2060(r)[1] if dem2060(r) else None, 2/3)
    def quiet(r):  # FLIP chat: 0–1 non-creator buyers at 20 s, dev sold nothing, link; bought later on a rise (≥ +20% vs the 20 s market cap)
        a = at(r, 20)
        if not a or r['cut'] <= 20: return False
        return (fl(a['k'].get('buyers')) or 0) <= 1 and hold20(r) and link(r) and (fl(r['k'].get('mc_sol')) or 0) >= 1.2 * (fl(a['k'].get('mc_sol')) or 1e9)
    H = {'H1 broad demand': lambda r: hi(r, 'buyers') and (feats(r).get('net_sol') or 0) > 0 and lo(r, 'largest_buyer_share'),
         'H2 demand persists': lambda r: hi(r, 'new_buyers_since_prev') and (feats(r).get('buyers') or 0) > (feats(r).get('new_buyers_since_prev') or 0) and lo(r, 'sell_sol_share'),
         'H3 survives creator selling': lambda r: (feats(r).get('dev_sold_share') or 0) >= 0.5 and hi(r, 'net_sol_ex_dom') and hi(r, 'new_buyers_since_prev'),
         'H4 buyer independence': lambda r: hi(r, 'buyers') and feats(r).get('cluster_sol_share') is not None and lo(r, 'cluster_sol_share'),
         'R1 link': link,
         'R2 link AND dev sold nothing by 20 s': lambda r: link(r) and hold20(r),
         'R3 R2 + 20–60 s demand (top third new buyers AND net SOL)': lambda r: r['cut'] >= 60 and link(r) and hold20(r) and dem2060(r) is not None and dem2060(r)[0] >= tb and dem2060(r)[1] >= tn,
         'R4 R2 + H4': lambda r: link(r) and hold20(r) and hi(r, 'buyers') and feats(r).get('cluster_sol_share') is not None and lo(r, 'cluster_sol_share'),
         'R5 quiet start (FLIP)': quiet,
         'R6 no link': lambda r: r['c']['tw'] == 'none'}
    P(f'\n### cut {cut}s · frozen thresholds: ' + ', '.join(f'{n} hi≥{a:.3g} lo≤{b:.3g}' for n, (a, b) in T.items() if a is not None) + (f' · 20–60 s new buyers ≥{tb:g}, net SOL ≥{tn:.3g}' if tb is not None else ''))
    for hn, f in H.items():
        if cut < 60 and hn.startswith('R3'): continue
        e = [r for r in rows if r['half'] == 'early' and f(r)]; l = [r for r in rows if r['half'] == 'late' and f(r)]
        P(f'  {hn}\n     early {F(S(e))}\n     late  {F(S(l))}')
        if l:
            byd = collections.defaultdict(list)
            for r in l: byd[day(r['c'])].append(r)
            P('     late by day: ' + ' · '.join(f"{d} n{len(v)} {100*(S(v)['net'] or 0):+.0f}%" for d, v in sorted(byd.items())))
            P('     late, other exits/slippage @7%: ' + ' '.join(f"{ex} {100*(S(l, ex)['net'] or 0):+.0f}%" for ex in EXN))
        RULES[(cut, hn)] = (S(e), S(l), e, l)
# runner capture: share of all real graduations / $40K reachers caught by each rule (late half)
P('\n## 6. Share of runners caught (late half, entry $5–15K at that cut): rule hits among coins that later graduated / reached $40K')
for (cut, hn), (se, sl, e, l) in RULES.items():
    allr = [r for r in R if r['cut'] == cut and BAND(r) and r['half'] == 'late']
    g_all = sum(r['w'] for r in allr if r['grad']); g_hit = sum(r['w'] for r in l if r['grad'])
    P(f'  {cut}s {hn}: catches {100*g_hit/max(1e-9,g_all):.0f}% of graduations that were buyable at $5–15K then')
# ---------------- PRIMARY (EARLYMIG_SPEC.md, frozen 18:08 UK)
P('\n## 0. PRIMARY (frozen spec): 60 s, entry $5–15K, exit A, 7% — benchmark → filter (link AND creator sold nothing by 20 s) → trigger (filter + 20–60 s demand)')
rows60 = [r for r in R if r['cut'] == 60 and BAND(r)]
E60 = [r for r in rows60 if r['half'] == 'early']
def d2060(r):
    a, b = at(r, 20), at(r, 60)
    if not a or not b: return None
    return ((fl(b['k'].get('buyers')) or 0) - (fl(a['k'].get('buyers')) or 0), (fl(b['k'].get('net_sol')) or 0) - (fl(a['k'].get('net_sol')) or 0))
T1 = thr(E60, lambda r: d2060(r)[0] if d2060(r) else None, 2/3); T2 = thr(E60, lambda r: d2060(r)[1] if d2060(r) else None, 2/3)
filt = lambda r: r['c']['tw'] == 'link' and devsold20(r) == 'sold nothing'
trig = lambda r: filt(r) and d2060(r) is not None and d2060(r)[0] >= T1 and d2060(r)[1] >= T2
P(f'  frozen T1 (new buyers 20–60 s) ≥ {T1}, T2 (non-creator net SOL 20–60 s) ≥ {T2}')
for nm, f in [('benchmark', lambda r: True), ('filter', filt), ('trigger', trig)]:
    for h in ('early', 'late', 'all'):
        rr = [r for r in rows60 if f(r) and (h == 'all' or r['half'] == h)]
        P(f'  {nm:<9} {h:<5} {F(S(rr))}')
        if nm == 'trigger' and h == 'all' and rr:
            cur = [r for r in rr if r['k'].get('exit_why') in ('tp', 'sl', 'time')]; bar = [r for r in rr if r not in cur]
            P(f'     curve-only exits: {F(S(cur))}\n     bar-resolved/other: {F(S(bar))}')
            cc = collections.Counter(r['c'].get('creator') for r in rr); top = cc.most_common(1)[0]
            P(f'     largest creator: {top[1]} of {len(rr)} triggers · without it: {F(S([r for r in rr if r["c"].get("creator") != top[0]]))}')
            P('     unweighted: ' + ', '.join(f"{r['c']['created_uk'][:12]} grad={int(r['grad'])} A0={r['ex']['A0']}" for r in rr[:40]))
open(os.path.join(OUT, 'earlymig_report.txt'), 'w').write('\n'.join(REP))
with open(os.path.join(OUT, 'earlymig_feature_bands.csv'), 'w', newline='') as f:
    if FROWS: w = csv.DictWriter(f, list(FROWS[0].keys())); w.writeheader(); [w.writerow(x) for x in FROWS]
with open(os.path.join(OUT, 'earlymig_coins.csv'), 'w', newline='') as f:
    keys = sorted({k for c in C.values() for k in c} - {'w'}); w = csv.DictWriter(f, keys, extrasaction='ignore'); w.writeheader(); [w.writerow(c) for c in C.values()]
with open(os.path.join(OUT, 'earlymig_cuts.csv'), 'w', newline='') as f:
    keys = ['mint', 'cut', 'half', 'grad', 'entry_usd'] + list(next(iter(R))['k'].keys()) if R else []
    w = csv.DictWriter(f, keys, extrasaction='ignore'); w.writeheader()
    for r in R: w.writerow({**r['k'], 'mint': r['c']['mint'], 'cut': r['cut'], 'half': r['half'], 'grad': r['grad'], 'entry_usd': r['entry_usd']})
print('written', OUT)
