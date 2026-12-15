import json,collections as C,re,unicodedata as U
import os
W=os.environ['WORK']; V=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
J=json.load(open(W+'/joined.json'))
CU=json.load(open(W+'/cues.json'))
R={r['name']:r for r in json.load(open(V+'/inputs/recording-end-3603.json'))}
E=[j for j in J if j['judgment']=='error' and j['dep']!='independent' and j['boundaryState']!='recordingEnd']
I=json.load(open(W+'/xtab-items.json'))
assert len(E)==len(I)==941
items=[]
for e,x in zip(E,I): items.append(dict(x,boundary=e['boundary'],base=None,new=False))
N=[j for j in J if j['boundaryState']=='recordingEnd' and j['judgment']=='error' and j['dep']!='independent' and R.get(j['rec'],{}).get('cut')]
assert len(N)==36
for j in N:
    v=CU[j['boundary']]
    kas = v['vowel']=='ِ' or v['tanween']=='kasr'
    items.append(dict(rule=j['rule'],path=j['path'],kind='tafkheem',slot='finalCons',state='recordingEnd',dep=j['dep'],word=j['word'],letter='ر',want='F',heard='r',
        bucket='A' if kas else 'B',why='raa with kasra: light in wasl, heavy at a stop' if kas else 'raa with fatha/damma/sukun: heavy in both',
        sure=j.get('sure'),sid=j['sid'],rec=j['rec'],boundary=j['boundary'],new=True))
def base(r):
    b=r.split('|',1)[1].split('+')[0]
    return b
for x in items: x['base']=base(x['rec'])
json.dump(items,open(W+'/items977.json','w'),ensure_ascii=False)
print('total',len(items),C.Counter(x['bucket'] for x in items))
print('new36',C.Counter(x['bucket'] for x in items if x['new']))
print('by path',{p:dict(C.Counter(x['bucket'] for x in items if x['path']==p)) for p in ('worker','char')})
def dist(f,sel=lambda x:True):
    g={}
    for x in items:
        if sel(x): g.setdefault(f(x),[]).append(x)
    return g
U1=dist(lambda x:(x['base'],x['sid'],x['word'],x['kind'],x['want'],x['heard'],x['slot']))
print('unit1 findings (base rec+word+finding):',len(U1),C.Counter(v[0]['bucket'] for v in U1.values()))
U2=dist(lambda x:(x['base'],x['boundary']))
def ub(v):
    s={y['bucket'] for y in v}; return 'A' if 'A' in s else ''.join(sorted(s))[0]
print('unit2 boundary decisions (base rec+boundary):',len(U2),C.Counter(ub(v) for v in U2.values()))
# same on 941 only
U1o=dist(lambda x:(x['base'],x['sid'],x['word'],x['kind'],x['want'],x['heard'],x['slot']),lambda x:not x['new'])
U2o=dist(lambda x:(x['base'],x['boundary']),lambda x:not x['new'])
print('941: unit1',len(U1o),C.Counter(v[0]['bucket'] for v in U1o.values()),' unit2',len(U2o),C.Counter(ub(v) for v in U2o.values()))
# word check
def nf(s): return U.normalize('NFC',s)
bad=[(x['word'],CU[x['boundary']]['word'],CU[x['boundary']]['next'],x['rule']) for x in items if x['boundary'] in CU and nf(CU[x['boundary']]['word'])!=nf(x['word'])]
print('word mismatch',len(bad),C.Counter(b[3] for b in bad),bad[:5])
print('missing boundary',sum(x['boundary'] not in CU for x in items))
