# What the live app (main 974d826 = coarse branch tree) shows a reader on each of the 26 tartil expert sites under 2.4.
import json,collections
T=json.load(open('/home/user/gdbg/sites.json')); O=json.load(open('/home/user/coarse/outA-all.json'))
c=collections.Counter()
for nm in ('ikhfa','idgham-ghunna'):
    for r in T['tartil|'+nm]:
        if r[0]>=2.4: continue
        rec,w=r[2],r[3]; o=O.get(rec)
        if o is None: print('missing',rec); continue
        f=[x for x in (o['findings'] or []) if x['i']==w]
        its=[(it['state'],it['conf'],it['label']) for x in f for it in x['items'] if it['rule'] in ('ghunna','ikhfa','idgham') or 'غن' in it.get('what','') or 'إخفاء' in it.get('what','') or 'إدغام' in it.get('what','')]
        word=f[0]['w'] if f else '?'
        st=its[0][1] if its else 'none'; c[st]+=1
        print(f'{rec:40s} {nm:14s} ratio {r[0]:.2f} word {w:2d} {word:12s} -> {its}')
print(dict(c))
