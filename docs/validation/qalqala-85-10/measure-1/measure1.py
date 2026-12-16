"""Spectral measure 1 for qalqala kubra (85:10 criterion, attempt 1). Definition: MEASURE.md here.
Reads the frozen fixture and 16 kHz float32 audio; writes result.json and prints the verdict
against CRITERION.md v3. Usage: python3 -I measure1.py <audio-root> <fixture> <out-dir>"""
import json, sys, os, math
import numpy as np
SR = 16000
OWN = ('falaq', 'kawthar', 'fatiha', 'zalzala', 'fil', 'humaza', 'quraysh')
WIN = 160            # 10 ms Hann
HOP = 40             # 2.5 ms
F_LO, F_HI = 300.0, 3400.0
MIN_RANGE_DB = 6.0

def band_db(x):
    n = 1 + max(0, (len(x) - WIN) // HOP)
    if len(x) < WIN: return np.zeros(0)
    idx = np.arange(WIN)[None, :] + HOP * np.arange(n)[:, None]
    fr = x[idx] * np.hanning(WIN)[None, :]
    sp = np.abs(np.fft.rfft(fr, axis=1)) ** 2
    f = np.fft.rfftfreq(WIN, 1 / SR)
    m = (f >= F_LO) & (f <= F_HI)
    return 10 * np.log10(sp[:, m].sum(axis=1) + 1e-12)

def tframe(ms):  # frame whose centre is nearest to ms
    return int(round((ms * SR / 1000 - WIN / 2) / HOP))

def measure(E, s):
    F = float(np.percentile(E, 5))
    a, b = tframe(s - 300), tframe(s - 60)
    c, d = tframe(s - 200), tframe(s + 60)
    if a < 0 or d >= len(E) or b <= a or d <= c: return None
    V = float(E[a:b + 1].max()); C = float(E[c:d + 1].min())
    if V - F < MIN_RANGE_DB: return None
    return dict(q=(V - C) / (V - F), V=V, C=C, F=F)

# five conditions, as in the dropped-ghunna probe (tajweed-ghunna-iqlab/scripts/run2.cjs)
def rms(x): return float(np.sqrt(np.mean(x.astype(np.float64) ** 2)))
def noise(x, snr, seed):
    g = np.random.default_rng(seed).standard_normal(len(x))
    return (x + g * rms(x) / 10 ** (snr / 20)).astype(np.float32)
def biquad(x, typ, f0, q=0.707):
    w = 2 * math.pi * f0 / SR; c = math.cos(w); s = math.sin(w) / (2 * q)
    if typ == 'lp': b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0
    else: b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0
    a0 = 1 + s; a1 = -2 * c; a2 = 1 - s
    b0, b1, b2, a1, a2 = b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0
    y = [0.0] * len(x); x1 = x2 = y1 = y2 = 0.0
    for i, v in enumerate(x.tolist()):
        o = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
        x2 = x1; x1 = v; y2 = y1; y1 = o; y[i] = o
    return np.array(y, dtype=np.float32)
def phone(x): return biquad(biquad(biquad(biquad(x, 'hp', 300), 'hp', 300), 'lp', 3400), 'lp', 3400)
KINDS = ['clean', 'noise10', 'noise5', 'phone', 'phone10']
def degrade(x, k, seed):
    if k == 'clean': return x
    if k == 'noise10': return noise(x, 10, seed)
    if k == 'noise5': return noise(x, 5, seed)
    if k == 'phone': return phone(x)
    return noise(phone(x), 10, seed)

def main():
    root, fxp, out = sys.argv[1:4]
    fx = json.load(open(fxp))['sites']
    sites = []
    for s in fx:
        if s['kind'] != 'qalqala' or not s.get('kubra'): continue
        own = s['src'].split('-')[0] in OWN
        if s['truth'] in ('correct', 'reviewed-same'): grp = 'own' if own else 'expert'
        elif s['truth'] == 'dropped': grp = 'dropped'
        else: continue
        sites.append(dict(src=s['src'], word=s['word'], startMs=s['startMs'], grp=grp))
    res = {k: [] for k in KINDS}
    for si, src in enumerate(sorted({x['src'] for x in sites})):
        d = os.path.join(root, 'own' if src.split('-')[0] in OWN else 'masters')
        x = np.fromfile(os.path.join(d, src + '.f32'), dtype=np.float32)
        seed = 12345 + si
        for k in KINDS:
            E = band_db(degrade(x, k, seed))
            for s in sites:
                if s['src'] != src: continue
                m = measure(E, s['startMs'])
                res[k].append(dict(s, **(m or {'q': None})))
    ex = np.array([r['q'] for r in res['clean'] if r['grp'] == 'expert' and r['q'] is not None])
    nex = sum(1 for r in res['clean'] if r['grp'] == 'expert')
    A = float(ex.min()); W = float(np.percentile(ex, 95) - np.percentile(ex, 5)); T = A - W / 8
    rep = dict(n_expert=nex, n_expert_computed=len(ex), A=A, W=W, T=T,
               p05=float(np.percentile(ex, 5)), p50=float(np.median(ex)), p95=float(np.percentile(ex, 95)))
    drops = [r for r in res['clean'] if r['grp'] == 'dropped']
    dmax = max((r['q'] for r in drops if r['q'] is not None), default=None)
    rep['dropped_clean'] = [(r['src'], r['word'], r['q']) for r in drops]
    rep['gap'] = None if dmax is None else A - dmax
    rep['gap_needed'] = W / 4
    c = {}
    for k in KINDS:
        cor = [r for r in res[k] if r['grp'] in ('expert', 'own')]
        acc = [(r['src'], r['word'], round(r['q'], 3)) for r in cor if r['q'] is not None and r['q'] < T]
        abst = sum(1 for r in cor if r['q'] is None)
        dr = [r for r in res[k] if r['grp'] == 'dropped']
        caught = sum(1 for r in dr if r['q'] is not None and r['q'] < T)
        c[k] = dict(correct=len(cor), accused=acc, abstained=abst, dropped=len(dr), caught=caught)
    rep['conditions'] = c
    t = [r for r in res['clean'] if r['src'] == 'husary-85-10']
    rep['site_85_10'] = t[0] if t else None
    ok1 = all(not c[k]['accused'] for k in ['clean']) ; ok2 = c['clean']['caught'] == 2
    ok3 = rep['gap'] is not None and rep['gap'] >= W / 4
    ok4 = all(not c[k]['accused'] and c[k]['caught'] == 2 for k in KINDS)
    rep['conditions_pass'] = {'1_no_false': ok1, '2_both_caught': ok2, '3_margin': ok3, '4_degraded': ok4, '5_outside': 'not tested until wired'}
    rep['pass'] = ok1 and ok2 and ok3 and ok4
    os.makedirs(out, exist_ok=True)
    json.dump(dict(report=rep, sites=res), open(os.path.join(out, 'result.json'), 'w'), ensure_ascii=False, indent=1)
    print(json.dumps(rep, ensure_ascii=False, indent=1))
main()
