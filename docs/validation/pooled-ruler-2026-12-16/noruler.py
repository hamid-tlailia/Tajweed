# Proof that the self-referenced ghunna needs no ruler (his order 19:04Z, item 1).
# (a) recording scope: the app's own ratio r = ms/u. r_i / median(r_j) must equal ms_i / median(ms_j) exactly,
#     whatever u is, because u is one number per recording and the median commutes with a positive scale.
#     Checked on the app's logged r and ms (r is rounded to 3 decimals in the log, ms to 1 ms).
# (b) session scope with raw ms: site ms / median of the reader's other ghunnas in ms. No u anywhere.
#     Only Hamid's own takes are printed here (the positive group and his own correct sites);
#     reciters' per-site numbers wait until he names the control group (CLASSIFICATION.md).
import json,gzip,sys,statistics as st,collections
J={'ikhfa','idgham-ghunna'};REF=J|{'shadda-ghunna'}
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
T=[x for x in rows(sys.argv[1]) if not x[0].startswith('W:')]
B=rows(sys.argv[2])+rows(sys.argv[3]); L=rows(sys.argv[4])+rows(sys.argv[5]); H=rows(sys.argv[6])
print('(a) recording scope: |r_i/median(r_j) - ms_i/median(ms_j)| over every judged site with >=2 other ghunnas')
for name,R in [('tartil',T),('Budair',B),('Abdullaah L',L),('Hamid',H)]:
    g=collections.defaultdict(list)
    for i,(c,p,s) in enumerate(R): g[c].append((i,s))
    n=0;mx=0;rulers=collections.Counter()
    for c,G in g.items():
        for i,s in G:
            if s['n'] not in J: continue
            o=[t for j,t in G if j!=i]
            if len(o)<2: continue
            a=s['r']/st.median([t['r'] for t in o]); b=s['ms']/st.median([t['ms'] for t in o])
            mx=max(mx,abs(a-b)/b); n+=1; rulers[s['pace']]+=1
    print(f'   {name:12s} sites {n:4d}  largest relative difference {mx:.4f}  rulers seen {len(rulers)} (e.g. {sorted(rulers)[:6]})')
print('(b) session scope, raw ms, Hamid 58 only')
G=[(i,c,s) for i,(c,p,s) in enumerate(H)]
vals=[]
for i,c,s in G:
    if s['n'] not in J: continue
    o=[t['ms'] for j,_,t in G if j!=i]
    vals.append((round(s['ms']/st.median(o),2),s['ms'],c.split('|')[-1][:34]))
vals.sort()
for v in vals[:6]: print('  ',v)
print('   judged',len(vals),' others median ms',st.median([s['ms'] for _,_,s in G]))
