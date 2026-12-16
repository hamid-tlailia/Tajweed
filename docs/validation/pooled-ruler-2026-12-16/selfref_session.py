# Session self-reference for ghunna, raw ms, with the waqf rule (his orders 17:40Z, 19:04Z, 19:29Z, 19:38Z, 19:51Z).
# A judged site (ikhfa, idgham-ghunna) is compared with the median raw ms of the SAME reader's other ghunnas
# (ikhfa, idgham-ghunna, shadda-ghunna) across that reader's files, itself excluded. No ruler.
# Waqf rule «لا غنّةَ عند الوقف… امتناعًا لا براءة»: a site whose word boundary the engine marks as a stop
# (stopWords = worker pauses + last word) is not judged (abstention) and is not used as a reference either.
#   ikhfa ending its word -> boundary after word w ; idgham-ghunna starting its word -> boundary after word w-1.
#   index in stopWords = word + prefix.
# A row whose engine printed no STOPS line: its boundary sites are counted 'stop unknown' and treated as not at a stop,
# and the count is printed.
import json,sys,glob,statistics as st,collections
J={'ikhfa','idgham-ghunna'};REF=J|{'shadda-ghunna'}
def parse(paths):
    rows={}
    for p in paths:
        cur=None;buf=None
        for ln in open(p):
            if ln.startswith('ROW '): cur=ln.split()[1];buf={'pace':None,'g':[],'stops':None}
            elif cur is None: continue
            elif ln.startswith('PACE '): buf['pace']=json.loads(ln[5:])
            elif ln.startswith('GSITE '): buf['g'].append(json.loads(ln[6:]))
            elif ln.startswith('STOPS '): buf['stops']=json.loads(ln[6:])
            elif ln.startswith('ROWEND '): rows[cur]=buf;cur=None
    return rows
def reader(c):
    n=c.split('|')[-1]
    return 'Hamid' if n[:2].isdigit() else n.rsplit('-',2)[0]
def sites(rows):
    out=[];unk=0
    for c,b in rows.items():
        S=b['stops']
        for g in b['g']:
            if g['n'] not in REF: continue
            atstop=False;where='inner'
            wf,wt=g.get('wf'),g.get('wt')
            if g['n']=='ikhfa' and wt and g['to']>=wt[1]-1: where='end';bi=g['w']
            elif g['n']=='idgham-ghunna' and wf and g['from']==wf[0]: where='start';bi=g['w']-1
            if where!='inner':
                if S is None: unk+=1
                else: atstop=(bi+S['prefix']) in S['stops']
            out.append(dict(c=c,rd=reader(c),n=g['n'],w=g['w'],ms=g['ms'],atstop=atstop,where=where,pace=b['pace']))
    return out,unk
def selfref(S,minref=3):
    by=collections.defaultdict(list)
    for i,s in enumerate(S):
        if not s['atstop']: by[s['rd']].append((i,s['ms']))
    for i,s in enumerate(S):
        s['sr']=None;s['why']=None
        if s['n'] not in J: continue
        if s['atstop']: s['why']='stop';continue
        o=[m for j,m in by[s['rd']] if j!=i]
        if len(o)<minref: s['why']='few';continue
        s['sr']=s['ms']/st.median(o)
    return S
if __name__=='__main__':
    rows=parse(sorted(glob.glob('/home/user/sref2/log[0-3].txt'))+sorted(glob.glob('/home/user/sref2/r1/log[0-3].txt')))
    S,unk=sites(rows);S=selfref(S)
    H=[s for s in S if s['rd']=='Hamid' and s['n'] in J]
    print('Hamid rows',sum(1 for c in rows if reader(c)=='Hamid'),'judged sites',len(H),'stop unknown (all readers)',unk)
    for s in sorted(H,key=lambda s:(s['sr'] is None, s['sr'] or 0)):
        print(f"  {s['c'][:40]:40s} {s['n']:14s} w{s['w']:<3d} {s['ms']:5.0f} ms  {s['where']:5s} stop={s['atstop']!s:5s} sr={'%.2f'%s['sr'] if s['sr'] else s['why']}")
