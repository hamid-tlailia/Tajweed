import json,csv,collections as C,sys
S='/mnt/project-files/tajweed-validation/short-waqf-D/SEALED-open-only-after-labelling/'
K={x['id']:x for x in json.load(open(S+'key.json'))}
M={x['id']:x for x in json.load(open(S+'manifest.json'))}
L={r['id']:r for r in csv.DictReader(open('/home/user/wq/labels/hamid.csv'))}
assert set(K)==set(M)==set(L)
def rec(m):
    r=m['reciter']
    return 'Maher_AlMuaiqly(taraweeh)' if r in('shura','trw|mulk') else r
# repeats
print('== self-consistency (10 repeats)')
agree=0
for i,m in M.items():
    if m['repeat_of']:
        a,b=L[m['repeat_of']]['judgement'],L[i]['judgement']; agree+=a==b
        if a!=b: print('  DIFF',m['repeat_of'],a,'->',i,b,m['prev_word'],m['next_word'])
print('  agree',agree,'/10')
items=[i for i,m in M.items() if not m['repeat_of']]
def tab(ids,title):
    t={'eng':C.Counter(),'D':C.Counter()}
    for i in ids:
        h=L[i]['judgement']; k=K[i]
        for meth,v in (('eng',k['engine_stop']),('D',k['method_D'])):
            t[meth][(h,v)]+=1
    out=[title,'n=%d'%len(ids)]
    for meth in('eng','D'):
        c=t[meth]; st=c[('stop',True)]+c[('stop',False)]; cn=c[('conn',True)]+c[('conn',False)]; un=c[('unc',True)]+c[('unc',False)]
        out.append('%s: stops %d/%d detected, missed %d | false stops %d/%d conn | unc %d (called stop %d)'%(meth,c[('stop',True)],st,c[('stop',False)],c[('conn',True)],cn,un,c[('unc',True)]))
    return ' ; '.join(out)
real=[i for i in items if not M[i]['synthetic'] and M[i]['reciter']!='hamid']
print('== ALL non-repeat');print(tab(items,'all'))
print(tab(real,'real independent (no hamid, no synthetic)'))
print(tab([i for i in items if M[i]['reciter']=='hamid'],'hamid own'))
print(tab([i for i in items if M[i]['synthetic']],'synthetic'))
print('== by condition')
for c in sorted(set(M[i]['condition'] for i in items)): print(' ',tab([i for i in items if M[i]['condition']==c],c))
print('== by reciter')
for r in sorted(set(rec(M[i]) for i in items)): print(' ',tab([i for i in items if rec(M[i])==r],r))
print('== by strata')
for s in sorted(set(s for i in items for s in K[i]['strata'])): print(' ',tab([i for i in items if s in K[i]['strata']],s))
print('== by text category')
for s in sorted(set(s for i in items for s in K[i]['text_categories'])): print(' ',tab([i for i in items if s in K[i]['text_categories']],s))
print('== waqf mark vs human')
print(C.Counter((K[i]['waqf_mark'],L[i]['judgement']) for i in items))
print('== auto label vs human')
print(sorted(C.Counter((K[i]['auto_label'],L[i]['judgement']) for i in items).items()))
print('== pausal vs human final vowel')
print(sorted(C.Counter((K[i]['pausal'],L[i]['judgement'],L[i]['final_vowel']) for i in items).items()))
print('== DISAGREEMENTS (D or engine vs human)')
for i in sorted(items,key=lambda i:int(M[i]['clip_start_s']*0+L[i]['n'].__len__()*0+int(L[i]['n']))):
    k=K[i];m=M[i];h=L[i]['judgement']
    e,d=k['engine_stop'],k['method_D']
    bad=[]
    if h=='conn' and e: bad.append('ENG_FALSE_STOP')
    if h=='conn' and d: bad.append('D_FALSE_STOP')
    if h=='stop' and not d: bad.append('D_MISS')
    if h=='stop' and not e: bad.append('eng_miss')
    if h=='unc': bad.append('UNC')
    if L[i]['quality']=='bad' or L[i]['final_vowel']!='yes': bad.append('fv=%s q=%s'%(L[i]['final_vowel'],L[i]['quality']))
    show=[b for b in bad if b!='eng_miss'] 
    if show:
        print('#%s %s %s %s:%s %s | %s ‖ %s | h=%s eng=%s D=%s auto=%s paus=%s qr=%.2f minE=%.1f nas=%d mark=%s flags=%s strata=%s cats=%s'%(L[i]['n'],i,rec(m),m['surah'],m['ayahs'],m['condition'],m['prev_word'],m['next_word'],h,e,d,k['auto_label'],k['pausal'],k['quietRun'],k['minE'],k['nasalF'],k['waqf_mark'],k['engine_flags_on_prev_word'],k['strata'],k['text_categories'],),bad)
