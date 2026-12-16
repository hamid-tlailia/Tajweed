import json,collections
S=json.load(open('sites.json'))
def key(s):
    if s['rd']=='Hamid': return None
    return (s['sura'],tuple(s['ayas']) if s['ayas'] else None,s['w'],s['n'])
G=collections.defaultdict(list)
for s in S:
    if s['n'] in ('ikhfa','idgham-ghunna') and s['sura']: G[key(s)].append(s)
flag=[s for s in S if s['sr'] is not None and s['sr']<=0.497 and s['rd']!='Hamid']
seen=set()
for f in flag:
    k=key(f)
    if k in seen: continue
    seen.add(k)
    print('==',k,'mark',f['mark'])
    for s in sorted(G[k],key=lambda s:s['rd']):
        print('   ',s['rd'],s['ms'],'stop' if s['atstop'] else (round(s['sr'],3) if s['sr'] else s['why']))
# sites flagged (<=0.497) at >=2 readers
m=[k for k,v in G.items() if sum(1 for s in v if s['sr'] is not None and s['sr']<=0.497)>=2]
print('multi-flag sites',m)
# looser: sites where >=2 readers <=0.60 
m2=[(k,[(s['rd'],round(s['sr'],2)) for s in v if s['sr'] is not None and s['sr']<=0.60]) for k,v in G.items()]
m2=[x for x in m2 if len(x[1])>=2]
print('>=2 readers at <=0.60:',len(m2))
for x in m2: print('  ',x)
