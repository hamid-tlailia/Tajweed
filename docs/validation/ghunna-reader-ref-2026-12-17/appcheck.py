"""Checks sim2.py against the app itself: the branch app (copy of claude/ghunna-reader-ref) ran four
shards through the harness with identity events (#reset/#confirm/#new). S1H/S1M = each reader alone
(identity confirmed); S2 = wrong identity (his takes, then Maher, «نعم» once, never «قارئٌ آخر»);
S3 = right identity («قارئٌ آخر» before Maher); S4 = nobody answers (Maher, then his takes).
The sim takes each recording's site durations from the S1 runs and predicts S2-S4; the app's own
alerts are rc rows with state 'error' on ikhfa/idgham ghunna. Harness outputs stay outside the repo."""
import sys, json, re, io, contextlib
sys.path.insert(0, '/home/user/it1/gsim'); sys.path.insert(0, '.')
from sim import lab2name, judge_rec
with contextlib.redirect_stdout(io.StringIO()):
    from sim2 import Store, own_refs
def reader_of(c):
    return 'Maher' if 'Maher' in c else 'HIS'
runs = {}
for k in 'abcd':
    for l in open(f'/home/user/it1/grr-{k}.txt'):
        if not l.startswith('R1'): continue
        d = json.loads(l[3:]); tag, c = d['c'].split('::', 1)
        sites = [dict(i=r[0], w=r[1], nm=lab2name(r[3]), ms=r[6], exp=r[7], v=r[4], st=r[5], b=r[9]) for r in d['rc'] if r[2] == 'ghunna']
        runs.setdefault(tag, []).append(dict(reader=reader_of(c), c=c, textOk=d['textCheck'] in ('ok', 'demo'), char=bool(d.get('charLevel')), sites=sites))
iso = {r['c']: r for t in ('S1H', 'S1M') for r in runs[t]}
# same durations in every run (deterministic analysis)?
diff = 0
for t in ('S2', 'S3', 'S4'):
    for r in runs[t]:
        a = [(s['i'], s['ms']) for s in r['sites']]; b = [(s['i'], s['ms']) for s in iso[r['c']]['sites']]
        diff += a != b
print('recordings whose ghunna durations differ from the isolated run:', diff)
def app_alerts(rs):
    return {(r['c'], s['i']) for r in rs for s in r['sites'] if s['nm'] in ('ikhfa', 'idgham') and s['st'] == 'error' and s['b'] == 'wasl'}
pick = json.load(open('/home/user/it1/grr-pick.json'))
H, M = pick['H'], pick['M']
EV = {
    'S1H': [('rec', H[0]), ('confirm',)] + [('rec', c) for c in H[1:]],
    'S1M': [('rec', M[0]), ('confirm',)] + [('rec', c) for c in M[1:]],
    'S2': [('rec', H[0]), ('confirm',)] + [('rec', c) for c in H[1:] + M],
    'S3': [('rec', H[0]), ('confirm',)] + [('rec', c) for c in H[1:]] + [('new',)] + [('rec', c) for c in M],
    'S4': [('rec', c) for c in M + H],
}
def simulate(ev):
    st = Store(); out = set(); modes = {}
    for e in ev:
        if e[0] == 'confirm': st.confirm(); continue
        if e[0] == 'new': st.start_new(); continue
        rec = iso[e[1]]
        if not (rec['textOk'] and rec['char']): continue
        ref = st.reference_for(rec['c'], own_refs(rec)); modes[rec['c']] = ref['mode']
        res, mine = judge_rec(rec, ref['refs'], True)
        out |= {(rec['c'], s['i']) for s, sr, f, how in res if f}
        if ref['add']: st.remember(rec['c'], mine)
    return out, modes
tot_ok = True
for t in ('S1H', 'S1M', 'S2', 'S3', 'S4'):
    app = app_alerts(runs[t]); sim, modes = simulate(EV[t])
    same = app == sim; tot_ok &= same
    print(f'{t}: app alerts {len(app)}, sim alerts {len(sim)}, identical {same}; only app {sorted(app - sim)}; only sim {sorted(sim - app)}')
    print('     modes', {m: sum(1 for v in modes.values() if v == m) for m in set(modes.values())})
base = app_alerts(runs['S1H']) | app_alerts(runs['S1M'])
for t in ('S2', 'S3', 'S4'):
    a = app_alerts(runs[t])
    print(f'{t} vs isolated (app itself): extra {sorted(a - base)}; lost {sorted(base - a)}')
print('ALL IDENTICAL' if tot_ok else 'MISMATCH')
