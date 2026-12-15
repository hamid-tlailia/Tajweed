"""Markdown tables from compare.py's output. Usage: python -I tables.py CMP_JSON LISTEN_MD
Prints the per-rule table; writes the listening list (boxes 3 and 4) to LISTEN_MD."""
import json, sys, collections
R = json.load(open(sys.argv[1]))['rows']
SURAH = {'falaq': 'الفلق', 'fatiha': 'الفاتحة', 'fil': 'الفيل', 'humaza': 'الهمزة', 'kawthar': 'الكوثر', 'quraysh': 'قريش', 'zalzala': 'الزلزلة', 'wasl': 'الفاتحة'}
RULE = {'ikhfa': 'إخفاء', 'ikhfa-shafawi': 'إخفاء شفوي وإقلاب', 'idgham-ghunna': 'إدغام بغنّة', 'shadda-ghunna': 'غنّة المشدّد', 'izhar': 'إظهار (لا غنّة)',
        'qalqala': 'قلقلة', 'raa': 'تفخيم الراء وترقيقها', 'lam': 'لام الجلالة'}
def fam(x):
    r = x['rule']
    if r.startswith('tafkheem'): return 'lam' if 'lam' in r else 'raa'
    return r.split(' ')[0]
ENG = {'accused': 'اتّهم', 'allowed': 'قبِل', 'abstained': 'امتنع'}
WIT = {'ok': 'صحيح', 'error': 'خطأ', 'unheard': 'لم يكتب الحرف', 'no_label': 'لا وسم', 'no_time': 'لا زمن'}
KEY = {'correct': 'صحيح', 'error': 'خطأ متعمَّد', 'real_extra_word': 'في الكلمة خطأٌ حقيقيّ آخر', 'no_key': 'لا مفتاح', 'valid_variant': 'وجهٌ جائز'}
T = collections.defaultdict(collections.Counter)
for x in R:
    f = fam(x); c = T[f]; b = str(x['box']); c['n'] += 1; c[b] += 1
    if x['key'] in ('correct', 'error'):
        kt = 'err' if x['key'] == 'error' else 'ok'
        e = {'accused': 'err', 'allowed': 'ok'}.get(x['engine']); w = {'ok': 'ok', 'error': 'err'}.get(x['witness'])
        c['k_' + kt] += 1
        if kt == 'err': c['e_catch'] += e == 'err'; c['w_catch'] += w == 'err'
        else: c['e_false'] += e == 'err'; c['w_false'] += w == 'err'
print('| الحكم | المواضع | حكم فيها الاثنان | اتّفقا | نسبة الاتّفاق | مربّع 3 | مربّع 4 | امتنع المحرّك وقبِل الشاهد | لم يُقَس | أخطاء المفتاح: كشف المحرّك / الشاهد | اتّهامٌ كاذب على صحيح: المحرّك / الشاهد |')
print('|---|---|---|---|---|---|---|---|---|---|---|')
tot = collections.Counter()
for f in ['ikhfa', 'ikhfa-shafawi', 'idgham-ghunna', 'shadda-ghunna', 'izhar', 'qalqala', 'raa', 'lam']:
    c = T[f]; both = c['1'] + c['2'] + c['3'] + c['4']; ag = c['1'] + c['2']
    for k, v in c.items(): tot[k] += v
    print(f"| {RULE[f]} | {c['n']} | {both} | {ag} | {100*ag/both:.0f}% | {c['3']} | {c['4']} | {c['engine_abstained_witness_ok']} | {c['unmeasured']} | {c['e_catch']}/{c['k_err']} · {c['w_catch']}/{c['k_err']} | {c['e_false']}/{c['k_ok']} · {c['w_false']}/{c['k_ok']} |")
c = tot; both = c['1'] + c['2'] + c['3'] + c['4']; ag = c['1'] + c['2']
print(f"| **المجموع** | {c['n']} | {both} | {ag} | {100*ag/both:.0f}% | {c['3']} | {c['4']} | {c['engine_abstained_witness_ok']} | {c['unmeasured']} | {c['e_catch']}/{c['k_err']} · {c['w_catch']}/{c['k_err']} | {c['e_false']}/{c['k_ok']} · {c['w_false']}/{c['k_ok']} |")
L = ['# مواضع الاستماع: المربّعان 3 و4', '',
     'كلُّ سطرٍ موضعٌ اختلف فيه المحرّك (main 79ed7fc، دون اتصال) والشاهد (muaalem v3_2، رؤوسه الخام بلا نصٍّ مرجعيّ).',
     'الخلافُ علامةُ استماعٍ لا حكمٌ بخطأ أحدهما. الزمنُ من أوّل الملفّ. «المفتاح» هو مفتاح الأخطاء المتعمَّدة في scripts/fixtures/hybrid-regression.json.', '',
     '| المربّع | التسجيل | السورة | الآية | الكلمة | الحرف | الحكم | الزمن (ث) | المحرّك | الشاهد | ما كتبه الشاهد | المفتاح |',
     '|---|---|---|---|---|---|---|---|---|---|---|---|']
for x in sorted([x for x in R if x['box'] in (3, 4)], key=lambda x: (x['box'], x['rec'], x['t0'] or 0)):
    a, w = x['ayahWord'] or ['?', '?']
    L.append(f"| {x['box']} | {x['rec']} | {SURAH[x['rec'].split('-')[0]]} | {a} | {w} | {x['letter']} | {RULE[fam(x)]} | {x['t0']/1000:.2f}–{x['t1']/1000:.2f} | {ENG[x['engine']]} ({x['extra'].get('engineVerdict', x['extra'].get('source'))}) | {WIT[x['witness']]} | {x.get('witnessPhonemes','')} {' '.join(l[0] for l in x.get('witnessLabels', []))} | {KEY[x['key']]} |")
open(sys.argv[2], 'w').write('\n'.join(L) + '\n')
