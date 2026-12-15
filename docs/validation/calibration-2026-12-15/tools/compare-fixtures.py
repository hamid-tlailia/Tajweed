import json, sys, collections
old = json.load(open(sys.argv[1]))['sites']; new = json.load(open(sys.argv[2]))['sites']
def grp(s):
    src = s['src']
    for r in ('abdulbasit','husary','minshawi'):
        if src.startswith(r+'-'): return r
    return 'own'
def key(s): return (s['src'], s['kind'], s['name'], s['word'], s.get('ayah'))
print('total', len(old), '->', len(new))
for g in ('abdulbasit','husary','minshawi','own'):
    print(g, sum(grp(s)==g for s in old), '->', sum(grp(s)==g for s in new))
for t in ('correct','dropped','other'):
    print('truth', t, sum(s['truth']==t for s in old), '->', sum(s['truth']==t for s in new))
ko = collections.Counter(map(key, old)); kn = collections.Counter(map(key, new))
print('site keys only in old', sum((ko-kn).values()), 'only in new', sum((kn-ko).values()))
oi = collections.defaultdict(list); ni = collections.defaultdict(list)
for s in old: oi[key(s)].append(s)
for s in new: ni[key(s)].append(s)
same = diff = 0; dr = []; dp = []; truthch = 0
for k in oi:
    if k not in ni or len(oi[k]) != len(ni[k]): continue
    for a, b in zip(oi[k], ni[k]):
        if a['truth'] != b['truth']: truthch += 1
        if a.get('ratio') == b.get('ratio') and a.get('prob') == b.get('prob') and a.get('ms') == b.get('ms'): same += 1
        else:
            diff += 1
            if a.get('ratio') is not None and b.get('ratio') is not None: dr.append(abs(a['ratio'] - b['ratio']))
            if a.get('prob') is not None and b.get('prob') is not None: dp.append(abs(a['prob'] - b['prob']))
print('paired identical', same, 'paired differing', diff, 'truth changed', truthch)
if dr:
    dr.sort(); print('ratio |diff| median %.3f p95 %.3f max %.3f' % (dr[len(dr)//2], dr[int(len(dr)*.95)], dr[-1]))
if dp:
    dp.sort(); print('prob |diff| median %.3f p95 %.3f max %.3f' % (dp[len(dp)//2], dp[int(len(dp)*.95)], dp[-1]))
byg = collections.Counter(); byk = collections.Counter()
for k in set(ko)|set(kn):
    if ko[k] != kn[k]: byg[grp({'src':k[0]})] += 1; byk[k[1]] += 1
print('changed-key by group', dict(byg)); print('changed-key by kind', dict(byk))
