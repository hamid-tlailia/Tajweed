"""Print, for one recording, the witness's frame-by-frame non-blank spikes of every
head inside a time window, next to the engine's letters in the same window.
Usage: python -I peek.py WITNESS_JSON ENGINE_JSON NAME T0_MS T1_MS"""
import json, sys
import numpy as np
W = json.load(open(sys.argv[1])); E = {r["name"]: r for r in json.load(open(sys.argv[2]))}[sys.argv[3]]
t0, t1 = float(sys.argv[4]), float(sys.argv[5])
fs = W["frame_s"] * 1000
print("engine letters:", " ".join(f"{c}@{a}-{b}" for p, c, a, b, pr in E["charSpans"] if b > t0 and a < t1))
heads = W["heads"]
for i in range(int(t0 // fs), int(t1 // fs) + 1):
    row = []
    for lv, h in heads.items():
        p = np.array(h["probs"][i]); k = int(p.argmax())
        if k != 0 or p[0] < 0.9:
            nb = {h["vocab"][str(j)] if str(j) in h["vocab"] else h["vocab"][j]: round(float(p[j]), 2) for j in range(1, len(p)) if p[j] > 0.05}
            row.append(f"{lv[:6]}:{nb}")
    if row: print(f"{i*fs:7.0f}ms", " | ".join(row))
