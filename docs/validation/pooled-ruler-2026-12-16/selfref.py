# Self-referenced ghunna (his order, Dec 16 17:40Z): a site is compared with the median of the SAME reader's other ghunnas,
# itself left out; too few other ghunnas -> no self reference -> abstain. Measurement only.
# Judged sites: ikhfa and idgham with ghunna. References: the reader's other ikhfa, idgham-ghunna and shadda-ghunna sites
# (thresholds 2.4/2.4/2.3 in the app, so the same family; ikhfa-shafawi at 1.8 is left out).
# Two scopes:
#   recording : other ghunnas in the same recording (one ayah or passage). Ruler cancels: ms_i/u / median(ms_j/u) = ms_i/median(ms_j).
#   session   : other ghunnas of the same reader in the same set (his 58 takes were one session, one device, one room;
#               a corpus reciter's files are one edition). Tempo differs between files, so each value is first put on a ruler.
import json,gzip,sys,statistics as st,collections
JUDGED={'ikhfa','idgham-ghunna'};REF=JUDGED|{'shadda-ghunna'}
def rows(path):
    op=gzip.open if path.endswith('.gz') else open
    cur=None;pace=None;out=[]
    for ln in op(path,'rt'):
        if ln.startswith('ROW '): cur=ln.split()[1];pace=None
        elif ln.startswith('PACE '): pace=json.loads(ln[5:])
        elif ln.startswith('GSITE ') and pace is not None:
            g=json.loads(ln[6:])
            if g['n'] in REF: out.append((cur,pace,g))
    return out
def reader(c): 
    n=c.split('|')[-1]
    return 'Hamid' if n[:2].isdigit() else n.rsplit('-',2)[0]
def A(p): s=p['shorts']; return 2*sum(s)/len(s) if len(s)>=3 else None
sets={'tartil 14':[x for x in rows(sys.argv[1]) if not x[0].startswith('W:')],
      'Budair hadr':rows(sys.argv[2])+rows(sys.argv[3]),'Abdullaah L':rows(sys.argv[4])+rows(sys.argv[5]),'Hamid 58':rows(sys.argv[6])}
def q(a,ps=(0.01,0.05,0.5)):
    a=sorted(a);return [round(a[min(len(a)-1,int(p*len(a)))],2) for p in ps] if a else []
for scope in ('recording','session'):
    print(f'===== scope: {scope}')
    for mn in (2,3,5):
        res={}
        for name,R in sets.items():
            groups=collections.defaultdict(list)
            for i,(c,p,g) in enumerate(R):
                key=c if scope=='recording' else reader(c)
                v=g['ms'] if scope=='recording' else (g['ms']/A(p) if A(p) else None)
                if v: groups[key].append((i,c,g,v))
            vals=[];abst=0;t29=None
            for key,G in groups.items():
                for i,c,g,v in G:
                    if g['n'] not in JUDGED: continue
                    others=[w for j,_,_,w in G if j!=i]
                    if len(others)<mn: abst+=1; 
                    else:
                        s=v/st.median(others); vals.append((s,c))
                        if c.split('|')[-1].startswith('29'): t29=s
                    if c.split('|')[-1].startswith('29') and len(others)<mn: t29='abstain'
            res[name]=(vals,abst,t29)
        t29=res['Hamid 58'][2]
        print(f'-- at least {mn} other ghunnas; take 29: {t29 if isinstance(t29,str) or t29 is None else round(t29,2)}')
        for name,(vals,abst,_) in res.items():
            v=[s for s,c in vals if not (name=='Hamid 58' and ('error' in c))]
            under='' if not isinstance(t29,float) else f'  at or under take 29: {sum(x<=t29 for x in v)}'
            lo=sorted(vals)[:3]
            print(f'   {name:12s} judged {len(vals):4d} abstain {abst:4d}  q01/q05/median {q(v)}{under}  lowest {[ (round(s,2), c.split("|")[-1][:30]) for s,c in lo]}')
