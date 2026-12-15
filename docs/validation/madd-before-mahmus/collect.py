import json,os,sys
fx=json.load(open('/home/claude/wt-refreeze/scripts/fixtures/rule-sites.json'))['sites']
OWN=('falaq-','kawthar-','fatiha-','zalzala-','fil-','humaza-','quraysh-')
M='/home/user/calib-work/masters/'
MADD=set('اۥۦ'); SHORT=set('َُِ')
MAHMUS=set('فحثهشخصسكت')
cache={}; rows=[]
for s in fx:
  if s['kind']!='madd' or s['name']!='madd' or s.get('munfasil') or s['prob']<0.3 or s['truth']!='correct' or s['src'].startswith(OWN) or s['symbols']!=2 or s.get('aaridh'): continue
  if s['src'] not in cache: cache[s['src']]=json.load(open(M+s['src']+'.json'))
  d=cache[s['src']]; sp=d['spans']
  i=[k for k,x in enumerate(sp) if abs(x[2]-s['startMs'])<=21 and x[1] in MADD]
  if not i: continue
  k=i[0]; j=k
  while j<len(sp) and sp[j][1] in MADD: j+=1
  nxt=sp[j] if j<len(sp) else None
  # preceding short vowel span
  p=k-1; prev=sp[p] if p>=0 and sp[p][1] in SHORT else None
  pc=sp[p-1] if prev and p-1>=0 else None  # consonant before the short vowel
  rows.append(dict(src=s['src'],word=s['word'],ratio=s['ratio'],ms=s['ms'],start=s['startMs'],atPause=bool(s.get('atPause')),
    unit=s['ms']/s['ratio'] if s['ratio'] else None,
    next=nxt[1] if nxt else '#', nextStart=nxt[2] if nxt else None,
    prevV=prev[1] if prev else None, prevStart=prev[2] if prev else None, prevEnd=prev[3] if prev else None,
    consEnd=pc[3] if pc else None, consStart=pc[2] if pc else None))
json.dump(rows,open('/home/user/mahmus/rows.json','w'),ensure_ascii=False)
print(len(rows), sum(r['next'] in MAHMUS for r in rows), sum(r['atPause'] for r in rows))
