import json,sys,collections,glob,os,re
O=sys.argv[1] if len(sys.argv)>1 else 'out'
def key(f): return (f['word'],f['pos'],f['kind'],f.get('want'),f.get('heard'),f.get('sure'))
tot=collections.Counter(); rows=[]; ident=collections.Counter()
for bf in sorted(glob.glob(f'{O}/B-*.json')):
    tag=os.path.basename(bf)[2:-5]; ff=f'{O}/F-{tag}.json'
    if not os.path.exists(ff): print('missing',ff); continue
    B={r['name']:r for r in json.load(open(bf))}; F={r['name']:r for r in json.load(open(ff))}
    assert B.keys()==F.keys()
    for n in B:
        b,f=B[n],F[n]
        same_meta = (b['pauses']==f['pauses'], b['fit']==f['fit'], b['skipped']==f['skipped'], b['noresult']==f['noresult'])
        if not all(same_meta): tot['meta-diff']+=1; rows.append(('META',tag,n,b['pauses'],f['pauses'],b['fit'],f['fit']))
        kb=collections.Counter(key(x) for x in b['flags']); kf=collections.Counter(key(x) for x in f['flags'])
        gone=kb-kf; new=kf-kb
        tot['recs']+=1; tot['B']+=sum(kb.values()); tot['F']+=sum(kf.values())
        if not gone and not new: ident[tag]+=1; continue
        tw=set(f['taa']); stops=set(b['ends'])|set(b['pauses'])
        for k,c in gone.items():
            w=k[0]-b['head'] if False else k[0]
            cls=('taa-word' if k[0] in tw else 'other-word')+('@stop' if k[0] in stops else '@nostop')
            tot[('gone',k[2],k[3],k[4],cls)]+=c; rows.append(('GONE',tag,n,k,cls,b['words'][k[0]] if k[0]<len(b['words']) else '?'))
        for k,c in new.items():
            tot[('new',k[2],k[3],k[4])]+=c; rows.append(('NEW',tag,n,k,b['words'][k[0]] if k[0]<len(b['words']) else '?'))
for k,v in sorted(tot.items(),key=lambda x:str(x[0])): print(v,k)
print('identical recordings per file',dict(ident))
json.dump(rows,open(f'{O}/diff-rows.json','w'),ensure_ascii=False,indent=0)
for r in rows:
    if r[0]!='GONE': print(r)
