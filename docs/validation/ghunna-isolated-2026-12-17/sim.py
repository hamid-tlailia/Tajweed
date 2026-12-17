import json, sys, statistics
CUT=0.497; MINR=3; CAP=600
def lab2name(l):
    if 'الشفو' in l: return 'shafawi'
    if 'الإخفاء' in l: return 'ikhfa'
    if 'الإدغام' in l: return 'idgham'
    if 'مَدِّية' in l or 'المشدَّد' in l: return 'shadda'
    return 'other'
def load(path, reader):
    out=[]
    for l in open(path):
        if not l.startswith('R1'): continue
        d=json.loads(l[3:])
        sites=[]
        for r in d['rc']:
            if r[2]!='ghunna': continue
            nm=lab2name(r[3]); b=r[9]
            sites.append(dict(i=r[0],w=r[1],nm=nm,ms=r[6],exp=r[7],v=r[4],st=r[5],b=b))
        out.append(dict(reader=reader,c=d['c'],textOk=d['textCheck'] in('ok','demo'),char=bool(d.get('charLevel')),sites=sites))
    return out
def med(a):
    return statistics.median(a)
def judge_rec(rec, pool, use_pool=True):
    """returns list of (site, sr or None, flag, by)"""
    refsites=[s for s in rec['sites'] if s['nm'] in('ikhfa','idgham','shadda') and s['b'] not in('waqf','undecided') and s['ms']>0]
    res=[]
    for s in rec['sites']:
        if s['nm'] not in('ikhfa','idgham') or s['b'] in('waqf','undecided'): continue
        if not rec['textOk'] or not rec['char']: continue
        own=[o['ms'] for o in refsites if o is not s]
        refs=(pool if use_pool else [])+own
        # guard flags from the source output (session independent): flagged & sr>CUT vs its own median
        guard = s['st']=='error' and s['exp']>0 and s['ms']/s['exp']>CUT
        if len(refs)<MINR:
            res.append((s,None,guard,'guard' if guard else 'few')); continue
        sr=s['ms']/med(refs)
        if sr<=CUT: res.append((s,sr,True,'selfref'))
        else: res.append((s,sr,guard,'guard' if guard else 'ok'))
    return res, [o['ms'] for o in refsites]
def own_median(rec):
    r=[s['ms'] for s in rec['sites'] if s['nm'] in('ikhfa','idgham','shadda') and s['b'] not in('waqf','undecided') and s['ms']>0]
    return med(r) if len(r)>=MINR else None
def run(seq, mode='pool', k=None, fewpolicy='pool'):
    """mode: pool (today's app), bound (pool per reader), guard (median guard ratio k)"""
    pools={}
    flags=[]
    for rec in seq:
        key = rec['reader'] if mode=='bound' else 'tab'
        pool=pools.setdefault(key,[])
        use=True; add=True
        if mode=='guard' and pool:
            om=own_median(rec); pm=med([m for _,m in pool])
            if om is None:
                use = (fewpolicy=='pool'); add = use
            else:
                ratio=om/pm
                if ratio>k or ratio<1/k: use=False; add=False
        poolms=[m for rid,m in pool if rid!=rec['c']]
        res, mine = judge_rec(rec, poolms, use)
        for s,sr,f,by in res:
            if f: flags.append((rec['reader'],rec['c'],s['i'],s['w'],round(sr,3) if sr else None,by))
        if rec['textOk'] and rec['char'] and add:
            pool[:]=[p for p in pool if p[0]!=rec['c']]
            pool.extend((rec['c'],m) for m in mine)
            if len(pool)>CAP: del pool[:-CAP]
    return flags
