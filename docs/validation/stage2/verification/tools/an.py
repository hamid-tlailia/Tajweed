import json, glob, collections, csv, sys
rows = []
for f in sorted(glob.glob('/home/user/stage2/inv/o*.json')):
    rows += json.load(open(f))
def grp(n): return n.split('|')[0]
print('recordings', len(rows))
err = [r for r in rows if 'err' in r]; noreq = [r for r in rows if r.get('noreq')]
print('errors', len(err), [ (r['name'], r['err'][:120]) for r in err[:5]]); print('noreq', len(noreq))
ok = [r for r in rows if 'violations' in r]
viol = [r for r in ok if r['violations']]
print('checked', len(ok), 'with violations', len(viol))
for r in viol[:20]: print('  VIOL', r['name'], r['violations'][:3])
byg = collections.Counter(grp(r['name']) for r in ok); print('by set', dict(byg))
skipped = collections.Counter(r['skipped'] for r in ok); print('skipped (engine did not judge)', dict(skipped))
# boundaries
B = collections.Counter(); U = collections.Counter(); H = collections.Counter(); ex = collections.defaultdict(list)
tot_un = 0; nb = 0
for r in ok:
    nb += r['nBounds']
    for b in r['targetBounds']:
        g = 'P' if r['name'].startswith('P:') else 'W'
        sub = r['name'].split('|')[0]
        B[(b['ctx'], b['cls'], b['source'])] += 1
        U[(sub, b['ctx'], b['cls'])] += 1
print('boundaries total', nb)
for k, v in sorted(B.items()): print('  ', k, v)
print('per set x ctx x class')
for k, v in sorted(U.items()): print('  ', k, v)
# main stops in target contexts -> what happened
ms = collections.Counter()
for r in ok:
    for b in r['targetBounds']:
        if b['mainStop']: ms[(b['ctx'], b['cls'])] += 1
print('main stops in target ctx -> branch class', dict(ms))
# withheld
W = collections.Counter(); WK = collections.Counter()
for r in ok:
    for w in r['withheld']:
        W[w['reading']] += 1; WK[(w['reading'], w['kind'], w['sure'])] += 1
print('withheld', dict(W)); 
for k, v in sorted(WK.items(), key=str): print('  ', k, v)
mf = sum(r['mainFlags'] for r in ok); xf = sum(r['expFlags'] for r in ok); print('flags main', mf, 'branch shown', xf)
# drop evidence / longest still among uncertain
for ctx in ('munfasil', 'silah', 'iqlab-nun', 'iqlab-tanween'):
    us = [b for r in ok for b in r['targetBounds'] if b['ctx'] == ctx and b['cls'] == 'uncertain']
    if us:
        ls = sorted(b['longestStill'] for b in us if b['longestStill'] is not None)
        print(ctx, 'uncertain', len(us), 'longestStill frames min/med/max', ls[0] if ls else None, ls[len(ls)//2] if ls else None, ls[-1] if ls else None, 'drop', dict(collections.Counter(b['drop'] for b in us)))
json.dump(rows, open('/home/user/stage2/inv/all.json', 'w'))
