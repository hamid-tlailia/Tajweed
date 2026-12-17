import json,glob,collections,unicodedata
rows=[json.loads(L[3:]) for f in sorted(glob.glob('/home/user/sbs/logs/log*.txt')) for L in open(f) if L.startswith('BS ')]
R=collections.Counter(x['r'] for r in rows for x in r['rc'])
print('rc rules',R)
Q=json.load(open('/home/claude/wt-bs/public/quran.json'))['surahs']
def words(s,a):
    t=Q[s-1]['ayahs'][a-1]['text']
    for ch in '\u200a\u2060\u200c\ufeff': t=t.replace(ch,'')
    o=[]
    for raw in t.split():
        if any('ء'<=ch<='ي' for ch in raw): o.append(raw)
        elif o: o[-1]+=raw
    return o
def letters(w): return [c for c in w if 'ء'<=c<='ي']
sites=[]; emp=collections.Counter(); allahU=[]
for r in rows:
    if not r['boundary']: continue
    W=[]
    for a in r['ayahs']:
        w=words(r['sid'],a)
        if a==1 and r['sid'] not in (1,9) and len(w)>4 and w[:4]==words(1,1)[:4]: w=w[4:]
        W+=w
    if len(W)!=len(r['boundary']): continue
    for i,b in enumerate(r['boundary']):
        if b!='undecided': continue
        L=letters(W[i])
        if L and L[-1]=='ر':
            e=[x for x in r['rc'] if x['i']==i and x['r'] not in ('ghunna','madd','qalqala','izhar','ikhfa','idgham','iqlab')]
            sites.append((r['c'],r['rd'],r['sid'],r['ayahs'],i,W[i],[(x['r'],x['v'],x['s']) for x in e],[f for f in r['hk'] if f['k']=='tafkheem' and f['w']-(r['off'] or 0)==i]))
        if i+1<len(W) and 'للَّه' in W[i+1].replace('ٱ','ا') or (i+1<len(W) and W[i+1].startswith('ٱللَّه')):
            allahU.append((r['c'],r['rd'],r['sid'],r['ayahs'],i,W[i],W[i+1],[f for f in r['hk'] if f['k']=='tafkheem' and f['w']-(r['off'] or 0)==i+1]))
print('raa-final at undecided',len(sites))
for s in sites: print(s)
print('allah after undecided',len(allahU), 'flags', sum(len(a[-1]) for a in allahU))
for a in allahU[:40]: print(a)
