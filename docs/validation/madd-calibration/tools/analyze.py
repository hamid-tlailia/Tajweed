import json,re,collections as C,statistics as S
exec(open('lastword.py').read().split("f=json.load")[0])  # bare, T, OWN
fx=json.load(open('/home/user/main-79ed7fc/scripts/fixtures/rule-sites.json'))['sites']
last=set(json.load(open('last.json')))
out=json.load(open('out.json'))
R={(o['name'],o['mode']):o for o in out}
def rel(s):
    e=min(1,s['symbols']/2) if s.get('aaridh') else s['symbols']/2
    return s['ratio']/max(0.5,e)
rows=[]; unmatched=0
for src in sorted({o['name'] for o in out}):
    F=[x for x in fx if x['src']==src and x['name']=='madd']
    F.sort(key=lambda x:x['startMs'])
    for mode in ('orig','pad'):
        o=R[(src,mode)]
        if not o.get('sites'): print('nosites',src,mode,o.get('fit'),o.get('err')); 
    O=R[(src,'orig')].get('sites',[]); P=R[(src,'pad')].get('sites',[])
    # group by bare word occurrence
    def keyed(L,wf):
        cnt=C.Counter(); res={}
        for s in L:
            k=bare(wf(s)); res[(k,cnt[k])]=s; cnt[k]+=1
        return res
    Fk=keyed(F,lambda s:s['word']); Ok=keyed(sorted(O,key=lambda s:s['w']),lambda s:s['word']); Pk=keyed(sorted(P,key=lambda s:s['w']),lambda s:s['word'])
    for k,f in Fk.items():
        if k not in Ok or k not in Pk: unmatched+=1; continue
        isl=(src+'|'+f['word']+'|'+str(f['startMs'])) in last
        rows.append(dict(src=src,word=f['word'],truth=f['truth'],prob=f['prob'],last=isl,fx=f['ratio'],o=Ok[k]['ratio'],p=Pk[k]['ratio'],
          relfx=rel(f),relo=rel({**Ok[k]}),relp=rel({**Pk[k]}),aar_fx=bool(f.get('aaridh')),aar_o=Ok[k]['aaridh'],aar_p=Pk[k]['aaridh'],vo=Ok[k]['verdict'],vp=Pk[k]['verdict']))
print('matched',len(rows),'unmatched',unmatched)
def close(a,b): return abs(a-b)<0.03
for grp,G in (('last',[r for r in rows if r['last']]),('not last',[r for r in rows if not r['last']])):
    print(f"\n{grp}: n={len(G)}  fixture==orig {sum(close(r['fx'],r['o']) for r in G)}  fixture==pad {sum(close(r['fx'],r['p']) for r in G)}  orig==pad {sum(close(r['o'],r['p']) for r in G)}")
    print('  mean |fx-orig| %.3f  mean |fx-pad| %.3f  mean |orig-pad| %.3f'%(S.mean(abs(r['fx']-r['o']) for r in G),S.mean(abs(r['fx']-r['p']) for r in G),S.mean(abs(r['o']-r['p']) for r in G)))
    print('  aaridh fx/orig/pad', sum(r['aar_fx'] for r in G), sum(r['aar_o'] for r in G), sum(r['aar_p'] for r in G))
C2=[r for r in rows if r['truth']=='correct' and r['prob']>=0.3]
print('\ncorrect calibration sites matched',len(C2),'last',sum(r['last'] for r in C2))
for k in ('relfx','relo','relp'): print(k,'min %.3f'%min(r[k] for r in C2), 'min last %.3f'%min(r[k] for r in C2 if r['last']))
print('verdict orig',C.Counter(r['vo'] for r in C2),'pad',C.Counter(r['vp'] for r in C2))
print('\nlargest orig-pad diffs:')
for r in sorted(rows,key=lambda r:-abs(r['o']-r['p']))[:12]: print(' %-18s %-14s last=%d fx=%.2f orig=%.2f pad=%.2f rel o/p %.2f/%.2f'%(r['src'],r['word'],r['last'],r['fx'],r['o'],r['p'],r['relo'],r['relp']))
json.dump(rows,open('compare.json','w'),ensure_ascii=False)
