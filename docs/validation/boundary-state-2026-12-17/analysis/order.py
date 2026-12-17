import json,glob,statistics as S
REF={'ikhfa','idgham-ghunna','shadda-ghunna'}; J={'ikhfa','idgham-ghunna'}
def refs_of(r): return [s['ms'] for s in r['sites'] if s['k']=='ghunna' and s['n'] in REF and s['b'] not in ('waqf','undecided') and not s['u'] and s['ms']>0]
allrefs={}
seqs=[]
for f in sorted(glob.glob('/home/user/sbs/logs/log*.txt')):
    rows=[json.loads(L[3:]) for L in open(f) if L.startswith('BS ')]
    seqs.append(rows)
    for r in rows:
        if r['rc']: allrefs.setdefault(r['rd'],[]).extend(refs_of(r))
TARGET={'Maher_AlMuaiqly-29-22','Salah_Al_Budair-22-8','nasser_alqatami-35-4','nasser_alqatami-42-22','Maher_AlMuaiqly-41-40','Maher_AlMuaiqly-74-6','Salah_Al_Budair-42-33','Salah_Al_Budair-35-32','nasser_alqatami-42-24','29-e16'}
for rows in seqs:
    cur=None;pos=0;sess=[];hist=[]
    for r in rows:
        if r['rd']!=cur: cur=r['rd'];pos=0;sess=[];hist=[]
        pos+=1
        own=refs_of(r) if r['rc'] else []
        name=r['c'].split('|')[-1]
        hit=[t for t in TARGET if name.startswith(t) or name==t]
        if hit:
            for s in r['sites']:
                if s['k']=='ghunna' and s['n'] in J and s['b'] not in ('waqf','undecided') and not s['u']:
                    refs=sess+[x for x in own if x!=s['ms']] if True else []
                    # app: session refs + this recording's other wasl refs
                    o=[x for x in own]; 
                    try: o.remove(s['ms'])
                    except ValueError: pass
                    refs=sess+o
                    if len(refs)<3: continue
                    run=s['ms']/S.median(refs)
                    full_pool=list(allrefs[r['rd']]); 
                    try: full_pool.remove(s['ms'])
                    except ValueError: pass
                    full=s['ms']/S.median(full_pool)
                    if run<=0.497:
                        print(f"{name:32s} pos {pos:3d} text-ok-recs-before {len(hist):3d} refs {len(refs):4d} ms {s['ms']:4d} runMed {S.median(refs):6.0f} run {run:.3f} fullMed {S.median(full_pool):6.0f} full {full:.3f} ownRefs {len(o)} ownMed {S.median(o) if o else float('nan'):.0f}")
        if r['rc']: sess+=own; hist.append(name)
