import json, csv, collections as C
B='/mnt/project-files/tajweed-validation/short-waqf-D/'
man={m['id']:m for m in json.load(open(B+'SEALED-open-only-after-labelling/manifest.json'))}
key={k['id']:k for k in json.load(open(B+'SEALED-open-only-after-labelling/key.json'))}
rows=list(csv.DictReader(open(B+'results/comparison.csv')))
out=[]
P=lambda *a: out.append(' '.join(str(x) for x in a))
P('== 1. RAW COUNTS (225 rows) ==')
P('human:',dict(C.Counter(r['human'] for r in rows)))
P('repeat rows:',sum(1 for r in rows if r['repeat_of']))
P('synthetic:',dict(C.Counter(r['synthetic'] for r in rows)))
P('quality:',dict(C.Counter(r['quality'] for r in rows)))
P('condition:',dict(C.Counter(r['condition'] for r in rows)))
# repeat consistency
byid={r['id']:r for r in rows}
inc=[(r['id'],r['repeat_of'],r['human'],byid[r['repeat_of']]['human']) for r in rows if r['repeat_of'] and r['human']!=byid[r['repeat_of']]['human']]
P('repeat inconsistencies:',inc)
qinc=[(r['id'],r['quality'],byid[r['repeat_of']]['quality']) for r in rows if r['repeat_of'] and r['quality']!=byid[r['repeat_of']]['quality']]
P('repeat quality differences:',qinc)
dd=[r for r in rows if not r['repeat_of']]
P('\n== 2. DEDUPLICATED (%d items) =='%len(dd))
P('human:',dict(C.Counter(r['human'] for r in dd)))
# junction identity: reciter-independent? use surah,ayahs,word_index,source base
def jkey(r):
    m=man[r['id']]; return (m['surah'],tuple(m['ayahs'] or []),m['word_index'],m['source'].replace('.wav','').split('__')[0])
groups=C.defaultdict(list)
for r in dd: groups[(man[r['id']]['surah'],tuple(man[r['id']]['ayahs'] or []),man[r['id']]['word_index'],r['reciter'])].append(r)
shared=[g for g in groups.values() if len(g)>1]
P('junctions appearing more than once after dedup (same reciter, ayah, word):',len(shared))
for g in shared: P('  ',[(x['id'],x['condition'],x['synthetic'],x['human']) for x in g])
P('sources of synthetic items:')
for r in dd:
    if r['synthetic']=='True': P('  ',r['id'],r['condition'],man[r['id']]['source'],r['human'],'orig-in-set' if len(groups[(man[r['id']]['surah'],tuple(man[r['id']]['ayahs'] or []),man[r['id']]['word_index'],r['reciter'])])>1 else '')
def cm(sub,col,name):
    el=[r for r in sub if r['human'] in('stop','conn')]
    t=C.Counter((r['human'],r[col]) for r in el)
    tp,fn,fp,tn=t[('stop','True')],t[('stop','False')],t[('conn','True')],t[('conn','False')]
    unc=[r for r in sub if r['human']=='unc']
    uc=sum(1 for r in unc if r[col]=='True')
    s=f"{name:8s} TP {tp:3d} FN {fn:3d} FP {fp:3d} TN {tn:3d} | recall {tp/(tp+fn) if tp+fn else 0:.3f} precision {tp/(tp+fp) if tp+fp else 0:.3f} false-stop rate {fp/(fp+tn) if fp+tn else 0:.3f} | unc {len(unc)} (called stop {uc})"
    return s
def block(title,sub):
    P(f'\n-- {title} (n={len(sub)}: stop {sum(r["human"]=="stop" for r in sub)}, conn {sum(r["human"]=="conn" for r in sub)}, unc {sum(r["human"]=="unc" for r in sub)}) --')
    P(cm(sub,'engine_stop','engine')); P(cm(sub,'method_D','D'))
P('\n== 3. CONFUSION MATRICES (eligible = stop/conn; unc reported apart) ==')
block('RAW all 225',rows)
block('DEDUP all',dd)
orig=[r for r in dd if r['synthetic']=='False']; syn=[r for r in dd if r['synthetic']=='True']
block('DEDUP original',orig); block('DEDUP synthetic',syn)
block('DEDUP original, quality ok',[r for r in orig if r['quality']=='ok'])
block('DEDUP original, quality bad',[r for r in orig if r['quality']!='ok'])
block('DEDUP original, Hamid own voice',[r for r in orig if r['reciter'].lower().startswith('hamid') or 'user' in r['condition']])
block('DEDUP original, experts only',[r for r in orig if not(r['reciter'].lower().startswith('hamid') or 'user' in r['condition'])])
P('\n== 4. BY CONDITION (dedup original) ==')
for c in sorted(set(r['condition'] for r in orig)): block(c,[r for r in orig if r['condition']==c])
P('\n== 5. BY RECITER (dedup original) ==')
for c in sorted(set(r['reciter'] for r in orig)): block(c,[r for r in orig if r['reciter']==c])
P('\n== 6. BY STRATUM (dedup) ==')
for c in sorted(set(r['strata'] for r in dd)): block(c,[r for r in dd if r['strata']==c])
P('\n== 7. auto_label vs human (dedup original) ==')
for a in ['G','G?','U','C']:
    P(a,dict(C.Counter(r['human'] for r in orig if r['auto_label']==a)))
P('\n== 8. final_vowel field vs human (dedup original) ==')
P(dict(C.Counter((r['human'],r['final_vowel']) for r in orig)))
P('\n== 9. pausal vs human ==');P(dict(C.Counter((r['human'],r['pausal']) for r in orig)))
P('\n== 10. waqf_mark vs human ==');P(dict(C.Counter((r['human'],r['waqf_mark']) for r in orig)))
P('\n== 11. empty-word rows ==');P([(r['id'],r['reciter'],r['surah'],r['ayahs'],r['human'],r['quality']) for r in rows if not r['prev_word'] or not r['next_word']])
open('audit-output.txt','w').write('\n'.join(out)); print('\n'.join(out))
