import json,glob,collections,unicodedata
rows=[json.loads(L[3:]) for f in sorted(glob.glob('/home/user/sbs/logs/log*.txt')) for L in open(f) if L.startswith('BS ')]
CONTROL={'husary','Alafasy','Maher_AlMuaiqly','saood_ash-shuraym','abdul_basit'}
def grp(rd): return 'positive' if rd=='Hamid' else ('control' if rd in CONTROL else 'neutral')
print('rows',len(rows),'with boundary',sum(1 for r in rows if r['boundary']))
# boundary states over all rows
bc=collections.Counter(b for r in rows if r['boundary'] for b in r['boundary'][:-1])
print('word boundaries (excluding last word)',dict(bc))
# undecided sites by kind, and what they would have been read as wasl / as waqf
U=collections.defaultdict(collections.Counter)
dep=collections.Counter()
for r in rows:
    for s in r['sites']:
        if s['b'] is None: continue
        dep[s['k']]+=1
        if s['u']:
            U[s['k']]['n']+=1; U[s['k']]['wasl:'+str(s['vw'])]+=1; U[s['k']]['waqf:'+str(s['vq'])]+=1
            U[s['k']]['g:'+grp(r['rd'])]+=1
print('boundary-dependent sites by kind',dict(dep))
for k,v in U.items(): print('undecided',k,dict(v))
# shown error verdicts among rc at undecided: should be none
bad=[(r['c'],x) for r in rows for x in r['rc'] if x['b']=='undecided' and x['s']!='insufficient']
print('rc at undecided not abstained',len(bad))
# health
H=collections.Counter()
for r in rows:
    h=r['health']
    if h: H['sites']+=h['sites'];H['und']+=h['undecided'];H['waqf']+=h['waqf'];H['an']+=1
    H['rows']+=1; H['unmeasured']+= (not r['charLevel'])
print('health',dict(H), 'undecided rate %.1f%%'%(100*H['und']/max(1,H['sites'])), 'lam yuqas %.1f%%'%(100*H['unmeasured']/H['rows']))
# worker raa layer at undecided boundaries: word-final raa exposure
Q=json.load(open('/home/claude/wt-bs/public/quran.json'))['surahs']
def words(s,a):
    t=Q[s-1]['ayahs'][a-1]['text']
    for ch in ' ⁠‌﻿': t=t.replace(ch,'')
    o=[]
    for raw in t.split():
        if any('ء'<=ch<='ي' for ch in raw): o.append(raw)
        elif o: o[-1]+=raw
    return o
def lastletter(w):
    L=[c for c in w if 'ء'<=c<='ي']
    return L[-1] if L else ''
raa=0;raaflag=0;qk=0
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
        if lastletter(W[i])=='ر':
            raa+=1
            raaflag+=sum(1 for f in r['hk'] if f['k']=='tafkheem' and f['w']-(r['off'] or 0)==i)
print('undecided boundaries after a word ending in raa (worker raa layer judges these by the wasl form)',raa,'worker raa flags there',raaflag)
