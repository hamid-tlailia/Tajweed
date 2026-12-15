import json,collections as C
import os
W=os.environ['WORK']; V=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
items=json.load(open(W+'/items977.json')); CU=json.load(open(W+'/cues.json'))
JUD={'nunIdghamGhunna':'G','nunIkhfa':'G','meemIdgham':'G','meemIkhfa':'G','nunIqlab':'G','endTanween':'F','endVowel':'F','taaMarbuta':'F','waqfAlif':'F','qalqalaFinal':'Q','raaFinal':'R','hamzatWaslStart':'H'}
A=[x for x in items if x['bucket']=='A']
assert all(x['rule'] in JUD for x in A), C.Counter(x['rule'] for x in A if x['rule'] not in JUD)
def usable(b,judged):
    v=CU[b]; cs={c['cue']:c for c in v['cues']}; out={}
    hasvowel = bool(v['vowel'] or v['tanween'] or v['ending'] in ('taaMarbuta','waqfAlif'))
    sila = v['sila'] in ('sughra','kubra')
    if 2 in cs:
        circ = 'F' in judged or ('G' in judged and not (v['vowel'] or v['tanween']))
        if not circ:
            out['sila' if sila else 'shape']=cs[2]['caveat']
    if 5 in cs and 'H' not in judged: out['hamza']=None
    if (3 in cs or 4 in cs) and 'G' not in judged: out['nasal']='veto only'
    if 9 in cs and 'Q' not in judged: out['qalqala']='veto only'
    return out
def analyse(groups,label):
    rows=[]
    for key,v in groups.items():
        b=v[0]['boundary']; judged={JUD[x['rule']] for x in v}
        rows.append(dict(key=key,b=b,judged=judged,u=usable(b,judged),pos=CU[b]['position'],rules=sorted({x['rule'] for x in v}),n=len(v)))
    n=len(rows); order=['shape','sila','hamza','nasal','qalqala']
    first=C.Counter(next((c for c in order if c in r['u']),'none') for r in rows)
    avail=C.Counter(c for r in rows for c in r['u'])
    print(f'\n== {label}: {n} sites (items {sum(r["n"] for r in rows)})')
    print(' first usable cue (his order):',{c:first[c] for c in order+['none']})
    print(' available (non-exclusive):',dict(avail))
    # by judged class x first cue
    t=C.defaultdict(C.Counter)
    for r in rows: t['+'.join(sorted(r['judged']))][next((c for c in order if c in r['u']),'none')]+=1
    for k,c in sorted(t.items(),key=lambda kv:-sum(kv[1].values())): print('  judged',k,sum(c.values()),dict(c))
    # best single and best pair
    cues=order
    best1=max(cues,key=lambda c:sum(c in r['u'] for r in rows)); c1=sum(best1 in r['u'] for r in rows)
    pairs=[(a,b2) for i,a in enumerate(cues) for b2 in cues[i+1:]]
    bp=max(pairs,key=lambda p:sum(any(c in r['u'] for c in p) for r in rows)); c2=sum(any(c in r['u'] for c in bp) for r in rows)
    call=sum(bool(r['u']) for r in rows)
    print(f' best one cue: {best1} {c1}/{n} ({100*c1/n:.0f}%); best two: {bp} {c2}/{n} ({100*c2/n:.0f}%); all five: {call}/{n} ({100*call/n:.0f}%)')
    sh=[r for r in rows if 'shape' in r['u'] or 'sila' in r['u']]
    cav=C.Counter((r['u'].get('shape') or r['u'].get('sila') or 'none') for r in sh)
    print(' shape caveats:',dict(cav))
    print(' position:',dict(C.Counter(r['pos'] for r in rows)),' none by pos',dict(C.Counter(r['pos'] for r in rows if not r['u'])))
    nonedet=C.Counter((tuple(r['rules']),CU[r['b']]['ending'],CU[r['b']]['nasal']) for r in rows if not r['u'])
    print(' none detail:',nonedet.most_common(8))
    return rows
def grp(f):
    g={}
    for x in A: g.setdefault(f(x),[]).append(x)
    return g
r2=analyse(grp(lambda x:(x['base'],x['boundary'])),'A boundary decisions (base recording + boundary)')
r1=analyse(grp(lambda x:(x['base'],x['sid'],x['word'],x['kind'],x['want'],x['heard'],x['slot'])),'A findings (base recording + word + finding)')
ri=analyse(grp(lambda x:id(x)),'A items (all 524)')
json.dump([dict(r,key=list(r['key']) if isinstance(r['key'],tuple) else r['key'],judged=sorted(r['judged'])) for r in r2],open(W+'/cue-sites.json','w'),ensure_ascii=False)
