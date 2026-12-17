"""Simulates the app policy implemented on claude/ghunna-reader-ref
(src/lib/ghunna-selfref.ts referenceFor / rememberSessionGhunna / confirmSameReader /
startNewReader), line for line, on the same 6 sessions as ../ghunna-isolated-2026-12-17/mix.py.
Inputs: the harness outputs used by mix.py (outside the repo, never uploaded). Numbers only."""
import sys, itertools, json
sys.path.insert(0, '/home/user/it1/gsim')
from sim import judge_rec, med, CAP, MINR
from ctrl import by
K = 1.5

class Store:
    def __init__(s): s.readers = {}; s.current = None; s.confirmed = False; s.n = 0
    def new_reader(s):
        s.n += 1; s.current = f'r{s.n}'; s.readers[s.current] = []
    def confirm(s):
        if not s.current: s.new_reader()
        s.confirmed = True
    def start_new(s):
        s.new_reader(); s.confirmed = True
    def reference_for(s, rid, own):
        own_med = med(own) if len(own) >= MINR else None
        lst = s.readers.get(s.current, []) if s.current else []
        pool = [m for r, m in lst if r != rid]
        if not pool:
            solo = (not s.current) or all(r == rid for r, _ in lst)
            return dict(refs=[], mode='first', add=True, om=own_med, pm=None)
        pm = med(pool)
        if own_med is not None and (own_med / pm > K or own_med / pm < 1 / K):
            return dict(refs=[], mode='guarded', add=False, om=own_med, pm=pm)
        return dict(refs=pool, mode='bound' if s.confirmed else 'unconfirmed', add=True, om=own_med, pm=pm)
    def remember(s, rid, ms):
        if not s.current: s.new_reader()
        lst = [p for p in s.readers[s.current] if p[0] != rid] + [(rid, round(m)) for m in ms]
        s.readers[s.current] = lst[-CAP:]

def own_refs(rec):
    return [x['ms'] for x in rec['sites'] if x['nm'] in ('ikhfa', 'idgham', 'shadda') and x['b'] not in ('waqf', 'undecided') and x['ms'] > 0]

def run(events, guard=True):
    """events: ('rec', rec) | ('confirm',) | ('new',). Returns per-judgment rows."""
    st = Store(); out = []
    for ev in events:
        if ev[0] == 'confirm': st.confirm(); continue
        if ev[0] == 'new': st.start_new(); continue
        rec = ev[1]
        if not (rec['textOk'] and rec['char']):
            for x in judge_rec(rec, [], False)[0]: pass
            continue
        own = own_refs(rec)
        ref = st.reference_for(rec['c'], own)
        if not guard and ref['mode'] == 'guarded':
            lst = st.readers.get(st.current, [])
            pool = [m for r, m in lst if r != rec['c']]
            ref = dict(refs=pool, mode='bound' if st.confirmed else 'unconfirmed', add=True, om=ref['om'], pm=ref['pm'])
        res, mine = judge_rec(rec, ref['refs'], True)
        for site, sr, f, how in res:
            out.append(dict(reader=rec['reader'], c=rec['c'], i=site['i'], w=site['w'], sr=sr, flag=f, how=how,
                            mode=ref['mode'], om=ref['om'], pm=ref['pm'], nown=len(own)))
        if ref['add']: st.remember(rec['c'], mine)
    return out

def first_confirm(recs):
    ev = []
    for n, r in enumerate(recs):
        ev.append(('rec', r))
        if n == 0: ev.append(('confirm',))
    return ev

def scenario(a, b, order, case):
    A, B = by[a], by[b]
    if order == 'A then B': seq = [(a, r) for r in A] + [(b, r) for r in B]
    elif order == 'B then A': seq = [(b, r) for r in B] + [(a, r) for r in A]
    else:
        seq = []
        for x, y in itertools.zip_longest(A, B):
            if x: seq.append((a, x))
            if y: seq.append((b, y))
    ev = []; prev = None; first = True
    for who, r in seq:
        if case in ('correct', 'switch') and prev is not None and who != prev:
            ev.append(('new',))          # «قارئٌ آخر» pressed before the other reader's first recording
        ev.append(('rec', r))
        if first and case != 'none': ev.append(('confirm',))   # answered «نعم، أنا نفسه» after the first recording
        first = False; prev = who
    return ev

key = lambda o: (o['reader'], o['c'], o['i'], o['w'])
# Baseline: each reader alone in its own session, today's app (one store per tab) = the isolated runs of the report.
iso = {}
for r, v in by.items():
    rows = run(first_confirm(v), guard=False)
    iso[r] = rows
readers = ['husary', 'Alafasy', 'abdul_basit', 'Maher_AlMuaiqly', 'saood_ash-shuraym']
CONTROL = set(readers)
pairs = [('HIS', r) for r in readers] + list(itertools.combinations(readers, 2))
CASES = [('correct', ('A then B', 'B then A')), ('wrong', ('A then B', 'B then A', 'alternate')),
         ('none', ('A then B', 'B then A', 'alternate')), ('switch', ('alternate',))]
summary = {}; detail = {}
for case, orders in CASES:
    for g in (True, False):
        name = f'{case}/{"guard1.5" if g else "noguard"}'
        t = dict(scen=0, added=0, added_control=0, added_his=0, lost=0, judged=0, base_judged=0,
                 added_few=0, guarded_recs=0, lost_list=[], added_list=[])
        for a, b in pairs:
            for order in orders:
                rows = run(scenario(a, b, order, case), guard=g)
                base = [o for o in iso[a] + iso[b]]
                bf = {key(o) for o in base if o['flag']}; F = {key(o) for o in rows if o['flag']}
                byk = {key(o): o for o in rows}
                add = F - bf; lost = bf - F
                t['scen'] += 1; t['added'] += len(add); t['lost'] += len(lost)
                t['added_control'] += sum(1 for k in add if k[0] in CONTROL)
                t['added_his'] += sum(1 for k in add if k[0] == 'HIS')
                t['added_few'] += sum(1 for k in add if byk[k]['nown'] < MINR)
                t['judged'] += sum(1 for o in rows if o['sr'] is not None)
                t['base_judged'] += sum(1 for o in base if o['sr'] is not None)
                t['guarded_recs'] += len({o['c'] for o in rows if o['mode'] == 'guarded'})
                t['added_list'] += [(a, b, order) + k + (byk[k]['mode'], byk[k]['nown']) for k in add]
                t['lost_list'] += [(a, b, order) + k + ((byk[k]['mode'], byk[k]['how'], byk[k]['sr']) if k in byk else ('absent',)) for k in lost]
        summary[name] = {k: v for k, v in t.items() if not k.endswith('_list')}
        detail[name] = {'added': t['added_list'], 'lost': t['lost_list']}

print('case/policy | scenarios | extra alerts (control / his takes / from recordings with <3 own ghunnas) | baseline alerts lost | judged vs baseline | recordings guarded')
for n, t in summary.items():
    print(f"{n:22s} {t['scen']:3d} | {t['added']:4d} ({t['added_control']} / {t['added_his']} / {t['added_few']}) | {t['lost']:3d} | {t['judged']}/{t['base_judged']} | {t['guarded_recs']}")

# Isolated sessions with the implemented policy: what does the guard drop when identity is right?
print('\nEach reader alone, identity right, guard on vs off:')
drops = []
for r, v in by.items():
    on = run(first_confirm(v), True); off = run(first_confirm(v), False)
    jo = {key(o): o for o in on}; jf = {key(o): o for o in off}
    J_on = sum(1 for o in on if o['sr'] is not None); J_off = sum(1 for o in off if o['sr'] is not None)
    F_on = {k for k, o in jo.items() if o['flag']}; F_off = {k for k, o in jf.items() if o['flag']}
    print(f'  {r:20s} judged {J_off} -> {J_on}; alerts {len(F_off)} -> {len(F_on)}; added {sorted(F_on - F_off)}; lost {sorted(F_off - F_on)}')
    for k, o in jo.items():
        if o['sr'] is None and jf[k]['sr'] is not None:
            drops.append(dict(reader=r, c=o['c'], i=o['i'], w=o['w'], nown=o['nown'], own_median=o['om'], pool_median=o['pm'],
                              ratio=round(o['om'] / o['pm'], 3) if o['om'] and o['pm'] else None, sr_without_guard=round(jf[k]['sr'], 3),
                              alert_without_guard=jf[k]['flag']))
print('\nJudgments the guard drops with the right identity:', len(drops))
for d in drops: print('  ', d)
fal = [(n, o) for n, o in [(r, o) for r, v in by.items() for o in run(first_confirm(v), True)] if 'falaq-no-ghunna' in o['c']]
print('\nfalaq-no-ghunna, his session alone, identity right, guard on:')
for n, o in fal: print('  ', o['c'], o['i'], o['w'], o['sr'] and round(o['sr'], 3), o['flag'], o['how'], o['mode'])
json.dump(dict(summary=summary, detail=detail, guard_drops=drops), open('sim2-out.json', 'w'), ensure_ascii=False, indent=0)
