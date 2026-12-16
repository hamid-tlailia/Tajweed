# Item 1: does today's live code reproduce the calibration file on the same audio?
# Pairs ghunna sites of the same recording (Minshawi, Abdulbasit: in both the calibration fixture and the 14-reciter corpus)
# by rule name in order of occurrence. Inputs: GSITE logs of a debug copy of main (/home/user/gdbg/log*.txt) and the frozen fixtures.
import json,glob,collections,sys
FIX={'main':'/home/claude/wt-coarse/scripts/fixtures/rule-sites.json','refreeze':'/home/claude/wt-refreeze/scripts/fixtures/rule-sites.json'}
G=('ikhfa','idgham-ghunna','shadda-ghunna','ikhfa-shafawi')
def q(a,p):
    s=sorted(a); return s[min(len(s)-1,int(p*len(s)))]
print('== 1. minima in the frozen calibration files (truth=correct)')
for k,f in FIX.items():
    S=json.load(open(f))['sites']
    for nm in ('ikhfa','idgham-ghunna'):
        r=[x['ratio'] for x in S if x['kind']=='ghunna' and x['name']==nm and x['truth']=='correct' and x.get('ratio')]
        pace=[round(x['ms']/x['ratio']) for x in S if x['kind']=='ghunna' and x['name']==nm and x['truth']=='correct' and x.get('ratio')]
        c=collections.Counter(pace)
        print(f'  {k:9s} {nm:14s} n {len(r)} min {min(r):.3f} p05 {q(r,.05):.2f} median {q(r,.5):.2f}  ruler=160 {c[160]}  ruler=96 {c[96]}  ruler max {max(pace)}')
    srcs=collections.Counter(x['src'].rsplit('-',2)[0] for x in S if x['truth']=='correct')
    print('  ',k,'reciters (correct):',dict(srcs))
live=collections.defaultdict(list)
for f in sorted(glob.glob('/home/user/gdbg2/log[0-3].txt')):
    row=None
    for line in open(f):
        if line.startswith('ROW '): row=line.split()[1]
        elif line.startswith('GSITE '): live[row].append(json.loads(line[6:]))
S=json.load(open(FIX['main']))['sites']
fx=collections.defaultdict(list)
for x in S:
    if x['kind']=='ghunna' and x['truth']=='correct': fx[x['src']].append(x)
print('\n== 2. same audio, today vs frozen file (main fixture)')
pairs=[]
for row,gs in live.items():
    name=row.split('|')[1]; rd,s,a=name.rsplit('-',2)
    src={'minshawi':'minshawi','abdul_basit':'abdulbasit'}.get(rd)
    if not src or not row.startswith('P:'): continue
    F=fx.get(f'{src}-{s}-{a}')
    if not F: continue
    for nm in G:
        A=[g for g in gs if g['n']==nm]; B=sorted([x for x in F if x['name']==nm],key=lambda x:x['startMs'])
        if len(A)!=len(B): print('  count differs',row,nm,len(A),len(B)); continue
        for g,x in zip(A,B):
            pairs.append((row,nm,g['ms'],x['ms'],round(g['pace']),round(x['ms']/x['ratio']),g['r'],x['ratio']))
recs=sorted({p[0] for p in pairs})
print(f'  recordings {len(recs)}, sites {len(pairs)}')
for p in pairs: print('  %-36s %-14s ms %4d/%4d  ruler %3d/%3d  ratio %.2f/%.2f'%p)
dm=max(abs(p[2]-p[3]) for p in pairs); dp=max(abs(p[4]-p[5]) for p in pairs); dr=max(abs(p[6]-p[7]) for p in pairs)
print(f'  max |ms diff| {dm}  max |ruler diff| {dp}  max |ratio diff| {dr:.2f}')
print('\n== 3. tartil sites under 2.4 today (ikhfa, idgham-ghunna), by reciter, and reciters in calibration')
T=json.load(open('/home/user/gdbg/sites.json'))
under=collections.Counter(); tot=collections.Counter(); pmin=collections.defaultdict(lambda:99)
for nm in ('ikhfa','idgham-ghunna'):
    for r in T['tartil|'+nm]:
        rd=r[2].split('|')[1].rsplit('-',2)[0]; tot[rd]+=1; pmin[rd]=min(pmin[rd],r[0])
        if r[0]<2.4: under[rd]+=1
for rd in sorted(tot,key=lambda k:-under[k]):
    print(f'  {rd:24s} sites {tot[rd]:3d}  under 2.4 {under[rd]:2d}  min {pmin[rd]:.2f}  {"IN CALIBRATION" if rd in ("minshawi","abdul_basit") else ""}')
print('  total under 2.4:',sum(under.values()),'of',sum(tot.values()))
