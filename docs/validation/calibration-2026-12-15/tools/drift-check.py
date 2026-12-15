#!/usr/bin/env python3
"""Drift check for the frozen madd calibration (no threshold is read or changed here).

Two steps, both must pass:
  1) inputs:  every clip in SOURCE-MANIFEST.tsv exists under AUDIO_ROOT with the same
              SHA-256 (and the alignment JSON under ALIGN_ROOT has its recorded SHA-256).
  2) output:  a freshly built rule-sites JSON equals the frozen file site by site
              (same site keys; ratio, prob, ms, startMs identical).

usage: drift-check.py MANIFEST FROZEN_JSON REBUILT_JSON AUDIO_ROOT ALIGN_ROOT
  AUDIO_ROOT holds <src>.<ext> files (any subfolder); ALIGN_ROOT holds masters/ and own/.
Exit 1 on any difference. Never silenced: there is no tolerance option.
"""
import sys, csv, hashlib, json, os, collections

def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()

man, frozen, rebuilt, audio_root, align_root = sys.argv[1:6]
files = {}
for d, _, fs in os.walk(audio_root):
    for f in fs:
        files.setdefault(os.path.splitext(f)[0], os.path.join(d, f))
bad = 0
for r in csv.DictReader(open(man), delimiter='\t'):
    p = files.get(r['src'])
    if not p or sha(p) != r['audio_sha256']:
        print('INPUT MISMATCH', r['src'], 'missing' if not p else 'sha256'); bad += 1
    grp = 'masters' if r['reader'] != 'hamid' else 'own'
    aj = os.path.join(align_root, grp, r['src'] + '.json')
    if not os.path.exists(aj) or sha(aj) != r['alignment_json_sha256']:
        print('ALIGNMENT MISMATCH', r['src']); bad += 1

key = lambda s: (s['src'], s['kind'], s['name'], s['word'], s.get('ayah'))
def index(p):
    d = collections.defaultdict(list)
    for s in json.load(open(p))['sites']:
        d[key(s)].append(s)
    return d
A, B = index(frozen), index(rebuilt)
if set(A) != set(B):
    print('SITE SET DIFFERS', len(set(A) - set(B)), 'only frozen,', len(set(B) - set(A)), 'only rebuilt'); bad += 1
for k in A:
    for a, b in zip(A[k], B.get(k, [])):
        for f in ('ratio', 'prob', 'ms', 'startMs', 'truth', 'munfasil'):
            if a.get(f) != b.get(f):
                print('MEASURE DRIFT', k, f, a.get(f), '->', b.get(f)); bad += 1
                break
print('FAIL' if bad else 'PASS', bad)
sys.exit(1 if bad else 0)
