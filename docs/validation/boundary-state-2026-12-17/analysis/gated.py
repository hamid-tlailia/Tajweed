import json,glob,statistics as S
REF={'ikhfa','idgham-ghunna','shadda-ghunna'}; J={'ikhfa','idgham-ghunna'}
def refs_of(r): return [s['ms'] for s in r['sites'] if s['k']=='ghunna' and s['n'] in REF and s['b'] not in ('waqf','undecided') and not s['u'] and s['ms']>0]
for f in sorted(glob.glob('/home/user/sbs/logs/log*.txt')):
    cur=None;sess=[]
    for L in open(f):
        if not L.startswith('BS '): continue
        r=json.loads(L[3:])
        if r['rd']!=cur: cur=r['rd'];sess=[]
        own=refs_of(r)
        if not r['rc']:
            for s in r['sites']:
                if s['k']=='ghunna' and s['n'] in J:
                    o=list(own)
                    if s['ms'] in o: o.remove(s['ms'])
                    refs=sess+o
                    st='boundary:'+str(s['b']) if (s['b'] in ('waqf','undecided') or s['u']) else ('few' if len(refs)<3 else ('FLAG' if s['ms']/S.median(refs)<=0.497 else 'ok'))
                    print(r['c'].split('|')[-1], s['n'], s['ms'], len(refs), round(s['ms']/S.median(refs),3) if len(refs)>=3 else None, st, 'score',r['score'])
        else: sess+=own
