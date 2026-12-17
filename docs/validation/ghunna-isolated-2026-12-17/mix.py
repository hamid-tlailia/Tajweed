import sys,itertools; sys.path.insert(0,'/home/user/it1/gsim')
from sim import *
from ctrl import by
import io,contextlib
def judged_count(seq, mode, k=None, fp='pool'):
    # count judged sites (sr not None) and flags
    pools={}; J=0; F=[]
    for rec in seq:
        key=rec['reader'] if mode=='bound' else 'tab'
        pool=pools.setdefault(key,[]); use=True; add=True
        if mode=='guard' and pool:
            om=own_median(rec); pm=med([m for _,m in pool])
            if om is None: use=(fp=='pool'); add=use
            elif om/pm>k or om/pm<1/k: use=False; add=False
        pm_=[m for rid,m in pool if rid!=rec['c']]
        res,mine=judge_rec(rec,pm_,use)
        for s,sr,f,b in res:
            if sr is not None: J+=1
            if f: F.append((rec['reader'],rec['c'],s['i'],s['w']))
        if rec['textOk'] and rec['char'] and add:
            pool[:]=[p for p in pool if p[0]!=rec['c']]+[(rec['c'],m) for m in mine]
            if len(pool)>CAP: del pool[:-CAP]
    return J,set(F)
iso={}; isoJ={}
for r,v in by.items():
    J,F=judged_count(v,'bound'); iso[r]=F; isoJ[r]=J
def scen(a,b,kind):
    A,B=by[a],by[b]
    if kind=='A then B': return A+B
    if kind=='B then A': return B+A
    out=[]; 
    for x,y in itertools.zip_longest(A,B):
        if x: out.append(x)
        if y: out.append(y)
    return out
readers=['husary','Alafasy','abdul_basit','Maher_AlMuaiqly','saood_ash-shuraym']
pairs=[('HIS',r) for r in readers]+list(itertools.combinations(readers,2))
policies=[('today','pool',None,'pool'),('bound','bound',None,'pool')]+[(f'guard{k}/{fp}','guard',k,fp) for k in (1.25,1.5,2,3) for fp in ('pool','nopool')]
tot={}
for a,b in pairs:
    for kind in ('A then B','B then A','alternate'):
        seq=scen(a,b,kind)
        base=iso[a]|iso[b]; baseJ=isoJ[a]+isoJ[b]
        for name,mode,k,fp in policies:
            J,F=judged_count(seq,mode,k,fp)
            added=F-base; lost=base-F
            t=tot.setdefault(name,[0,0,0,0,[] ,[]])
            t[0]+=len(added); t[1]+=len(lost); t[2]+=J; t[3]+=baseJ
            t[4]+= [(a,b,kind)+x for x in added]; t[5]+=[(a,b,kind)+x for x in lost]
print('policy | false flags added | true/iso flags lost | judged / isolated judged')
for name,t in tot.items(): print(name, t[0], t[1], t[2], t[3])
import json
json.dump({k:{'added':v[4],'lost':v[5]} for k,v in tot.items()},open('mix-detail.json','w'),ensure_ascii=False,indent=0)
