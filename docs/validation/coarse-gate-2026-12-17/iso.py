import json,sys
def load(f):
  R={}
  for l in open(f):
    if l.startswith('R1 '):
      d=json.loads(l[3:]); R[d['c']]=d
  return R
def reds(d):
  out=[]
  for x in d.get('fnd',[]):
    if x[4]=='error' and x[5]=='confirmed' and x[6]=='ghunna': out.append(x)
  return out
for r in 'MS':
  T=load(f'iso-{r}-tartil.txt'); H=load(f'iso-{r}-hadr.txt')
  com=[c for c in T if c in H]
  rt=sum(len(reds(T[c])) for c in com); rh=sum(len(reds(H[c])) for c in com)
  diff=[(c,len(reds(T[c])),len(reds(H[c]))) for c in com if len(reds(T[c]))!=len(reds(H[c]))]
  print(r,len(com),'red tartil',rt,'hadr',rh,'diff',diff[:10])
print('--- rc ghunna identical?')
for r in 'MS':
  T=load(f'iso-{r}-tartil.txt'); H=load(f'iso-{r}-hadr.txt')
  n=d=0
  for c in T:
    if c not in H: continue
    a=[x for x in T[c]['rc'] if x[2]=='ghunna']; b=[x for x in H[c]['rc'] if x[2]=='ghunna']
    n+=len(a)
    if a!=b: d+=1; 
  print(r,'ghunna checks',n,'recordings differing',d)
