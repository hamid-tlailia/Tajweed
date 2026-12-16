import json,random,wave
S=json.load(open('sites.json'))
flag=[s for s in S if s['sr'] is not None and s['sr']<=0.497]
F=[s for s in flag if s['c'] in ('W:fast|Maher_AlMuaiqly-74-6','W:fast|Maher_AlMuaiqly-66-3','W:fast|Maher_AlMuaiqly-41-40','W:fast|Alafasy-34-12','W:fast|Salah_Al_Budair-42-33')]
flagfiles={s['c'] for s in flag}
rng=random.Random(20261217)
used=set();P=[]
for f in F:
    cand=[s for s in S if s['rd']==f['rd'] and s['n']==f['n'] and s['where']==f['where'] and s['mark']==f['mark']
          and s['sr'] is not None and s['sr']>0.497 and s['c'] not in flagfiles and s['c'] not in used and s['path'] and s['t0'] is not None]
    cand.sort(key=lambda s:(s['c'],s['w']))
    p=rng.choice(cand);used.add(p['c']);P.append(p)
    print(f['c'],f['n'],f['where'],f['mark'],'pool',len(cand),'->',p['c'],p['w'],p['ms'],round(p['sr'],3))
json.dump({'flagged':F,'partners':P},open('picked.json','w'),ensure_ascii=False)
