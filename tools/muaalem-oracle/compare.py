"""Compare the engine's judgements with the independent witness (muaalem), site by site.
Usage: python -I compare.py ENGINE_JSON WITNESS_DIR OUT_JSON [ANSWER_KEY_JSON]
Reads the witness's raw heads only (never decoded against the reference text).
Changes nothing in the engine: it only sorts sites into the four boxes."""
import json, os, sys

ENG, WDIR, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
MARGIN_MS = 80   # how far outside the engine's letter span a witness spike may fall
TOL = 1          # frames between an attribute spike and the letter's phoneme spike

def argmax(row):
    return max(range(len(row)), key=row.__getitem__)

class Witness:
    def __init__(self, path):
        w = json.load(open(path))
        self.fs = w['frame_s'] * 1000
        self.h = {}
        for lvl, h in w['heads'].items():
            inv = {int(k): v for k, v in h['vocab'].items()}
            self.h[lvl] = [(inv[argmax(r)], r[argmax(r)]) for r in h['probs']]
    def window(self, t0, t1):
        a = max(0, int((t0 - MARGIN_MS) // self.fs)); z = min(len(self.h['phonemes']) - 1, int((t1 + MARGIN_MS) // self.fs))
        return a, z
    def phon(self, t0, t1):
        a, z = self.window(t0, t1)
        return ''.join(s for s, _ in self.h['phonemes'][a:z + 1] if s != '[PAD]')
    def seq(self, t0, t1):
        """CTC collapse: repeats merged, blanks dropped (a blank between two equal symbols keeps both)."""
        a, z = self.window(t0, t1)
        out, prev = [], '[PAD]'
        for i in range(a, z + 1):
            s_ = self.h['phonemes'][i][0]
            if s_ != '[PAD]' and s_ != prev: out.append(s_)
            prev = s_
        return out
    def read(self, level, letters, t0, t1):
        """Labels of `level` on frames where the witness itself wrote one of `letters`."""
        a, z = self.window(t0, t1)
        ph = self.h['phonemes']; at = self.h[level]
        hits = [i for i in range(a, z + 1) if ph[i][0] in letters]
        labs = []
        for i in hits:
            for j in range(i - TOL, i + TOL + 1):
                if 0 <= j < len(at) and at[j][0] != '[PAD]':
                    labs.append((at[j][0], round(at[j][1], 3), round(j * self.fs))); break
        return hits, labs

def majority(labs):
    if not labs: return None
    c = {}
    for l, p, _ in labs: c[l] = c.get(l, 0) + p
    return max(c, key=c.get)

E = json.load(open(ENG))
rows = []
missing = []
for r in E:
    wp = os.path.join(WDIR, r['name'] + '.json')
    if not os.path.exists(wp): missing.append(r['name']); continue
    W = Witness(wp)
    S, spans = r['script'], {c[0]: c for c in r['charSpans']}
    words = r['words']; nb = r['optional'] or 0
    def where(wi):  # engine word index (target, after basmala) -> (ayah, word)
        return words[wi] if 0 <= wi < len(words) else None
    def tspan(a, b):
        cs = [spans[p] for p in range(a, b + 1) if p in spans]
        return (cs[0][2], cs[-1][3]) if cs else (None, None)
    flags = r['flags']
    def base(rec, rule, wi, a, b, letter, expect, eng, extra=None):
        t0, t1 = tspan(a, b)
        rec.update(dict(rec=r['name'], rule=rule, wordIndex=wi, ayahWord=where(wi), word=S[r['wordSpans'][wi + nb][0]:r['wordSpans'][wi + nb][1]] if wi + nb < len(r['wordSpans']) else '',
                        letter=letter, t0=t0, t1=t1, engine=eng, extra=extra or {}))
        return rec
    def longest(sq, cls):
        best = cur = 0
        for c in sq:
            cur = cur + 1 if c in cls else 0; best = max(best, cur)
        return best
    # 1) ghunna / izhar / qalqala sites from the rule measures
    for s in r.get('sites') or []:
        if s['kind'] == 'madd': continue
        wi = s['wordIndex']
        if s['kind'] == 'qalqala':
            a, b = s['from'] - 1, s['to']
            letter = S[s['from'] - 1]; level, letters = 'qalqla', {letter, 'ڇ'}
            fl = [f for f in flags if f.get('kind') == 'qalqala' and f['word'] - nb == wi]
            eng = 'accused' if (fl or s['state'] == 'error') else ('allowed' if s['state'] == 'correct' else 'abstained')
            good, bad = {'[مقلقل]'}, {'[لا قلقلة]'}
            rule = 'qalqala'
        else:
            # The witness's ghonna head marks every ن and م as nasal (a fixed attribute of the
            # letter), so it cannot tell ghunna from izhar. Its phoneme head can: it writes ں for
            # an ikhfa noon, ۾ for an iqlab or ikhfa-shafawi meem, and a held ghunna as a run of
            # three or more symbols (its own reference spelling: ںںں, ۾۾۾, ييي, and four for a
            # doubled ن or م). Rule fixed before reading the results:
            #   ghunna sites: ok if that run is 3 or more, error if the class is heard shorter
            #   izhar: error if ں or ۾ is written, ok if only plain ن or م is
            a, b = s['from'], s['to']
            letter = s['ch']
            eng = {'error': 'accused', 'correct': 'allowed'}.get(s['state'], 'abstained')
            t0, t1 = tspan(a, b)
            rule = 'izhar (no ghunna)' if s['kind'] == 'izhar' else s['name']
            rec = base({}, rule, wi, a, b, letter, None, eng, {'engineVerdict': s['verdict'], 'ms': s.get('ms'), 'ratio': s.get('ratio')})
            if t0 is None: rec['witness'] = 'no_time'; rows.append(rec); continue
            sq = W.seq(t0, t1); rec['witnessPhonemes'] = ''.join(sq)
            if s['kind'] == 'izhar':
                if any(c in ('ں', '۾') for c in sq): wv = 'error'
                elif letter in sq: wv = 'ok'
                else: wv = 'unheard'
            else:
                cls = {'ikhfa': {'ں'}, 'ikhfa-shafawi': {'۾', 'م'}, 'shadda-ghunna': {letter}, 'idgham-ghunna': {letter}}[s['name']]
                # a plain ن written where ں or ۾ belongs is the witness hearing the noon shown (izhar)
                if s['name'] in ('ikhfa', 'ikhfa-shafawi'): near = cls | {'ں', 'ن'}
                else: near = cls
                n = longest(sq, cls)
                rec['witnessRun'] = n
                if n >= 3: wv = 'ok'
                elif n >= 1 or any(c in near for c in sq): wv = 'error'
                else: wv = 'unheard'
            rec['witness'] = wv
            rows.append(rec); continue
        t0, t1 = tspan(a, b)
        rec = base({}, rule, wi, a, b, letter, None, eng, {'engineVerdict': s['verdict'], 'ms': s.get('ms'), 'ratio': s.get('ratio')})
        if t0 is None: rec['witness'] = 'no_time'; rows.append(rec); continue
        hits, labs = W.read(level, letters, t0, t1)
        m = majority(labs)
        rec['witness'] = 'unheard' if not hits else ('no_label' if m is None else ('ok' if m in good else 'error' if m in bad else 'other'))
        rec['witnessLabels'] = labs; rec['witnessPhonemes'] = W.phon(t0, t1)
        rows.append(rec)
    # 2) tafkheem of ر and Allah's lam: the rules layer's own pairs, plus the F2 raa measure
    info = r.get('rulesInfo') or {}
    groups = info.get('groups') or []
    # the layer works on the script after an unsaid basmala is cut; find that cut
    cut = 0
    if groups and nb:
        c2 = r['wordSpans'][nb][0]
        ok0 = all(S[g[0]] == g[1] for g in groups); okc = all(g[0] + c2 < len(S) and S[g[0] + c2] == g[1] for g in groups)
        cut = 0 if ok0 and not okc else c2 if okc and not ok0 else 0
    judged = {}
    for p in info.get('pairs') or []:
        pos = p['p'] + cut
        fl = [f for f in flags if f.get('kind') == 'tafkheem' and f['pos'] == pos]
        if fl: eng = 'accused'
        elif (p['heard'] == 'r') == (p['want'] == 'r'): eng = 'allowed'
        else: eng = 'abstained'
        judged[pos] = dict(want=p['want'], eng=eng, conf=p['conf'], src='rules-layer', w=p['w'] - nb)
    for e in r.get('emphasis') or []:
        pos = e['pos']; eng = {'ok': 'allowed', 'long': 'accused'}.get(e['verdict'], 'abstained')
        j = judged.get(pos)
        want = 'F' if e['expect'] == 'tafkheem' else 'r' if e['expect'] == 'tarqeeq' else 'both'
        if j is None: judged[pos] = dict(want=want, eng=eng, conf=None, src='f2-raa', w=e['wordIndex'])
        else:
            j['src'] += '+f2-raa'
            if eng == 'accused' or j['eng'] == 'accused': j['eng'] = 'accused'
            elif eng == 'allowed' or j['eng'] == 'allowed': j['eng'] = 'allowed'
    for pos, j in sorted(judged.items()):
        L = S[pos]; b_ = pos
        while b_ + 1 < len(S) and S[b_ + 1] == L: b_ += 1
        if b_ + 1 < len(S) and S[b_ + 1] in 'َُِ': b_ += 1
        t0, t1 = tspan(pos, b_)
        rule = 'tafkheem ' + ('lam al-jalala' if L == 'ل' else 'raa') + ' (' + {'F': 'heavy', 'r': 'light', 'both': 'both'}[j['want']] + ')'
        rec = base({}, rule, j['w'], pos, pos, L, j['want'], j['eng'], {'source': j['src'], 'conf': j['conf']})
        if t0 is None: rec['witness'] = 'no_time'; rows.append(rec); continue
        hits, labs = W.read('tafkheem_or_taqeeq', {L}, t0, t1)
        m = majority(labs)
        heavy = {'[مفخم]', '[أدنى المفخم]'}
        if not hits: wv = 'unheard'
        elif m is None: wv = 'no_label'
        elif j['want'] == 'both': wv = 'ok'
        else: wv = 'ok' if ((m in heavy) == (j['want'] == 'F')) else 'error'
        rec['witness'] = wv; rec['witnessLabels'] = labs; rec['witnessPhonemes'] = W.phon(t0, t1)
        rows.append(rec)

def box(x):
    e, w = x['engine'], x['witness']
    if w not in ('ok', 'error'): return 'unmeasured'
    if e == 'allowed' and w == 'ok': return 1
    if e == 'accused' and w == 'error': return 2
    if e == 'accused' and w == 'ok': return 3
    if e in ('allowed', 'abstained') and w == 'error': return 4
    if e == 'abstained' and w == 'ok': return 'engine_abstained_witness_ok'
    return '?'
KEY = json.load(open(sys.argv[4]))['recordings'] if len(sys.argv) > 4 else {}
FAM = {'ghunna_extra': 'izhar', 'ghunna_shadda': 'shadda-ghunna', 'ikhfa': 'ikhfa', 'qalqala': 'qalqala', 'qalqala_sughra': 'qalqala',
       'raa_heavy': 'tafkheem raa', 'raa_light': 'tafkheem raa', 'lam_light': 'tafkheem lam', 'ikhfa_shafawi': 'ikhfa-shafawi',
       'iqlab': 'ikhfa-shafawi', 'idgham': 'idgham-ghunna'}
def truth(x):
    k = KEY.get(x['rec'])
    if k is None: return 'no_key'
    for e in k['errors']:
        f = FAM.get(e['rule'])
        if f and x['rule'].startswith(f) and x['wordIndex'] in e['words']: return 'error'
    # a real extra error the key names by word only: its rule is not known, so no truth here
    if x['wordIndex'] in (k.get('realExtra') or []): return 'real_extra_word'
    if x['wordIndex'] in (k.get('valid') or []): return 'valid_variant'
    return 'correct'
for x in rows:
    x['box'] = box(x); x['key'] = truth(x)
json.dump({'rows': rows, 'missingWitness': missing}, open(OUT, 'w'), ensure_ascii=False, indent=0)
import collections
c = collections.Counter((x['rule'].split(' (')[0] if x['rule'].startswith('tafkheem') else x['rule'], str(x['box'])) for x in rows)
for k in sorted(c): print(k, c[k])
print('missing witness:', missing)
