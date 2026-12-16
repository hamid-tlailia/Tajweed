// TAHQĪQ — اختبارُ جمع النتائج بالكلمة
//
//   npm run test:findings
//
// يمتحن طبقةَ العرض وحدَها (`src/lib/findings.ts`): أنّ الكلمةَ لا تتكرّر،
// وأنّ الحكمَ الواحدَ لا يُعاد في الكلمة، وأنّ الأصليَّ أبرزُ ما وقع، وأنّ
// درجةَ التحقّق من كلِّ حكمٍ معروضةٌ صريحة. ولا يمسُّ هذا المحرّكَ ولا
// عتبةً من عتباته.

import { CONFIDENCE_AR, RULE_SUPPORT, confidenceOf, findingTally, ruleLetterIn, supportOf, wordFindings, wordGaps } from '../src/lib/findings';
import type { AlignmentResult } from '../src/lib/types';

let fail = 0;
const check = (name: string, ok: boolean, info = '') => {
  if (!ok) fail++;
  console.log(`${ok ? '✔' : '✘'} ${name}${info ? '  →  ' + info : ''}`);
};

const word = (index: number, w: string, extra: Record<string, unknown> = {}) => ({
  index,
  word: w,
  startMs: 1000 * index,
  endMs: 1000 * index + 400,
  status: 'ok',
  lahn: [],
  tajweed: { rules: [], isMadd: false, minMs: 300, maxMs: 700 },
  ...extra,
});

const make = (words: unknown[], ruleChecks: unknown[] = []): AlignmentResult =>
  ({ words, ruleChecks, asrDiffs: [], targetKey: '1:0:1', targetLabel: 'ت' }) as unknown as AlignmentResult;

/* ────────────────────────────────────────────────────────── */
console.log('════════ ١) الكلمةُ وحدةُ النتيجة ════════');
{
  /** كلمةٌ فيها حكمان مختلفان — كانا بطاقتين فصارا بطاقةً واحدة */
  const r = make(
    [word(0, 'لَيُنۢبَذَنَّ'), word(1, 'فِی')],
    [
      { index: 0, word: 'لَيُنۢبَذَنَّ', rule: 'ghunna', label: 'غُنَّة الإقلاب', verdict: 'missing', state: 'error', measured: 220, expected: 480, confidence: 0.9, note: 'لم تُؤدِّ غُنّةَ الإقلاب: قِيس زمنُها ٢٢٠ م.ث، ومقدارُها حركتان.' },
      { index: 0, word: 'لَيُنۢبَذَنَّ', rule: 'ghunna', label: 'غُنّة مَدِّية', verdict: 'short', state: 'error', measured: 260, expected: 480, confidence: 0.5, note: 'غُنّةُ المشدَّد مقصورة: ٢٦٠ م.ث، وتمامُها حركتان.' },
    ],
  );
  const f = wordFindings(r, 'error');
  check('كلمةٌ واحدةٌ فيها حكمان → بطاقةٌ واحدة', f.length === 1, `${f.length} بطاقة`);
  check('وفيها الأصليُّ وما يتبعه', f[0].secondary.length === 1, `ثانويّ ${f[0].secondary.length}`);
  check('والأصليُّ أشدُّهما (تركٌ قبل قِصَر)', f[0].primary.label === 'غُنَّة الإقلاب', f[0].primary.label);
  check('ولكلِّ واحدٍ اسمُه، فلا يُظَنُّ تكرارًا', f[0].primary.label !== f[0].secondary[0].label);
}

{
  /** الحكمُ الواحدُ لا يُعاد في الكلمة وإن تكرّر في الخَرج */
  const same = { index: 0, word: 'مِن', rule: 'ghunna', label: 'غُنَّة الإخفاء', verdict: 'missing', state: 'error', measured: 260, expected: 480, confidence: 0.9, note: 'ن' };
  const f = wordFindings(make([word(0, 'مِن')], [same, { ...same }]), 'error');
  check('الحكمُ المكرَّرُ يُطوى', f.length === 1 && f[0].secondary.length === 0, `ثانويّ ${f[0]?.secondary.length}`);
}

{
  /** لحنُ الحروف والحكمُ المقيس في كلمةٍ واحدةٍ يجتمعان */
  const r = make(
    [word(0, 'ٱلصِّرَٰطَ', { lahn: [{ kind: 'إبدال حرف', note: 'نطقتَ الصادَ سينًا: الصادُ مُطبقة.', at: 2, letter: 'ص' }] })],
    [{ index: 0, word: 'ٱلصِّرَٰطَ', rule: 'madd', label: 'مدٌّ طبيعيّ', verdict: 'short', state: 'error', measured: 100, expected: 160, confidence: 0.9, note: 'قصّرتَ المدّ.' }],
  );
  const f = wordFindings(r, 'error');
  check('اللحنُ والحكمُ المقيسُ في بطاقةٍ واحدة', f.length === 1 && f[0].secondary.length === 1);
  check('واللحنُ الجليُّ هو الأصليّ', f[0].primary.label === 'إبدال حرف', f[0].primary.label);
  check('ويُعرف حرفُه لإبرازه', f[0].primary.letter === 'ص' && f[0].primary.at === 2);
}

/* ────────────────────────────────────────────────────────── */
console.log('\n════════ ٢) الحالاتُ الثلاثُ تُعَدُّ على الكلمات ════════');
{
  const r = make(
    [word(0, 'أ'), word(1, 'ب'), word(2, 'ج')],
    [
      { index: 0, word: 'أ', rule: 'ghunna', label: 'غُنّة', verdict: 'missing', state: 'error', measured: 1, expected: 2, confidence: 1, note: 'ن' },
      { index: 1, word: 'ب', rule: 'ghunna', label: 'غُنّة', verdict: 'ok', state: 'correct', measured: 2, expected: 2, confidence: 1, note: 'ن' },
      { index: 2, word: 'ج', rule: 'ghunna', label: 'غُنّة', verdict: 'unknown', state: 'insufficient', measured: 2, expected: 2, confidence: 0.1, note: 'ن' },
    ],
  );
  const t = findingTally(wordFindings(r));
  check('خطأٌ وصحيحٌ وامتناع', t.error === 1 && t.correct === 1 && t.insufficient === 1, JSON.stringify(t));
}

/* ────────────────────────────────────────────────────────── */
console.log('\n════════ ٣) درجةُ التحقّق معروضةٌ صريحة ════════');
check('الغُنّةُ والمدُّ والقلقلةُ والإظهارُ مُتحقَّقٌ منها', ['ghunna', 'madd', 'qalqala', 'izhar'].every((r) => supportOf(r) === 'supported'));
check('والتفخيمُ تجريبيّ', supportOf('emphasis') === 'experimental');
check('وما لا مقياسَ له يُعرض تعليمًا لا حكمًا', supportOf('lam-jalala') === 'taught' && supportOf('istila') === 'taught');
check('ولا حكمَ في الجدول بلا درجة', Object.values(RULE_SUPPORT).every((v) => ['supported', 'experimental', 'taught'].includes(v)));

{
  /** الحكمُ التجريبيُّ يُعرض موسومًا، ولا يُقدَّم على المُتحقَّق منه */
  const r = make(
    [word(0, 'بِرَبِّ')],
    [
      { index: 0, word: 'بِرَبِّ', rule: 'emphasis', label: 'راءٌ مفخَّمة', verdict: 'long', state: 'error', measured: 1800, expected: 1500, confidence: 1.1, note: 'رقَّقتَ الراء.' },
      { index: 0, word: 'بِرَبِّ', rule: 'ghunna', label: 'غُنَّة الإخفاء', verdict: 'missing', state: 'error', measured: 1, expected: 2, confidence: 1, note: 'ن' },
    ],
  );
  const f = wordFindings(r, 'error')[0];
  check('المُتحقَّقُ منه أصليٌّ والتجريبيُّ تابع', f.primary.rule === 'ghunna' && f.secondary[0].rule === 'emphasis', `${f.primary.rule} ثمّ ${f.secondary[0]?.rule}`);
  check('والتجريبيُّ موسومٌ بدرجته', f.secondary[0].support === 'experimental');
}

/* ────────────────────────────────────────────────────────── */
console.log('\n════════ ٤) لا شرحَ مكرَّرٌ في البطاقة ════════');
{
  const r = make(
    [word(0, 'مِن')],
    [{ index: 0, word: 'مِن', rule: 'ghunna', label: 'غُنَّة الإخفاء', verdict: 'missing', state: 'error', measured: 260, expected: 480, confidence: 0.9, note: 'لم تُؤدِّ غُنّةَ الإخفاء في «مِن»: قِيس زمنُها ٢٦٠ م.ث، ومقدارُها حركتان — نحو ٤٨٠ م.ث بسرعتك.' }],
  );
  const f = wordFindings(r, 'error')[0];
  check('ما وقع وكيف يُصحَّح مفصولان', !!f.primary.fix && f.primary.fix !== f.primary.what, `${f.primary.what} || ${f.primary.fix}`);
  check('والقياسُ في التفصيل لا في الشرح', !!f.primary.detail && !/ثقة/.test(f.primary.what));
}

/* ────────────────────────────────────────────────────────── */
console.log('\n════════ ٥) زمنُ الكلمة مؤشِّرٌ لا اتّهام، قامت الطبقةُ المعايَرة أو سقطت ════════');
{
  const w = word(0, 'وَيۡلࣱ', { status: 'short', tajweed: { rules: [{ label: 'إدغام بغير غُنّة' }], isMadd: false, minMs: 620, maxMs: 620 } });
  const withChar = { ...make([w], []), ruleChecksCharLevel: true } as AlignmentResult;
  const noChar = { ...make([w], []), ruleChecksCharLevel: false } as AlignmentResult;
  check('مع الطبقة المعايَرة: يُمتنع عن الحكم', wordFindings(withChar, 'error').length === 0 && wordFindings(withChar)[0].state === 'insufficient');
  /*
   * كان هذا الفحصُ يطلب أن تبقى اتّهامًا بدون الطبقة المعايَرة («يبقى اتّهامًا كما كان»)،
   * وذلك مقلوب: الطبقةُ الخشنةُ غيرُ معايَرة، والحالُ التي تتكلّم فيها وحدَها هي التي
   * لا يُوثق بها فيها. ومنها جاءت ٢٢ حكمًا أحمر على ستّ تلاواتٍ صحيحةٍ لصاحب التطبيق.
   */
  check('وبدونها: لا يُتَّهم بها كذلك', wordFindings(noChar, 'error').length === 0 && wordFindings(noChar)[0].state === 'insufficient');
  check('ويُقال إنّ الأحكام لم تُقَس على حروفها', /لم تُقَس أحكامُ هذه التلاوة على حروفها/.test(wordFindings(noChar)[0].primary.fix ?? ''));
  {
    const fellR = { ...noChar, ruleChecksFell: 'لم تنطبق حروفُ الآية على صوتك انطباقًا يوثق به.' } as AlignmentResult;
    const noneR = { ...noChar, ruleChecksNone: true } as AlignmentResult;
    const fx = (r: AlignmentResult) => wordFindings(r)[0].primary.fix ?? '';
    check('سقوطُ المسار يُقال بسببه', /لم تنطبق حروفُ الآية على صوتك/.test(fx(fellR)) && wordFindings(fellR, 'error').length === 0);
    check('وآيةٌ لا موضعَ فيها تُقال كذلك، لا بلفظ العجز', /ليس في هذه الآية موضعُ غنّةٍ ولا مدٍّ ولا قلقلة/.test(fx(noneR)) && !/لم تُقَس|لم تنطبق/.test(fx(noneR)) && wordFindings(noneR, 'error').length === 0);
  }
  check('ولا يُقدَّم على حكمٍ مقيسٍ في الكلمة نفسِها', (() => {
    const r = { ...make([w], [{ index: 0, word: 'وَيۡلࣱ', rule: 'ghunna', label: 'غُنّة', verdict: 'missing', state: 'error', measured: 1, expected: 2, confidence: 1, note: 'ن' }]), ruleChecksCharLevel: true } as AlignmentResult;
    const f = wordFindings(r, 'error')[0];
    return f.primary.rule === 'ghunna';
  })());
  check('وسببُ الامتناع مكتوبٌ للقارئ', /\u062a\u0642\u0631\u064a\u0628\u064a/.test(wordFindings(withChar)[0].primary.fix ?? ''));
}

/* ────────────────────────────────────────────────────────── */
console.log('\n════════ ٦) حرفُ الحكم يُستخرج من الرسم لا من النصّ الصوتيّ ════════');
const L: [string, string, string, string | undefined][] = [
  ['لَيُنۢبَذَنَّ', 'ghunna', 'غُنَّة الإقلاب', 'ن'],
  ['تَرۡمِیهِم', 'ghunna', 'غُنَّة الإخفاء الشفوي', 'م'],
  ['مِن', 'ghunna', 'غُنَّة الإخفاء', 'ن'],
  ['ٱلۡفَلَقِ', 'qalqala', 'قلقلةٌ كبرى', 'ق'],
  ['بِرَبِّ', 'emphasis', 'راءٌ مفخَّمة', 'ر'],
  ['رَبِّی', 'madd', 'مدٌّ طبيعيّ', undefined],
];
for (const [w, r, lab, want] of L) check(`${w} · ${lab}`, ruleLetterIn(w, r, lab) === want, String(ruleLetterIn(w, r, lab)));
check('ولا يُبرَز بالظنّ حيث لا حرفَ معلوم', ruleLetterIn('رَبِّی', 'rule', 'شيء') === undefined);


/* ────────────────────────────────────────────────────────── */
console.log('════════ درجاتُ الحكم الأربع ════════');
{
  check('بابٌ مُتحقَّقٌ ودليلٌ واثق → خطأٌ مؤكَّد', confidenceOf({ state: 'error', support: 'supported' }) === 'confirmed');
  check('بابٌ مُتحقَّقٌ ونموذجٌ لم يجزم → محتمل', confidenceOf({ state: 'error', support: 'supported', sure: false }) === 'possible');
  check('بابٌ تجريبيٌّ وإن جزم النموذج → محتمل', confidenceOf({ state: 'error', support: 'experimental', sure: true }) === 'possible');
  check('بابٌ يُعلَّم ولا يُقاس → محتمل لا مؤكَّد', confidenceOf({ state: 'error', support: 'taught' }) === 'possible');
  check('صحيحٌ بالدليل → صحيح', confidenceOf({ state: 'correct', support: 'supported' }) === 'correct');
  check('لا دليل → الدليلُ غيرُ كافٍ', confidenceOf({ state: 'insufficient', support: 'supported' }) === 'insufficient');
  check('ولكلِّ درجةٍ اسمٌ عربيّ', (['confirmed', 'possible', 'correct', 'insufficient'] as const).every((c) => !!CONFIDENCE_AR[c]));

  /** لحنٌ لم يجزم به النموذج لا يُقال فيه «مؤكَّد» */
  const unsure = make([word(0, 'ٱلۡمَغۡضُوبِ', { lahn: [{ kind: 'إبدال حرف', note: 'ض→ظ', at: 4, letter: 'ض', sure: false }] })]);
  const fu = wordFindings(unsure, 'error');
  check('لحنٌ غيرُ مجزوم → محتملٌ يحتاج مراجعة', fu[0]?.primary.confidence === 'possible' && fu[0]?.confidence === 'possible', fu[0]?.primary.confidence);
  const sure = make([word(0, 'ٱلۡمَغۡضُوبِ', { lahn: [{ kind: 'إبدال حرف', note: 'ض→ظ', at: 4, letter: 'ض', sure: true }] })]);
  const fs = wordFindings(sure, 'error');
  check('لحنٌ مجزومٌ في بابٍ مُتحقَّق → مؤكَّد', fs[0]?.primary.confidence === 'confirmed', fs[0]?.primary.confidence);
  check('والعدُّ يفرّق المؤكَّد من المحتمل', findingTally(fs).confirmed === 1 && findingTally(fu).possible === 1);
}

/* ────────────────────────────────────────────────────────── */
console.log('════════ كلمةٌ ناقصة أو زائدة — بدليلين ════════');
{
  const gapsOf = (words: unknown[], extra: Record<string, unknown> = {}) =>
    ({ ...make(words), textCheck: 'ok', asrExtras: [], ...extra }) as unknown as AlignmentResult;
  const silentUnheard = (i: number, w: string, lahn: unknown[] = []) => word(i, w, { status: 'silent', textHeard: false, lahn });

  const ok = gapsOf([word(0, 'إِنَّا', { textHeard: true }), word(1, 'أَعۡطَیۡنَـٰكَ', { textHeard: true })]);
  check('تلاوةٌ تامّة → لا ناقصَ ولا زائد', wordGaps(ok).missing.length === 0 && wordGaps(ok).extra.length === 0);

  const miss = gapsOf([word(0, 'فَصَلِّ', { textHeard: true }), silentUnheard(1, 'لِرَبِّكَ', [{ kind: 'حذف حرف', note: '', sure: true }]), word(2, 'وَٱنۡحَرۡ', { textHeard: true })]);
  check('بلا زمنٍ ولا لفظ → كلمةٌ ناقصة', wordGaps(miss).missing.join() === '1');
  const fm = wordFindings(miss, 'error');
  check('وتُعرض «كلمة ناقصة» وحدَها مؤكَّدة', fm.length === 1 && fm[0].primary.label === 'كلمة ناقصة' && fm[0].secondary.length === 0 && fm[0].confidence === 'confirmed', fm.map((f) => f.primary.label).join('،'));

  const onlyTime = gapsOf([word(0, 'فَصَلِّ', { status: 'silent', textHeard: true })]);
  check('دليلٌ واحد (الزمن وحده) لا يكفي', wordGaps(onlyTime).missing.length === 0);
  const onlyText = gapsOf([word(0, 'فَصَلِّ', { status: 'ok', textHeard: false })]);
  check('ولا السماعُ وحده', wordGaps(onlyText).missing.length === 0);

  const swapped = gapsOf([silentUnheard(0, 'یَوۡمِ', [{ kind: 'إبدال حرف', note: '', sure: true }])]);
  check('كلمةٌ أُبدلت بأخرى لا تُسمّى ناقصة', wordGaps(swapped).missing.length === 0);
  check('وتبقى أحكامُ حروفها', wordFindings(swapped, 'error')[0]?.primary.label === 'إبدال حرف');

  const other = { ...miss, textCheck: 'mismatch' } as AlignmentResult;
  check('آيةٌ أخرى أو صمت → لا يُحكم بنقص', wordGaps(other).missing.length === 0);

  const extraUnsure = gapsOf([word(0, 'إِنَّ', { textHeard: true }), word(1, 'شَانِئَكَ', { textHeard: true })], { asrExtras: [{ after: 0, words: ['صل'] }] });
  const fe = wordFindings(extraUnsure, 'error');
  check('كلامٌ زائد يسمعه السماعُ وحده → «كلمة زائدة» محتملة', fe[0]?.primary.label === 'كلمة زائدة' && fe[0]?.confidence === 'possible' && fe[0]?.index === 0, `${fe[0]?.primary.label} ${fe[0]?.confidence}`);
  const extraSure = gapsOf([word(0, 'إِنَّ', { textHeard: true }), word(1, 'شَانِئَكَ', { textHeard: true, lahn: [{ kind: 'إبدال حرف', note: '', sure: true }] })], { asrExtras: [{ after: 0, words: ['صل'] }] });
  check('ومعه لحنٌ مجزومٌ في الكلمة التالية → مؤكَّدة', wordFindings(extraSure, 'error').find((f) => f.index === 0)?.confidence === 'confirmed');
  const lead = gapsOf([word(0, 'إِنَّ', { textHeard: true })], { asrExtras: [{ after: -1, words: ['قل'] }] });
  check('زيادةٌ قبل الكلمة الأولى تُنسب إليها «قبل»', /قبل/.test(wordFindings(lead, 'error')[0]?.primary.what ?? ''));

  // الفاتحة بلا ﴿ٱلصِّرَٰطَ﴾ (تلاوة صاحب التطبيق): إبدالٌ محتمل على الكلمة المتروكة
  // أثرُ محاذاةٍ لا صوتَ لها، والجارتان اتُّهمتا جزمًا ولم يُخطئ فيهما
  const sirat = gapsOf([
    word(0, 'ٱهۡدِنَا', { textHeard: true, lahn: [{ kind: 'حذف حرف', note: '', sure: true }] }),
    silentUnheard(1, 'ٱلصِّرَٰطَ', [{ kind: 'إبدال حرف', note: '', sure: false }, { kind: 'حذف حرف', note: '', sure: true }]),
    word(2, 'ٱلۡمُسۡتَقِیمَ', { textHeard: true }),
  ]);
  check('إبدالٌ محتملٌ وحده لا يمنع «كلمة ناقصة»', wordGaps(sirat).missing.join() === '1');
  const fs2 = wordFindings(sirat, 'error');
  check('والجارةُ لا يُجزم فيها بلحن بل «يحتاج مراجعة»', fs2.find((f) => f.index === 0)?.confidence === 'possible', fs2.find((f) => f.index === 0)?.confidence);
  check('والناقصةُ نفسُها مؤكَّدة', fs2.find((f) => f.index === 1)?.primary.label === 'كلمة ناقصة' && fs2.find((f) => f.index === 1)?.confidence === 'confirmed');
  const far = gapsOf([
    word(0, 'ٱهۡدِنَا', { textHeard: true, lahn: [{ kind: 'حذف حرف', note: '', sure: true }] }),
    word(1, 'ٱلصِّرَٰطَ', { textHeard: true }),
  ]);
  check('ولا يمسّ ذلك اللحنَ المجزوم بعيدًا عن كلمةٍ ناقصة', wordFindings(far, 'error')[0]?.confidence === 'confirmed');
}

console.log(fail ? `\nFAILED: ${fail}` : '\nALL PASS');
process.exit(fail ? 1 : 0);
