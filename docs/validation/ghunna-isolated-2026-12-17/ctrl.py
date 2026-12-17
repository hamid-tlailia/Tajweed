import sys,re,json; sys.path.insert(0,'/home/user/it1/gsim')
from sim import *
def reader_of(c):
    if '|' in c and not c.startswith('O|'):
        return re.sub(r'-\d+-\d+.*$','',c.split('|')[1])
    return 'HIS'
recs=[]
for f in ['o0.txt','o1.txt','o2.txt','o3.txt']:
    for r in load('/home/user/it1/'+f,None):
        r['reader']=reader_of(r['c']); recs.append(r)
by={}
for r in recs: by.setdefault(r['reader'],[]).append(r)
json.dump({k:[x['c'] for x in v] for k,v in by.items()},open('order.json','w'))
iso={}
for k,v in by.items():
    fl=run(v,'pool'); iso[k]=fl
    judged=sum(1 for r in v for s in judge_rec(r,[],True)[0])
    print(k,len(v),'flags',len(fl))
    for f in fl: print('   ',f)
