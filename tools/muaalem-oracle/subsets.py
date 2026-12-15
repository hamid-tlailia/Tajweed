"""Agreement on fixed recording subsets (first 15 seen during method changes, the held-out 10, the strict 5).
Usage: python -I subsets.py CMP_JSON"""
import json, sys, collections
R = json.load(open(sys.argv[1]))['rows']
FIRST15 = ['humaza-correct','humaza-lam-tarqiq','fil-no-qalqala-sughra','falaq-correct','falaq-extra-ghunna','falaq-no-ghunna','falaq-no-ikhfa','falaq-no-qalqala-no-ikhfa','falaq-no-qalqala','falaq-raa-tafkheem','fatiha-correct','fatiha-extra-madd-short-lazim-sirat-ta','fatiha-falsa','fil-correct','fil-no-ikhfa-shafawi']
STRICT5 = ['quraysh-correct','quraysh-no-leen','wasl-ayat','zalzala-correct','zalzala-no-idgham']
def fam(x):
    r=x['rule']
    if r.startswith('tafkheem'): return 'lam' if 'lam' in r else 'raa'
    return r.split(' ')[0]
def summ(rows, label):
    c=collections.defaultdict(collections.Counter)
    for x in rows:
        c[fam(x)][str(x['box'])]+=1; c['ALL'][str(x['box'])]+=1
    print('==',label, 'recs', len({x['rec'] for x in rows}), 'rows', len(rows))
    for f,k in c.items():
        both=k['1']+k['2']+k['3']+k['4']; ag=k['1']+k['2']
        print(f"{f:16} n={sum(k.values()):3} both={both:3} agree={ag:3} {100*ag/both if both else 0:5.1f}% b3={k['3']} b4={k['4']} abst_ok={k['engine_abstained_witness_ok']} unm={k['unmeasured']}")
    for x in rows:
        if x['box'] in (2,3,4): print('  box',x['box'],x['rec'],x['word'] if 'word' in x else x.get('ayahWord'),x['letter'],fam(x),x['engine'],x['witness'],x['key'])
held=[x for x in R if x['rec'] not in FIRST15]
summ(held,'outside first 15')
summ([x for x in R if x['rec'] in STRICT5],'strict 5')
summ([x for x in R if x['rec'] in FIRST15],'first 15')
print(sorted({x['rec'] for x in held}))
