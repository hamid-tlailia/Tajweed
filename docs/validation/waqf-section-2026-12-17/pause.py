# Collection only. An independent acoustic pause measure at each ghunna-site word boundary, to list
# candidate stops the engine did not detect. Not a detector, not calibrated, changes nothing.
import json,wave,numpy as np,collections,sys
S=json.load(open('/home/user/blind1/sites.json'))
cache={}
def frames(path):
    if path in cache: return cache[path]
    w=wave.open(path);sr=w.getframerate();ch=w.getnchannels();a=np.frombuffer(w.readframes(w.getnframes()),dtype=np.int16).reshape(-1,ch).astype(np.float32).mean(1);w.close()
    h=int(0.02*sr);n=len(a)//h;x=a[:n*h].reshape(n,h);db=10*np.log10((x**2).mean(1)+1e-9)
    ref=np.percentile(db,95);cache.clear();cache[path]=(db-ref,len(a)/sr);return cache[path]
def run(m):
    best=cur=0
    for v in m:
        cur=cur+1 if v else 0;best=max(best,cur)
    return best*0.02
out=[]
B=[s for s in S if s['where'] in('end','start') and s['n'] in('ikhfa','idgham-ghunna') and s['path'] and s['t0'] is not None]
B.sort(key=lambda s:s['path'])
for s in B:
    db,dur=frames(s['path'])
    if s['where']=='end': a,b=s['t0'],s['t1']+400
    else: a,b=s['t0']-400,s['t1']
    i0=max(0,int(a/20));i1=min(len(db),int(b/20))
    seg=db[i0:i1]
    out.append(dict(c=s['c'],rd=s['rd'],n=s['n'],w=s['w'],where=s['where'],mark=s['mark'],atstop=s['atstop'],sr=s['sr'],ms=s['ms'],
        q25=run(seg<=-25),q35=run(seg<=-35),minE=float(seg.min()) if len(seg) else None,sura=s['sura'],ayas=s['ayas']))
json.dump(out,open('pause.json','w'),ensure_ascii=False)
print(len(out))
