# إسقاطٌ لا قياس: يضرب نسبة كلّ موضعٍ في عامل f (تقصّر المدّ نسبةً إلى المسطرة عند قراءةٍ أسرع) ويعدّ ما ينزل تحت 0.65 وتحت 0.80.
import json,numpy as np,collections
MAHMUS=set('فحثهشخصسكت')
o=json.load(open('/home/user/mahmus/voiced.json'))
M=np.array([r['ratio'] for r in o if r['next'] in MAHMUS]); V=np.array([r['ratio'] for r in o if r['next'] not in MAHMUS])
by=collections.defaultdict(lambda:{'M':[],'V':[],'u':[]})
for r in o:
  k=r['src'].split('-')[0]; by[k]['u'].append(r['unit']); by[k]['M' if r['next'] in MAHMUS else 'V'].append(r['ratio'])
for k,g in by.items(): print(k,'unit med %.0f'%np.median(g['u']),'mahmus med %.3f p05 %.3f min %.3f'%(np.median(g['M']),np.percentile(g['M'],5),min(g['M'])),'voiced med %.3f p05 %.3f min %.3f'%(np.median(g['V']),np.percentile(g['V'],5),min(g['V'])))
print('n',len(M),len(V))
for f in (1.0,0.9,0.82,0.75,0.67,0.6,0.55):
  print('f=%.2f mahmus<0.65 %d <0.80 %d | voiced<0.65 %d <0.80 %d'%(f,(M*f<0.65).sum(),(M*f<0.8).sum(),(V*f<0.65).sum(),(V*f<0.8).sum()))
for k in (1,2,5,10): print('f that brings the %d-th lowest under 0.65: mahmus %.3f voiced %.3f'%(k,0.65/np.sort(M)[k-1],0.65/np.sort(V)[k-1]))
