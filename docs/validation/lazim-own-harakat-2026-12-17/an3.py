import json,glob,statistics as st
from collections import defaultdict
exec(open('an2.py').read().split('res={}')[0])
def nat_of(r): return [x[6] for x in r['rc'] if x[2]=='madd' and x[3]=='مدٌّ بمقدار 2 رموز' and x[8]>=0.3 and x[9] is None]
print('floor | per reader flags (session harakat) | per-recording harakat (>=2 natural)')
for F in (4,5,6,7):
  line=[]
  for k,recs in by.items():
    har=st.median([v for r in recs for v in nat_of(r)])/2
    fs=fr=nodata=0; tot=0
    for r in recs:
      n=nat_of(r); hr=st.median(n)/2 if len(n)>=2 else None
      for x in r['rc']:
        if x[2]=='madd' and '6 رموز' in x[3]:
          tot+=1
          fs+= x[6]/har < F
          if hr is None: nodata+=1
          else: fr+= x[6]/hr < F
    line.append(f"{k[:8]} {fs}/{tot} rec {fr} nod {nodata}")
  print(F,' | '.join(line))
