import json,glob,statistics as st,sys
from collections import defaultdict
R={}
for f in sorted(glob.glob('lo*.txt'))+['m2.txt']:
  for l in open(f,encoding='utf-8'):
    if l.startswith('R1 '): r=json.loads(l[3:]); R[r['c']]=r
def reader(c): return c.split('|')[0][2:]
by=defaultdict(list)
for c,r in R.items(): by[reader(c)].append(r)
H={}
for f in ['/home/user/it1/iso-U-tartil.txt']:
  for l in open(f,encoding='utf-8'):
    if l.startswith('R1 '): r=json.loads(l[3:]); H[r['c']]=r
by['HIS']=list(H.values())
res={}
for k,recs in by.items():
  nat=[x[6] for r in recs for x in r['rc'] if x[2]=='madd' and x[3]=='مدٌّ بمقدار 2 رموز' and x[8]>=0.3 and x[9] is None]
  har=st.median(nat)/2
  rows=[]
  for r in recs:
    for x in r['rc']:
      if x[2]=='madd' and '6 رموز' in x[3]:
        rows.append(dict(c=r['c'],w=x[1],ms=x[6],h=round(x[6]/har,2),v=x[4],st=x[5],conf=x[8],b=x[9],text=r['textCheck']))
  rows.sort(key=lambda s:s['h'])
  res[k]=dict(har=har,nnat=len(nat),nrec=len(recs),rows=rows)
  print(f"{k}: recs {len(recs)} natural {len(nat)} haraka {har:.0f} ms, lazim sites {len(rows)}, verdicts", {v:sum(s['v']==v for s in rows) for v in ('ok','unknown','short','long')})
  print('   lowest', [(s['c'].split('|')[-1],s['w'],s['h'],s['ms'],s['conf']) for s in rows[:5]])
json.dump(res,open('an2.json','w'),ensure_ascii=False)
