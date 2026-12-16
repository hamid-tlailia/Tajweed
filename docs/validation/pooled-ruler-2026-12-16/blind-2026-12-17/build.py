import json,random,wave,os,hashlib,numpy as np
d=json.load(open('picked.json'));items=[(s,'flagged') for s in d['flagged']]+[(s,'not-flagged') for s in d['partners']]
rng=random.Random(9173);rng.shuffle(items)
OUT='/mnt/project-files/listen-blind-2026-12-17';os.makedirs(OUT,exist_ok=True)
WIN=3.3;key=[]
for i,(s,lab) in enumerate(items,1):
    w=wave.open(s['path']);sr=w.getframerate();ch=w.getnchannels();sw=w.getsampwidth();n=w.getnframes();a=np.frombuffer(w.readframes(n),dtype=np.int16).reshape(-1,ch);w.close()
    assert sw==2
    mid=(s['t0']+s['t1'])/2000;L=int(WIN*sr);i0=int(mid*sr)-L//2;i0=max(0,min(i0,len(a)-L));i1=min(len(a),i0+L)
    c=a[i0:i1].astype(np.float32);f=int(0.015*sr);r=np.linspace(0,1,f)[:,None];c[:f]*=r;c[-f:]*=r[::-1]
    for nm,arr in ((f'{i}-cut.wav',c.astype(np.int16)),(f'{i}-ayah.wav',a)):
        o=wave.open(f'{OUT}/{nm}','wb');o.setnchannels(ch);o.setsampwidth(2);o.setframerate(sr);o.writeframes(arr.tobytes());o.close()
    key.append(dict(clip=i,label=lab,row=s['c'],reader=s['rd'],rule=s['n'],word=s['w'],ms=s['ms'],selfref=round(s['sr'],4),site_ms=[s['t0'],s['t1']],cut_s=[round(i0/sr,3),round(i1/sr,3)],sr=sr,ch=ch))
    print(i,round((i1-i0)/sr,2),sr,ch,round(n/sr,1))
K=json.dumps({'made':'2026-12-17','seeds':{'partner':20261217,'order':9173},'window_s':WIN,'clips':key},ensure_ascii=False,indent=1)
kp='/mnt/project-files/.task-notes/cmsg_01UbSLauY3HBg6nwroVc7S228WjRjDsXuwmSdiGDesCBXp/blind-key-2026-12-17.json'
open(kp,'w').write(K);open('/home/user/blind1/key.json','w').write(K)
print('sha256',hashlib.sha256(K.encode()).hexdigest())
