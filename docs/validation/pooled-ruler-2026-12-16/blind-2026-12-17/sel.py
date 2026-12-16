import json,glob,sys,random,collections
sys.path.insert(0,'/home/user/sref2/an')
from selfref_session import parse,reader,J,REF,selfref
logs=sorted(glob.glob('/home/user/sref2/log[0-3].txt'))+sorted(glob.glob('/home/user/sref2/r1/log[0-3].txt'))
rows=parse(logs)
paths={}
for q in glob.glob('/home/user/sref2/q[0-3].json')+glob.glob('/home/user/sref2/r1/q[0-3].json'):
    for r in json.load(open(q)): paths[r[0]]=(r[1],r[2],r[3])
Q=json.load(open('/home/claude/wt-eve/public/quran.json'))['surahs']
MARK=set('ۖۗۘۚۛ')
def words(s,a):
    t=Q[s-1]['ayahs'][a-1]['text'].split();o=[]
    for x in t:
        if o and (x.startswith('⁠') or x[1:2]=='⁠'): o[-1]+=x
        else: o.append(x)
    return o
S=[]
for c,b in rows.items():
    St=b['stops']
    for g in b['g']:
        if g['n'] not in REF: continue
        atstop=False;where='inner';bi=None
        wf,wt=g.get('wf'),g.get('wt')
        if g['n']=='ikhfa' and wt and g['to']>=wt[1]-1: where='end';bi=g['w']
        elif g['n']=='idgham-ghunna' and wf and g['from']==wf[0]: where='start';bi=g['w']-1
        if where!='inner' and St is not None: atstop=(bi+St['prefix']) in St['stops']
        S.append(dict(c=c,rd=reader(c),n=g['n'],w=g['w'],ms=g['ms'],atstop=atstop,where=where,bi=bi,t0=g.get('t0'),t1=g.get('t1'),r=g['r']))
S=selfref(S)
for s in S:
    p=paths.get(s['c']);s['path']=p[0] if p else None
    s['sura'],s['ayas']=(p[1],p[2]) if p else (None,None)
    s['mark']=None
    if p and s['bi'] is not None and len(p[2])==1:
        W=words(p[1],p[2][0])
        if 0<=s['bi']<len(W): s['mark']=any(ch in MARK for ch in W[s['bi']])
json.dump(S,open('sites.json','w'),ensure_ascii=False)
print(collections.Counter(s['rd'] for s in S).most_common(40))
for s in S:
    if s['sr'] is not None and s['sr']<=0.497: print(s['c'],s['n'],s['w'],s['ms'],round(s['sr'],3),s['where'],s['mark'],s['t0'],s['t1'],s['path'])
