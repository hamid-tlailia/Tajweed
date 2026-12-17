import json,sys
from collections import Counter,defaultdict
exec(open('/home/user/it1/an4.py').read().split('T=defaultdict')[0])
H={}
for f in ['oH0.txt','oH1.txt']:
  for l in open(f,encoding='utf-8'):
    if l.startswith('R1 '): r=json.loads(l[3:]); H[r['c']]=r
def tally(D,label):
  T=defaultdict(Counter)
  for c,r in D.items():
    g=grp(c); a=r['alt']; ok=r['textCheck']=='ok'
    red=[x for x in r['fnd'] if x[4]=='error' and x[5]=='confirmed']
    t=T[g]; t['n']+=1; t['pass']+=r['passed']; t['gate']+=a['passGateOnly']; t['nocoarse']+=a['passNoCoarse']
    t['gate_red']+= a['passGateOnly'] and not red; t['noc_red']+= a['passNoCoarse'] and not red
    if ok and not r['passed'] and r['score']>=70: t['wrongText']+=1
    if 'ابدأ بإصلاح' in r['summary'] and any(x[4]=='error' for x in r['fnd']): t['adviceCoarseFirst']+=1
    t['red']+=bool(red)
  print('==',label)
  for g in sorted(T): print(g,dict(T[g]))
  return T
tally(H,'hadr tempo')
if len(sys.argv)>1:
  for c,r in H.items():
    if grp(c)!='Mine': continue
    a=r['alt']
    if a['passGateOnly']!=r['passed'] or a['passNoCoarse']!=r['passed']:
      print(c,'|',r['score'],'->',a['scoreNoCoarse'],'| now',r['passed'],'gate',a['passGateOnly'],'noc',a['passNoCoarse'],'|',[(x[1],x[3],x[5]) for x in r['fnd'] if x[4]=='error'])
