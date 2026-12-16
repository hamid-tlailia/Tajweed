// TAHQĪQ: بابٌ غيرُ مقيسٍ لا يُخرج درجةً عاليةً واثقة
//
// ١٦ ديسمبر ٢٠٢٦، اختبارٌ جديد بطلب صاحب التطبيق: رأى في هاتفه (الكوثر) ٩٦٪ خضراء
// وخانةُ التجويد شرطة. كانت الدرجةُ تُبنى من ثقة السماع وزمن الكلمة كلِّها، فيدخلها
// بابٌ لم يُقَس كأنّه سليم. هذا الاختبار يحبس تلك الحالة: الحفظُ والنطق مقيسان
// وسليمان، والتجويدُ لم يُقَس، والأزمنةُ الخشنة ممتازة (هي التي صنعت ٩٦٪).
// التشغيل: npm run test:unmeasured

import { readFileSync } from 'node:fs';
import { buildCoach } from '../src/lib/coach';
import { sectionsOf, unmeasuredLine } from '../src/lib/score';
import { buildTarget, stripSurahBasmala } from '../src/lib/quran';
import { analyzeWords } from '../src/lib/tajweed';
import type { AlignmentResult, SurahData, WordAlignment } from '../src/lib/types';

let fails = 0;
function check(name: string, cond: boolean, extra = '') {
  console.log(`${cond ? '✔' : '✘'} ${name}${extra ? `  →  ${extra}` : ''}`);
  if (!cond) fails++;
}

const quran = JSON.parse(readFileSync(new URL('../public/quran.json', import.meta.url), 'utf8'));
const s = quran.surahs.find((x: any) => x.id === 108);
const kawthar: SurahData = stripSurahBasmala({
  id: 108,
  meta: { id: 108, name: s.name, englishName: '', englishNameTranslation: '', revelationType: '', numberOfAyahs: s.ayahs.length },
  ayahs: s.ayahs.map((a: any) => ({ number: a.n, numberInSurah: a.n, text: a.text })),
});
const words = buildTarget(kawthar, 'ayah', 1).words;
const tjs = analyzeWords(words.map((w) => w.word), 'hafs', 'hadr');
const make = (status: WordAlignment['status']): WordAlignment[] =>
  words.map((w, i) => ({ index: i, ayah: w.ayah, word: w.word, startMs: i * 900, endMs: i * 900 + tjs[i].expectedMs, confidence: 0.95, status, tajweed: tjs[i] }));

/** نتيجةٌ قِيس فيها الحفظ والنطق ولم يُقَس التجويد: لا موضعَ حُكم فيه على مستوى الحرف */
function result(w: WordAlignment[]): AlignmentResult {
  return {
    words: w,
    textCheck: 'ok',
    matchSource: 'transcript',
    transcriptMatch: 1,
    harakat: { judged: 12, skipped: false } as AlignmentResult['harakat'],
    ruleChecks: [],
    ruleChecksCharLevel: false,
    asrDiffs: [],
    asrExtras: [],
  } as unknown as AlignmentResult;
}

const good = result(make('excellent'));
const sec = sectionsOf(good);
check('الحالة كما رآها: الحفظُ والنطق مقيسان، والتجويدُ لم يُقَس', sec.hifz === 100 && sec.pron === 100 && sec.tajweed == null && sec.unmeasured.join() === 'tajweed', JSON.stringify(sec));
check('البابُ غيرُ المقيس لا يدخل الدرجة: هي متوسّطُ الحفظ والنطق وحدهما', sec.overall === Math.round(((sec.hifz ?? 0) + (sec.pron ?? 0)) / 2), `${sec.overall}`);

// الأزمنةُ الخشنة كلُّها «أقصر»: لو كانت تدخل الدرجة لسقطت. والدرجةُ لا تتحرّك بها.
const badTiming = sectionsOf(result(make('short')));
check('الأزمنةُ الخشنة لا تصنع الدرجة: ممتازةً ومخرومةً سواء', badTiming.overall === sec.overall && badTiming.tajweed == null, `${sec.overall} / ${badTiming.overall}`);

const coach = buildCoach(make('excellent'), sec.overall ?? 0, 1, 'transcript', 1, {
  textCheck: 'ok',
  recall: 1,
  precision: 1,
  sections: { judged: true, confirmed: sec.confirmed, unmeasured: unmeasuredLine(sec.unmeasured), none: sec.overall == null },
});
check('الخلاصةُ تقول صراحةً إنّ التجويد لم يُقَس', /لم يُقَس التجويدُ/.test(coach.summary), coach.summary);
check('ولا تقول «ولا ملاحظة» عن بابٍ لم يُقَس', !/لا ملاحظات? (في النطق والتجويد|على الأزمنة)/.test(coach.summary), coach.summary);

if (fails) {
  console.error(`\nFAILED: ${fails}`);
  process.exit(1);
}
console.log('\nALL PASS');
