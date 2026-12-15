"""Attach recording context (rec, sid, nW, word, src) to each BOUNDARY_ROWS row.

Walks the engine output in the same order as itemsReport() in
scripts/boundary-report.ts (worker flags with pos >= head, then char sites,
then emphasis) and adds the fields the later tools need.
Usage: python3 join.py SHOWN_ITEMS ROWS OUT
"""
import json, sys
shown, rows_path, out = sys.argv[1:4]
recs = json.load(open(shown)); rows = json.load(open(rows_path))
k = 0
for r in recs:
    if r.get('err') or r.get('noreq') or r.get('skipped') or r.get('noresult'):
        continue
    opt = r.get('optional') or 0; wt = r['words']; n = len(wt)
    def ctx(src, wi):
        global k
        row = rows[k]; k += 1
        row.update(src=src, rec=r['name'], sid=r['sid'], nW=n)
        if 0 <= wi < n: row['word'] = wt[wi]
    for f in r.get('flags') or []:
        if f['pos'] < (r.get('head') or 0): continue
        ctx(f, f['word'] - opt)
    for s in r.get('sites') or []: ctx(s, s['w'])
    for e in r.get('emphasis') or []: ctx(e, e['w'])
assert k == len(rows), (k, len(rows))
json.dump(rows, open(out, 'w'), ensure_ascii=False)
print('joined', k)
