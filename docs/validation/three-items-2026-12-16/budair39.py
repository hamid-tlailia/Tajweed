# The 39 capped Budair ghunna sites (25 recordings): where do their natural madds sit? Reads the PACE lines of
# the measuring copy (logB0/1, local) and the bundled Uthmani text. Word positions after a "وَ ٰ" split may be off by one.
import json,collections,sys
q=json.load(open(sys.argv[1]));T={(s['id'],a['n']):a['text'].strip() for s in q['surahs'] for a in s['ayahs']}
R=json.load(open(sys.argv[2])); marks=set('ۖۗۘۙۚۛۜ۩'); c=collections.Counter()
for k,r in R.items():
    s,a=map(int,k.split('-')[-2:]); toks=T[(s,a)].split()
    if a==1 and s not in(1,9) and toks[0].startswith('بِسۡمِ'): toks=toks[4:]
    wm=[]
    for i,t in enumerate(toks):
        if all(ch in marks for ch in t): continue
        nxt=toks[i+1] if i+1<len(toks) else ''
        wm.append((bool(nxt) and all(ch in marks for ch in nxt)) or any(ch in marks for ch in t))
    last=len(wm)-1
    for v,w in zip(r['nat'],r['natw']):
        cat='ayah-end word' if w==last else ('before a pause mark' if wm[w] else 'mid-ayah, no mark')
        c[(cat,'>160' if v>160 else '<=160')]+=1
print('recordings',len(R)); [print(k,c[k]) for k in sorted(c)]
vals=[v for r in R.values() for v in r['nat']]; print('natural madd values (ms):',sorted(collections.Counter(vals).items()))
