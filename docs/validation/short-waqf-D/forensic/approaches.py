# Offline comparison of five approaches on the deduplicated labelled set. Nothing here is implemented in the app.
import io,contextlib,json,csv,collections as C,sys,re
sys.argv=['x']
f=io.StringIO()
with contextlib.redirect_stdout(f):
    exec(open('/home/user/wq/sel.py').read().split("print('pool'")[0])
B='/mnt/project-files/tajweed-validation/short-waqf-D/'
man=json.load(open(B+'SEALED-open-only-after-labelling/manifest.json'))
lab={r['id']:r for r in csv.DictReader(open(B+'results/comparison.csv'))}
inv={x['id']:x for x in json.load(open('inventory.json'))}
idx={(r['file'],r['pv']):r for r in pool}
item={}
for m in man:
    if m['repeat_of']: continue
    s=m['source'].replace('.wav','')
    r=idx.get((s,m['word_index'])) or idx.get(('wav/'+m['source'],m['word_index']))
    for pre in ['wav2/','wav3/','wav4/']:
        r=r or idx.get((pre+m['source'],m['word_index'])) or idx.get((pre+s,m['word_index']))
    if r is None and m['ayahs']:
        r=idx.get((f"{s}-{m['surah']}-{m['ayahs'][0]}",m['word_index'])) or idx.get((f"trw|{s}-{m['surah']}-{m['ayahs'][0]}",m['word_index']))
    item[m['id']]=r
def cntE(r):
    d=r['_d']; j=r['_j']; q=d['quiet']; er=d['eref']; lo=j['lo']; n=0
    for t in range(j['lastPrev']+1,j['firstW']):
        i=t-lo
        if 0<=i<len(j['loud']) and j['loud'][i]<=q and j['en'][i]<=er-10.5: n+=1
    return n
def feats(i):
    r=item[i]; x=inv[i]; j=r['_j']
    old=j['old']; hidden=j['hidden']; oldE=(j['firstW']-j['lastPrev']>=15 and cntE(r)>=10)
    other=r['engineStop'] and not old and not hidden   # ends of the recording etc.
    shortq=(R(r,'-10.5')>=0.12 and r.get('minE',0)<=-18 and r.get('nasalF',99)<=2)
    mark=('mark' in r['tags']); pz=pausal(r)
    conj=bool(x['ctx_next_conj']); part=x['ctx_prev_continuation_particle']
    deep=(r.get('quietRun',0) or 0)>=0.5 and (r.get('minE',0)<=-30)
    return dict(old=old,hidden=hidden,oldE=oldE,other=other,shortq=shortq,mark=mark,pausal=pz,conj=conj,part=part,deep=deep,engine=r['engineStop'])
def A(f): return 'stop' if f['engine'] else 'conn'
def Bm(f): return 'stop' if f['engine'] or (f['shortq'] and f['pausal']!='kept' and (f['mark'] or f['pausal']=='dropped')) else 'conn'
def Ct(f):
    ac=f['hidden'] or f['oldE'] or f['other']
    if ac:
        if f['pausal']=='kept': return 'stop' if f['deep'] else 'unc'
        return 'stop'
    if f['shortq'] and f['pausal']!='kept' and (f['mark'] or f['pausal']=='dropped'): return 'stop'
    if f['old'] and f['pausal']!='kept': return 'unc'   # loudness-only gap, no energy depth, vowel not shown kept
    return 'conn'
def Dl(f):
    if f['engine']:
        if f['part'] and not f['deep']: return 'unc'
        return 'stop'
    if f['shortq'] and (f['mark'] or f['conj']) and not f['part']: return 'stop'
    return 'conn'
def Ec(f):
    c=Ct(f)
    if c=='stop' and f['part'] and not f['deep']: return 'unc'
    if c=='conn' and f['shortq'] and f['pausal']=='na' and f['conj'] and not f['part']: return 'unc'
    return c
APPS=[('A current engine',A),('B Method D',Bm),('C engine + Tajweed-aware',Ct),('D engine + linguistic context',Dl),('E combined',Ec)]
ids=[i for i in item if i in item and lab[i]['synthetic']=='False']
print("unmapped",[i for i in item if item[i] is None]); item={i:r for i,r in item.items() if r is not None}
F={i:feats(i) for i in item}
nine=['LQ84Y','X7V4Q','AQ54F','MACAY','KHSF7','TZNCC','VYSHK','Z8652','GAVPD']
def flags(i): return [x for x in lab[i]['engine_flags_prev_word'].split('|') if x]
out=[]
def P(*a): out.append(' '.join(str(x) for x in a))
def evaluate(sub,title):
    P(f'\n## {title} (n={len(sub)})')
    P('%-32s %5s %5s %5s %5s %5s %6s %7s %7s'%('approach','TP','FP','FN','TN','unc','unc|st','redmiss','supprFS'))
    for name,fn in APPS:
        t=C.Counter(); unc_st=C.Counter(); red=0; supp=0
        for i in sub:
            h=lab[i]['human']; p=fn(F[i])
            if h=='unc': unc_st['h_unc_'+p]+=1; continue
            if p=='unc': t['unc']+=1; unc_st[h]+=1; continue
            t[(h,p)]+=1
            if h=='stop' and p=='conn' and not F[i]['engine']: red+=sum(1 for x in flags(i) if x.endswith(':S'))
            if h=='conn' and p=='stop': supp+=1
        P('%-32s %5d %5d %5d %5d %5d %6s %7d %7d'%(name,t[('stop','stop')],t[('conn','stop')],t[('stop','conn')],t[('conn','conn')],t['unc'],f"{unc_st['stop']}/{unc_st['conn']}",red,supp))
evaluate(ids,'All original (deduplicated)')
evaluate([i for i in ids if lab[i]['quality']=='ok'],'Original, quality ok')
evaluate([i for i in ids if lab[i]['reciter']!='hamid'],'Experts only')
evaluate([i for i in ids if lab[i]['reciter']=='hamid'],'Hamid own voice')
for c in ['studio','studio_fast','taraweeh']: evaluate([i for i in ids if lab[i]['condition']==c],'Condition '+c)
evaluate([i for i in item if lab[i]['synthetic']=='True'],'Synthetic copies')
P('\n## The nine disputed cases under each approach')
for i in nine: P(i, {n.split()[0]:fn(F[i]) for n,fn in APPS}, {k:F[i][k] for k in ('old','hidden','oldE','pausal','deep','mark','conj','part')})
P('\n## Genuine stops that change status vs Method D')
for name,fn in APPS[2:]:
    ch=[(i,lab[i]['reciter'][:10],lab[i]['prev_word'],lab[i]['next_word'],Bm(F[i]),'->',fn(F[i])) for i in ids if lab[i]['human']=='stop' and fn(F[i])!=Bm(F[i])]
    P(name, len(ch)); [P('   ',c) for c in ch]
P('\n## Per reciter, errors (FP+FN+unc) per approach')
recs=sorted(set(lab[i]['reciter'] for i in ids))
P('%-24s %3s '%('reciter','n')+' '.join('%4s'%n.split()[0] for n,_ in APPS))
for rc in recs:
    s=[i for i in ids if lab[i]['reciter']==rc and lab[i]['human']!='unc']
    P('%-24s %3d '%(rc[:24],len(s))+' '.join('%4d'%sum(1 for i in s if fn(F[i])!=lab[i]['human']) for _,fn in APPS))
open('approaches-output.txt','w').write('\n'.join(out)); print('\n'.join(out))
json.dump({i:{k:(v if not isinstance(v,bool) else int(v)) for k,v in F[i].items()} for i in F},open('approach-features.json','w'))
