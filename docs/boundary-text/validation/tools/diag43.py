"""Selects the diag-43 items: shown errors in bucket A (the text says the
verdict flips between wasl and waqf) on a boundary where main's own worker
detected the stop (state workerPause), excluding missing final qalqala, which
is due at a stop and so is a fair verdict there. Adds the 4 taa marbuta items
of bucket C at the same state (same fault, heard ء). Writes $WORK/items-47.json.
"""
import json, os, collections as C
W = os.environ['WORK']
J = json.load(open(W + '/joined.json'))
I = json.load(open(W + '/items977.json'))
E = [j for j in J if j['judgment'] == 'error' and j['dep'] != 'independent' and j['boundaryState'] != 'recordingEnd']
src = {}
for j, x in zip(E, I[:941]): src[id(x)] = j['src']
sel = [x for x in I if x['state'] == 'workerPause' and (
    (x['bucket'] == 'A' and x['rule'] != 'qalqalaFinal') or (x['bucket'] == 'C' and x['rule'] == 'taaMarbuta'))]
out = [dict(bucket=x['bucket'], rule=x['rule'], path=x['path'], rec=x['rec'], boundary=x['boundary'], word=x['word'], src=src[id(x)]) for x in sel]
json.dump(out, open(W + '/items-47.json', 'w'), ensure_ascii=False, indent=0)
print(len(out), dict(C.Counter((x['bucket'], x['rule'], x['path']) for x in out)))
