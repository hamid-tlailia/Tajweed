# Measured acoustic features at each listened junction, from the clips Hamid heard. Analysis only.
import json, wave, numpy as np, csv
B='/mnt/project-files/tajweed-validation/short-waqf-D/'
man={m['id']:m for m in json.load(open(B+'SEALED-open-only-after-labelling/manifest.json'))}
rows=list(csv.DictReader(open(B+'results/comparison.csv')))
def load(p):
    w=wave.open(p); sr=w.getframerate(); ch=w.getnchannels(); sw=w.getsampwidth()
    x=np.frombuffer(w.readframes(w.getnframes()),dtype={2:np.int16,4:np.int32}[sw]).astype(float)
    if ch>1: x=x.reshape(-1,ch).mean(1)
    return x/(np.abs(x).max()+1e-9), sr
out={}
for r in rows:
    m=man[r['id']]; x,sr=load(f"/home/user/listenpage/clips/{r['id']}.wav")
    hop=int(sr*0.01); win=int(sr*0.03); nf=(len(x)-win)//hop
    fr=np.stack([x[i*hop:i*hop+win] for i in range(nf)])
    E=10*np.log10((fr**2).mean(1)+1e-12); E-=np.percentile(E,95)
    a=int(round((m['junction_s'][0]-m['clip_start_s'])/0.01)); b=int(round((m['junction_s'][1]-m['clip_start_s'])/0.01))
    a=max(a,0); b=min(b,nf)
    per=np.zeros(nf)
    lo_,hi_=int(sr/400),int(sr/70)
    for i in range(a,b):
        s=fr[i]*np.hanning(win); s=s-s.mean(); ac=np.correlate(s,s,'full')[win-1:]; ac/=ac[0]+1e-12
        per[i]=ac[lo_:hi_].max()
    seg=E[a:b]; ps=per[a:b]
    def run(mask):
        bst=cur=0
        for v in mask: cur=cur+1 if v else 0; bst=max(bst,cur)
        return bst*10
    voiced=(ps>=0.5)&(seg>-35)
    out[r['id']]=dict(win_ms=(b-a)*10, minE=round(float(seg.min()),1), run_le30=run(seg<=-30), run_le40=run(seg<=-40), run_novoice=run(~voiced), run_novoice_le25=run((~voiced)&(seg<=-25)), voiced_frac=round(float(voiced.mean()),2))
json.dump(out,open('clip-acoustic.json','w'))
print(len(out))
