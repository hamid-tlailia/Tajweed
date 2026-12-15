# Per-junction table for the short-waqf study. Local only.
import json, glob, re, sys, numpy as np
sys.path.insert(0,'/home/user/wq'); from feat import *
WAQF=set('ۖۗۘۙۚۛ')  # ۖ ۗ ۘ ۙ ۚ ۛ
SAKTA='ۜ'
SH='ّ'; SUK='ۡ'
HAR=set('ًٌٍَُِّْٰٕۡٓٔۢۥۦࣰࣱࣲۭ۪ۣ۟۠۫۬ۨ')|WAQF|{SAKTA}
LET=set('ابتثجحخدذرزسشصضطظعغفقكلمنهويءأإآؤئىةٱیۥۦ')
PLO=set('بتدطقكجء')
GHN=set('نم')
IKH=set('تثجدذزسشصضطظفقك')
def cons(w):
    # letters with the marks that follow each
    out=[]
    for ch in w:
        if ch in LET or (ch.isalpha() and ch not in HAR): out.append([ch,''])
        elif out: out[-1][1]+=ch
    return out
def first_shadda(w):
    c=cons(w)
    for i,(l,m) in enumerate(c[:4]):
        if SH in m: return l,i
    return None,None
def tags(prevU,nextU):
    t=[]
    if any(ch in WAQF for ch in prevU): t.append('mark')
    if SAKTA in prevU: t.append('sakta')
    cp=cons(prevU); cn=cons(nextU)
    l,i=first_shadda(nextU)
    endsN = bool(cp) and ((cp[-1][0]=='ن' and (SUK in cp[-1][1] or cp[-1][1]=='')) or any(ch in cp[-1][1] for ch in 'ًࣰٌࣱٍࣲ') or (len(cp)>1 and cp[-1][0] in 'اى' and any(ch in cp[-2][1] for ch in 'ًࣰ')))
    if l in GHN or (endsN and cn and cn[0][0] in 'ينمو'): t.append('ghunna')
    elif endsN and cn and cn[0][0] in IKH: t.append('ikhfa')
    if l in PLO: t.append('shadda_plosive')
    elif l is not None and l not in GHN: t.append('shadda_other')
    if cp:
        last=cp[-1]
        if last[0] in 'اىوي' and len(cp)>1: last=cp[-2] if last[1]=='' else last
        if last[0] in PLO and SUK in last[1]: t.append('closure_end')
    if not t or t==['mark']: t.append('natural')
    return t
def letters(w): return sum(1 for ch in w if ch in LET)
rows=[]
files=sys.argv[2:] or sorted(glob.glob('/home/user/wq/o*.json'))
import os,wave
SLICE={e[0]:e[6] for e in json.load(open(os.environ['SLMAN']))} if os.environ.get('SLMAN') else {}
for fn in files:
    for d in json.load(open(fn)):
        if 'J' not in d: continue
        st,rec_name=d['name'].split('|',1)
        synth = st in('codec','plab') and not rec_name.endswith('+clean')
        try:
            if d.get('t0') is not None:
                _t1=SLICE[d['name']]; _w=wave.open(d['file']); _x=np.frombuffer(_w.readframes(_w.getnframes()),dtype='<i2').astype(np.float32)/32768
                _x=_x[max(0,int(round(d['t0']*SR))):min(len(_x),int(round(_t1*SR)))]
                if d['padded']:
                    _z=int(round(0.4*SR)); y=noise(len(_x)+2*_z).copy(); y[_z:_z+len(_x)]=_x
                else: y=_x
            else: y,_=load(d['file'],d['padded'])
        except Exception as e: print('load',d['name'],e); continue
        X=spec(y); tot,bands,flat,cen=frame_feats(X)
        p95=np.percentile(tot,95); _sp=np.where(tot>p95-25)[0]; _m=np.zeros(len(tot),bool); _m[_sp[0]:_sp[-1]+1]=True; _m&=(tot>-90)
        nf=float(np.percentile(tot[_m],5)) if _m.sum()>20 else float(np.percentile(tot,5)); bref=np.percentile(bands,95,axis=0)
        speech=float((tot>p95-25).sum()*HOP/SR)
        words=[j['prevU'] for j in d['J']]+([d['J'][-1]['nextU']] if d['J'] else [])
        rate=sum(letters(w) for w in words)/max(speech,0.5)
        eref=d['eref']; quiet=d['quiet']
        flagsBy={}
        for f in d['flags']: flagsBy.setdefault(f['w'],[]).append(f['kind']+(':S' if f['sure'] else ':m'))
        for j in d['J']:
            lo=j['lo']; en=np.array(j['en'])-eref if j['en'] else None; ld=np.array(j['loud']); rt=np.array(j['rt'])
            a=j['a'] if j['a']>=0 else j['lastPrev']; b=j['b'] if j['b']>a else j['firstW']
            def run(X_, needq=True):
                best=(0,-1); r=0
                for t in range(a+1,b):
                    k=t-lo
                    ok=(not needq or ld[k]<=quiet) and (en is None or en[k]<=X_)
                    r=r+1 if ok else 0
                    if r>best[0]: best=(r,t)
                return best
            runs={X_:run(X_)[0] for X_ in (-10.5,-15,-20,-25,-30,-35)}
            mr,me=run(-10.5)
            ms=me-mr+1 if mr else None
            # python frames for the window
            def pf(t): return int(np.clip(round(rt[t-lo]*SR/HOP),0,len(tot)-1))
            ws=[pf(t) for t in range(a+1,b)] if b>a+1 else []
            seg=[pf(t) for t in range(ms,me+1)] if mr>=2 else (sorted(ws,key=lambda i:tot[i])[:3] if ws else [])
            row=dict(set=st,file=rec_name,rec=re.sub(r'(-\d+-\d+.*|\.wav)$','',rec_name.split('/')[-1]) if st!='ham' else 'hamid',synth=synth,
                fileRate=round(rate,2),skipped=d['skipped'],fit=d['fit'],pv=j['pv'],prevU=j['prevU'],nextU=j['nextU'],tags=tags(j['prevU'],j['nextU']),
                engineStop=j['pause'],old=j['old'],hidden=j['hidden'],gapOld=j['gapOld'],winSec=round((b-a-1)*0.02,2),
                runs={str(k):round(v*0.02,2) for k,v in runs.items()},
                finalVowel=j['finalVowel'],vf=j['vf'],vp=j['vp'],vmax=j['vmax'],
                flags=flagsBy.get(j['pv'],[]))
            if en is not None and ws:
                wl=[t-lo for t in range(a+1,b)]
                row['minE']=round(float(en[wl].min()),1)
                if mr:
                    pre=en[max(0,ms-lo-4):ms-lo]; post=en[me-lo+1:me-lo+5]
                    row['preE']=round(float(pre.mean()),1) if len(pre) else None
                    row['postE']=round(float(post.mean()),1) if len(post) else None
                    row['rise']=round(float(en[min(len(en)-1,me-lo+1)]-en[me-lo]),1)
            if seg:
                s=np.array(seg)
                row['segE']=round(float(np.median(tot[s]-p95)),1)
                row['segOverFloor']=round(float(np.median(tot[s]-nf)),1)
                row['bands']=[round(float(np.median(bands[s,k]-bref[k])),1) for k in range(4)]
                row['lowShare']=round(float(np.median(bands[s,0]-tot[s])),1)
                row['flat']=round(float(np.median(flat[s])),3); row['cen']=int(np.median(cen[s]))
                xs=np.concatenate([y[i*HOP:i*HOP+HOP] for i in s])
                row['digital']=round(float((np.abs(xs)<1.5/32768).mean()),2)
            if ws:
                w=np.array(ws); rel=tot[w]-p95
                row['deep']=round(float(max((len(g) for g in ''.join('1' if v<=nf+6 else '0' for v in tot[w]).split('0')),default=0)*HOP/SR),2)
                def frun(D):
                    ok=(tot[w]<=nf+D)&(rel<=-15); best=r_=0
                    for v in ok:
                        r_=r_+1 if v else 0; best=max(best,r_)
                    return round(best*HOP/SR,2)
                row['frun']={str(D):frun(D) for D in (6,10,15)}
                row['floorGap']=round(float(p95-nf),1)
                row['breathF']=int(((tot[w]>nf+10)&(rel<-25)&(flat[w]>0.25)&(cen[w]>1500)).sum())
                row['nasalF']=int(((rel>-35)&(bands[w,0]-tot[w]>-3)).sum())
            rows.append(row)
    print(fn,len(rows),flush=True)
json.dump(rows,open(sys.argv[1],'w'),ensure_ascii=False)
print('rows',len(rows))
