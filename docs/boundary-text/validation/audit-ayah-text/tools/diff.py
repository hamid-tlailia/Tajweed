import json, sys, collections, glob
old = json.load(open('/home/claude/wt-tlb/docs/boundary-text/validation/inputs/main-79ed7fc-shown-items.json'))
new = {}
for f in sorted(glob.glob('/home/user/stage1-audit/out/c*.json')):
    for r in json.load(open(f)): new[r['name']] = r
idx = {r['name']: i for i, r in enumerate(old)}
key = lambda fl: (fl['word'], fl.get('pos'), fl['kind'], fl.get('letter'), fl.get('heard'), fl.get('want'))
rem = collections.Counter(); add = collections.Counter(); pchg = 0; precs = 0; nrec = 0; recs_changed = 0
remw = []; addw = []
for n, r in new.items():
    o = old[idx[n]]; nrec += 1
    ok = collections.Counter(key(x) for x in o['flags']); nk = collections.Counter(key(x) for x in r['flags'])
    d1 = ok - nk; d2 = nk - ok
    if d1 or d2: recs_changed += 1
    for k, c in d1.items(): rem[(k[2], k[3])] += c; remw.append((n, o['words'][k[0]] if k[0] < len(o['words']) else k[0], k[2], k[3], k[4]))
    for k, c in d2.items(): add[(k[2], k[3])] += c; addw.append((n, r['words'][k[0]] if k[0] < len(r['words']) else k[0], k[2], k[3], k[4]))
    if json.dumps(o['pauses']) != json.dumps(r['pauses']): precs += 1; pchg += abs(len(o['pauses']) - len(r['pauses']))
    for f in ('script', 'spans', 'words', 'aw', 'skipped', 'fit', 'noresult', 'alignFit'):
        if json.dumps(o.get(f)) != json.dumps(r.get(f)): print('FIELD DIFF', n, f)
print('records rerun', nrec, 'records with flag change', recs_changed)
print('flags removed', sum(rem.values()), 'added', sum(add.values()))
print('removed by kind/letter', rem.most_common())
print('added by kind/letter', add.most_common())
print('records with pause change', precs, 'pause count delta', pchg)
wc = collections.Counter(w for _, w, *_ in remw); print('removed by word', wc.most_common(20))
json.dump({'removed': remw, 'added': addw}, open('/home/user/stage1-audit/flag-diff.json', 'w'), ensure_ascii=False, indent=0)
merged = [new.get(r['name'], r) for r in old]
json.dump(merged, open('/home/user/stage1-audit/shown-items-with-text.json', 'w'), ensure_ascii=False)
