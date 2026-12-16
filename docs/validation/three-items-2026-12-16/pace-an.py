import json,sys,glob,statistics as st,collections
def med(a):
    s=sorted(a);n=len(s)
    return 0 if not n else (s[(n-1)//2] if n%2 else (s[n//2-1]+s[n//2])/2)
def gmed(v,step=20):
    if not v: return 0
    b=collections.Counter(round(x/step) for x in v); half=len(v)/2; below=0
    for k in sorted(b):
        f=b[k]
        if below+f>=half: return (k-0.5)*step+((half-below)/f)*step
        below+=f
    return max(b)*step
def ruler(h,nat,capmul=4.0,hfun=None):
    if nat and len(nat)>=2:
        u=med(nat)
        if h>0: u=max(u,1.6*h); u=min(u,capmul*h) if capmul else u
        return u
    if h>0: return 2.4*h
    return None
recs=[]
for f in sorted(glob.glob('/home/user/gdbg2/log[0-3].txt')):
    row=None;paces=[]
    for line in open(f):
        if line.startswith('ROW '): row=line.split()[1];paces=[]
        elif line.startswith('PACE '):
            d=json.loads(line[5:]);paces.append(d)
        elif line.startswith('GSITE '):
            g=json.loads(line[6:])
            # find pace matching main
            m=None
            for d in reversed(paces):
                r=ruler(d['h'],d['nat'])
                if r and abs(r-g['pace'])<=1.0: m=d;break
            recs.append((row,g,m))
print('sites',len(recs),'unmatched',sum(1 for r in recs if r[2] is None),file=sys.stderr)
def grp(row):
    kind=row.split('|')[0]; name=row.split('|')[1]
    reader=name.rsplit('-',2)[0]
    if kind=='W:fast': return 'hadr:'+reader
    return 'tartil'
TH={'ikhfa':2.4,'idgham-ghunna':2.4,'shadda-ghunna':2.3,'ikhfa-shafawi':1.8}
variants={'main(cap4)':dict(capmul=4),'cap5':dict(capmul=5),'cap6':dict(capmul=6),'cap8':dict(capmul=8),'nocap':dict(capmul=0),'refreeze(gmed,cap4)':'g'}
out=collections.defaultdict(lambda: collections.defaultdict(list))
paceinfo=collections.defaultdict(list)
for row,g,m in recs:
    if m is None: continue
    G=grp(row); ms=g['r']*g['pace']
    for vn,vv in variants.items():
        if vv=='g':
            h=gmed(m['shorts']) if len(m['shorts'])>=3 else 0
            u=ruler(h,m['nat'])
        else: u=ruler(m['h'],m['nat'],**vv)
        out[G][vn].append((g['n'],ms/u,u,row,g['w']))
    paceinfo[G].append((g['pace'],m['h'],med(m['nat']) if len(m['nat'])>=2 else None,len(m['nat'])))
json.dump({G:{vn:v for vn,v in d.items()} for G,d in out.items()},open('/home/user/pacean/sites.json','w'))
def summ(G):
    pi=paceinfo[G]; n=len(pi)
    at160=sum(1 for p in pi if abs(p[0]-160)<1); at96=sum(1 for p in pi if abs(p[0]-96)<1)
    capped=sum(1 for p in pi if p[2] is not None and p[1]>0 and p[2]>4*p[1])
    nm=[p[2] for p in pi if p[2] is not None]
    print(f'{G}: sites {n}, ruler=160 {at160}, =96 (fallback) {at96}, natural-median above cap {capped}; natural median of medians {med(nm):.0f}')
    for vn,v in out[G].items():
        rs=[x[1] for x in v if x[0] in ('ikhfa','idgham-ghunna')]
        und=sum(1 for x in v if x[1]<TH.get(x[0],9))
        und24=sum(1 for r in rs if r<2.4)
        q=sorted(rs); p05=q[int(0.05*len(q))] if q else 0
        print(f'   {vn:22s} ikhfa+idgham n {len(rs)} under2.4 {und24} ({100*und24/max(1,len(rs)):.1f}%) p05 {p05:.2f} med {med(rs):.2f} | all-kinds under own threshold {und}/{len(v)} | ruler median {med([x[2] for x in v]):.0f}')
groups=sorted(out,key=lambda g:(g!='tartil',g))
for G in groups: summ(G)
print('\n== why is the ruler 160? (per ghunna site, sites whose ruler is exactly 160)')
for G in groups:
    pi=paceinfo[G]; c=collections.Counter()
    for pace,h,nm,nn in pi:
        if abs(pace-160)>=1: continue
        if nm is None: c['fallback']+=1
        elif nm>4*h+0.5: c[f'capped (natural median above 4x{h})']+=1
        elif abs(nm-160)<1: c['own natural madd median = 160']+=1
        else: c[f'other (h={h}, nat={nm})']+=1
    hs=collections.Counter(p[1] for p in pi)
    print(f'  {G}: {dict(c)}  haraka values {dict(hs.most_common(4))}')
print('\n== ikhfa + idgham-ghunna only: ruler = 160 split')
for G in groups:
    c=collections.Counter(); n=0
    for row,g,m in recs:
        if m is None or grp(row)!=G or g['n'] not in ('ikhfa','idgham-ghunna'): continue
        n+=1
        if abs(g['pace']-160)>=1: continue
        nm=med(m['nat']) if len(m['nat'])>=2 else None
        c['capped' if nm is not None and nm>4*m['h']+0.5 else 'own160']+=1
    print(f'  {G}: sites {n}, at 160 {sum(c.values())}: {dict(c)}')
print('\n== the 26 tartil sites under 2.4 (main), under each variant')
S=json.load(open('/home/user/pacean/sites.json'))['tartil']
base={(x[3],x[4],x[0]):x for x in S['main(cap4)'] if x[0] in ('ikhfa','idgham-ghunna') and x[1]<2.4}
for vn,v in S.items():
    d={(x[3],x[4],x[0]):x for x in v}
    still=sum(1 for k in base if d[k][1]<2.4)
    print(f'  {vn:22s} of the 26 still under 2.4: {still}')
