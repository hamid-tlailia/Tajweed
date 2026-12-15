import json,glob,re,sys
rows=[]
for f in sorted(glob.glob('/home/user/stage2/inv/c*.json')): rows+=json.load(open(f))
q=json.load(open('/home/user/main-79ed7fc/public/quran.json'))
txt={(s['id'],a['n']):a['text'] for s in q['surahs'] for a in s['ayahs']}
WAQF=re.compile('[ۖ-ۜ]')
def marks(t):
    n=-1;out=[]
    toks=re.sub('[ ⁠‌﻿]','',t).split()
    for raw in toks:
        if re.search('[ء-ي]',raw): n+=1
        if n>=0 and WAQF.search(raw): out.append(n)
    return out,n
aff=[];tot=0
for r in rows:
    if r[3] is None or len(r[3])!=1: continue
    m,n=marks(txt[(r[2],r[3][0])])
    inner=[k for k in m if k!=n]
    if inner: aff.append(r)
print('single-ayah',sum(1 for r in rows if r[3] and len(r[3])==1),'with inner waqf mark',len(aff))
json.dump(aff,open('/home/user/stage1/audit-affected-rows.json','w'))
