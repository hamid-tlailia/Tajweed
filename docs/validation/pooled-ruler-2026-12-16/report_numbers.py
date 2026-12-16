# Numbers on two faces (his order 19:38Z, 19:51Z): whole corpus, then the five control readers by name.
# Self-reference cutoff 0.497 and waqf abstention fixed in REPORT §12-§13 (commit 077843d) before these numbers.
# Backup guard (REPORT §6, fixed 19:10Z): floor = lowest control median on ruler A x e^(-3 x 0.278).
import sys,math,collections,glob,statistics as st
sys.path.insert(0,'/home/user/sref2/an')
import selfref_session as m
CUT=0.497
CONTROL={'husary':('ترتيل',1.00),'abdul_basit':('ترتيل',0.73),'Alafasy':('ترتيل',0.70),'Maher_AlMuaiqly':('حدر',0.47),'saood_ash-shuraym':('حدر',0.42)}
rows=m.parse(sorted(glob.glob('/home/user/sref2/log[0-3].txt'))+sorted(glob.glob('/home/user/sref2/r1/log[0-3].txt')))
S,unk=m.sites(rows);S=m.selfref(S,3)
def A(p):
    s=p['shorts'] if p else [];return 2*sum(s)/len(s) if len(s)>=3 else None
for s in S: s['ra']=(s['ms']/A(s['pace'])) if A(s['pace']) else None
J=[s for s in S if s['n'] in m.J]
by=collections.defaultdict(list)
for s in J: by[s['rd']].append(s)
med={r:st.median([s['ra'] for s in v if s['ra'] and not s['atstop']]) for r,v in by.items() if any(s['ra'] and not s['atstop'] for s in v)}
ctl_present=[r for r in CONTROL if r in med]
low=min(ctl_present,key=lambda r:med[r]) if ctl_present else None
floor=med[low]*math.exp(-3*0.278) if low else None
print('rows parsed',len(rows),' stop-unknown boundary sites',unk)
print('control medians on ruler A:',{r:round(med[r],3) for r in ctl_present})
print('missing control readers:',[r for r in CONTROL if r not in med])
if floor: print(f'guard floor = {med[low]:.3f} ({low}) x e^-0.834 = {floor:.3f}')
def loc(s):
    n=s['c'].split('|')[-1]; p=n.rsplit('-',2); return f"{p[1]}:{p[2]} w{s['w']}" if len(p)==3 and p[1].isdigit() else n[:28]+f" w{s['w']}"
def line(r,v):
    j=[s for s in v if s['sr'] is not None]; stop=sum(s['why']=='stop' for s in v); few=sum(s['why']=='few' for s in v)
    fl=[s for s in j if s['sr']<=CUT]; g=[s for s in v if not s['atstop'] and floor and s['ra'] is not None and s['ra']<floor]
    nrow=len({s['c'] for s in v})
    return nrow,len(v),len(j),stop,few,fl,g
print('\n== face 1: whole corpus, every reader ==')
tot=collections.Counter()
for r in sorted(by,key=lambda r:(r!='Hamid',r)):
    nrow,n,j,stop,few,fl,g=line(r,by[r])
    tag='ضبط' if r in CONTROL else ('موجب' if r=='Hamid' else 'محايد')
    print(f"{tag:5s} {r:28s} files {nrow:4d} sites {n:4d} judged {j:4d} stop {stop:3d} few {few:3d} | selfref<= {CUT}: {len(fl):2d} | guard: {len(g):2d}")
    for s in fl: print(f"        selfref  {loc(s):22s} {s['n']:13s} {s['ms']:5.0f} ms  sr {s['sr']:.3f}  ruleA {s['ra'] if s['ra'] is None else round(s['ra'],2)}")
    for s in g: print(f"        guard    {loc(s):22s} {s['n']:13s} {s['ms']:5.0f} ms  ruleA {s['ra']:.2f}  sr {s['sr'] if s['sr'] is None else round(s['sr'],3)}")
    if r!='Hamid':
        for k,x in zip(('files','sites','judged','stop','few','flag','guard'),(nrow,n,j,stop,few,len(fl),len(g))): tot[k]+=x
print('reciters total (Hamid excluded):',dict(tot))
print('\n== face 2: control five ==')
for r,(tempo,spd) in CONTROL.items():
    if r not in by: print(f'{r}: no rows yet');continue
    nrow,n,j,stop,few,fl,g=line(r,by[r])
    print(f"{tempo} {r:20s} speed {spd:.2f}  files {nrow} judged {j} (stop {stop}, few {few})  selfref flags {len(fl)}  guard flags {len(g)}")
print('\nknown waqf sites heard by him:')
for c in ('ahmed_ibn_ali_al_ajamy-66-3','Salah_Al_Budair-35-32','Salah_Al_Budair-35-7','nasser_alqatami-42-24','hani_rifai-74-9'):
    for s in J:
        if s['c'].split('|')[-1]==c: print(f"   {c:30s} {s['n']:13s} w{s['w']} {s['ms']:.0f} ms where {s['where']} atstop {s['atstop']} sr {s['sr'] if s['sr'] is None else round(s['sr'],3)} why {s['why']}")
