# Labels and the four approaches, evaluated on the junction table. Local only.
import json, sys, collections
rows=[r for f in sys.argv[1:] for r in json.load(open(f))]
def R(r,k): return r['runs'][k]
import re as _re
_MK=_re.compile('[\u064b-\u065f\u0670\u06d6-\u06ed\u08f0-\u08f2]')
def pausal(r):
    base=_MK.sub('',r['prevU'])
    if not r['finalVowel'] or (base and base[-1] in 'اىويۥۦیٰ') or _re.search('[\u064b\u064c\u064d\u08f0\u08f1\u08f2]',r['prevU']): return 'na'
    return 'dropped' if r['vp']<0.5 else 'kept'
def FR(r,D): return r.get('frun',{}).get(str(D),0)
def label(r):
    s=FR(r,10); p=pausal(r)
    if r['engineStop'] and s>=0.5: return 'G'           # long silence: stop by any account
    if s>=0.20 and p=='dropped': return 'G'
    if s>=0.20 and p=='na': return 'G?'
    if p=='kept' or FR(r,15)<0.06: return 'C'
    return 'U'
def cat(r):
    t=r['tags']
    for k in ('ghunna','ikhfa','shadda_plosive','shadda_other','closure_end'):
        if k in t: return k
    return 'natural'
APP={}
APP['current']=lambda r: r['engineStop']
for x in (0.20,0.24,0.30,0.36,0.40):
    APP[f'A{x}']=(lambda x: lambda r: r['engineStop'] or ('mark' in r['tags'] and R(r,'-10.5')>=x))(x)
for c in (1.0,1.5,2.0,2.5):
    APP[f'B{c}']=(lambda c: lambda r: r['engineStop'] or R(r,'-10.5')>=min(0.5,c/max(r['fileRate'],0.5)))(c)
for x,D in ((0.20,10),(0.24,10),(0.20,6),(0.30,10)):
    APP[f'C{x}@floor+{D}']=(lambda x,D: lambda r: r['engineStop'] or (FR(r,D)>=x and r.get('nasalF',0)<=2))(x,D)
for x in (0.20,0.24):
    APP[f'D{x}']=(lambda x: lambda r: r['engineStop'] or (FR(r,10)>=x and r.get('nasalF',0)<=2 and pausal(r)!='kept' and ('mark' in r['tags'] or pausal(r)=='dropped')))(x)
if __name__=='__main__':
    real=[r for r in rows if not r['synth'] and r['skipped'] is None]
    print('junctions',len(rows),'real judged',len(real))
    L=collections.Counter(label(r) for r in real); print('labels',dict(L))
    print('labels by cat', {c:dict(collections.Counter(label(r) for r in real if cat(r)==c)) for c in ('natural','ghunna','ikhfa','shadda_plosive','shadda_other','closure_end')})
    for name,f in APP.items():
        tp=sum(1 for r in real if label(r)=='G' and f(r)); fn=sum(1 for r in real if label(r)=='G' and not f(r))
        tq=sum(1 for r in real if label(r)=='G?' and f(r))
        fp=collections.Counter(cat(r) for r in real if label(r)=='C' and f(r))
        un=sum(1 for r in real if label(r)=='U' and f(r))
        fl=sum(len(r['flags']) for r in real if label(r)=='G' and f(r) and not r['engineStop'])
        flc=sum(len(r['flags']) for r in real if label(r)=='C' and f(r) and not r['engineStop'])
        print(f'{name:10s} G {tp}/{tp+fn}  G? {tq}  FP-connected {sum(fp.values())} {dict(fp)}  U {un}  flagsRemovedOnG {fl}  flagsHiddenOnC {flc}')
