# Pooled ruler: sum of vowel durations / their count, in place of the median. Measurement only; nothing implemented.
# Input: debug logs of the app's own paceUnit (PACE line per recording: short-vowel spans and natural-madd spans in ms;
# GSITE line per ghunna site: word, ghunna ms, old ruler "pace", old ratio r).
# Rulers compared (all in "two harakat" units, like the app's madd2Ms):
#   old : the app today: median of natural madds clamped to [1.6h, 4h], h = median short; else 2.4h
#   A   : 2 x (sum of short vowels / their count)                          -- shorts only, no clamp
#   B   : 2 x (sum of shorts + sum of natural madds) / (shorts + 2 x madds) -- a natural madd counted as two harakat
#   C   : sum of natural madds / their count (>=2), else none             -- the app's own source, mean for median, no clamp
# The judged site is excluded from its own pool: a ghunna span is never a vowel, so it is not in the shorts or madds;
# natural madds in the judged word itself are dropped where the log gives their word (natw), so a site never rules itself.
import json,gzip,math,sys,statistics as st,collections
def rows(path):
    op=gzip.open if path.endswith('.gz') else open
    cur=None;pace=None;out=[]
    for ln in op(path,'rt'):
        if ln.startswith('ROW '): cur=ln.split()[1];pace=None
        elif ln.startswith('PACE '): pace=json.loads(ln[5:])
        elif ln.startswith('GSITE ') and pace is not None:
            g=json.loads(ln[6:])
            if g['n'] in('ikhfa','idgham-ghunna'): out.append((cur,pace,g))
    return out
def rulers(p,g):
    s=p['shorts'];nat=p['nat'];natw=p.get('natw')
    if natw is not None: nat=[d for d,w in zip(nat,natw) if w!=g['w']]
    A=2*sum(s)/len(s) if len(s)>=3 else None
    B=2*(sum(s)+sum(nat))/(len(s)+2*len(nat)) if len(s)>=3 else None
    C=sum(nat)/len(nat) if len(nat)>=2 else None
    return {'old':g['pace'],'A':A,'B':B,'C':C}
def q(a,ps=(0.05,0.5,0.95)):
    a=sorted(a);return [round(a[min(len(a)-1,int(p*len(a)))],2) for p in ps]
sets=[('tartil 14',sys.argv[1]),('Budair hadr',sys.argv[2:4]),('Abdullaah L',sys.argv[4:6]),('Hamid 58',[sys.argv[6]])]
data={}
for name,paths in sets:
    paths=[paths] if isinstance(paths,str) else paths
    data[name]=[x for p in paths for x in rows(p)]
    if name=='tartil 14': data[name]=[x for x in data[name] if not x[0].startswith('W:')]
print('== 1. is a natural madd two short vowels in this aligner? (per recording: mean natural madd / mean short)')
for name,R in data.items():
    seen={};[seen.setdefault(c,p) for c,p,_ in R]
    k=[ (sum(p['nat'])/len(p['nat']))/(sum(p['shorts'])/len(p['shorts'])) for p in seen.values() if len(p['nat'])>=1 and len(p['shorts'])>=3]
    print(f'{name:12s} recordings {len(seen):4d} with madds {len(k):4d}  natural madd = x{q(k)} shorts (p05,median,p95)')
print()
print('== 2. ruler values (ms): how many distinct, how many at the old cap 160, how many above 160 with no cap')
for name,R in data.items():
    for k in ('old','A','B','C'):
        u=[rulers(p,g)[k] for _,p,g in R];u=[x for x in u if x]
        print(f'{name:12s} {k:3s} sites {len(u):4d} distinct {len(set(round(x) for x in u)):4d}  ==160 {sum(abs(x-160)<0.5 for x in u):4d}  >160 {sum(x>160.5 for x in u):4d}  q {q(u)}')
print()
print('== 3. ghunna ratio = ghunna ms / ruler, per set (p05, median, p95) and per tartil reader median')
for k in ('old','A','B','C'):
    for name,R in data.items():
        r=[g['ms']/rulers(p,g)[k] for _,p,g in R if rulers(p,g)[k]]
        print(f'{k:3s} {name:12s} n {len(r):4d}  {q(r)}')
    rd=collections.defaultdict(list)
    for c,p,g in data['tartil 14']:
        u=rulers(p,g)[k]
        if u: rd[c.split('|')[1].rsplit('-',2)[0]].append(g['ms']/u)
    meds=sorted((round(st.median(v),2),n) for n,v in rd.items())
    print(f'    tartil reader medians low..high: {meds[0]} .. {meds[-1]}; Budair median / tartil median = {round(st.median([g["ms"]/rulers(p,g)[k] for _,p,g in data["Budair hadr"] if rulers(p,g)[k]])/st.median([g["ms"]/rulers(p,g)[k] for _,p,g in data["tartil 14"] if rulers(p,g)[k]]),3)}')
print()
print('== 4. Hamid take 29 (deliberate dropped ikhfa) against Budair, per ruler')
for k in ('old','A','B','C'):
    t29=[(c,round(g['ms']/rulers(p,g)[k],2)) for c,p,g in data['Hamid 58'] if c.startswith('29') and rulers(p,g)[k]]
    hc=sorted(g['ms']/rulers(p,g)[k] for c,p,g in data['Hamid 58'] if not c.startswith('29') and 'error' not in c and rulers(p,g)[k])
    bud=[g['ms']/rulers(p,g)[k] for _,p,g in data['Budair hadr'] if rulers(p,g)[k]]
    tar=[g['ms']/rulers(p,g)[k] for _,p,g in data['tartil 14'] if rulers(p,g)[k]]
    for c,v in t29:
        print(f'{k:3s} take 29 ratio {v}: Budair at or under it {sum(x<=v for x in bud)}/{len(bud)}, tartil {sum(x<=v for x in tar)}/{len(tar)}, Hamid correct min {round(hc[0],2) if hc else None} (n {len(hc)})')
