import json, csv, glob, re
rows=[]
for f in sorted(glob.glob('/home/user/stage2/inv/o*.json')): rows+=json.load(open(f))
ok=[r for r in rows if 'violations' in r]
strip=re.compile('[ۖ-ۜ۞۩ ‌⁠﻿]')
N=lambda s: strip.sub('',s or '').strip()
def find(rec, sid, ayah, widx, prev, cond):
    out=[]
    for r in ok:
        nm=r['name']
        if rec.startswith('trw'):
            if not nm.startswith('P:trw|') or f'-{sid}-{ayah}' not in nm: continue
        elif f'{rec}-{sid}-{ayah}' not in nm: continue
        if '|codec|' in nm or nm.startswith('W:codec') or nm.startswith('W:plab') or nm.startswith('P:a'): continue
        if r['ayahs']!=[ayah]: continue
        opt=4 if (ayah==1 and sid!=1) else 0
        p=widx+opt
        tb=[b for b in r['targetBounds'] if b['prev']==p]
        b=tb[0] if tb else None
        if b and N(b['prevWord'])!=N(prev): b={'MISMATCH':b['prevWord']}
        out.append((nm, b, p in r['mainPauses'], p in r['expPauses'], p in r['uncertain']))
    return out
print('== 38 (Stage 1 blind labels)')
for c in csv.DictReader(open('/mnt/project-files/tajweed-validation/energy-38/results-38.csv')):
    rec=c['reciter']; m=find(rec,int(c['surah']),int(c['ayah']),int(c['word_index']),c['prev'],c['condition'])
    for nm,b,mp,xp,un in m or [(None,None,None,None,None)]:
        cls=('uncertain' if un else 'waqf' if xp else ('wasl' if mp is False else '?')) if nm else 'NOT IN RUN'
        ev='' if not isinstance(b,dict) or 'MISMATCH' in b else f"ctx={b['ctx']} gap={b['gapFrames']} quiet={b['quietInGap']} still={b['longestStill']} drop={b['drop']}"
        print(c['n'], c['blind_id'], c['human_final'], c['context'], f"{rec} {c['surah']}:{c['ayah']} {c['prev']}", '|', nm, '| main', 'stop' if mp else mp, '| branch', cls, ev)
print('== 9 disputed')
d=json.load(open('/mnt/project-files/tajweed-validation/short-waqf-D/regression/disputed-9.json'))['cases']
for c in d:
    m=find(c['reciter'],c['surah'],c['ayahs'][0],c['word_index'],c['prev_word'],c['condition'])
    for nm,b,mp,xp,un in m or [(None,None,None,None,None)]:
        cls=('uncertain' if un else 'waqf' if xp else 'wasl') if nm else 'NOT IN RUN'
        print(c['id'], c['reciter'], f"{c['surah']}:{c['ayahs'][0]}", c['prev_word'], c['next_word'], '|', nm, '| main', 'stop' if mp else mp, '| branch', cls, (b or {}).get('ctx') if isinstance(b,dict) else None)
