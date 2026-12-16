import json,glob,re,collections,statistics as st
TH={'ikhfa':(2.4,2.7,3.0),'idgham-ghunna':(2.4,2.7,3.0),'shadda-ghunna':(2.3,2.6,3.0),'ikhfa-shafawi':(1.8,2.0,3.0)}
rows=[];cur=None
for f in sorted(glob.glob('/home/user/gdbg/log*.txt')):
  for l in open(f):
    if l.startswith('ROW '): cur=l[4:].strip(); buf=[]
    elif l.startswith('GSITE '): buf.append(json.loads(l[6:]))
    elif l.startswith('ROWEND'): rows.append((cur,buf))
def grp(name):
  f,rest=name.split('|');rec=re.sub(r'-\d+-\d+.*','',rest)
  return ('hadr' if f=='W:fast' else 'tartil'),rec
def verdict(s):
  t=TH.get(s['n'],TH['ikhfa'])
  if s['pz']: return 'atpause'
  if s['r']<t[0]: return 'missing'
  if s['p']<0.3: return 'unknown'
  if s['r']<t[1]: return 'short'
  if s['r']>=t[2]: return 'ok'
  return 'unknown'
def pct(a,q):
  a=sorted(a); 
  if not a: return float('nan')
  k=(len(a)-1)*q; i=int(k); return a[i]+(a[min(i+1,len(a)-1)]-a[i])*(k-i)
D=collections.defaultdict(list)
nrec=collections.Counter()
for name,buf in rows:
  g,rec=grp(name); nrec[g]+=1; nrec[(g,rec)]+=1
  for s in buf:
    if s['pz']: continue
    D[(g,s['n'])].append((s['r'],verdict(s),rec,name,s))
print('recordings',dict(nrec))
for n in ['ikhfa','idgham-ghunna','shadda-ghunna','ikhfa-shafawi']:
  for g in ['tartil','hadr']:
    a=[x[0] for x in D[(g,n)]]
    if not a: continue
    c=collections.Counter(x[1] for x in D[(g,n)])
    print(f"{n:14} {g:6} n={len(a):5} p05={pct(a,.05):.2f} p10={pct(a,.10):.2f} med={st.median(a):.2f} <2.4={sum(r<2.4 for r in a)} ({100*sum(r<2.4 for r in a)/len(a):.1f}%) missing={c['missing']} short={c['short']}")
# per reciter hadr ikhfa+idgham
print()
for g in ['hadr','tartil']:
  byr=collections.defaultdict(list)
  for n in ['ikhfa','idgham-ghunna']:
    for x in D[(g,n)]: byr[x[2]].append(x[0])
  for r,a in sorted(byr.items()):
    print(g,r.ljust(24),len(a),f"p05={pct(a,.05):.2f} med={st.median(a):.2f} <2.4={sum(v<2.4 for v in a)}")
json.dump({f'{k[0]}|{k[1]}':[(x[0],x[1],x[3],x[4]['w'],x[4]['ms'],x[4]['pace'],x[4]['p']) for x in v] for k,v in D.items()},open('/home/user/gdbg/sites.json','w'))
