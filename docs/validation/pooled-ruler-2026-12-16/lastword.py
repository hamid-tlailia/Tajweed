# Ruler B with the natural madds of the recording's last word left out (a madd at the stop may be drawn out), where the log
# gives madd words (natw); the tartil log has none, so tartil is not in this check.
import sys
exec(open('pooled.py').read().split("print('== 1.")[0])
def Bx(p,g):
    s=p['shorts'];nat=[d for d,w in zip(p['nat'],p['natw']) if w!=g['w'] and w!=p['lastw']]
    return 2*(sum(s)+sum(nat))/(len(s)+2*len(nat)) if len(s)>=3 else None
for name in ('Budair hadr','Abdullaah L','Hamid 58'):
    R=data[name]; r=sorted((round(g['ms']/Bx(p,g),2),c.split('|')[-1][:34]) for c,p,g in R if Bx(p,g))
    print(f"B' {name:12s} n {len(r)} lowest {r[:4]}")
t29=[g['ms']/Bx(p,g) for c,p,g in data['Hamid 58'] if c.startswith('29')][0]
bud=[g['ms']/Bx(p,g) for c,p,g in data['Budair hadr'] if Bx(p,g)]
hc=[g['ms']/Bx(p,g) for c,p,g in data['Hamid 58'] if 'error' not in c and Bx(p,g)]
print(f"take 29 under B': {t29:.2f}; Budair at or under it {sum(x<=t29 for x in bud)}/{len(bud)}; Hamid correct min {min(hc):.2f}")
p29=[p for c,p,g in data['Hamid 58'] if c.startswith('29')][0]; print('take 29 PACE:',p29)
