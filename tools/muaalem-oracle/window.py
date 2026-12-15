"""Summarise the witness's raw heads (no reference text) over one time window.
Usage: python -I window.py WITNESS_JSON T0_MS T1_MS
Prints, per head, the non-blank labels whose per-frame probability exceeds 0.5,
with the frame count and peak probability, plus the greedy phoneme string."""
import json, sys
w = json.load(open(sys.argv[1])); t0, t1 = float(sys.argv[2]), float(sys.argv[3])
fs = w['frame_s'] * 1000
lo, hi = int(t0 // fs), int(t1 // fs) + 1
for lvl, h in w['heads'].items():
    voc = h['vocab']; inv = {int(k): v for k, v in voc.items()}
    P = h['probs'][lo:hi]
    agg = {}
    seq = []
    for i, row in enumerate(P):
        j = max(range(len(row)), key=row.__getitem__)
        if j != 0:
            if not seq or seq[-1][0] != inv[j] or seq[-1][2] != i - 1:
                seq.append([inv[j], (lo + i) * fs, i])
            else:
                seq[-1][2] = i
        for k, p in enumerate(row):
            if k and p > 0.5:
                a = agg.setdefault(inv[k], [0, 0.0]); a[0] += 1; a[1] = max(a[1], p)
    if lvl == 'phonemes':
        print('phonemes greedy:', ''.join(s[0] for s in seq))
    print(f'{lvl:20s}', {k: (v[0], round(v[1], 2)) for k, v in agg.items()},
          ' runs:', [(s[0], int(s[1])) for s in seq][:30] if lvl != 'phonemes' else '')
