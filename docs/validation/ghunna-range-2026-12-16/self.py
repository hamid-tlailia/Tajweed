# Hamid's own spread: the same ghunna site read in two correct takes (ruler equal within 2 ms). Input: unmdbg output over his 58 takes.
import json,math,statistics as st,sys
d=json.load(open(sys.argv[1])); names={k[:2]:k for k in d}
pairs=[('05','06'),('05','07'),('06','07'),('08','09'),('16','17'),('30','31'),('40','41'),('42','43'),('46','47'),('50','51'),('52','53'),('56','57'),('34','35'),('32','33')]
diffs=[]
for a,b in pairs:
    A=[c for c in d[names[a]]['rcs'] if c[1]=='ghunna'];B=[c for c in d[names[b]]['rcs'] if c[1]=='ghunna']
    for x,y in zip(A,B):
        if x[0]!=y[0] or abs(x[5]-y[5])>2 or 'insuff' in str(x[3])+str(y[3]): continue
        diffs.append(math.log(x[4]/y[4])); print(a,b,'word',x[0],x[4],y[4],'ms')
print('pairs',len(diffs),'sd of ln difference',round(st.pstdev(diffs),3),'per reading',round(st.pstdev(diffs)/math.sqrt(2),3))
