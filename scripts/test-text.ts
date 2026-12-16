// TAHQĪQ — اختبار بوّابة النصّ: لا تُجاز تلاوةٌ بأزمنتها إن لم يكن المقروء هو الآية
//
// الشكوى التي أُصلحت: «يأكل تفاحة» بدل «الرحمن الرحيم» اجتازت، وآيةٌ من سورةٍ
// أخرى اجتازت — لأن المطابقة النصّية كانت استدعاءً فحسب (وتُعاد تسميتُها
// «تغطية» إن تدنّت) فيبقى الحكمُ للأزمنة وحدها.
// التشغيل: npm run test:text

import { readFileSync } from 'node:fs';
import { runAlignment } from '../src/lib/alignment';
import { buildCoach } from '../src/lib/coach';
import { buildCorpus, classifyUtterance, utteranceTokens } from '../src/lib/corpus';
import { collapseLetterNames, normalizeForMatch, scoreTranscriptMatch, textCheckOf, TEXT_GATE_OK } from '../src/lib/match';
import { collapseSpelledLetters } from '../src/lib/rasm';
import { textGateMessage } from '../src/lib/coach';
import { buildTarget, targetTextOf, stripSurahBasmala } from '../src/lib/quran';
import { analyzeWords, normalizeArabic } from '../src/lib/tajweed';
import { timingVerdictAllowed } from '../src/lib/types';
import { decideByLikelihood, VERIFY_FLOOR, VERIFY_MARGIN } from '../src/lib/whisper';
import type { SurahData, WordAlignment } from '../src/lib/types';

let fails = 0;
function check(name: string, cond: boolean, extra = '') {
  console.log(`${cond ? '✔' : '✘'} ${name}${extra ? `  →  ${extra}` : ''}`);
  if (!cond) fails++;
}

const quran = JSON.parse(readFileSync(new URL('../public/quran.json', import.meta.url), 'utf8'));
function surah(id: number): SurahData {
  const s = quran.surahs.find((x: any) => x.id === id);
  return stripSurahBasmala({
    id,
    meta: { id, name: s.name, englishName: '', englishNameTranslation: '', revelationType: '', numberOfAyahs: s.ayahs.length },
    ayahs: s.ayahs.map((a: any) => ({ number: a.n, numberInSurah: a.n, text: a.text })),
  });
}
const ayahText = (s: number, a: number): string => targetTextOf(buildTarget(surah(s), 'ayah', a));

const gate = (pred: string, s: number, a: number) => scoreTranscriptMatch(pred, ayahText(s, a));
const pct = (x: number) => `${Math.round(100 * x)}٪`;
const ayahWords = (s: number, a: number): string[] => buildTarget(surah(s), 'ayah', a).words.map((w) => w.word);

console.log('════════ 1) التوحيد الإملائي: الرسم العثماني يلتقي برسم السماع ════════');
{
  const pairs: [string, string][] = [
    ['ٱلۡعَـٰلَمِينَ', 'العالمين'],
    ['ٱلرَّحۡمَـٰنِ', 'الرحمان'],
    ['ٱلصَّلَوٰةَ', 'الصلاه'],
    ['ءَامَنُوا۟', 'امنوا'],
    ['ٱلۡقُرۡءَانِ', 'القران'],
    ['ٱلۡكِتَـٰبُ', 'الكتاب'],
    ['إِبۡرَٰهِـۧمَ', 'ابراهيم'],
    ['ٱلسَّمَـٰوَٰتِ', 'السماوات'],
    ['ذَٰلِكَ', 'ذالك'],
  ];
  for (const [uth, expect] of pairs) {
    check(`«${normalizeArabic(uth)}» → «${expect}»`, normalizeForMatch(uth) === expect, normalizeForMatch(uth));
  }
  // محرّك الأحكام لا يتأثّر: normalizeArabic كما هو (يُسقط الخنجرية)
  check('normalizeArabic لم يتغيّر (إِلَىٰ → الي)', normalizeArabic('إِلَىٰ') === 'الي', normalizeArabic('إِلَىٰ'));
}

console.log('\n════════ 1ب) البسملة ليست من أول السورة (إلا الفاتحة) ════════');
{
  const t112 = buildTarget(surah(112), 'ayah', 1);
  check('الإخلاص ١ أربع كلمات بلا بسملة', t112.words.length === 4 && normalizeArabic(t112.words[0].word) === 'قل', t112.words.map((w) => w.word).join(' '));
  const t1 = buildTarget(surah(1), 'ayah', 1);
  check('الفاتحة ١ هي البسملة', t1.words.length === 4 && normalizeArabic(t1.words[0].word) === 'بسم', t1.words.map((w) => w.word).join(' '));
  const t9 = buildTarget(surah(9), 'ayah', 1);
  check('براءة ١ بلا بسملة أصلًا', normalizeArabic(t9.words[0].word) !== 'بسم', t9.words[0].word);
  const t2 = buildTarget(surah(2), 'ayah', 1);
  check('البقرة ١ = ﴿الۤمۤ﴾ وحدها', t2.words.length === 1, t2.words.map((w) => w.word).join(' '));
}

console.log('\n════════ 2) كلامٌ آخر وآيةٌ أخرى لا يجتازان البوّابة ════════');
{
  const cases: [string, string, number, number][] = [
    ['«يأكل تفاحة» بدل الرحمن الرحيم', 'ياكل تفاحة', 1, 3],
    ['«يأكل تفاحة» ملتصقة', 'ياكلتفاحه', 1, 3],
    ['الإخلاص بدل الفاتحة ٣', 'قل هو الله أحد', 1, 3],
    ['الكوثر بدل الفاتحة ٣', 'إنا أعطيناك الكوثر', 1, 3],
    ['آية الكرسي بدل الفاتحة ٣ (تحوي كلماتها)', 'الله لا إله إلا هو الحي القيوم لا تأخذه سنة ولا نوم له ما في السماوات وما في الأرض', 1, 3],
    ['الفاتحة ٢ بدل الفاتحة ٥', 'الحمد لله رب العالمين', 1, 5],
    ['الفلق ٢ بدل الفلق ٣', 'من شر ما خلق', 113, 3],
    ['آية أخرى ملتصقة بلا مسافات', 'اللهلاالهالاهوالحيالقيوملاتاخذهسنهولانوم', 113, 2],
  ];
  for (const [label, pred, s, a] of cases) {
    const r = gate(pred, s, a);
    check(`${label}: mismatch`, textCheckOf(r) === 'mismatch', `${pct(r.match)} (استدعاء ${pct(r.recall)} · دقّة ${pct(r.precision)})`);
  }
}

console.log('\n════════ 3) التلاوة الصحيحة (ولو بتحريف السماع اليسير) تجتاز ════════');
{
  const cases: [string, string, number, number][] = [
    ['الفاتحة ٣ مضبوطة', 'الرحمن الرحيم', 1, 3],
    ['الفاتحة ٣ بألف', 'الرحمان الرحيم', 1, 3],
    ['الفاتحة ٢', 'الحمد لله رب العالمين', 1, 2],
    ['الفاتحة ٢ بلا ألف العالمين', 'الحمد لله رب العلمين', 1, 2],
    ['الفاتحة ٢ الحمد ولله ملتصقتان', 'الحمدلله رب العالمين', 1, 2],
    ['الفاتحة ٢ ملتصقة كلها', 'الحمدللهربالعالمين', 1, 2],
    ['الفاتحة ٦', 'اهدنا الصراط المستقيم', 1, 6],
    ['الفلق ٢ بتحريف حرف', 'من شر ما خالق', 113, 2],
    ['الإخلاص ١ (نصّ الآية بلا بسملة)', 'قل هو الله أحد', 112, 1],
    ['الإخلاص ١ وقد ابتدأ القارئ بالبسملة (تُخرج من الحساب)', 'بسم الله الرحمن الرحيم قل هو الله أحد', 112, 1],
    ['آية الكرسي كاملة', 'الله لا إله إلا هو الحي القيوم لا تأخذه سنة ولا نوم له ما في السماوات وما في الأرض من ذا الذي يشفع عنده إلا بإذنه يعلم ما بين أيديهم وما خلفهم ولا يحيطون بشيء من علمه إلا بما شاء وسع كرسيه السماوات والأرض ولا يئوده حفظهما وهو العلي العظيم', 2, 255],
    ['الكوثر ١ بلا بسملة', 'إنا أعطيناك الكوثر', 108, 1],
    ['البقرة ٢', 'ذلك الكتاب لا ريب فيه هدى للمتقين', 2, 2],
  ];
  for (const [label, pred, s, a] of cases) {
    const r = gate(pred, s, a);
    check(`${label}: ok`, textCheckOf(r) === 'ok', `${pct(r.match)} — ${r.predWords.map((w) => (w.prefix ? `[${w.word}]` : w.ok ? w.word : `✗${w.word}`)).join(' ')}`);
  }
  const bsm = gate('بسم الله الرحمن الرحيم قل هو الله أحد', 112, 1);
  check('البسملة قبل الآية تُعلَّم بادئةً لا زيادة', bsm.basmalaPrefix && bsm.predWords.filter((w) => w.prefix).length === 4 && bsm.precision === 1, JSON.stringify(bsm.predWords.slice(0, 5)));
  const onlyBsm = gate('بسم الله الرحمن الرحيم', 112, 1);
  check('البسملة وحدها ليست الآية', textCheckOf(onlyBsm) === 'mismatch', pct(onlyBsm.match));
  const fatiha1 = gate('بسم الله الرحمن الرحيم', 1, 1);
  check('في الفاتحة البسملة هي الآية الأولى', textCheckOf(fatiha1) === 'ok', pct(fatiha1.match));
  // نصف الآية يمرّ من البوّابة (ويحسمه حكمُ الأزمنة: كلماتٌ «لم تُسمع»)
  const half = gate('الله لا إله إلا هو الحي القيوم لا تأخذه سنة ولا نوم له ما في السماوات وما في الأرض', 2, 255);
  check('نصف آية الكرسي: ضعيف (كلماتٌ كثيرة لم تُقرأ) لا «بعيد»', textCheckOf(half) === 'weak', pct(half.match));
  const superset = gate('الرحمن الرحيم مالك يوم الدين', 1, 3);
  check('الآية مع التي تليها تمرّ (زيادةٌ لا نقص)', textCheckOf(superset) === 'ok', pct(superset.match));
  // آيتان لا تختلفان إلا في كلمة: النسبة الكلية عالية (٣ من ٤) لكن كلمةً بُدّلت → لا تمرّ
  const near = gate('قل أعوذ برب الناس', 113, 1);
  check(
    'الناس ١ بدل الفلق ١: لا تمرّ — «الفلق» غائبة وسُمع بدلها «الناس»',
    textCheckOf(near) === 'weak' && near.missing.length === 1 && near.missing[0].heard === 'الناس' && near.predWords[3].ok === false,
    `${pct(near.match)} — ${JSON.stringify(near.missing)}`,
  );
  const subst = gate('قل هو الله الصمد', 112, 1);
  check('«الصمد» موضع «أحد»: إبدالٌ يُغلق البوّابة', textCheckOf(subst) === 'weak' && subst.missing[0]?.heard === 'الصمد', JSON.stringify(subst.missing));
  const dropped = gate('الحمد لله رب', 1, 2);
  check('إسقاط آخر كلمة في آيةٍ قصيرة يُغلق البوّابة', textCheckOf(dropped) === 'weak' && dropped.missing[0]?.word === 'العالمين' && !dropped.missing[0]?.heard, JSON.stringify(dropped.missing));
  const garbled = gate('اهدنا الصراط المستقين', 1, 6);
  check('تحريف سماعٍ يسير («المستقين») لا يُغلقها', textCheckOf(garbled) === 'ok', `${pct(garbled.match)} garbled=${garbled.garbled}`);
  const longDrop = gate(
    'الله لا إله إلا هو الحي القيوم لا تأخذه سنة ولا نوم له ما في السماوات وما في الأرض من ذا الذي يشفع عنده إلا بإذنه يعلم ما بين أيديهم وما خلفهم ولا يحيطون بشيء من علمه إلا بما شاء وسع كرسيه السماوات والأرض ولا يئوده حفظهما وهو العظيم',
    2,
    255,
  );
  check('آية الكرسي ناقصةً كلمةً واحدة (العلي): تُغتفر في الطوال', textCheckOf(longDrop) === 'ok' && longDrop.missing.length === 1, JSON.stringify(longDrop.missing));
  const empty = scoreTranscriptMatch('hello world', ayahText(1, 3));
  check('نصّ لاتيني = فارغ', empty.empty && empty.match === 0);
}

console.log('\n════════ 4) الخلاصة والاجتياز يحترمان البوّابة ════════');
{
  const words = buildTarget(surah(1), 'ayah', 3).words;
  const tjs = analyzeWords(words.map((w) => w.word), 'hafs', 'tartil');
  const perfect: WordAlignment[] = words.map((w, i) => ({
    index: i,
    ayah: w.ayah,
    word: w.word,
    startMs: i * 1500,
    endMs: i * 1500 + tjs[i].expectedMs,
    confidence: 0.9,
    status: 'excellent',
    tajweed: tjs[i],
  }));
  const ok = buildCoach(perfect, 95, 1, 'transcript', 1, { textCheck: 'ok', recall: 1, precision: 1 });
  check('نصّ صحيح + أزمنة ممتازة → اجتياز', ok.passed, ok.summary.slice(0, 60));
  const bad = buildCoach(perfect, 95, 0, 'transcript', 1, { textCheck: 'mismatch', recall: 0, precision: 0 });
  check('نصّ مخالف + أزمنة ممتازة → لا اجتياز', !bad.passed && /ليس نصَّ/.test(bad.summary), bad.summary.slice(0, 80));
  const weak = buildCoach(perfect, 95, 0.4, 'transcript', 1, { textCheck: 'weak', recall: 0.5, precision: 1 });
  check('بعض الآية + أزمنة ممتازة → لا اجتياز', !weak.passed && /بعض/.test(weak.summary), weak.summary.slice(0, 80));
  const unv = buildCoach(perfect, 95, 1, 'coverage', 1, { textCheck: 'unverified' });
  check('بلا سماع ذكي (لحظي) → لا اجتياز حتى يُتحقَّق', !unv.passed && /لم يُتحقَّق/.test(unv.summary), unv.summary.slice(0, 80));
  const demo = buildCoach(perfect, 95, 1, 'demo', 1, { textCheck: 'demo' });
  check('العرض التجريبي يجتاز', demo.passed);
}

console.log('\n════════ 5) تمييز المسموع: الآية / آية أخرى / كلام عادي ════════');
{
  const corpus = buildCorpus(quran);
  check('فهرس المصحف يغطي ٦٢٣٦ آية', corpus.ayahs.length === 6236, `${corpus.ayahs.length}`);

  // نصّ الآية نفسها → «هذه الآية»
  const fatiha5 = ayahText(1, 5);
  const same = classifyUtterance(corpus, utteranceTokens(normalizeForMatch(fatiha5)), fatiha5, {
    isTarget: (s, a) => s === 1 && a === 5,
  });
  check('قراءة الآية نفسها تُنسب إليها', same.kind === 'target', `${same.kind} (${pct(same.targetMatch)})`);

  // آيةٌ أخرى من سورةٍ أخرى → تُسمّى
  const falaq1 = ayahText(113, 1); // قُلۡ أَعُوذُ بِرَبِّ ٱلۡفَلَقِ
  const other = classifyUtterance(corpus, utteranceTokens(normalizeForMatch(ayahText(114, 1))), falaq1, {
    isTarget: (s, a) => s === 113 && a === 1,
  });
  check('قراءة آيةٍ أخرى تُكشف «آيةً أخرى»', other.kind === 'quran', `${other.kind}`);
  check('…وتُسمّى سورتُها ورقمُها', other.best?.surahId === 114 && other.best?.ayah === 1, JSON.stringify(other.best ?? null));

  // كلامٌ عادي → لا آية ولا قرآن (شكوى «تفاحة بدل الم»)
  const speech = classifyUtterance(corpus, utteranceTokens('أكلت تفاحة حمراء لذيذة اليوم'), ayahText(2, 1), {
    isTarget: (s, a) => s === 2 && a === 1,
  });
  check('الكلام العادي يُكشف كلامًا لا قرآنًا', speech.kind === 'speech', `${speech.kind} (${pct(speech.targetMatch)})`);

  // كلمةٌ واحدة بدل كلمة: «تفاحة» بدل «الم» — لا تمرّ صحيحة
  const oneWord = classifyUtterance(corpus, utteranceTokens('تفاحة'), ayahText(2, 1), {
    isTarget: (s, a) => s === 2 && a === 1,
  });
  check('كلمة «تفاحة» بدل «الم» لا تُحسب من الآية', oneWord.kind === 'speech', `${oneWord.kind}`);

  // البسملة قبل آيةٍ ليست البسملة: آيةٌ أخرى (الفاتحة ١) لا كلامٌ عادي
  const bas = classifyUtterance(corpus, utteranceTokens('بسم الله الرحمن الرحيم'), ayahText(2, 255), {
    isTarget: (s, a) => s === 2 && a === 255,
  });
  check('البسملة قبل آيةٍ أخرى تُكشف آيةً (الفاتحة ١)', bas.kind === 'quran' && bas.best?.surahId === 1, JSON.stringify(bas.best ?? null));

  // الخلاصة تُسمّي الآية الأخرى والكلام العادي
  const perWordLike = (tc: 'weak' | 'mismatch') =>
    buildCoach([], 90, 0.1, 'transcript', 1, { textCheck: tc, recall: 0.1, precision: 0.1, kind: 'quran', heardOf: { surahId: 114, surahName: 'الفلق', ayah: 1, match: 0.9 } });
  check('الخلاصة تُسمّي الآية الأخرى', /سورة الفلق/.test(perWordLike('mismatch').summary), perWordLike('mismatch').summary.slice(0, 90));
  const speechCoach = buildCoach([], 90, 0.05, 'transcript', 1, { textCheck: 'mismatch', recall: 0, precision: 0, kind: 'speech' });
  check('الخلاصة تُصرّح بالكلام العادي', /كلامٌ عادي/.test(speechCoach.summary), speechCoach.summary.slice(0, 90));

  // الأداء: التصنيف على المصحف كله أسرع من زمن السماع نفسه
  const t0 = Date.now();
  for (let i = 0; i < 5; i++) {
    classifyUtterance(corpus, utteranceTokens(normalizeForMatch(ayahText(36, i + 1))), ayahText(36, 40), {
      isTarget: (s, a) => s === 36 && a === 40,
    });
  }
  check('التصنيف خمس مرات دون نصف ثانية', Date.now() - t0 < 500, `${Date.now() - t0} م.ث`);
}

console.log('\n════════ 6) الخطّ الكامل: التقييم اللحظي لا يُجيز، والعرض التجريبي يُجيز ════════');
async function pipeline() {
  const data = surah(1);
  const target = buildTarget(data, 'ayah', 3);
  const tjs = analyzeWords(target.words.map((w) => w.word), 'hafs', 'tartil');
  // تلاوة مصطنعة بأزمنة النموذج نفسها (مقاطع مسطّحة بفواصل صمت)
  const sr = 16000;
  const parts: Float32Array[] = [];
  for (const t of tjs) {
    const n = Math.round((t.expectedMs / 1000) * sr);
    const seg = new Float32Array(n);
    for (let i = 0; i < n; i++) seg[i] = 0.3 * Math.sin((2 * Math.PI * 140 * i) / sr) + 0.1 * Math.sin((2 * Math.PI * 280 * i) / sr);
    parts.push(seg, new Float32Array(Math.round(0.09 * sr)));
  }
  const total = parts.reduce((a, b) => a + b.length, 0);
  const samples = new Float32Array(total);
  let o = 0;
  for (const p of parts) {
    samples.set(p, o);
    o += p.length;
  }
  const instant = await runAlignment(
    { samples, demo: false },
    { tau: 0.8, modelSize: 'tiny', target, riwayah: 'hafs', tempo: 'tartil', fast: true },
    { stage: () => {} },
  );
  check('اللحظي: النصّ غير متحقَّق', instant.textCheck === 'unverified', instant.textCheck);
  check('اللحظي: لا اجتياز مهما حسُنت الأزمنة', !instant.passed, `${instant.overallScore}% · ${instant.summary.slice(0, 70)}`);
  // ١٦ ديسمبر ٢٠٢٦، سببُ التعديل: الدرجةُ صارت من الأبواب المقيسة وحدها، والتقييمُ اللحظيّ لم يتحقّق من النصّ فلم يُقَس فيه حفظٌ ولا نطقٌ ولا تجويد. كان يُثبت أنّ درجةَ الأزمنة (٧٠٪ فأكثر) تُعرض كما هي، وتلك الدرجةُ هي التي أُسقطت. فصار يثبت: لا درجةَ لما لم يُقَس، ويُقال ذلك صراحةً، ولا يُقال «درجتُك فيما قِيس 0%».
  {
    const sc = instant.sections;
    check(
      'اللحظي: لم يُقَس بابٌ، فلا درجة، ويُقال ذلك صراحةً',
      !!sc && sc.hifz == null && sc.pron == null && sc.tajweed == null && /لم يُقَس/.test(instant.summary) && !/\d+%/.test(instant.summary),
      `${JSON.stringify(sc)} · ${instant.summary.slice(-70)}`,
    );
  }

  const demo = await runAlignment(
    { samples, demo: true },
    { tau: 0.8, modelSize: 'tiny', target, riwayah: 'hafs', tempo: 'tartil' },
    { stage: () => {} },
  );
  // ١٦ ديسمبر ٢٠٢٦، سببُ التعديل: الدرجةُ صارت من الأبواب المقيسة وحدها، ولا يُجاز بالحفظ وحده. والعرضُ التجريبيّ صوتٌ مركَّب لا يُقاس فيه نطقٌ ولا تجويد، وكان: «يجتاز» بدرجة الأزمنة. فصار يثبت القاعدة: الحفظُ وحده في الدرجة، والبابان الآخران يُسمَّيان، ولا اجتياز.
  {
    const sc = demo.sections;
    check(
      'التجريبي: الحفظُ وحده في الدرجة، والنطقُ والتجويد لم يُقاسا ويُقال ذلك، ولا اجتياز',
      demo.textCheck === 'demo' && !!sc && sc.hifz != null && sc.pron == null && sc.tajweed == null &&
        demo.overallScore === sc.hifz && !demo.passed && /لم يُقَس النطقُ ولا التجويد/.test(demo.summary),
      `${demo.overallScore}% · ${JSON.stringify(sc)}`,
    );
  }
  check(`حدّ البوّابة ${TEXT_GATE_OK}`, TEXT_GATE_OK === 0.5);

  // فواتح السور تُقرأ بأسماء حروفها، فيكتبها السماع «الف لام ميم» لا «الم»
  console.log('\n— الفواتح بأسماء حروفها —');
  for (const [heard, ayah] of [
    ['ألف لام ميم', 'الٓمٓ'],
    ['الفلامميم', 'الٓمٓ'],
    ['حا ميم', 'حمٓ'],
    ['كاف ها يا عين صاد', 'كٓهيعٓصٓ'],
    ['يا سين', 'يسٓ'],
    ['نون والقلم وما يسطرون', 'نٓۚ وَٱلۡقَلَمِ وَمَا يَسۡطُرُونَ'],
  ] as const) {
    const sc = scoreTranscriptMatch(heard, ayah);
    check(`«${heard}» تطابق ﴿${ayah}﴾`, textCheckOf(sc) === 'ok', sc.match.toFixed(2));
  }
  check('«يا أيها الناس» لا تُجمع فاتحةً', collapseLetterNames(['يا', 'ايها', 'الناس']).join(' ') === 'يا ايها الناس');
  check('«من عين» لا تُجمع فاتحةً', collapseLetterNames(['من', 'عين']).join(' ') === 'من عين');
  check('كلامٌ عادي بدل ﴿الٓمٓ﴾ يُرفض', textCheckOf(scoreTranscriptMatch('اشتركوا في القناة', 'الٓمٓ')) === 'mismatch');
  check(
    'أخفق السماع الذكي: يُقال «لم يتمكّن من تمييز الألفاظ» لا إن القارئ قرأ غيرها',
    /لم يتمكّن السماع الذكي من تمييز الألفاظ/.test(
      textGateMessage({ textCheck: 'unverified', textUnavailable: true }, 0, 1) ?? '',
    ),
  );

  // مطابقة الرسم (منقولة من «Contemplating»): الحالتان اللتان شكا منهما المستخدم
  console.log('\n— مطابقة الرسم بما يسمعه المحرّك —');
  {
    const alm = ayahWords(2, 1).slice(-1);
    for (const said of ['الف لام ميم', 'ألف لام ميم', 'الفلامميم', 'الاااام', 'الاام', 'الم'])
      check(`«${said}» تُقبل ﴿الٓمٓ﴾`, collapseSpelledLetters(said, alm) === alm[0], collapseSpelledLetters(said, alm));
    // وكلماتٌ عاديّة تُشبهها حرفًا لا تُقبل — «اليوم» كانت تُقبل حين كان كلُّ مدٍّ يُتجاوَز
    for (const w of ['اليوم', 'الذين', 'العالمين', 'الاسلام'])
      check(`«${w}» لا تُقبل فاتحةً`, collapseSpelledLetters(w, alm) === w);

    // ﴿ذَٰلِكَ ٱلۡكِتَٰبُ…﴾ كما سمعها هاتف المستخدم: كان يُطابَق ثلثُها
    const heard = 'دانك الكتاب لا رايب فيه دلن المتقين';
    const sc = scoreTranscriptMatch(heard, ayahText(2, 2));
    const hit = sc.targetHit.filter(Boolean).length;
    check('تحريفُ السماع في ﴿ذَٰلِكَ ٱلۡكِتَٰبُ﴾: تُطابَق أكثرُ كلماتها', hit >= 5, `${hit} من ${sc.targetHit.length} · ${pct(sc.match)}`);
    // ومع ذلك لا تُجاز: كلمتان مبدَّلتان
    check('…ولا تُجاز مع ذلك', textCheckOf(sc) !== 'ok', textCheckOf(sc));
  }

  // التحقّق بالاحتمال: الأرقام مقيسةٌ من تلاوة الحصري بنموذج whisper-base
  // (هدف ← أعلى دخيل): ١:١ ‎−1.03←−2.07 · ١:٢ ‎−1.68←−4.24 · ١:٣ ‎−1.03←−3.21 ·
  // ١١٢:١ ‎−3.58←−4.06 · ١١٤:١ ‎−2.92←−4.33 · ونصٌّ مهذًى على صوت البسملة ‎−5.73
  {
    const measured: [string, number, number[]][] = [
      ['١:١ البسملة', -1.03, [-2.07, -3.4]],
      ['١:٢', -1.68, [-4.24, -4.9]],
      ['١:٣', -1.03, [-3.21, -3.9]],
      ['١١٢:١ (أقصرها)', -3.58, [-4.06, -4.4]],
      ['١١٤:١', -2.92, [-4.33, -5.1]],
    ];
    const allOk = measured.every(([, t, d]) => decideByLikelihood(t, d).ok);
    check(
      'التلاوة الصحيحة تجتاز التحقّق بالاحتمال في القياسات الخمس',
      allOk,
      measured.map(([n, t, d]) => `${n}:${decideByLikelihood(t, d).margin.toFixed(2)}`).join(' · '),
    );
    check('النصّ المهذيّ لا يجتاز', !decideByLikelihood(-5.73, [-2.07, -3.4]).ok);
    check('احتمالٌ دون الحدّ المطلق لا يجتاز ولو علا الدخلاء', !decideByLikelihood(-4.5, [-6, -7]).ok, `${VERIFY_FLOOR}`);
    check('هامشٌ دون الحدّ لا يجتاز', !decideByLikelihood(-1.2, [-1.1]).ok && VERIFY_MARGIN === 0.3);
    check('بلا نصوصٍ دخيلة لا يُحكم', !decideByLikelihood(-1, []).ok);
  }

  // أخفق السماع: تُعرض الأزمنة كما قِيست (بلا تقييدٍ للدرجة) ولا تُجاز التلاوة،
  // ولا تُوسم كلماتُها «لم يُسمع لفظُها» — فالقارئ لعلّه قرأها والسماعُ هو الذي أخفق.
  {
    const t1 = buildTarget(surah(1), 'ayah', 1);
    const sr = 16000;
    const n = Math.round(4 * sr);
    const spoken = new Float32Array(n);
    for (let i = 0; i < n; i++) spoken[i] = 0.3 * Math.sin((2 * Math.PI * 150 * i) / sr) * (0.6 + 0.4 * Math.sin((2 * Math.PI * i) / (sr * 0.4)));
    const r = await runAlignment(
      { samples: spoken, demo: false },
      { tau: 0.8, modelSize: 'tiny', target: t1, riwayah: 'hafs', tempo: 'tadwir', fast: true },
      { stage: () => {} },
    );
    // (المسار اللحظي لا يستمع بالألفاظ: تُختبر هنا صياغةُ الحالة وحدها)
    check('بلا سماعٍ بالألفاظ: لا كلمةَ تُوسم «لم يُسمع لفظُها»', r.words.every((w) => w.textHeard !== false), `${r.words.filter((w) => w.textHeard === false).length}`);
    check('بلا سماعٍ بالألفاظ: لا اجتياز', !r.passed);
  }

  // أخفق السماع الذكي: تُعرض الأزمنة للتدريب، لكن لا تُجيز حتى يتبيّن نصّ الآية
  {
    const tj = analyzeWords(['ٱلۡحَمۡدُ'], 'hafs', 'tadwir')[0];
    const w = {
      index: 0,
      ayah: 2,
      word: 'ٱلۡحَمۡدُ',
      startMs: 0,
      endMs: tj.expectedMs,
      confidence: 0.8,
      status: 'ok',
      tajweed: tj,
    } as WordAlignment;
    const failed = buildCoach([w], 87, 0, 'coverage', 1, { textCheck: 'unverified', textUnavailable: true });
    check('أخفق السماع وأزمنتُه متقنة: لا يُجاز', !failed.passed, `${failed.passed} · ${failed.summary.slice(0, 60)}`);
    check('ويُصرَّح بأن الأزمنة غير معتمدة', /غير معتمدة|للتدريب/.test(failed.summary), failed.summary.slice(0, 110));
    check('ولا يجوز الحكم بقياس الصوت (timingVerdictAllowed)', !timingVerdictAllowed('unverified', true));

    // ولم يُخفق السماع بل لم يُستمع بعد (نتيجةٌ لحظية): لا اجتياز كما كان
    const instant = buildCoach([w], 87, 0.9, 'coverage', 1, { textCheck: 'unverified' });
    check('النتيجة اللحظية (بلا إخفاق) لا تُجيز', !instant.passed && !timingVerdictAllowed('unverified'), `${instant.passed}`);
    // وسماعٌ سمِع لفظًا فخالف الآية: لا اجتياز — تلك مخالفةٌ لا إخفاق
    const wrong = buildCoach([w], 87, 0.1, 'transcript', 1, { textCheck: 'mismatch', kind: 'speech' });
    check('ما سُمع فخالف الآية لا يُجاز ولو حسُنت أزمنته', !wrong.passed && !timingVerdictAllowed('mismatch'), `${wrong.passed}`);
  }

  // كلمةٌ لم يُسمع لفظُها لا يُنصح في زمنها ولا تُعدّ «جيدة»
  {
    const tj = analyzeWords(['ٱلۡكِتَـٰبُ'], 'hafs', 'hadr')[0];
    const w = { index: 0, ayah: 2, word: 'ٱلۡكِتَـٰبُ', startMs: 0, endMs: 200, confidence: 0.4, status: 'short', tajweed: tj } as WordAlignment;
    const heard = buildCoach([w], 40, 1, 'transcript', 1, { textCheck: 'ok' });
    const unheard = buildCoach([{ ...w, textHeard: false }], 25, 0, 'transcript', 1, { textCheck: 'weak', heardNothing: true });
    check('كلمةٌ لم يُسمع لفظُها: لا نصيحة في زمنها', heard.tips.length === 1 && unheard.tips.length === 0 && !/ابدأ بإصلاح/.test(unheard.summary), unheard.summary.slice(0, 80));
  }

  // النتيجة اللحظية: صوتٌ كثيرٌ خارج كلمات الآية يُنبَّه إليه
  {
    const t21 = buildTarget(surah(2), 'ayah', 1);
    const sr = 16000;
    const seg = (ms: number, voiced: boolean) => {
      const n = Math.round((ms / 1000) * sr);
      const a = new Float32Array(n);
      if (voiced) for (let i = 0; i < n; i++) a[i] = 0.3 * Math.sin((2 * Math.PI * 140 * i) / sr);
      return a;
    };
    const parts2 = [seg(300, false), seg(3200, true), seg(1500, false), seg(2500, true), seg(600, false)];
    const s2 = new Float32Array(parts2.reduce((a, b) => a + b.length, 0));
    let o2 = 0;
    for (const p of parts2) {
      s2.set(p, o2);
      o2 += p.length;
    }
    const r = await runAlignment(
      { samples: s2, demo: false },
      { tau: 0.8, modelSize: 'tiny', target: t21, riwayah: 'hafs', tempo: 'tadwir', fast: true },
      { stage: () => {} },
    );
    check('اللحظي: صوتٌ زائد على الآية يُذكر في الخلاصة', /صوتٌ زائد/.test(r.summary) && !r.passed, r.summary.slice(0, 90));
  }
}

pipeline().then(() => {
  if (fails) {
    console.error(`\nFAILED: ${fails}`);
    process.exit(1);
  }
  console.log('\nALL PASS');
});
