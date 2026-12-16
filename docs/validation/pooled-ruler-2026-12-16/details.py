# Details behind pooled-output.txt: who sits lowest under ruler B, who goes over 160, and the old-ruler count at take 29.
import sys,collections
sys.argv=sys.argv[:]; exec(open('pooled.py').read().split("print('== 1.")[0])
def rat(p,g,k): u=rulers(p,g)[k]; return g['ms']/u if u else None
print('old ruler, Budair: r field <2.00',sum(g['r']<2.0 for _,p,g in data['Budair hadr']),'| ==2.00',sum(g['r']==2.0 for _,p,g in data['Budair hadr']),'| ms/pace<=2.0 (unrounded)',sum(g['ms']/g['pace']<=2.0+1e-9 for _,p,g in data['Budair hadr']))
for name in data:
    L=sorted((round(rat(p,g,'B'),2),c.split('|')[-1],g['w'],g['ms'],round(rulers(p,g)['B'])) for c,p,g in data[name])
    print(f'B lowest {name}:',L[:4])
over=collections.Counter(c.split('|')[1].rsplit('-',2)[0] for c,p,g in data['tartil 14'] if rulers(p,g)['B']>160.5)
print('B over 160 in tartil, by reader:',dict(over))
print('B max per set:',{n:round(max(rulers(p,g)['B'] for _,p,g in R)) for n,R in data.items()})
nn=collections.Counter(len(p['nat']) for c,p,g in data['tartil 14']); print('tartil sites by number of natural madds in the recording:',sorted(nn.items())[:8])
