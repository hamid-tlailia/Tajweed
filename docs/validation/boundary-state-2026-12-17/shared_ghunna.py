# Ghunna self-reference on the SHARED boundary state (his order Dec 16 21:54Z / 22:00Z).
# One state per word boundary, three values, read by every layer:
#   waqf        : heard silence (engine stopWords = worker pauses + last word) OR ayah end
#   undecided   : a waqf mark (U+06D6..U+06DC, the app's own WAQF_SIGN in harakat.ts) and nothing heard
#   wasl        : otherwise (what the app assumes today)
# Judged sites ('ikhfa','idgham-ghunna') abstain at waqf and undecided; references exclude them too.
# Same session self-reference as REPORT §12-14: sr = ms / median(same reader's other wasl ghunnas), >=3 refs, flag sr<=0.497.
import json,glob,sys,statistics as st,collections
sys.path.insert(0,'/home/user/sref2/an')
from selfref_session import parse,reader,J,REF
logs=sorted(glob.glob('/home/user/sref2/log[0-3].txt'))+sorted(glob.glob('/home/user/sref2/r1/log[0-3].txt'))
rows=parse(logs)
paths={}
for q in glob.glob('/home/user/sref2/q[0-3].json')+glob.glob('/home/user/sref2/r1/q[0-3].json'):
    for r in json.load(open(q)): paths[r[0]]=(r[1],r[2],r[3])
Q=json.load(open('/home/claude/wt-eve/public/quran.json'))['surahs']
MARK=set(chr(c) for c in range(0x06D6,0x06DD))
def words(s,a):
    # the app's own word split (harakat.ts waqfAfter): drop hair space, word joiner, ZWNJ, BOM; a token counts as a word
    # only if it holds an Arabic letter; a standalone sign token (a waqf mark, ۞) belongs to the word before it.
    t=Q[s-1]['ayahs'][a-1]['text']
    for ch in '\u200a\u2060\u200c\ufeff': t=t.replace(ch,'')
    o=[]
    for raw in t.split():
        if any('\u0621'<=ch<='\u064a' for ch in raw): o.append(raw)
        elif o: o[-1]+=raw
    return o
S=[];bad=0;nost=0
for c,b in rows.items():
    St=b['stops'];p=paths.get(c)
    W=[];aend=set()
    if p:
        for a in p[2]:
            w=words(p[1],a)
            if a==1 and p[1] not in (1,9) and len(w)>4 and w[:4]==words(1,1)[:4]: w=w[4:]   # quran.json carries the basmala inside ayah 1
            W+=w;aend.add(len(W)-1)
    if St is not None and W and St.get('n') is not None and St['n']-St['prefix']!=len(W): bad+=1;W=[]
    for g in b['g']:
        if g['n'] not in REF: continue
        where='inner';bi=None;wf,wt=g.get('wf'),g.get('wt')
        if g['n']=='ikhfa' and wt and g['to']>=wt[1]-1: where='end';bi=g['w']
        elif g['n']=='idgham-ghunna' and wf and g['from']==wf[0]: where='start';bi=g['w']-1
        state='wasl';heard=False;mark=None;ae=False
        if where!='inner':
            if St is None: nost+=1
            else: heard=(bi+St['prefix']) in St['stops']
            if W and 0<=bi<len(W):
                mark=any(ch in MARK for ch in W[bi]);ae=bi in aend
            if heard or ae: state='waqf'
            elif mark: state='undecided'
        S.append(dict(c=c,rd=reader(c),n=g['n'],w=g['w'],ms=g['ms'],where=where,bi=bi,heard=heard,mark=mark,aend=ae,state=state,path=p[0] if p else None))
by=collections.defaultdict(list)
for i,s in enumerate(S):
    if s['state']=='wasl': by[s['rd']].append((i,s['ms']))
for i,s in enumerate(S):
    s['sr']=None;s['why']=None
    if s['n'] not in J: continue
    if s['state']!='wasl': s['why']=s['state'];continue
    o=[m for j,m in by[s['rd']] if j!=i]
    if len(o)<3: s['why']='few';continue
    s['sr']=s['ms']/st.median(o)
json.dump(S,open('/home/user/blind1/sites_shared.json','w'),ensure_ascii=False)
print('rows',len(rows),'word-count mismatch rows',bad,'boundary sites with no STOPS line',nost)
CONTROL={'husary','Alafasy','Maher_AlMuaiqly','saood_ash-shuraym','abdul_basit'}   # closed Dec 16 19:51Z (CLASSIFICATION.md)
def grp(rd):
    if rd=='Hamid': return 'positive'
    return 'control' if rd in CONTROL else 'neutral'
judged=[s for s in S if s['n'] in J]
B=[s for s in judged if s['where']!='inner']
print('judged-kind sites',len(judged),'of which boundary',len(B))
print('boundary states',collections.Counter(s['state'] for s in B))
und=[s for s in B if s['state']=='undecided']
print('undecided share of boundary judgments %.1f%%'%(100*len(und)/len(B)))
for g in ('control','neutral','positive'):
    G=[s for s in judged if grp(s['rd'])==g]
    J1=[s for s in G if s['sr'] is not None];F=[s for s in J1 if s['sr']<=0.497]
    print(g,'sites',len(G),'judged',len(J1),'flags',len(F),'undecided',sum(s['why']=='undecided' for s in G),'waqf',sum(s['why']=='waqf' for s in G),'few',sum(s['why']=='few' for s in G))
    print('  per reader',dict(collections.Counter(s['rd'] for s in J1)))
    for s in sorted(F,key=lambda s:s['sr']): print('   FLAG',s['c'],s['n'],'w%d'%s['w'],s['ms'],'%.3f'%s['sr'],s['where'],'mark',s['mark'])
