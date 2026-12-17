import json,glob,statistics as st
from collections import defaultdict
exec(open('an2.py').read().split('res={}')[0])
def nat_of(r): return [x[6] for x in r['rc'] if x[2]=='madd' and x[3]=='مدٌّ بمقدار 2 رموز' and x[8]>=0.3 and x[9] is None]
for F in (5,6):
 for MINN in (4,8):
  out=[]
  for k,recs in by.items():
    pool=[];fl=[];nod=0;tot=0
    for r in recs:   # run order as in file
      pool+=nat_of(r)
      for x in r['rc']:
        if x[2]=='madd' and '6 رموز' in x[3]:
          tot+=1
          if len(pool)<MINN: nod+=1; continue
          h=st.median(pool)/2
          if x[6]/h<F: fl.append((r['c'].split('|')[-1][:28],round(x[6]/h,1)))
    out.append(f"{k[:8]} {len(fl)}/{tot} abst {nod} {fl[:4]}")
  print('F',F,'minNat',MINN); print('  '+'\n  '.join(out))
