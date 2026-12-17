import sys,re,json; sys.path.insert(0,'/home/user/it1/gsim')
from sim import *
from ctrl import by
def srs(seq):
    pool=[];out=[]
    for rec in seq:
        pm=[m for rid,m in pool if rid!=rec['c']]
        res,mine=judge_rec(rec,pm,True)
        for s,sr,f,b in res: out.append((rec['c'],s['i'],s['w'],sr,f,b))
        if rec['textOk'] and rec['char']:
            pool=[p for p in pool if p[0]!=rec['c']]+[(rec['c'],m) for m in mine]; pool=pool[-CAP:]
    return out
for k,v in by.items():
    o=srs(v); j=[x for x in o if x[3] is not None]
    print(k,'judged sites',len(j),'few',sum(1 for x in o if x[5]=='few'),'flags',sum(1 for x in o if x[4]), 'min sr',min(x[3] for x in j) if j else None)
for x in srs(by['Maher_AlMuaiqly']):
    if '29-22' in x[0]: print(x)
for x in srs(by['HIS']):
    if not x[0][0].isdigit() and ('no-ghunna' in x[0] or 'ikhfa' in x[0] or 'idgham' in x[0] or 'iqlab' in x[0]): print(x)
