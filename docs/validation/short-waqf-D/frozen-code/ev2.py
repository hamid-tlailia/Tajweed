import json,sys,collections,glob
from ev import R,FR,pausal,cat,label
rows=[r for f in sys.argv[1:] for r in json.load(open(f))]
for r in rows:
    if r['set']=='trw' or r['file'].startswith('trw|'): r['set']='trw'
def mark(r): return 'mark' in r['tags']
AP={'current':lambda r:r['engineStop']}
for x in (0.20,0.24,0.30): AP[f'A{x:.2f}']=(lambda x:lambda r:r['engineStop'] or (mark(r) and R(r,'-10.5')>=x))(x)
for c in (1.5,2.0): AP[f'B{c}']=(lambda c:lambda r:r['engineStop'] or R(r,'-10.5')>=min(0.5,c/max(r['fileRate'],0.5)))(c)
for x in (0.20,0.24): AP[f'C{x:.2f}']=(lambda x:lambda r:r['engineStop'] or (FR(r,10)>=x and r['nasalF']<=2))(x)
AP['D-mark']=lambda r:r['engineStop'] or (R(r,'-10.5')>=0.12 and r['minE']<=-18 and r['nasalF']<=2 and pausal(r)!='kept' and mark(r))
AP['D-mark|drop']=lambda r:r['engineStop'] or (R(r,'-10.5')>=0.12 and r['minE']<=-18 and r['nasalF']<=2 and pausal(r)!='kept' and (mark(r) or pausal(r)=='dropped'))
SETS={'real':('exp','fast','alaf','ham','trw'),'synthetic':('codec','plab')}
out={}
for grp,sets in SETS.items():
  for st in sets+(('ALL',) if grp=='real' else ()):
    S=[r for r in rows if r['skipped'] is None and (r['set'] in sets if st=='ALL' else r['set']==st) and (r['synth'] if grp=='synthetic' else not r['synth'])]
    if not S: continue
    L=collections.Counter(label(r) for r in S)
    print(f'== {grp}/{st}: junctions {len(S)} files {len(set(r["file"] for r in S))} labels {dict(L)}')
    for n,f in AP.items():
        tp=sum(1 for r in S if label(r)=='G' and f(r)); g=L['G']
        gq=sum(1 for r in S if label(r)=='G?' and f(r))
        fp=collections.Counter(cat(r) for r in S if label(r)=='C' and f(r))
        new_fp=collections.Counter(cat(r) for r in S if label(r)=='C' and f(r) and not r['engineStop'])
        un=sum(1 for r in S if label(r)=='U' and f(r) and not r['engineStop'])
        relief=sum(len(r['flags']) for r in S if label(r) in('G','G?') and f(r) and not r['engineStop'])
        hide=sum(len(r['flags']) for r in S if label(r)=='C' and f(r) and not r['engineStop'])
        print(f'  {n:12s} TP {tp}/{g} FN {g-tp}  G?hit {gq}  FP(all) {sum(fp.values())}  NEW-FP {sum(new_fp.values())} {dict(new_fp)}  U-new {un}  flagsOnNewStops: genuine {relief} connected {hide}')
