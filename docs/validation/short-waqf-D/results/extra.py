import json,csv,collections as C
S='/mnt/project-files/tajweed-validation/short-waqf-D/SEALED-open-only-after-labelling/'
K={x['id']:x for x in json.load(open(S+'key.json'))}
M={x['id']:x for x in json.load(open(S+'manifest.json'))}
L={r['id']:r for r in csv.DictReader(open('/home/user/wq/labels/hamid.csv'))}
it=[i for i in M if not M[i]['repeat_of']]
def fl(ids):
    c=C.Counter(f.split(':')[1] for i in ids for f in K[i]['engine_flags_on_prev_word']); return dict(c), sum(1 for i in ids if K[i]['engine_flags_on_prev_word'])
a1=[i for i in it if 'A1_D_new_stop' in K[i]['strata']]
print('A1 human',C.Counter(L[i]['judgement'] for i in a1),'flags (S=red,m=amber)',fl(a1))
print('A1 by auto',C.Counter((K[i]['auto_label'],L[i]['judgement']) for i in a1))
for i in a1:
    if 'شديد' in M[i]['prev_word'] or K[i]['auto_label']=='C': print('  ',L[i]['n'],M[i]['reciter'],M[i]['surah'],M[i]['ayahs'],M[i]['prev_word'],L[i]['judgement'],K[i]['auto_label'])
miss=[i for i in it if L[i]['judgement']=='stop' and not K[i]['method_D'] and not M[i]['synthetic']]
print('real human stops missed by D',len(miss),'flags',fl(miss))
print('  by quietRun<0.12',sum(K[i]['quietRun']<0.12 for i in miss),' nasal>2',sum(K[i]['nasalF']>2 for i in miss),' minE>-18',sum(K[i]['minE']>-18 for i in miss),' paus kept',sum(K[i]['pausal']=='kept' for i in miss),' no mark & not dropped',sum((not K[i]['waqf_mark']) and K[i]['pausal']!='dropped' for i in miss))
def why(i):
    k=K[i];r=[]
    if k['quietRun']<0.12:r.append('silence<0.12')
    if k['minE']>-18:r.append('energy>-18')
    if k['nasalF']>2:r.append('ghunna')
    if k['pausal']=='kept':r.append('vowel kept')
    if not k['waqf_mark'] and k['pausal']!='dropped':r.append('no mark/no drop')
    return '+'.join(r)
print(C.Counter(why(i) for i in miss))
ecs=[i for i in it if K[i]['engine_stop'] and K[i]['auto_label']=='C' and not M[i]['synthetic']]
print('engine stop & auto C sampled',len(ecs),C.Counter(L[i]['judgement'] for i in ecs))
es=[i for i in it if K[i]['engine_stop'] and K[i]['auto_label']!='C' and not M[i]['synthetic']]
print('engine stop & auto not C',len(es),C.Counter(L[i]['judgement'] for i in es))
fs=[i for i in it if K[i]['engine_stop'] and L[i]['judgement']=='conn']
for i in fs: print('  FALSE',L[i]['n'],M[i]['reciter'],M[i]['surah'],M[i]['ayahs'],M[i]['prev_word'],'|',M[i]['next_word'],K[i]['quietRun'],K[i]['minE'],K[i]['nasalF'])
g2=[i for i in it if 'A3_auto_probable_missed' in K[i]['strata']]
print('A3 G?',C.Counter(L[i]['judgement'] for i in g2))
u=[i for i in it if not K[i]['engine_stop'] and not K[i]['method_D'] and K[i]['auto_label']=='U' and not M[i]['synthetic']]
print('U not eng not D sampled',len(u),C.Counter(L[i]['judgement'] for i in u))
c=[i for i in it if not K[i]['engine_stop'] and not K[i]['method_D'] and K[i]['auto_label']=='C' and not M[i]['synthetic']]
print('C not eng not D sampled',len(c),C.Counter(L[i]['judgement'] for i in c))
print('final_vowel by judgement',C.Counter((L[i]['judgement'],L[i]['final_vowel']) for i in it))
print('rawm/ishmam marked',sum(L[i]['rawm']=='1' or L[i]['ishmam']=='1' for i in L))
