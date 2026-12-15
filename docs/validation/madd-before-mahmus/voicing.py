import json,numpy as np,sys
M='/home/user/calib-work/masters/'
MAHMUS=set('فحثهشخصسكت')
rows=json.load(open('/home/user/mahmus/rows.json'))
SR=16000; W=int(0.03*SR); H=int(0.005*SR)
cache={}
def frames(src):
  if src in cache: return cache[src]
  x=np.fromfile(M+src+'.f32',dtype=np.float32)
  n=1+max(0,(len(x)-W)//H)
  e=np.zeros(n); v=np.zeros(n)
  lo,hi=int(SR/400),int(SR/70)
  for i in range(n):
    f=x[i*H:i*H+W]; f=f-f.mean(); en=float((f*f).sum())
    e[i]=10*np.log10(en/W+1e-12)
    if en<=0: continue
    ac=np.correlate(f,f,'full')[W-1:]
    v[i]=ac[lo:hi].max()/ac[0]
  cache.clear(); cache[src]=(e,v); return e,v
out=[]
for r in sorted(rows,key=lambda r:r['src']):
  if r['atPause'] or r['next']=='#' or r['nextStart'] is None or r['prevStart'] is None: continue
  e,v=frames(r['src'])
  peak=e.max()
  voiced=(v>0.5)&(e>peak-40)
  # frame index of time t (frame centre)
  ti=lambda t:int(round((t/1000*SR - W/2)/H))
  mid=ti((r['start']+r['nextStart'])/2)
  if mid<0 or mid>=len(v) or not voiced[mid]: out.append(dict(r,vEnd=None,vStart=None)); continue
  a=mid
  while a>0 and voiced[a-1]: a-=1
  b=mid
  while b<len(v)-1 and voiced[b+1]: b+=1
  tc=lambda i:(i*H+W/2)/SR*1000
  out.append(dict(r,vStart=tc(a),vEnd=tc(b)+H/SR*1000/2))
json.dump(out,open('/home/user/mahmus/voiced.json','w'),ensure_ascii=False)
print(len(out),sum(o['vEnd'] is None for o in out))
