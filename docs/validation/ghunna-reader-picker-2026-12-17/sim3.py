"""Reader picker («قارئٌ آخر» → choose an earlier reader of the session, or a new one), measured against
main and against 56fb011, on the same sessions as ../ghunna-reader-ref-2026-12-17/sim2.py.
Policies, line for line with the code:
  main       one store per tab, no guard, no identity (main f2d72b2)
  56fb011    one store per reader, guard x1.5, «قارئٌ آخر» always opens an empty store
  picker     as 56fb011, but «قارئٌ آخر» lets the user return to an earlier reader's store (selectReader)
Inputs: the harness outputs used by sim2.py (outside the repo, never uploaded). Numbers only."""
import sys, io, contextlib, itertools, json
sys.path.insert(0, '../ghunna-reader-ref-2026-12-17')
with contextlib.redirect_stdout(io.StringIO()):
    import sim2
from sim2 import Store, by, judge_rec, own_refs, MINR, med, CAP

class Store3(Store):
    def select(s, rid_reader):
        assert rid_reader in s.readers
        s.current = rid_reader; s.confirmed = True

def run(events, policy):
    """events: ('rec', rec) | ('confirm',) | ('new',) | ('pick', label) | ('wrongpick', label).
    label = which person's store the user picks; the picker policy maps it to that person's store id."""
    st = Store3(); out = []; sid = {}          # person -> store id (what the picker shows as «القارئ الأوّل»…)
    tab = []                                   # main: one store per tab
    who_now = None
    for ev in events:
        k = ev[0]
        if policy == 'main':
            if k == 'rec': pass
            else: continue
        else:
            if k == 'confirm': st.confirm(); continue
            if k == 'new': st.start_new(); continue
            if k in ('pick', 'wrongpick'):
                person = ev[1]
                if policy == 'picker' and person in sid: st.select(sid[person])
                else: st.start_new()           # 56fb011 has no picker: «قارئٌ آخر» = new store
                continue
        rec = ev[1]
        if not (rec['textOk'] and rec['char']): continue
        own = own_refs(rec)
        if policy == 'main':
            pool = [m for r, m in tab if r != rec['c']]
            res, mine = judge_rec(rec, pool, True)
            mode = 'tab'
            tab[:] = [p for p in tab if p[0] != rec['c']] + [(rec['c'], round(m)) for m in mine]
            tab[:] = tab[-CAP:]
        else:
            ref = st.reference_for(rec['c'], own)
            res, mine = judge_rec(rec, ref['refs'], True)
            mode = ref['mode']
            if ref['add']:
                st.remember(rec['c'], mine)
            # the picker shows a store under the person whose first recording opened it
            if st.current and rec['reader'] not in sid and st.readers.get(st.current) and \
               all(st.current != v for v in sid.values()):
                sid[rec['reader']] = st.current
        for site, sr, f, how in res:
            out.append(dict(reader=rec['reader'], c=rec['c'], i=site['i'], w=site['w'], sr=sr, flag=f, how=how,
                            mode=mode, nown=len(own)))
    return out

key = lambda o: (o['reader'], o['c'], o['i'], o['w'])

def first_confirm(recs):
    ev = []
    for n, r in enumerate(recs):
        ev.append(('rec', r))
        if n == 0: ev.append(('confirm',))
    return ev

# Baseline = each reader alone in its own session with the correct identity and no guard (as in sim2.py).
iso = {r: sim2.run(first_confirm(v), guard=False) for r, v in by.items()}
readers = ['husary', 'Alafasy', 'abdul_basit', 'Maher_AlMuaiqly', 'saood_ash-shuraym']
CONTROL = set(readers)
pairs = [('HIS', r) for r in readers] + list(itertools.combinations(readers, 2))
everyone = ['HIS'] + readers
triples = list(itertools.combinations(everyone, 3))

def seq_of(people, order):
    lists = [[(p, r) for r in by[p]] for p in people]
    if order == 'A then B': return lists[0] + lists[1]
    if order == 'B then A': return lists[1] + lists[0]
    if order == 'return':        # A's first half, all of B, then A comes back for the rest
        h = len(lists[0]) // 2
        return lists[0][:h] + lists[1] + lists[0][h:]
    out = []                      # alternate / round-robin
    for row in itertools.zip_longest(*lists):
        out += [x for x in row if x]
    return out

def events(people, order, case):
    seq = seq_of(people, order); ev = []; prev = None; first = True; seen = []
    for who, r in seq:
        if prev is not None and who != prev:
            if case in ('correct', 'switch'):
                ev.append(('pick', who) if who in seen else ('new',))
            elif case == 'wrongpick':
                # deliberately picks a store that is not his: the other person's, once it exists
                wrong = [p for p in seen if p != who]
                ev.append(('wrongpick', wrong[-1]) if wrong and who in seen else ('new',))
        ev.append(('rec', r))
        if first and case != 'none': ev.append(('confirm',))
        if who not in seen: seen.append(who)
        first = False; prev = who
    return ev

def measure(groups, orders, case, policy):
    t = dict(scen=0, added=0, added_control=0, added_his=0, added_few=0, lost=0, judged=0, unmeasured=0,
             base_judged=0, base_unmeasured=0, guarded=0, added_list=[], lost_list=[])
    for people in groups:
        for order in orders:
            rows = run(events(people, order, case), policy)
            base = [o for p in people for o in iso[p]]
            bf = {key(o) for o in base if o['flag']}; F = {key(o) for o in rows if o['flag']}
            byk = {key(o): o for o in rows}
            add = F - bf; lost = bf - F
            t['scen'] += 1; t['added'] += len(add); t['lost'] += len(lost)
            t['added_control'] += sum(1 for k in add if k[0] in CONTROL)
            t['added_his'] += sum(1 for k in add if k[0] == 'HIS')
            t['added_few'] += sum(1 for k in add if byk[k]['nown'] < MINR)
            t['judged'] += sum(1 for o in rows if o['sr'] is not None)
            t['unmeasured'] += sum(1 for o in rows if o['sr'] is None and not o['flag'])
            t['base_judged'] += sum(1 for o in base if o['sr'] is not None)
            t['base_unmeasured'] += sum(1 for o in base if o['sr'] is None and not o['flag'])
            t['guarded'] += len({o['c'] for o in rows if o['mode'] == 'guarded'})
            t['added_list'] += [tuple(people) + (order,) + k for k in sorted(add)]
            t['lost_list'] += [tuple(people) + (order,) + k for k in sorted(lost)]
    return t

CASES = [
    ('1. correct identity', 'correct', pairs, ('A then B', 'B then A')),
    ('2a. wrong: answers «yes, same reader» for the other', 'wrong', pairs, ('A then B', 'B then A', 'alternate')),
    ('2b. wrong store picked on purpose (alternating)', 'wrongpick', pairs, ('alternate',)),
    ('3. identity never given', 'none', pairs, ('A then B', 'B then A', 'alternate')),
    ('4. two readers alternate, honest', 'switch', pairs, ('alternate',)),
    ('4b. return after the other reader\'s whole session', 'switch', pairs, ('return',)),
    ('4c. three readers round-robin, honest', 'switch', triples, ('alternate',)),
]
POLICIES = ('main', '56fb011', 'picker')
summary = {}; detail = {}
for title, case, groups, orders in CASES:
    for pol in POLICIES:
        t = measure(groups, orders, case, pol)
        summary[f'{title} | {pol}'] = {k: v for k, v in t.items() if not k.endswith('_list')}
        detail[f'{title} | {pol}'] = {'added': t['added_list'], 'lost': t['lost_list']}

print('case | policy | scenarios | extra alerts (control / his takes / from recordings with <3 own ghunnas) | baseline catches lost | judged (baseline) | «لم يُقَس» (baseline) | recordings guarded')
for n, t in summary.items():
    print(f"{n:70s} {t['scen']:3d} | {t['added']:4d} ({t['added_control']} / {t['added_his']} / {t['added_few']}) | {t['lost']:3d} | {t['judged']} ({t['base_judged']}) | {t['unmeasured']} ({t['base_unmeasured']}) | {t['guarded']}")

print('\nDetail, picker policy (every extra alert and every lost catch):')
for n, d in detail.items():
    if not n.endswith('| picker'): continue
    if d['added'] or d['lost']:
        print(' ', n)
        for x in d['added']: print('     EXTRA', x)
        for x in d['lost']: print('     LOST ', x)
print('\nDetail, 56fb011 in case 4 (what the picker removes):')
for n in ('4. two readers alternate, honest | 56fb011', "4b. return after the other reader's whole session | 56fb011", '4c. three readers round-robin, honest | 56fb011'):
    d = detail[n]
    print(' ', n, 'extra', len(d['added']), 'lost', len(d['lost']))
    for x in d['added']: print('     EXTRA', x)
    for x in d['lost']: print('     LOST ', x)

# Case 5: data not enough for a reliable median. Recordings with fewer than 3 own wasl ghunnas, and the
# judgments left «لم يُقَس» because the reference had fewer than 3 ghunnas (no guessing), per policy, in case 1.
usable = [r for v in by.values() for r in v if r['textOk'] and r['char']]
few = [r for r in usable if len(own_refs(r)) < MINR]
print(f'\nCase 5: usable recordings {len(usable)}, with fewer than {MINR} own wasl ghunnas {len(few)} ({100*len(few)/len(usable):.0f}%)')
for pol in POLICIES:
    rows = []
    for p in everyone:
        rows += run(first_confirm(by[p]), pol) if pol != 'main' else run([('rec', r) for r in by[p]], 'main')
    um = [o for o in rows if o['sr'] is None and not o['flag']]
    print(f'  each reader alone, {pol:8s}: judged {sum(o["sr"] is not None for o in rows)}, «لم يُقَس» {len(um)} '
          f'(of them in the first recording of the session {sum(1 for o in um if o["mode"] in ("first", "tab"))}), '
          f'guarded recordings {len({o["c"] for o in rows if o["mode"] == "guarded"})}')
json.dump(dict(summary=summary, detail=detail), open('sim3-out.json', 'w'), ensure_ascii=False, indent=0)
