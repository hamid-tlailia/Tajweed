# Measurement only (no app change): abstain from the ghunna judgment at a written waqf mark
# (U+06D6 06D7 06D8 06DA 06DB on the boundary word) unless wasl is proven. Wasl is never proven
# today, so the rule is: abstain at every judged boundary site at a mark. Cutoff 0.497 unchanged.
import json,wave,numpy as np,collections
S=json.load(open('/home/user/blind1/sites.json'))
CTRL={'husary','abdul_basit','Alafasy','Maher_AlMuaiqly','saood_ash-shuraym'}
grp=lambda x:'positive' if x['rd']=='Hamid' else 'control' if x['rd'] in CTRL else 'neutral'
J=[x for x in S if x['sr'] is not None and not x['atstop'] and x['where']!='inner' and x['path'] and x['t0'] is not None]
cache={}
def db(path):
    if path in cache: return cache[path]
    w=wave.open(path);ch=w.getnchannels();sr=w.getframerate();a=np.frombuffer(w.readframes(w.getnframes()),dtype=np.int16).reshape(-1,ch).astype(np.float32).mean(1);w.close()
    h=int(0.02*sr);n=len(a)//h;x=a[:n*h].reshape(n,h);d=10*np.log10((x**2).mean(1)+1e-9);d=d-np.percentile(d,95)
    cache.clear();cache[path]=d;return d
def run(m):
    b=c=0
    for v in m: c=c+1 if v else 0;b=max(b,c)
    return b*0.02
for x in sorted(J,key=lambda s:s['path']):
    seg=db(x['path'])[int(x['t0']/20):int(x['t1']/20)]
    x['in25']=run(seg<=-25);x['in35']=run(seg<=-35)
out={}
for g in ['control','neutral','positive']:
    a=[x for x in J if grp(x)==g];m=[x for x in a if x['mark']]
    out[g]=dict(judged=len(a),at_mark=len(m),flags_at_mark=[(x['c'],x['w'],round(x['sr'],3)) for x in m if x['sr']<=0.497],
        unflagged_at_mark=sum(x['sr']>0.497 for x in m),silence_inside_25=sum(x['sr']>0.497 and x['in25']>=0.12 for x in m),
        silence_inside_35=sum(x['sr']>0.497 and x['in35']>=0.12 for x in m))
N=[x for x in J if x['mark'] is False and x['sr']>0.497]
out['no_mark_unflagged']=dict(n=len(N),silence_inside_25=sum(x['in25']>=0.12 for x in N),silence_inside_35=sum(x['in35']>=0.12 for x in N))
out['mark_unflagged_with_inside_silence_25']=[(x['c'],x['w'],x['ms'],round(x['sr'],3),x['in25'],x['in35']) for x in J if x['mark'] and x['sr']>0.497 and x['in25']>=0.12]
out['known_by_ear']={'W:fast|Alafasy-67-2 w8':'waqf heard blind (clip 5); in25=%.2f'%[x for x in J if x['c']=='W:fast|Alafasy-67-2' and x['w']==8][0]['in25']}
json.dump(out,open('mark-rule-output.json','w'),ensure_ascii=False,indent=1)
print(json.dumps(out,ensure_ascii=False,indent=1))
