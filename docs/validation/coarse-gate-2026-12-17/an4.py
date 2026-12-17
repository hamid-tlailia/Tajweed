import json,glob,sys
from collections import Counter,defaultdict
R={}
for f in ['o0.txt','o1.txt','o2.txt','o3.txt']:
  for l in open(f,encoding='utf-8'):
    if l.startswith('R1 '): r=json.loads(l[3:]); R[r['c']]=r
def grp(c):
  if c.startswith('H:husary'): return 'C-Husary'
  b=c.split('|',1)[-1].lower()
  for k,v in (('alafasy','C-Alafasy'),('maher','C-Maher'),('abdul_basit','C-AbdulBasit'),('saood','C-Shuraym')):
    if b.startswith(k): return v
  return 'Mine'
T=defaultdict(Counter); ch=defaultdict(list)
for c,r in R.items():
  g=grp(c); a=r['alt']; ok=r['textCheck']=='ok'
  t=T[g]; t['n']+=1; t['textOk']+=ok
  t['pass']+=r['passed']; t['gate']+=a['passGateOnly']; t['nocoarse']+=a['passNoCoarse']
  if ok and not r['passed'] and r['score']>=70: t['wrongText']+=1
  if ok and not r['passed'] and a['lahnSure']==0 and r['score']>=70: t['onlyCoarse']+=1
  err=[x for x in r['fnd'] if x[3]=='error' or x[4]=='error']
  if 'ابدأ بإصلاح' in r['summary'] and any(x[4]=='error' for x in r['fnd']): t['adviceCoarseFirst']+=1; ch[g+' advice'].append(c)
  if a['passGateOnly'] and not r['passed']: ch[g+' gate+'].append(c)
  if r['passed'] and not a['passGateOnly']: ch[g+' gate-'].append(c)
  if a['passNoCoarse'] and not r['passed']: ch[g+' noc+'].append(c)
  if r['passed'] and not a['passNoCoarse']: ch[g+' noc-'].append(c)
  if abs(a['scoreNoCoarse']-r['score'])>0: t['scoreDiff']+=1; t['scoreUp']+= a['scoreNoCoarse']>r['score']
for g in sorted(T): print(g, dict(T[g]))
tot=Counter()
for g in T:
  if g.startswith('C-'): tot+=T[g]
print('CONTROL', dict(tot))
for k in sorted(ch):
  if k.startswith('Mine') or k.endswith('-') : print(k, len(ch[k]), ch[k] if k.startswith('Mine') or k.endswith('-') else '')
