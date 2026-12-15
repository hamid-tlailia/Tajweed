import json,collections as C
import os
W=os.environ['WORK']; V=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
J=json.load(open(W+'/joined.json'))
D={r['name']:r for r in json.load(open(V+'/inputs/main-79ed7fc-shown-items.json'))}
E=[j for j in J if j['judgment']=='error' and j['dep']!='independent' and j['boundaryState']!='recordingEnd']
V=set('َُِ'); MADDL=set('اۥۦ'); MK=set('ں۾ڇ')
TANW={'tanweenDammKasr','tanweenFath','taaMarbuta'}
RAA={'خَیۡرࣱ':('A','raa sakin at waqf after sakin yaa: light (his rule); light was heard'),
 'ٱلۡبَرِّ':('A','raa at waqf after fatha: heavy; heavy was heard'),
 'شَرِّ':('A','raa at waqf after fatha: heavy; heavy was heard'),
 'یُجِیرُ':('A','raa at waqf after sakin yaa: light; light was heard'),
 'وَٱنۡحَرۡ':('B','raa sakin after fatha: heavy in both states'),
 'ٱشۡكُرۡ':('B','raa sakin after damm: heavy in both states'),
 'لِّتُنذِرَ':('A','raa at waqf after kasra: light; light was heard'),
 'وَتُنذِرَ':('A','raa at waqf after kasra: light; light was heard'),
 'تَرَ':('B','raa at waqf after fatha: heavy in both states'),
 'ٱللَّهِ':('B','lam al-jalala after damm in wasl, after fatha at a fresh start: heavy in both')}
def slots(w,cls):
    i=len(w)-1; out={}
    while i>=0 and w[i] in MK: i-=1
    if cls in TANW and i>1 and w[i]=='ِ' and w[i-1]=='ن' and w[i-2] in V: out[i]='tanweenNun'; out[i-1]='tanweenNun'; i-=2
    elif cls in TANW and i>0 and w[i]=='ن' and w[i-1] in V: out[i]='tanweenNun'; i-=1
    while i>=0 and w[i] in MADDL: out[i]='tailMadd'; i-=1
    if i>=0 and w[i] in V: out[i]='finalVowel'; i-=1
    if i>=0:
        c=w[i]; 
        while i>=0 and w[i]==c: out[i]='finalCons'; i-=1
    return out
import unicodedata
NK=lambda x: unicodedata.normalize('NFC',x)
RAA={NK(k):v for k,v in RAA.items()}
res=[]
for j in E:
    s=j['src']; r=D[j['rec']]; b=None
    if j['path']=='char':
        n=s.get('name'); rule=j['rule']; slot='site'
        if j['category']=='emphasis': b,why=RAA[NK(j['word'])]
        elif n=='izhar': b,why='D','izhar judged long: the window ends at the next word; at a stop it has no counterpart, so the text cannot say'
        elif n=='shadda-ghunna' and rule=='mushaddadFinal': b,why='B','ghunna of a final doubled nun/meem is due in both states'
        elif n in('idgham-ghunna','ikhfa','ikhfa-shafawi','shadda-ghunna'): b,why='A','crossing ghunna exists only in wasl; at a stop none is due'
        elif n=='madd' and rule=='aridMadd': b,why='B','madd before the final letter: at least 2 counts in both states'
        elif n=='madd' and rule=='silaSughra': b,why='C','sila heard short: wasl wants it long, waqf wants haa sakin'
        elif n=='qalqala': b,why='A','final letter carries a vowel in wasl: no qalqala due'
        kind=n; letter=None; heard=s.get('verdict')
    else:
        k=s['kind']; kind=k; letter=s.get('letter'); heard=s.get('heard')
        a,bb=r['spans'][s['word']]; w=r['script'][a:bb]; p=s['pos']-a; cls=j['cls']
        sl=slots(w,cls); slot=sl.get(p,'interior')
        if j['zone']=='start': slot='startHamza' if (p<=1 and w[0]=='ء') else 'startInterior'
        if k=='tafkheem': b,why=RAA[NK(j['word'])]
        elif slot=='startHamza':
            if k=='del' and p==0: b,why='A','hamzat wasl is dropped in wasl'
            elif k=='vowel':
                pv=[c for c in r['words'][s['word']-1] if c in V][-1]
                if pv==heard: b,why='A','heard the previous word\'s own final vowel carried over, exactly what wasl produces'
                else: b,why='C','hamzat wasl vowel heard as neither form'
            else: b,why='B','letter after hamzat wasl, same in both'
        elif slot in('startInterior','interior'): b,why='B','letter or vowel inside the word: same in both states'
        elif slot=='tanweenNun':
            b,why=('A','tanween nun is not pronounced at a stop') if k=='del' else ('D','tanween nun absent at a stop, but another sound was heard there')
        elif slot=='finalCons':
            if k=='qalqala': b,why=('A','final letter carries a vowel in wasl: no qalqala due') if cls=='qalqala' else ('B','qalqala due in both')
            elif cls=='taaMarbuta' and w[p]=='ت':
                if k in('letter','letterFar') and heard=='ه': b,why='A','taa marbuta read as haa: correct at a stop'
                else: b,why='C','taa marbuta: wasl wants taa, waqf wants haa; neither heard'
            else: b,why='B','final consonant is pronounced in both states'
        elif slot in('finalVowel','tailMadd'):
            if cls in('tanweenFath','waqfAlif'):
                b,why=('A','fath tanween / waqf alif heard as long aa: correct at a stop') if k=='lengthen' else ('C','wasl wants the short vowel, waqf wants aa; neither heard')
            elif cls=='madd' or (k=='madd' and cls not in('kinaya',)) and j['rule'] in('munfasil','maddFinalDrop'):
                b,why='B','long vowel due in both states'
            elif k=='drop': b,why='A','final vowel dropped: exactly the stop form'
            else: b,why='C','stop wants sukun, wasl wants the written vowel; a different vowel or length was heard'
    if b is None: b,why='?','unhandled'
    res.append(dict(rule=j['rule'],path=j['path'],kind=kind,slot=slot,state=j['boundaryState'],dep=j['dep'],word=j['word'],letter=letter,want=s.get('want'),heard=heard,bucket=b,why=why,sure=j.get('sure'),sid=j['sid'],rec=j['rec']))
json.dump(res,open(W+'/xtab-items.json','w'),ensure_ascii=False,indent=0)
print(len(res),C.Counter(x['bucket'] for x in res))
g=C.defaultdict(list)
for x in res: g[(x['bucket'],x['rule'],x['kind'],x['slot'])].append(x)
for k in sorted(g,key=str): 
    v=g[k]; print(k,len(v),' | '.join(sorted(set(f"{x['word']}:{x['want']}>{x['heard']}" for x in v))[:6]))
