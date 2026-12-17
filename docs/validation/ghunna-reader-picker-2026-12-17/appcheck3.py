"""In-app check of the reader picker (claude/ghunna-reader-ref fa81f0b), kept apart from sim3.py.

The app itself (a copy of the branch: alignment.ts, ghunna-selfref.ts, types.ts) ran the harness
run-pick.mts, which does what RecorderPanel does: the active reader's snapshot goes in with each
of the user's recordings (opts.ghunnaReader), and the returned ghunnaMemo is committed to the
store of the reader whose snapshot went in. Events are the picker's buttons:
#confirm («نعم، أنا نفسه»), #new («قارئٌ جديد»), #select rN (a reader of this session), and
#master (an analysis with no snapshot, as the master evaluation in store.ts).

Readers (12 recordings each): U = his takes, M = Maher (hadr, control), Q = Husary (tartil, control).
Sequences:
  P1U, P1M, P1Q  each reader alone, identity confirmed (the in-app baseline)
  P4             U and M alternate one recording each, each returns to his own store by the picker
  P4b            U six, then M twelve, then U returns to his store for six more (+ one master analysis)
  P4c            U, M, Q round-robin, twelve each, returning by the picker
  P2b            U and M alternate, but each time the OTHER reader's store is chosen on purpose
  P2a            «نعم، أنا نفسه» once, then M reads in U's store (the wrong «yes»)
  P3             nobody answers: M then U
  g4             56fb011 (app-grr, run-grr.mts) on P4's recordings: «قارئٌ آخر» before every switch opens an
                 empty store, as 56fb011 does (it has no picker). Run in-thread, where 56fb011's identity
                 calls reach the store; in the browser they did not (the store lived in the engine worker).
  mainP4, mainP4c  main f2d72b2 (one store per tab), the recordings of P4 and P4c in the same order
The app's alerts are rc rows with state 'error' on ikhfa/idgham ghunna at a wasl site; judged =
those sites with a verdict; «لم يُقَس» = verdict 'unknown'. The simulation (sim2 Store + select)
is run on the durations of the P1 runs and must give the same alerts. Harness outputs and audio
stay outside the repo."""
import sys, json, io, contextlib, glob, os
sys.path.insert(0, '/home/user/it1/gsim'); sys.path.insert(0, '../ghunna-reader-ref-2026-12-17')
from sim import lab2name, judge_rec
with contextlib.redirect_stdout(io.StringIO()):
    from sim2 import Store, own_refs

IT = '/home/user/it1'
runs, events, memos, masters = {}, {}, {}, []
for f in sorted(glob.glob(IT + '/pick-*.txt')):
    for l in open(f):
        if l.startswith('R1 '):
            d = json.loads(l[3:]); tag, c = d['c'].split('::', 1)
            sites = [dict(i=r[0], w=r[1], nm=lab2name(r[3]), ms=r[6], exp=r[7], v=r[4], st=r[5], b=r[9]) for r in d['rc'] if r[2] == 'ghunna']
            if c.startswith('MASTER|'): masters_r1 = locals().setdefault('masters_r1', []); masters_r1.append((tag, c, sites)); continue
            runs.setdefault(tag, []).append(dict(c=c, textOk=d['textCheck'] in ('ok', 'demo'), char=bool(d.get('charLevel')), sites=sites))
        elif l.startswith('MEMO '):
            d = json.loads(l[5:]); memos.setdefault(d['c'].split('::', 1)[0], []).append(d)
        elif l.startswith('MASTER '):
            masters.append(json.loads(l[7:]))
readers = json.load(open(IT + '/pick-readers.json'))
who = {c: k for k, L in readers.items() for c in L}

def judged_sites(rs):
    J, Unm, A = set(), set(), set()
    for r in rs:
        if not (r['textOk'] and r['char']): continue
        for s in r['sites']:
            if s['nm'] not in ('ikhfa', 'idgham') or s['b'] in ('waqf', 'undecided'): continue
            k = (r['c'], s['i'])
            if s['v'] == 'unknown': Unm.add(k)
            else: J.add(k)
            if s['st'] == 'error' and s['b'] == 'wasl': A.add(k)
    return J, Unm, A

iso = {}
for t in ('P1U', 'P1M', 'P1Q'):
    for r in runs.get(t, []): iso[r['c']] = r
# deterministic: same durations in every run of a recording
diff = sum(1 for t, rs in runs.items() if not t.startswith('P1') and not t.startswith('main') for r in rs
           if r['c'] in iso and [(s['i'], s['ms']) for s in r['sites']] != [(s['i'], s['ms']) for s in iso[r['c']]['sites']])
print('recordings whose ghunna durations differ from the reader-alone run:', diff)

# the event sequences, rebuilt from the row files
seqs = {}
for f in sorted(glob.glob(IT + '/pick-[a-e].json')) + [IT + '/pick-g4.json']:
    cur = None
    for r in json.load(open(f)):
        n = r[0]
        if n == '#reset': cur = r[1]; seqs[cur] = []; continue
        if n == '#confirm': seqs[cur].append(('confirm',)); continue
        if n == '#new': seqs[cur].append(('new',)); continue
        if n == '#select': seqs[cur].append(('select', r[1])); continue
        if n.startswith('#master::'): seqs[cur].append(('master', n)); continue
        seqs[cur].append(('rec', n.split('::', 1)[1]))

def simulate(ev):
    st = Store(); out = set(); J = set(); Unm = set(); modes = {}
    for e in ev:
        if e[0] == 'confirm': st.confirm(); continue
        if e[0] == 'new': st.start_new(); continue
        if e[0] == 'select': st.current = e[1]; st.confirmed = True; continue
        if e[0] == 'master': continue                 # no snapshot: reads and writes no store
        rec = iso[e[1]]
        if not (rec['textOk'] and rec['char']): continue
        ref = st.reference_for(rec['c'], own_refs(rec)); modes[rec['c']] = ref['mode']
        res, mine = judge_rec(rec, ref['refs'], True)
        for s, sr, f, how in res:
            k = (rec['c'], s['i'])
            if f and s['b'] == 'wasl': out.add(k)
            (J if (sr is not None or f) else Unm).add(k)
        if ref['add']: st.remember(rec['c'], mine)
    return out, J, Unm, modes

def simulate_main(order):
    tab = []; out = set()
    for c in order:
        rec = iso[c]
        if not (rec['textOk'] and rec['char']): continue
        pool = [m for r, m in tab if r != c]
        res, mine = judge_rec(rec, pool, True)
        out |= {(c, s['i']) for s, sr, f, how in res if f and s['b'] == 'wasl'}
        tab[:] = [p for p in tab if p[0] != c] + [(c, round(m)) for m in mine]
    return out

alone = set().union(*(judged_sites(runs[t])[2] for t in ('P1U', 'P1M', 'P1Q')))
aloneJ = set().union(*(judged_sites(runs[t])[0] for t in ('P1U', 'P1M', 'P1Q')))
aloneU = set().union(*(judged_sites(runs[t])[1] for t in ('P1U', 'P1M', 'P1Q')))
HEARD_TRUE = {'29-e16-zalzala-4-yawmaidhin-error'}
print('\nsequence | recordings | app alerts | sim alerts | app = sim | extra vs alone (on whom) | lost vs alone | judged (alone) | «لم يُقَس» (alone)')
out = {}
for t in ['P1U', 'P1M', 'P1Q', 'P4', 'g4', 'P4b', 'P4c', 'P2b', 'P2a', 'P3', 'mainP4', 'mainP4c']:
    if t not in runs: print(t, 'not run'); continue
    J, Unm, A = judged_sites(runs[t])
    if t.startswith('main'):
        sim = simulate_main([r['c'] for r in runs[t]])
    else:
        sim, Js, Us, modes = simulate(seqs[t])
    cs = {r['c'] for r in runs[t]}
    sim = {k for k in sim if k[0] in cs}   # a run still in progress: compare only the recordings it has done
    base_A = {k for k in alone if k[0] in cs}; bJ = {k for k in aloneJ if k[0] in cs}; bU = {k for k in aloneU if k[0] in cs}
    extra = sorted(A - base_A); lost = sorted(base_A - A)
    on = {}
    for c, i in extra: on[who.get(c, '?')] = on.get(who.get(c, '?'), 0) + 1
    print(f"{t:8s} | {len(runs[t]):3d} | {len(A):3d} | {len(sim):3d} | {A == sim} | {len(extra)} {on} | {len(lost)} | {len(J)} ({len(bJ)}) | {len(Unm)} ({len(bU)})")
    out[t] = dict(recordings=len(runs[t]), app_alerts=sorted(A), sim_alerts=sorted(sim), same=A == sim, extra=extra, lost=lost,
                  judged=len(J), judged_alone=len(bJ), unmeasured=len(Unm), unmeasured_alone=len(bU))
    for c, i in extra: print('     EXTRA', who.get(c), c, i, next(s['w'] for r in runs[t] if r['c'] == c for s in r['sites'] if s['i'] == i))
    for c, i in lost: print('     LOST ', who.get(c), c, i, '(heard true catch)' if c in HEARD_TRUE else '')
    if A != sim: print('     only app', sorted(A - sim), 'only sim', sorted(sim - A))

print('\nWhere each memo went (reader of the snapshot that went in):')
for t in ('P4', 'P4b', 'P4c', 'P2b'):
    bad = 0; per = {}
    for m in memos.get(t, []):
        rd = 'no memo (nothing added)' if not m['memo'] else (m['memo']['reader'] or 'first recording, no reader yet -> r1') + ('' if m['committed'] else ' REFUSED'); per.setdefault(rd, set()).add(who.get(m['c'].split('::', 1)[1], 'master'))
    print(f'  {t}: store -> readers whose recordings went into it: { {k: sorted(v) for k, v in per.items()} }')
print('\nMaster analyses (no snapshot):', [(m['c'], 'store unchanged' if m['storeUnchanged'] else 'STORE CHANGED') for m in masters])
mm = [m for L in memos.values() for m in L if 'MASTER' in m['c']]
print('  their memos:', [(m['c'], m['memo'], m['committed']) for m in mm])
json.dump(out, open('appcheck3-out.json', 'w'), ensure_ascii=False, indent=1)
