# Stage 3 invariant summary: same counting as stage2/tools/an.py, plus record-by-record comparison with Stage 2.
import json, glob, collections, sys
def load(pats):
    rows=[]
    for p in pats:
        for f in sorted(glob.glob(p)): rows += json.load(open(f))
    return rows
s3 = load(['/home/user/stage3/inv/o*.json','/home/user/stage3/inv/p*.json'])
s2 = load(['/home/user/stage2/inv/o*.json'])
print('recordings', len(s3), '(stage2', len(s2), ')')
k3 = {r['name']: r for r in s3}; k2 = {r['name']: r for r in s2}
print('unique names', len(k3), len(k2), 'same name set', set(k3)==set(k2))
diff = [n for n in k2 if k3.get(n) != k2[n]]
print('records differing from stage2', len(diff), diff[:10])
err=[r for r in s3 if 'err' in r]; print('errors', len(err))
ok=[r for r in s3 if 'violations' in r]; viol=[r for r in ok if r['violations']]
print('checked', len(ok), 'with violations', len(viol))
mp=sum(len(r['mainPauses']) for r in ok); ep=sum(len(r['expPauses']) for r in ok); un=sum(len(r['uncertain']) for r in ok)
print('main pauses', mp, 'branch confirmed', ep, 'uncertain', un, 'confirmed+uncertain', ep+un)
newstop=sum(len(set(r['expPauses'])-set(r['mainPauses'])) for r in ok); print('new confirmed stops', newstop)
print('flags main', sum(r['mainFlags'] for r in ok), 'branch shown', sum(r['expFlags'] for r in ok))
B=collections.Counter()
for r in ok:
    for b in r['targetBounds']: B[(b['ctx'], b['cls'], b['source'])]+=1
for k,v in sorted(B.items()): print('  ',k,v)
W=collections.Counter()
for r in ok:
    for w in r['withheld']: W[w['reading']]+=1
print('withheld', dict(W), 'total', sum(W.values()))
