# Final table for the boundary-state branch (98e5266) run through the app pipeline, per-reader session.
import json,glob,collections,sys
CONTROL={'husary','Alafasy','Maher_AlMuaiqly','saood_ash-shuraym','abdul_basit'}
def grp(rd): return 'positive' if rd=='Hamid' else ('control' if rd in CONTROL else 'neutral')
# his ears (Dec 16 19:29Z, 21:51Z blind key): true catches and false
HEARD_TRUE={('nasser_alqatami','42-24'),('hani_rifai','74-9'),('Maher_AlMuaiqly','41-40'),('Maher_AlMuaiqly','74-6'),('Salah_Al_Budair','42-33'),('Hamid','29-')}
HEARD_FALSE={('Salah_Al_Budair','35-32'),('Alafasy','34-12'),('Maher_AlMuaiqly','66-3'),('Salah_Al_Budair','35-7')}
def key(c,rd,heard):
    for r,a in heard:
        if r==rd and (c.endswith('-'+a) if r!='Hamid' else c.split('|')[-1].startswith(a)): return True
    return False
J={'ikhfa','idgham-ghunna'}
rows=[]
for f in sorted(glob.glob('/home/user/sbs/logs/log*.txt')):
    for L in open(f):
        if L.startswith('BS '): rows.append(json.loads(L[3:]))
def cls(note):
    if 'ووسيطُ غنّاتك الموصولة' in note: return 'flag'
    if 'تكاد تغيب' in note: return 'flag-guard'
    if 'من وسيط غنّاتك الموصولة' in note: return 'ok'
    if 'لم تجتمع بعدُ' in note: return 'few'
    if 'وقفتَ عند هذا الموضع' in note: return 'waqf'
    if 'موضعُ وقفٍ محتمل' in note: return 'undecided'
    return 'other'
out=[];unmatched=0
for r in rows:
    rcs=[x for x in r['rc'] if x['r']=='ghunna']
    used=set()
    for s in r['sites']:
        if s['k']!='ghunna' or s['n'] not in J: continue
        m=None
        cand=[k for k,x in enumerate(rcs) if k not in used and x['i']==s['w'] and x['m']==s['ms']]
        cand.sort(key=lambda k: cls(rcs[k]['note'])=='other')
        if cand: m=cand[0]
        if m is None: unmatched+=1; c='missing'
        else: used.add(m); c=cls(rcs[m]['note'])
        out.append(dict(c=r['c'],rd=r['rd'],g=grp(r['rd']),n=s['n'],w=s['w'],ms=s['ms'],b=s['b'],u=s['u'],cls=c,note=rcs[m]['note'] if m is not None else ''))
print('rows',len(rows),'J sites',len(out),'unmatched',unmatched, collections.Counter(o['cls'] for o in out))
T=collections.defaultdict(collections.Counter)
FL=[]
for o in out:
    k=o['rd'] if o['g']=='control' else o['g']
    t=T[k]; t['sites']+=1
    if o['cls'] in ('flag','flag-guard','ok'): t['judged']+=1
    if o['cls'] in ('flag','flag-guard'):
        t['flag']+=1
        if key(o['c'],o['rd'],HEARD_TRUE): t['true']+=1
        elif key(o['c'],o['rd'],HEARD_FALSE): t['false']+=1
        else: t['unheard']+=1
        FL.append(o)
    if o['cls']=='undecided': t['abst_undecided']+=1
    if o['cls']=='waqf': t['abst_waqf']+=1
    if o['cls']=='few': t['abst_few']+=1
    if o['cls'] in ('other','missing'): t['other']+=1
for k in sorted(T,key=lambda k:(k in ('neutral','positive'),k)): print(k,dict(T[k]))
for o in sorted(FL,key=lambda o:o['g']): print('FLAG',o['g'],o['c'],o['n'],'w%d'%o['w'],o['ms'],o['cls'],o['note'][:90])
json.dump(out,open('/home/user/sbs/an/j_sites.json','w'),ensure_ascii=False)
