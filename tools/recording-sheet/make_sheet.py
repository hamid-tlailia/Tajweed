"""Build the evening recording sheet and the planned answer key from public/quran.json.
Usage: python -I make_sheet.py QURAN_JSON OUT_MD OUT_KEY_JSON
Measurement material only: nothing here is read by the app."""
import json, sys

QURAN, OUT_MD, OUT_KEY = sys.argv[1:4]
Q = json.load(open(QURAN))
TXT = {(s['id'], a['n']): a['text'].strip() for s in Q['surahs'] for a in s['ayahs']}
NAMES = {1: 'الفاتحة', 67: 'الملك', 74: 'المدثر', 79: 'النازعات', 80: 'عبس', 89: 'الفجر', 99: 'الزلزلة',
         100: 'العاديات', 104: 'الهمزة', 106: 'قريش', 108: 'الكوثر', 112: 'الإخلاص', 113: 'الفلق', 114: 'الناس'}
SLUG = {1: 'fatiha', 67: 'mulk', 74: 'muddathir', 79: 'naziat', 80: 'abasa', 89: 'fajr', 99: 'zalzala',
        100: 'adiyat', 104: 'humaza', 106: 'quraysh', 108: 'kawthar', 112: 'ikhlas', 113: 'falaq', 114: 'nas'}

def words(s, y):
    out = []
    for t in TXT[(s, y)].split(' '):
        if t.startswith('ٰ') and out: out[-1] += ' ' + t
        elif t: out.append(t)
    if y == 1 and s not in (1, 9): out = out[4:]   # quran.json carries the basmala inside ayah 1
    return out

def passage(s, ayahs):
    return ' ۝ '.join(' '.join(words(s, y)) for y in ayahs)

# Deliberate errors: (id, surah, ayahs, word index in first listed ayah unless given, slug, rule, error word, scope)
ERR = [
    ('e01', 114, [4], (4, 1), 'shar', 'raa_light_read_heavy', 'فخِّم', 'today'),
    ('e02', 100, [11], (11, 4), 'khabir', 'raa_waqf_after_yaa_read_heavy', 'فخِّم', 'intended_abstention'),
    ('e03', 89, [1], (1, 0), 'fajr', 'raa_waqf_heavy_read_light', 'رقِّق', 'intended_abstention'),
    ('e04', 108, [1], (1, 2), 'kawthar', 'raa_heavy_read_light', 'رقِّق', 'today'),
    ('e05', 104, [5], (5, 1), 'adraka', 'qalqala_sughra_dropped', 'لا-تُقلقِل', 'today'),
    ('e06', 106, [4], (4, 1), 'atamahum', 'qalqala_sughra_dropped', 'لا-تُقلقِل', 'today'),
    ('e07', 108, [3], (3, 3), 'abtar', 'qalqala_sughra_dropped', 'لا-تُقلقِل', 'today'),
    ('e08', 1, [7], (7, 6), 'alayhim', 'izhar_shafawi_broken', 'أخفِ', 'today'),
    ('e09', 99, [6, 7], (6, 5), 'amalahum', 'izhar_shafawi_broken', 'أخفِ', 'today'),
    ('e10', 106, [2], (2, 0), 'ilafihim', 'izhar_shafawi_broken', 'غُنَّ', 'today'),
    ('e11', 1, [2], (2, 3), 'alamin', 'ghunna_added_at_waqf', 'غُنَّ', 'intended_abstention'),
    ('e12', 112, [2], (2, 1), 'samad', 'istila_read_light', 'رقِّق', 'out_of_scope_today'),
    ('e13', 113, [2], (2, 3), 'khalaq', 'istila_read_light', 'رقِّق', 'out_of_scope_today'),
    ('e14', 80, [33], (33, 2), 'sakhkha', 'madd_lazim_shortened', 'اقصُر', 'today'),
    ('e15', 79, [34], (34, 2), 'tamma', 'madd_lazim_shortened', 'اقصُر', 'today'),
    ('e16', 99, [4], (4, 0), 'yawmaidhin', 'tanween_ikhfa_read_izhar', 'أظهِر', 'today'),
    ('e17', 80, [16], (16, 0), 'kiram', 'tanween_iqlab_read_izhar', 'أظهِر', 'today'),
    ('e18', 108, [2], (2, 1), 'lirabbika', 'lahn_extra_letter_meem', 'زِد-ميمًا', 'today'),
]
ABSTAIN = 'امتناعٌ مقصود، لا يُحسب فوتًا'
WHY = {
    'e11': 'engine abstains on ghunna and izhar at a stop by design (src/lib/tajweed-acoustics.ts, atPause -> unknown)',
    'e02': 'raa made sakin by the stop: family shown by measurement not separable by our measure (0.66-1.18 vs 0.68-1.18)',
    'e03': 'raa made sakin by the stop: family shown by measurement not separable by our measure (0.66-1.18 vs 0.68-1.18)',
}
SCOPE_NOTE = {'out_of_scope_today': 'خارج ما يُقاس اليوم، لا يُحسب فوتًا', 'intended_abstention': ABSTAIN}
# Boundary takes: (variant, action, rate, realization, order). Tartil pair for every site; hadr pair for b1 and b5
# (their contrast is a vowel length, not a different letter); a rawm stop for b5.
TARTIL = [('wasl', 'صِل', 'tartil', None, 0), ('waqf', 'قِف', 'tartil', 'sukun', 1)]
HADR = [('wasl-hadr', 'صِل-حدرًا', 'hadr', None, 10), ('waqf-hadr', 'قِف-حدرًا', 'hadr', 'sukun', 11)]
RAWM = [('waqf-rawm', 'قِف-بالرَّوم', 'tartil', 'rawm', 2)]
VARIANTS = {'b1': TARTIL + HADR, 'b5': TARTIL + RAWM + HADR}
# Boundary sites taken from the 320 flipped decisions (cue-table/a-boundary-decisions-320.json)
BND = [
    ('b1', 67, 19, 10, 'rahman', 'madd_arid_lil_sukun', ['endVowel']),
    ('b2', 67, 19, 5, 'saffat', 'nun_idgham_ghunna_across', ['nunIdghamGhunna']),
    ('b3', 74, 6, 1, 'tamnun', 'nun_ikhfa_across', ['nunIkhfa']),
    ('b4', 99, 8, 3, 'dharra', 'taa_marbuta', ['nunIkhfa']),
    ('b5', 67, 1, 3, 'mulk', 'final_vowel_dropped', ['endVowel']),
    ('b6', 67, 2, 7, 'amala', 'tanween_fath', ['endTanween']),
]

rows, key = [], []
for eid, s, ay, (wy, wi), slug, rule, act, scope in ERR:
    w = words(s, wy)[wi]
    p = passage(s, ay)
    base = f"{SLUG[s]}-{ay[0]}-{slug}"
    for var, a in (('correct', 'صحيح'), ('error', act)):
        rows.append((s, ay[0], eid, int(var != 'correct'), f"{eid}-{base}-{var}.wav", p, w, a))
        k = {'file': f"{eid}-{base}-{var}.wav", 'surah': s, 'ayahs': ay, 'word': w, 'wordRef': f"{s}:{wy}:{wi}",
             'expect': 'correct' if var == 'correct' else 'error', 'rule': rule, 'rate': 'tartil',
             'scope': scope, 'countsAsMiss': scope == 'today' and var == 'error'}
        if scope in SCOPE_NOTE: k['scopeNote'] = SCOPE_NOTE[scope]
        if eid in WHY: k['abstentionReason'] = WHY[eid]
        key.append(k)
for bid, s, y, wi, slug, fam, rules in BND:
    w = words(s, y)[wi]
    p = passage(s, [y])
    base = f"{SLUG[s]}-{y}-{slug}"
    for var, a, rate, real, order in VARIANTS.get(bid, TARTIL):
        rows.append((s, y, bid, order, f"{bid}-{base}-{var}.wav", p, w, a))
        key.append({'file': f"{bid}-{base}-{var}.wav", 'surah': s, 'ayahs': [y], 'word': w,
                    'boundary': f"{s}:{y}:{wi}", 'family': fam, 'rulesIn320': rules,
                    'expect': 'correct', 'boundaryTruth': var.split('-')[0], 'rate': rate, 'stopRealization': real,
                    'scope': 'today', 'countsAsMiss': False})

rows.sort(key=lambda r: r[:4])   # surah, ayah, item, then correct/wasl, error/waqf, rawm, hadr wasl, hadr waqf
# Number files in sheet order so the recorder's file list sorts like the sheet
num = {r[4]: f"{i:02d}-{r[4]}" for i, r in enumerate(rows, 1)}
rows = [r[:4] + (num[r[4]],) + r[5:] for r in rows]
for k in key: k['file'] = num[k['file']]
key.sort(key=lambda k: k['file'])
md = ['# ورقة تسجيل الأمسية', '',
      'مرتّبة بالسورة. لكلّ تسجيلٍ ملفّه، والمقطع بالرسم العثمانيّ من public/quran.json، والكلمة المقصودة، وما تفعله فيها.',
      '«صحيح»: اقرأ المقطع صحيحًا. «صِل»: اقرأه موصولًا. «قِف»: قف على الكلمة بعينها ثمّ استأنف ما بعدها.',
      '«حدرًا»: اقرأ المقطع كلّه بمرتبة الحدر، والباقي كلّه ترتيل. «قِف-بالرَّوم»: قف على الكلمة بالرَّوم ثمّ استأنف.',
      'البندان e12 وe13 (ترقيق الصاد والخاء) خارج ما يُقاس اليوم، ولا يُحسبان فوتًا.',
      'البنود e11 وe03 وe02 امتناعٌ مقصود، لا يُحسب فوتًا: المحرّك يمتنع عن الغنّة والإظهار عند السكتة، والراء الساكنة للوقف لا تُكشف بمقياسنا.',
      'في e08 الكلمة «عليهم» الثانية (قبل «ولا»). في e09 صِل الآيتين في التسجيلين. في e02 وe03 وe11 قف على الكلمة في التسجيلين.', '',
      'ضوابط الجلسة: جلسةٌ واحدة، وجهازٌ واحد، وغرفةٌ واحدة. وكلّ خطأٍ غير مقصود يُكتب مع اسم الملفّ فيدخل المفتاح.', '',
      f'عدد التسجيلات: {len(rows)}.', '']
cur = None
for s, y, _, _, f, p, w, a in rows:
    if s != cur:
        md += ['', f'## {NAMES[s]}', '', '| الملف | المقطع | الكلمة | افعل |', '|---|---|---|---|']
        cur = s
    md.append(f'| {f} | {p} | {w} | {a} |')
open(OUT_MD, 'w').write('\n'.join(md) + '\n')
json.dump({'note': 'Planned key for the evening recordings. Errors: one deliberate error per error take, its correct take as control. Boundary takes: both tajweed-correct, only the boundary differs. scope out_of_scope_today = not judged by the engine today, never counted as a miss. scope intended_abstention = the engine abstains there by design or the family is shown not separable by our measure, never counted as a miss. rate = tartil or hadr; stopRealization = sukun or rawm on waqf takes. Recording controls: one session, one device, one room. Add any unintended error to the key with the file name.',
           'recordings': key}, open(OUT_KEY, 'w'), ensure_ascii=False, indent=1)
print(len(rows), 'recordings')
