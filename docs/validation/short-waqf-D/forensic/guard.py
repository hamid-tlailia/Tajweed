# Offline counterfactual only: what an energy condition on the old gap rule would change. No code change.
import io,contextlib,json,csv,collections as C,sys
sys.argv=['x']
f=io.StringIO()
with contextlib.redirect_stdout(f):
    exec(open('/home/user/wq/sel.py').read().split("print('pool'")[0])
exec(open('popest.py').read().split("print('mapped'")[0].split("real=[r for r in pool")[0].split("f=io.StringIO()")[1].split("B='")[0]) if False else None
B='/mnt/project-files/tajweed-validation/short-waqf-D/'
man=json.load(open(B+'SEALED-open-only-after-labelling/manifest.json'))
lab={r['id']:r for r in csv.DictReader(open(B+'results/comparison.csv'))}
idx={(r['file'],r['pv']):r for r in pool}
hl={}
for m in man:
    if m['repeat_of']: continue
    s=m['source'].replace('.wav','')
    r=idx.get((s,m['word_index'])) or idx.get(('wav/'+m['source'],m['word_index']))
    if r is None and m['ayahs']:
        r=idx.get((f"{s}-{m['surah']}-{m['ayahs'][0]}",m['word_index'])) or idx.get((f"trw|{s}-{m['surah']}-{m['ayahs'][0]}",m['word_index']))
    hl[id(r)]=(lab[m['id']]['human'],m['id'])
def variants(r):
    d=r['_d']; j=r['_j']; q=d['quiet']; er=d['eref']
    a=j['lastPrev']+1; b=j['firstW']; lo=j['lo']
    L=j['loud']; E=j['en']
    cnt=cntE=run=best=0
    for t in range(a,b):
        i=t-lo
        if i<0 or i>=len(L): continue
        qq=L[i]<=q; ee=E[i]<=er-10.5
        cnt+=qq; cntE+=(qq and ee); run=run+1 if (qq and ee) else 0; best=max(best,run)
    g=b-(a-1)
    return dict(old=j['old'], oldE=(g>=15 and cntE>=10), oldEc=(g>=15 and best>=10), hidden=j['hidden'], cnt=cnt, cntE=cntE, run=best)
real=[r for r in pool if not r['synth']]
V={id(r):variants(r) for r in pool}
chk=sum(1 for r in real if V[id(r)]['old']!=r['old']); print('old-flag consistency mismatches',chk)
for name,fn in [('engine',lambda v,r: r['engineStop']),('old+energy(count)',lambda v,r: v['hidden'] or v['oldE'] or (r['engineStop'] and not v['old'] and not v['hidden'])),('old+energy(run)',lambda v,r: v['hidden'] or v['oldEc'] or (r['engineStop'] and not v['old'] and not v['hidden']))]:
    calls=sum(fn(V[id(r)],r) for r in real)
    lab_=C.Counter((hl[id(r)][0], bool(fn(V[id(r)],r))) for r in pool if id(r) in hl and not r['synth'])
    lost=[(hl[id(r)][1],r['rec'],r['prevU'],r['nextU']) for r in pool if id(r) in hl and not r['synth'] and r['engineStop'] and not fn(V[id(r)],r)]
    print(f"{name:20s} population calls {calls:4d} | sample stop->called {lab_[('stop',True)]} missed {lab_[('stop',False)]} | conn->called {lab_[('conn',True)]} | unc called {lab_[('unc',True)]}")
    print('   engine stops dropped in sample:',lost)
    # population engine-stop cells
    es=[r for r in real if r['engineStop']]
    print('   population engine stops kept by cell:',C.Counter((('C' if r['_lab']=='C' else 'notC'), bool(fn(V[id(r)],r))) for r in es))
print('\nnine cases detail:')
for r in pool:
    if id(r) in hl and hl[id(r)][0]=='conn' and r['engineStop']:
        print(hl[id(r)][1], V[id(r)])
# genuine engine stops that came only via old rule
print('\nsample genuine engine stops that are old-only:',[(hl[id(r)][1],V[id(r)]['cntE'],V[id(r)]['run']) for r in pool if id(r) in hl and hl[id(r)][0]=='stop' and r['engineStop'] and V[id(r)]['old'] and not V[id(r)]['hidden']])
