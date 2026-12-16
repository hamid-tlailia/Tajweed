# Ghunna range from the 14 tartil reciters (ikhfa + idgham-ghunna sites), numbers only, nothing implemented.
# Machine spread = frame quantization of the ghunna and of the ruler; reader self-variance = within-reader spread minus it.
import json,gzip,collections,math,statistics as st,sys
FR=40.0                     # model frame, ms
SDQ=FR/math.sqrt(6)         # a duration read off frame boundaries: error is the difference of two uniform +-FR/2 errors -> sd FR/sqrt(6)
def med(a): s=sorted(a);n=len(s);return 0 if not n else (s[(n-1)//2] if n%2 else (s[n//2-1]+s[n//2])/2)
def pct(a,p): s=sorted(a);return s[min(len(s)-1,max(0,int(round(p*(len(s)-1)))))]
rows=[];cur=None;paces=[]
for ln in gzip.open(sys.argv[1],'rt'):
    if ln.startswith('ROW '): cur=ln.split()[1];paces=[]
    elif ln.startswith('PACE '): paces.append(json.loads(ln[5:]))
    elif ln.startswith('GSITE '):
        g=json.loads(ln[6:])
        if g['n'] not in('ikhfa','idgham-ghunna') or cur.startswith('W:'): continue
        nat=paces[-1]['nat'] if paces else []
        rows.append(dict(rec=cur,reader=cur.split('|')[1].rsplit('-',2)[0],ms=g['r']*g['pace'],u=g['pace'],r=g['r'],nat=nat,p=g['p']))
print('tartil ikhfa+idgham sites',len(rows),'reciters',len({x['reader'] for x in rows}))
def ruler_nocap(x):
    return med(x['nat']) if len(x['nat'])>=2 else x['u']
for label,uf in (('current ruler (cap 160)',lambda x:x['u']),('ruler without the 4-frame cap',ruler_nocap)):
    print('\n=====',label)
    R=collections.defaultdict(list); Q=[]
    for x in rows:
        u=uf(x); r=x['ms']/u
        q=math.sqrt((SDQ/x['ms'])**2+(SDQ/u)**2)   # relative sd of the ratio from quantization (log units)
        R[x['reader']].append((r,q)); Q.append(q)
    allr=[r for v in R.values() for r,_ in v]
    qmed=med(Q)
    print(f'machine (quantization) sd of ln ratio: median {qmed:.3f} (x{math.exp(qmed):.2f} per sd); at ruler 160 and ghunna 384 ms: {math.sqrt((SDQ/384)**2+(SDQ/160)**2):.3f}')
    print(f'{"reader":28s} n   median  p05   min  <2.4  sd(ln r)  reader-own sd')
    tot=[];own=[]
    for rd in sorted(R,key=lambda k:med([r for r,_ in R[k]])):
        v=R[rd]; rs=[r for r,_ in v]; lr=[math.log(r) for r in rs]
        sd=st.pstdev(lr) if len(lr)>1 else 0; qv=med([q for _,q in v])
        o=math.sqrt(max(0,sd*sd-qv*qv)); tot.append(sd); own.append(o)
        print(f'{rd:28s}{len(v):3d}  {med(rs):5.2f} {pct(rs,0.05):5.2f} {min(rs):5.2f} {sum(r<2.4 for r in rs):4d}   {sd:.3f}     {o:.3f}')
    sdo=med(own); sdt=math.sqrt(qmed**2+sdo**2)
    print(f'pooled: n {len(allr)} median {med(allr):.2f} p01 {pct(allr,0.01):.2f} p05 {pct(allr,0.05):.2f} min {min(allr):.2f}')
    print(f'reader self-variance sd (median of 14): {sdo:.3f}; machine+reader sd: {sdt:.3f}  -> 2 sd band x{math.exp(-2*sdt):.2f} .. x{math.exp(2*sdt):.2f}')
    lowmed=min(med([r for r,_ in v]) for v in R.values())
    print(f'lowest reciter median {lowmed:.2f}; that median minus 2 sd (machine+reader): {lowmed*math.exp(-2*sdt):.2f}; minus 3 sd: {lowmed*math.exp(-3*sdt):.2f}')
    for F in (1.6,1.8,2.0,2.2,2.4):
        print(f'   sites under {F}: {sum(r<F for r in allr)} of {len(allr)}  ({100*sum(r<F for r in allr)/len(allr):.1f}%), reciters touched {sum(1 for v in R.values() if any(r<F for r,_ in v))}')
