import json,statistics as st
R=[r for r in json.load(open('/home/user/mahmus/rows.json')) if not r['atPause'] and r['next']!='#']
MAHMUS=set('فحثهشخصسكت')
def q(a,p): a=sorted(a); return a[min(len(a)-1,int(p*(len(a)-1)))]
def desc(a): return f"n={len(a)} min={min(a):.3f} p05={q(a,.05):.3f} p25={q(a,.25):.3f} med={st.median(a):.3f} p75={q(a,.75):.3f}"
V=[r for r in R if r['next'] in MAHMUS]; J=[r for r in R if r['next'] not in MAHMUS]
print('ratio voiceless',desc([r['ratio'] for r in V])); print('ratio voiced   ',desc([r['ratio'] for r in J]))
print('ms voiceless',desc([r['ms'] for r in V])); print('ms voiced',desc([r['ms'] for r in J]))
print('unit voiceless',st.median([r['unit'] for r in V]),'voiced',st.median([r['unit'] for r in J]))
# combined: prev short vowel start -> madd end, in haraka units
C=lambda r:(r['start']+r['ms']-r['prevStart'])/r['unit'] if r['prevStart'] is not None else None
cv=[C(r) for r in V if C(r)]; cj=[C(r) for r in J if C(r)]
print('combined(vowel+madd)/unit voiceless',desc(cv)); print('combined voiced',desc(cj))
# prev vowel duration attributed
pv=[r['prevEnd']-r['prevStart'] for r in V if r['prevStart'] is not None]; pj=[r['prevEnd']-r['prevStart'] for r in J if r['prevStart'] is not None]
print('prev short span ms voiceless med',st.median(pv),'voiced',st.median(pj))
gv=[r['start']-r['prevEnd'] for r in V if r['prevEnd'] is not None]; gj=[r['start']-r['prevEnd'] for r in J if r['prevEnd'] is not None]
print('gap prevEnd->maddStart med voiceless',st.median(gv),'voiced',st.median(gj))
print('lowest 20 overall: voiceless',sum(1 for r in sorted(R,key=lambda r:r['ratio'])[:20] if r['next'] in MAHMUS),'of 20; lowest 100:',sum(1 for r in sorted(R,key=lambda r:r['ratio'])[:100] if r['next'] in MAHMUS))
print('share voiceless overall',len(V)/len(R))
# by next letter
from collections import defaultdict
by=defaultdict(list)
for r in R: by[r['next']].append(r['ratio'])
for k,v in sorted(by.items(),key=lambda kv:st.median(kv[1])):
  if len(v)>=25: print(k, 'M' if k in MAHMUS else ' ', len(v), round(st.median(v),3), round(q(v,.05),3))
