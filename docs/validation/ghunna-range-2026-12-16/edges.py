# Candidate floors for the ghunna ratio, from the 14 tartil reciters plus Hamid's own repeats. Numbers only; nothing implemented.
import json,gzip,math,sys,collections
def sites(path,op=open):
    out=[];cur=None
    for ln in op(path,'rt'):
        if ln.startswith('ROW '): cur=ln.split()[1]
        elif ln.startswith('GSITE '):
            g=json.loads(ln[6:])
            if g['n'] in('ikhfa','idgham-ghunna'): out.append((cur,g['r']))
    return out
T=[(c,r) for c,r in sites(sys.argv[1],gzip.open) if not c.startswith('W:')]
H=[x for p in sys.argv[2:4] for x in sites(p)]
L=[x for p in sys.argv[4:6] for x in sites(p)]
low=3.19            # lowest tartil reciter median (Sudais), from range.py
SDQ=0.106           # machine: frame quantization of ghunna and ruler (median, log units)
SELF_H=0.067        # Hamid's own: 27 site pairs read twice, correct takes (includes machine)
SELF_14=0.273       # 14 reciters within-reader spread (upper bound: mixes different sites)
choices=[('machine only',SDQ),('machine + Hamid self',math.hypot(SDQ,SELF_H)),('machine + 14-reciter upper bound',math.hypot(SDQ,SELF_14))]
hadr=collections.Counter(c.split('|')[1].rsplit('-',2)[0] for c,_ in H)
print('tartil sites',len(T),'hadr sites',len(H),dict(hadr),'Abdullaah left-channel sites',len(L))
print('Hamid correct takes: 57 sites, min 3.12; deliberate drop take 29 at 2.00')
for name,s in choices:
    for k in (2,3):
        f=low*math.exp(-k*s)
        print(f'{name:34s} sd {s:.3f}  {k} sd floor {f:.2f} | tartil under {sum(r<f for _,r in T)}/{len(T)} | hadr under {sum(r<f for _,r in H)}/{len(H)} | Abdullaah L under {sum(r<f for _,r in L)}/{len(L)} | Hamid correct under 0 | take 29 caught: {2.00<f}')
