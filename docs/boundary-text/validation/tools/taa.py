import json,collections as C,re
import os
W=os.environ['WORK']; V=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
D=json.load(open(V+'/inputs/main-79ed7fc-shown-items.json'))
cnt=C.Counter(); tot=C.Counter(); ex=C.defaultdict(list)
heardC=C.Counter()
for r in D:
    if r.get('noresult') or r.get('skipped') or not r.get('words'): continue
    opt=r.get('optional') or 0; W=r['words']; aw=r['aw']; n=len(W)
    P=set(p-opt for p in (r.get('pauses') or []))
    def st(i):
        if i==n-1: return 'recordingEnd'
        if i in P: return 'workerPause'
        if aw[i]!=aw[i+1]: return 'ayahEnd'
        return 'assumedWasl'
    for i,w in enumerate(W):
        base=re.sub(r'[\u064B-\u0670\u06D6-\u06ED\u0640\u08F0-\u08F2]','',w)
        if base.endswith('ة'): tot[st(i)]+=1
    for f in r['flags'] or []:
        if 'word' not in f: continue
        i=f['word']-opt
        if not(0<=i<n): continue
        base=re.sub(r'[\u064B-\u0670\u06D6-\u06ED\u0640\u08F0-\u08F2]','',W[i])
        if base.endswith('ة') and f.get('want')=='ت' and f['kind'] in('letter','letterFar'):
            s=st(i); cnt[s]+=1; heardC[(s,f.get('heard'))]+=1
            if len(ex[s])<4: ex[s].append((r['name'][:40],W[i],f['kind'],f.get('heard'),f.get('llr'),f.get('sure')))
print('ة-final words by state:',dict(tot))
print('ت flags on ة-final words:',dict(cnt))
print(heardC)
for s,v in ex.items(): print(s,v)
