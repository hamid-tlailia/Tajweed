"""Variants of the unconfirmed and switching paths, measured beside the implemented policy (sim2.py).
B: an unconfirmed recording is added to the current store when the guard lets it through (the policy
   behind the 110/8 numbers approved on 17/12). R: «قارئٌ آخر» may return to an earlier reader's store
   (a reader picker; not implemented)."""
import io, contextlib, itertools
with contextlib.redirect_stdout(io.StringIO()):
    import sim2
from sim2 import Store, by, judge_rec, own_refs, first_confirm, scenario, pairs, CONTROL, MINR
key = lambda o: (o['reader'], o['c'], o['i'], o['w'])

def run(events, unconf_add):
    st = Store(); out = []
    for ev in events:
        if ev[0] == 'confirm': st.confirm(); continue
        if ev[0] == 'new': st.start_new(); continue
        if ev[0] == 'goto':
            if ev[1] not in st.readers: st.readers[ev[1]] = []
            st.current = ev[1]; st.confirmed = True; continue
        rec = ev[1]
        if not (rec['textOk'] and rec['char']): continue
        ref = st.reference_for(rec['c'], own_refs(rec))
        if unconf_add == 'guard' and ref['mode'] == 'unconfirmed': ref['add'] = True
        res, mine = judge_rec(rec, ref['refs'], True)
        for site, sr, f, how in res:
            out.append(dict(reader=rec['reader'], c=rec['c'], i=site['i'], w=site['w'], sr=sr, flag=f, how=how, mode=ref['mode'], nown=len(own_refs(rec))))
        if ref['add']: st.remember(rec['c'], mine)
    return out

iso = {r: run(first_confirm(v), 'never') for r, v in by.items()}
def cmp(rows, base):
    bf = {key(o) for o in base if o['flag']}; F = {key(o) for o in rows if o['flag']}
    return F - bf, bf - F, sum(o['sr'] is not None for o in rows), sum(o['sr'] is not None for o in base)

print('One reader, never answers the question:')
for v in ('never', 'guard'):
    tot = [0, 0, 0, 0]; lst = []
    for r, recs in by.items():
        a, l, j, bj = cmp(run([('rec', x) for x in recs], v), iso[r])
        tot[0] += len(a); tot[1] += len(l); tot[2] += j; tot[3] += bj; lst += [('ADD',) + k for k in a] + [('LOST',) + k for k in l]
    print(f'  unconfirmed adds={v:6s}: extra {tot[0]}, lost {tot[1]}, judged {tot[2]}/{tot[3]}', lst)

print('Two readers, nobody answers (45 scenarios):')
for v in ('never', 'guard'):
    tot = [0, 0, 0, 0, 0]; lost = []
    for a_, b_ in pairs:
        for order in ('A then B', 'B then A', 'alternate'):
            rows = run(scenario(a_, b_, order, 'none'), v)
            a, l, j, bj = cmp(rows, iso[a_] + iso[b_])
            tot[0] += len(a); tot[1] += sum(1 for k in a if k[0] in CONTROL); tot[2] += len(l); tot[3] += j; tot[4] += bj; lost += list(l)
    print(f'  unconfirmed adds={v:6s}: extra {tot[0]} (control {tot[1]}), lost {tot[2]}, judged {tot[3]}/{tot[4]}')

print('Alternating two readers, honest answers (15 scenarios):')
for mode in ('new store at each switch (implemented)', 'return to own store (reader picker)'):
    tot = [0, 0, 0, 0, 0]; det = []
    for a_, b_ in pairs:
        A, B = by[a_], by[b_]; ev = []; ids = {a_: 'r1', b_: 'r2'}; prev = None; first = True
        for x, y in itertools.zip_longest(A, B):
            for who, r in ((a_, x), (b_, y)):
                if not r: continue
                if prev is not None and who != prev:
                    ev.append(('new',) if mode.startswith('new') else ('goto', ids[who]))
                elif prev is None and not mode.startswith('new'):
                    ev.append(('goto', ids[who]))
                ev.append(('rec', r))
                if first: ev.append(('confirm',)); first = False
                prev = who
        rows = run(ev, 'never'); a, l, j, bj = cmp(rows, iso[a_] + iso[b_])
        tot[0] += len(a); tot[1] += sum(1 for k in a if k[0] in CONTROL); tot[2] += len(l); tot[3] += j; tot[4] += bj
        det += [('ADD', a_, b_) + k for k in a] + [('LOST', a_, b_) + k for k in l]
    print(f'  {mode}: extra {tot[0]} (control {tot[1]}), lost {tot[2]}, judged {tot[3]}/{tot[4]}')
    for d in det: print('     ', d)
