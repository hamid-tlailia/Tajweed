# Stage 1: cut the 38 candidate clips straight from the original WAV bytes (no fade, no resample, no gain, no channel change).
import io,contextlib,json,sys,wave,hashlib,os,re,ast,secrets,random,csv
sys.argv=['x']
src=open('/home/user/wq/forensic/guard.py').read().split("for name,fn in")[0]
f=io.StringIO()
with contextlib.redirect_stdout(f): exec(src)
rem=[r for r in real if r['engineStop'] and not (V[id(r)]['hidden'] or V[id(r)]['oldE'] or (not V[id(r)]['old'] and not V[id(r)]['hidden']))]
assert len(rem)==38
OUT='/home/user/wq/s38/page'; SEAL='/mnt/project-files/tajweed-validation/energy-38/SEALED-open-only-after-labelling'
os.makedirs(SEAL,exist_ok=True)
WAQF=re.compile('[ۖۗۘۙۚۛۜ]')
old=set(m['id'] for m in json.load(open(B+'SEALED-open-only-after-labelling/manifest.json')))
rng=random.SystemRandom()
def code():
    while True:
        c=''.join(rng.choice('ABCDEFGHJKLMNPQRSTUVWXYZ23456789') for _ in range(5))
        if c not in old: old.add(c); return c
def sha(p): return hashlib.sha256(open(p,'rb').read()).hexdigest()
rng.shuffle(rem)
page,key=[],[]
for n,r in enumerate(rem,1):
    d,j=r['_d'],r['_j']; lo=j['lo']; rt=j['rt']
    ia=j['a'] if j['a']>=0 else j['lastPrev']; ib=j['b'] if j['b']>ia else j['firstW']
    off=(-0.4 if d['padded'] else 0.0)+(d.get('t0') or 0.0)
    ta=rt[min(len(rt)-1,max(0,ia-lo))]+off; tb=rt[min(len(rt)-1,max(0,ib-lo))]+off
    w=wave.open(d['file']); sr=w.getframerate(); ch=w.getnchannels(); sw=w.getsampwidth(); N=w.getnframes()
    lo_t=d.get('t0') or 0.0
    s=max(lo_t,ta-3.0); e=min(N/sr,tb+2.5)
    a0=int(round(s*sr)); a1=int(round(e*sr))
    w.setpos(a0); raw=w.readframes(a1-a0); w.close()
    c=code(); fn=f'{OUT}/clips/{c}.wav'
    o=wave.open(fn,'wb'); o.setnchannels(ch); o.setsampwidth(sw); o.setframerate(sr); o.writeframes(raw); o.close()
    J=d['J'] if isinstance(d['J'],list) else ast.literal_eval(d['J']); by={x['pv']:x for x in J}
    before=[WAQF.sub('',by[p]['prevU']) for p in (r['pv']-2,r['pv']-1) if p in by]
    after=[WAQF.sub('',by[p]['nextU']) for p in (r['pv']+1,r['pv']+2) if p in by]
    page.append(dict(n=n,id=c,before=before,prev=WAQF.sub('',r['prevU']),next=WAQF.sub('',r['nextU']),after=after))
    v=V[id(r)]; prior=hl.get(id(r))
    key.append(dict(n=n,blind_id=c,source=os.path.basename(d['file']),source_sha256=sha(d['file']),sample_rate=sr,channels=ch,
        clip_start_s=round(a0/sr,4),clip_end_s=round(a1/sr,4),junction_s=[round(ta,3),round(tb,3)],clip_sha256=sha(fn),
        recording_set=r['set'],condition=r['_cond'],reciter=r['rec'],surah=d['sid'],ayahs=d['ayahs'],word_index=r['pv'],
        prev_word=r['prevU'],next_word=r['nextU'],auto_label=r['_lab'],
        engine_stop=r['engineStop'],engine_old_gap_rule=v['old'],engine_hidden_rule=v['hidden'],method_D=r['_D'],
        energy_condition_keeps_stop=False,quiet_frames=v['cnt'],quiet_and_energy_frames=v['cntE'],
        earlier_blind_label=(dict(id=prior[1],judgement=prior[0]) if prior else None)))
json.dump(page,open(OUT+'/items.json','w'),ensure_ascii=False)
json.dump(key,open(SEAL+'/key-38.json','w'),ensure_ascii=False,indent=1)
open(SEAL+'/../KEY-SHA256.txt','w').write(sha(SEAL+'/key-38.json')+'  key-38.json\n')
print(len(page)); print(page[0]); print(sum(k['clip_end_s']-k['clip_start_s'] for k in key)/38)
