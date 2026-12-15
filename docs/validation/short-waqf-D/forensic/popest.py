import io,contextlib,math,json,csv,collections as C,sys
sys.argv=['x']
f=io.StringIO()
with contextlib.redirect_stdout(f):
    exec(open('/home/user/wq/sel.py').read().split("print('pool'")[0])
B='/mnt/project-files/tajweed-validation/short-waqf-D/'
man=json.load(open(B+'SEALED-open-only-after-labelling/manifest.json'))
lab={r['id']:r for r in csv.DictReader(open(B+'results/comparison.csv'))}
idx={(r['file'],r['pv']):r for r in pool}
miss=0; hl={}
for m in man:
    if m['repeat_of']: continue
    k=(m['source'].replace('.wav',''),m['word_index'])
    r=idx.get(k)
    if r is None: r=idx.get(('wav/'+m['source'],m['word_index']))
    if r is None and m['ayahs']:
        r=idx.get((f"{m['source'].replace('.wav','')}-{m['surah']}-{m['ayahs'][0]}",m['word_index'])) or idx.get((f"trw|{m['source'].replace('.wav','')}-{m['surah']}-{m['ayahs'][0]}",m['word_index']))
    if r is None:
        # taraweeh names
        cands=[x for x in pool if x['file'].endswith(m['source'].replace('.wav','')) and x['pv']==m['word_index']]
        r=cands[0] if len(cands)==1 else None
    if r is None: miss+=1; print('unmapped',m['id'],m['source'],m['word_index']); continue
    hl[id(r)]=lab[m['id']]['human']
print('mapped',len(hl),'unmapped',miss)
real=[r for r in pool if not r['synth']]
def cell(r):
    if r['engineStop']: return ('engine_stop', 'C' if r['_lab']=='C' else 'notC')
    if r['_D']: return ('D_new','-')
    return ('neither', r['_lab'])
cells=C.defaultdict(list)
for r in real: cells[cell(r)].append(r)
tot=C.Counter(); out=[]; ci={}
def wil(k,n,z=1.96):
    if n==0: return (0,1)
    p=k/n; d=1+z*z/n; c=p+z*z/(2*n); h=z*math.sqrt(p*(1-p)/n+z*z/(4*n*n)); return ((c-h)/d,(c+h)/d)
print('%-26s %6s %4s %5s %5s %4s  %8s'%('cell','N','n','stop','conn','unc','est_stop'))
for k in sorted(cells):
    rs=cells[k]; c=C.Counter(hl[id(r)] for r in rs if id(r) in hl)
    s,cn=c['stop'],c['conn']; p=s/(s+cn) if s+cn else float('nan')
    est=len(rs)*p
    lo,hi=wil(s,s+cn)
    print('%-26s %6d %4d %5d %5d %4d  %8.1f  (p=%.2f, 95%% %.0f-%.0f)'%(str(k),len(rs),sum(c.values()),s,cn,c['unc'],est,p,len(rs)*lo,len(rs)*hi))
    ci[k]=(len(rs)*lo,len(rs)*hi)
    tot[k]=(len(rs),est)
S=sum(e for n,e in tot.values()); N=sum(n for n,e in tot.values())
eng_tp=sum(e for k,(n,e) in tot.items() if k[0]=='engine_stop'); eng_n=sum(n for k,(n,e) in tot.items() if k[0]=='engine_stop')
d_tp=eng_tp+tot[('D_new','-')][1]; d_n=eng_n+tot[('D_new','-')][0]
print(f'\nPopulation real junctions {N}; estimated genuine stops {S:.0f}; connected {N-S:.0f}')
print(f'engine: calls {eng_n}, est. genuine {eng_tp:.0f}, est. false {eng_n-eng_tp:.0f}, recall {eng_tp/S:.3f}, false-stop rate {(eng_n-eng_tp)/(N-S):.4f}')
print(f'D:      calls {d_n}, est. genuine {d_tp:.0f}, est. false {d_n-d_tp:.0f}, recall {d_tp/S:.3f}, false-stop rate {(d_n-d_tp)/(N-S):.4f}')

lo=sum(v[0] for v in ci.values()); hi=sum(v[1] for v in ci.values())
missed_lo=sum(v[0] for k,v in ci.items() if k[0]=='neither'); missed_hi=sum(v[1] for k,v in ci.items() if k[0]=='neither')
print(f'genuine stops not called by D: est {S-d_tp:.0f}, per-cell 95% range {missed_lo:.0f}-{missed_hi:.0f}')
print(f'engine recall range (D-new and engine cells at point est): {eng_tp/(eng_tp+54+missed_hi):.2f}-{eng_tp/(eng_tp+54+missed_lo):.2f}; D {d_tp/(d_tp+missed_hi):.2f}-{d_tp/(d_tp+missed_lo):.2f}')
print('engine false stops 95% range',len(cells[('engine_stop','C')])-ci[('engine_stop','C')][1], '-', len(cells[('engine_stop','C')])-ci[('engine_stop','C')][0], '(+ notC cell false upper', 850-ci[('engine_stop','notC')][0],')')
