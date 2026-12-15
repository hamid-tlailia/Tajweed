import json,re,collections as C,statistics as S
q=json.load(open('/home/user/main-79ed7fc/public/quran.json'))
T={(s['id'],a['n']):a['text'].strip() for s in q['surahs'] for a in s['ayahs']}
OWN={'falaq':113,'zalzala':99,'humaza':104,'fil':105,'quraysh':106,'kawthar':108}
def bare(x):
    x=re.sub('[ً-ْٰۖ-ۭـ]','',x)
    x=re.sub('[ٱآأإ]','ا',x); x=re.sub('[ىی]','ي',x); x=x.replace('ک','ك').replace('ة','ه')
    return x
f=json.load(open('/home/user/main-79ed7fc/scripts/fixtures/rule-sites.json'))['sites']
m=[x for x in f if x['name']=='madd' and x['truth']=='correct' and x['prob']>=0.3]
by=C.defaultdict(list)
for x in m: by[x['src']].append(x)
allsrc=C.defaultdict(list)
for x in f: allsrc[x['src']].append(x)
def rel(s):
    e=min(1,s['symbols']/2) if s.get('aaridh') else s['symbols']/2
    return s['ratio']/max(0.5,e)
last=[]; notlast=[]
for src,xs in by.items():
    p=src.split('-')
    if p[0] in OWN: sid=OWN[p[0]]; ay=max(y['ayah'] for y in allsrc[src])
    else: sid,ay=int(p[1]),int(p[2])
    lw=bare(T[(sid,ay)].split()[-1])
    # latest start of any site in src not in last word
    other=[y['startMs'] for y in allsrc[src] if not (y['ayah']==ay and bare(y['word'])==lw)]
    cut=max(other) if other else -1
    for x in xs:
        (last if (x['ayah']==ay and bare(x['word'])==lw and x['startMs']>cut) else notlast).append(x)
print('n',len(m),'last',len(last),'notlast',len(notlast))
print('last by reciter',C.Counter(x['src'].split('-')[0] for x in last))
print('aaridh among last',C.Counter(bool(x.get('aaridh')) for x in last),'aaridh among notlast',C.Counter(bool(x.get('aaridh')) for x in notlast))
for name,g in (('last',last),('notlast',notlast)):
    r=sorted(rel(x) for x in g); print(name,'min %.3f p1 %.3f p5 %.3f median %.3f'%(r[0],r[len(r)//100],r[len(r)//20],S.median(r)))
r=sorted(m,key=rel)[:8]
for x in r: print('%.3f'%rel(x), x['src'],x['word'],x['symbols'],x.get('aaridh'), 'LAST' if x in last else '')
json.dump([x['src']+'|'+x['word']+'|'+str(x['startMs']) for x in last],open('/home/user/madd-cal/last.json','w'),ensure_ascii=False)
