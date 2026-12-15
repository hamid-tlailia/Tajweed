import json, wave, numpy as np, os, glob
n=json.load(open('/home/user/wq/val/nine.json'))
B='/mnt/project-files/tajweed-validation/short-waqf-D/'
man={m['id']:m for m in json.load(open(B+'SEALED-open-only-after-labelling/manifest.json'))}
ids={'Maher_AlMuaiqly-31-21':'LQ84Y','Alafasy-54-24':'X7V4Q','Alafasy-58-8':'AQ54F','Alafasy-64-7':'MACAY','Maher_AlMuaiqly-59-2':'KHSF7','Maher_AlMuaiqly-66-3':'TZNCC','fares_abbad-40-47':'VYSHK','fares_abbad-41-39':'Z8652','fares_abbad-22-13':'GAVPD'}
def find(f):
    for d in ['/home/user/hadr/audio','/home/user/raawaqf/audio','/home/user/raawaqf/audio2','/home/user/raawaqf/audio3']:
        p=f'{d}/{f}.wav'
        if os.path.exists(p): return p
def load(p):
    w=wave.open(p); sr=w.getframerate(); ch=w.getnchannels(); sw=w.getsampwidth()
    x=np.frombuffer(w.readframes(w.getnframes()),dtype={2:np.int16,4:np.int32}[sw]).astype(float)
    if ch>1: x=x.reshape(-1,ch).mean(1)
    return x/np.abs(x).max(), sr
res={}
for key,v in n.items():
    f=key.split('|')[1]; cid=ids[f]; p=find(f); x,sr=load(p)
    hop=int(sr*0.01); win=int(sr*0.03)
    nf=(len(x)-win)//hop
    E=np.array([10*np.log10(np.mean(x[i*hop:i*hop+win]**2)+1e-12) for i in range(nf)])
    ref=np.percentile(E,95); E-=ref
    # per-frame features
    def feats(i):
        s=x[i*hop:i*hop+win]*np.hanning(win)
        sp=np.abs(np.fft.rfft(s,4096))**2; fr=np.fft.rfftfreq(4096,1/sr)
        tot=sp.sum()+1e-12
        lo=sp[fr<500].sum()/tot; mid=sp[(fr>=500)&(fr<2000)].sum()/tot; hi=sp[fr>=3000].sum()/tot
        s0=s-s.mean(); ac=np.correlate(s0,s0,'full')[win-1:]; ac/=ac[0]+1e-12
        a,b=int(sr/400),int(sr/70); k=a+np.argmax(ac[a:b]); per=ac[k]; f0=sr/k
        cen=(fr*sp).sum()/tot
        return per,f0,lo,mid,hi,cen
    j=v['j']
    # align: my energy at 20 ms vs j['en'] (relative to eref)
    en=np.array(j['en'])-v['eref']; rt=np.array(j['rt'])
    best=None
    for off in np.arange(0.0,0.81,0.01):
        t=rt-off; idx=np.round(t/0.01).astype(int)
        if idx.min()<0 or idx.max()>=nf: continue
        c=np.corrcoef(E[idx],en)[0,1]
        if best is None or c>best[0]: best=(c,off)
    off=best[1]
    t0=rt[j['lastPrev']-j['lo']]-off; t1=rt[j['firstW']-j['lo']]-off
    ta=rt[j['a']-j['lo']]-off; tb=rt[min(j['b'],j['hi'])-j['lo']]-off
    i0=int(round(ta/0.01)); i1=int(round(tb/0.01))
    seq=[]; rows=[]
    for i in range(i0,i1):
        per,f0,lo,mid,hi,cen=feats(i); e=E[i]
        if e<=-40: c='S'
        elif e<=-30: c='L'
        elif per>=0.5: c='V'
        else: c='N'
        seq.append(c); rows.append((round(i*0.01,2),round(e,1),round(per,2),round(f0),round(lo,2),round(hi,2),round(cen)))
    # RLE
    rle=[];
    for c in seq:
        if rle and rle[-1][0]==c: rle[-1][1]+=10
        else: rle.append([c,10])
    gi0=int(round(t0/0.01))-i0; gi1=int(round(t1/0.01))-i0
    g=rows[max(gi0,0):gi1]; gs=seq[max(gi0,0):gi1]
    def longest(s,ok):
        b=cur=0
        for c in s:
            cur=cur+1 if c in ok else 0; b=max(b,cur)
        return b*10
    r=dict(id=cid,file=f,offset=round(off,2),align_corr=round(best[0],2),window=[round(ta,2),round(tb,2)],gap=[round(t0,2),round(t1,2)],gap_ms=int(round((t1-t0)*1000)),
      gap_min_dB=round(min(x[1] for x in g),1) if g else None,
      ms_below_m30=10*sum(1 for x in g if x[1]<=-30), ms_below_m40=10*sum(1 for x in g if x[1]<=-40),
      longest_SL_ms=longest(gs,'SL'), longest_S_ms=longest(gs,'S'), voiced_ms=10*gs.count('V'), noise_ms=10*gs.count('N'),
      rle_window=' '.join(f'{c}{d}' for c,d in rle))
    res[cid]=r; res[cid]['frames']=rows
    print(json.dumps({k:v for k,v in r.items() if k!='frames'},ensure_ascii=False))
json.dump(res,open('nine-acoustic.json','w'),ensure_ascii=False)
