import sys,collections as C,io,contextlib
f=io.StringIO()
with contextlib.redirect_stdout(f):
    exec(open('/home/user/wq/sel.py').read().split("print('pool'")[0])
real=[r for r in pool if not r['synth']]
print('real pool',len(real),'engine stops',sum(r['engineStop'] for r in real))
print('engine stop by auto label',C.Counter(r['_lab'] for r in real if r['engineStop']))
ne=[r for r in real if not r['engineStop']]
print('not engine stop by label',C.Counter(r['_lab'] for r in ne))
print('D new',sum(r['_D'] for r in ne))
print('D new by lab',C.Counter(r['_lab'] for r in ne if r['_D']))
print('not D, not engine, by lab',C.Counter(r['_lab'] for r in ne if not r['_D']))
print('engine stop & C by set/rec',C.Counter((r['set'],r['rec']) for r in real if r['engineStop'] and r['_lab']=='C'))
print('marks', C.Counter((('mark' in r['tags']), r['_lab']) for r in real))
