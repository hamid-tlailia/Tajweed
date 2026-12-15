import json,numpy as np,sys
fx=json.load(open('/home/claude/wt-refreeze/scripts/fixtures/rule-sites.json'))['sites']
OWN=('falaq','kawthar','fatiha','zalzala','fil','humaza','quraysh')
SR=16000; W=int(0.010*SR); H=int(0.0025*SR)
def feats(src,startMs):
  d='/home/user/calib-work/'+('own/' if src.split('-')[0] in OWN else 'masters/')
  x=np.fromfile(d+src+'.f32',dtype=np.float32)
  t0=max(0,startMs-300); t1=startMs+400
  seg=x[int(t0*SR/1000):int(t1*SR/1000)]
  n=1+(len(seg)-W)//H
  e=np.array([10*np.log10(np.mean(seg[i*H:i*H+W]**2)+1e-12) for i in range(n)])
  tc=lambda i:t0+(i*H+W/2)*1000/SR
  ti=lambda t:int(round(((t-t0)*SR/1000-W/2)/H))
  # vowel level: max in [start-300,start-60]
  vl=e[:max(1,ti(startMs-60))].max()
  # closure: min in [start-200,start+60]
  a,b=max(0,ti(startMs-200)),min(n-1,ti(startMs+60))
  c=a+int(np.argmin(e[a:b+1])); cdb=e[c]
  # burst: max 10ms rise after closure within 150ms
  bend=min(n-1,c+ti(startMs+150)-ti(startMs))
  rises=[e[i+4]-e[i] for i in range(c,max(c+1,bend-4))]
  if not rises: return None
  j=int(np.argmax(rises)); rise=rises[j]; bi=c+j
  pk=bi+int(np.argmax(e[bi:min(n,bi+20)])); pdb=e[pk]
  # release duration above closure+10dB from burst
  k=bi
  while k<n-1 and e[k+1]>cdb+10: k+=1
  dur=(k-bi)*H*1000/SR
  r=dict(closureMs=tc(c),closure_below_vowel=vl-cdb,burst_rise10ms=rise,release_above_closure=pdb-cdb,release_rel_vowel=pdb-vl,release_ms=dur,burstMs=tc(bi))
  return {k:float(v) for k,v in r.items()}
out=[]
for s in fx:
  if s['kind']!='qalqala' or not s.get('kubra'): continue
  own=s['src'].split('-')[0] in OWN
  if not own and s['truth']!='correct': continue
  f=feats(s['src'],s['startMs'])
  if f: out.append(dict(src=s['src'],word=s['word'],truth=s['truth'],own=own,dipDb=s.get('dipDb'),**f))
json.dump(out,open('/home/user/q8510/release.json','w'),ensure_ascii=False)
ex=[o for o in out if not o['own']]
def q(k,G): a=np.array([o[k] for o in G]); return 'min %.1f p05 %.1f p25 %.1f med %.1f'%(a.min(),*np.percentile(a,[5,25,50]))
print('experts n',len(ex))
for k in ('closure_below_vowel','burst_rise10ms','release_above_closure','release_rel_vowel','release_ms'): print(k,q(k,ex))
for o in out:
  if o['src']=='husary-85-10' or o['own']: print({k:(round(v,1) if isinstance(v,float) else v) for k,v in o.items()})
for k in ('burst_rise10ms','release_above_closure','release_ms'):
  v=sorted(o[k] for o in ex); h=[o for o in ex if o['src']=='husary-85-10'][0][k]
  print(k,'85:10 rank from bottom',sum(x<h for x in v)+1,'of',len(v))
