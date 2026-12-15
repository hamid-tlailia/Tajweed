# Boundary-feature inventory: expected (from the text) kept apart from measured (from audio). Analysis only.
import json, csv, re, sys, collections as C
sys.path.insert(0,'/home/user/wq')
from antxt import cons, first_shadda
B='/mnt/project-files/tajweed-validation/short-waqf-D/'
key={k['id']:k for k in json.load(open(B+'SEALED-open-only-after-labelling/key.json'))}
man={m['id']:m for m in json.load(open(B+'SEALED-open-only-after-labelling/manifest.json'))}
rows=[r for r in csv.DictReader(open(B+'results/comparison.csv'))]
A=json.load(open('clip-acoustic.json'))
G=json.load(open('guard-flags.json')) if False else None
WAQF='ۖۗۘۙۚۛ'; SAKTA='ۜ'
TAN_STACK={'ً':'fath','ٌ':'damm','ٍ':'kasr'}; TAN_SEQ={'ࣰ':'fath','ࣱ':'damm','ࣲ':'kasr'}
HAMZA='أإءؤئآٔ'; SUN='تثدذرزسشصضطظلن'
QALQ='قطبجد'; PLO='بتدطقكجء'; NAS='مн'.replace('н','ن'); LIQ='لر'; GLI='وی' 'ي'
PART_CONT={'مِن','مِنۡ','مِّن','مِّنۡ','فِی','فِیۤ','عَلَىٰ','عَلَیۡ','عَن','عَنۡ','عَنۢ','إِلَىٰ','إِلَیۡ','أَن','أَنۡ','أَنَّ','إِنَّ','لَمۡ','لَن','لَنۡ','قَدۡ','قَدِ','یَـٰۤ','یَـٰ','ثُمَّ','لَا','مَا','بِ','كَ','لِ','وَ','فَ','إِذۡ','إِذَا','إِن','إِنۡ','أَمۡ','أَمِ','بَلۡ','بَلِ','هَلۡ','حَتَّىٰ'}
def strip(w): return re.sub('['+WAQF+SAKTA+']','',w)
def final_info(p):
    """expected final of the first word: type and pausal form (from the text only)"""
    c=cons(strip(p))
    if not c: return dict(final='none',pausal_expected='n/a')
    last=c[-1]; L,m=last
    # trailing alif/yaa after tanween fath (عملاً style: tanween on letter before final alif)
    if L in 'اى' and len(c)>1 and any(t in c[-2][1] for t in list(TAN_STACK)+list(TAN_SEQ)):
        t=[v for k,v in {**TAN_STACK,**TAN_SEQ}.items() if k in c[-2][1]][0]
        return dict(final='tanween_'+t, pausal_expected='alif (madd iwad)' if t=='fath' else 'sukun')
    for k,v in {**TAN_STACK,**TAN_SEQ}.items():
        if k in m:
            return dict(final='tanween_'+v+('_ta_marbuta' if L=='ة' else ''), pausal_expected=('ha sakina' if L=='ة' else ('alif (madd iwad)' if v=='fath' else 'sukun')))
    if 'ۥ' in m or 'ۦ' in m or (L in 'ۥۦ'):
        return dict(final='ha_damir_silah', pausal_expected='ha sakina, silah dropped')
    if L in 'اىیوي' and (m=='' or 'ٰ' in m or 'ۤ' in m or 'ۡ' not in m and not re.search('[َُِ]',m)):
        return dict(final='long_vowel', pausal_expected='long vowel kept')
    if 'ٰ' in m and len(m)<=3 and not re.search('[َُِ]',m): return dict(final='long_vowel',pausal_expected='long vowel kept')
    if 'ۡ' in m or 'ْ' in m or (L=='ن' and m in('','ۢ')): return dict(final='sukun',pausal_expected='same (sukun)')
    v='damma' if 'ُ' in m else 'kasra' if 'ِ' in m else 'fatha' if 'َ' in m else 'other'
    pe={'damma':'sukun, or rawm or ishmam','kasra':'sukun, or rawm','fatha':'sukun only'}.get(v,'?')
    if L=='ة': return dict(final=v+'_ta_marbuta',pausal_expected='ha sakina')
    if L=='ه' and v in('damma','kasra') and 'لله' not in re.sub('[^ء-ي]','',p): pe+=' (ha al-damir without silah)'
    if 'لله' in re.sub('[^ء-ي]','',p) and L=='ه': return dict(final=v+'_lafdh_al_jalala', pausal_expected=pe)
    return dict(final=v, pausal_expected=pe)
def next_info(n):
    c=cons(n)
    if not c: return dict(next_start='none')
    L=c[0][0]
    if L=='ٱ':
        lam = len(c)>2 and c[1][0]=='ل'
        sh = lam and 'ّ' in c[2][1]
        return dict(next_start='hamzat_wasl'+('_lam_shamsiyya' if sh else '_lam_qamariyya' if lam else ''), next_cons=(c[2][0] if sh else c[1][0]))
    if L in HAMZA or L=='ا': return dict(next_start='hamzat_qat', next_cons='ء')
    return dict(next_start='consonant', next_cons=L)
def cls(L):
    if not L: return ''
    if L in 'ءأإؤئآ': return 'glottal_stop'
    if L in QALQ: return 'qalqala_plosive'
    if L in PLO: return 'plosive'
    if L in 'من': return 'nasal'
    if L in LIQ: return 'liquid'
    if L in 'ويیۥ': return 'glide'
    return 'fricative'
def junction_rule(p,n,fi,ni):
    cp=cons(strip(p)); cn=cons(n)
    out=[]
    if not cp or not cn: return out
    L,m=cp[-1]; N=cn[0][0]
    endsN=(L=='ن' and ('ۡ' in m or m in('','ۢ'))) or fi['final'].startswith('tanween')
    seq=any(t in (m+(cp[-2][1] if len(cp)>1 else '')) for t in TAN_SEQ) or (L=='ن' and 'ۡ' not in m)
    if endsN:
        if N in 'ینموي': out.append('idgham_with_ghunna')
        elif N in 'لر': out.append('idgham_without_ghunna')
        elif N=='ب': out.append('iqlab')
        elif N in 'تثجدذزسشصضطظفقك': out.append('ikhfa')
        else: out.append('izhar_halqi')
    if L=='م' and ('ۡ' in m or m==''):
        out.append('idgham_mithlayn_meem' if N=='م' else 'ikhfa_shafawi' if N=='ب' else 'izhar_shafawi')
    l,i=first_shadda(n)
    if l is not None and i==0: out.append('mushaddad_first_'+l)
    if ni['next_start']=='hamzat_qat' and fi['final'] in ('long_vowel','ha_damir_silah') and 'ۤ' in p: out.append('madd_munfasil')
    if ni['next_start'].startswith('hamzat_wasl') and fi['final']=='long_vowel': out.append('long_vowel_shortened_before_sukun (wasl)')
    if ni['next_start'].startswith('hamzat_wasl') and fi['final']=='sukun': out.append('sukun_meets_sukun (helping vowel in wasl)')
    return out
inv=[]
for r in rows:
    if r['repeat_of']: continue
    m=man[r['id']]; k=key[r['id']]; p=m['prev_word'] or ''; n=m['next_word'] or ''
    fi=final_info(p) if p else dict(final='none',pausal_expected='n/a'); ni=next_info(n) if n else dict(next_start='none')
    nw=strip(n); pw=strip(p)
    inv.append(dict(
      id=r['id'], reciter=r['reciter'], condition=r['condition'], synthetic=r['synthetic'], quality=r['quality'], surah=m['surah'], ayah=(m['ayahs'] or [''])[0], prev_word=p, next_word=n,
      human=r['human'],
      # expected (text)
      exp_final=fi['final'], exp_pausal_form=fi['pausal_expected'], exp_junction_rules='|'.join(junction_rule(p,n,fi,ni)) if p and n else '',
      exp_next_start=ni['next_start'], exp_next_cons_class=cls(ni.get('next_cons','')),
      exp_waqf_symbol=''.join(ch for ch in p if ch in WAQF+SAKTA), exp_ayah_end=(len(m['ayahs'] or [])>1),
      ctx_next_conj=('wa' if nw.startswith('وَ') else 'fa' if nw.startswith('فَ') else ''), ctx_prev_continuation_particle=(pw in PART_CONT),
      # measured (audio, engine features; never inferred from text)
      obs_final_vowel_presence=k.get('vp'), obs_pausal_measured=r['pausal'], obs_quiet_run_s=k.get('quietRun'), obs_minE_dB=k.get('minE'), obs_nasal_frames=k.get('nasalF'),
      obs_clip_minE_dB=A[r['id']]['minE'], obs_clip_silence_run_ms=A[r['id']]['run_le30'], obs_clip_voiced_frac=A[r['id']]['voiced_frac'],
      obs_repetition_evidence='not measured (no repetition in this set)',
      # algorithms
      engine_stop=r['engine_stop'], method_D=r['method_D'], auto_label=r['auto_label'], engine_flags_prev_word=r['engine_flags_prev_word']))
json.dump(inv,open('inventory.json','w'),ensure_ascii=False)
with open(B+'results/boundary-inventory.csv','w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=list(inv[0].keys())); w.writeheader(); w.writerows(inv)
print(len(inv))
for x in inv[:0]: pass
print(C.Counter(x['exp_final'] for x in inv))
print(C.Counter(x['exp_next_start'] for x in inv))
print(C.Counter(r for x in inv for r in x['exp_junction_rules'].split('|') if r and not r.startswith('mushaddad')))
nine=['LQ84Y','X7V4Q','AQ54F','MACAY','KHSF7','TZNCC','VYSHK','Z8652','GAVPD']
for x in inv:
    if x['id'] in nine: print(x['id'],x['prev_word'],x['next_word'],x['exp_final'],'|',x['exp_pausal_form'],'|',x['exp_junction_rules'],'|',x['exp_next_start'],x['exp_next_cons_class'],'| vp',x['obs_final_vowel_presence'],x['obs_pausal_measured'])
