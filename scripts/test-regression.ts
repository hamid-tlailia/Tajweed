// TAHQĪQ — حزمةُ الانحدار والمقاييس: دقّةُ الكشف لا عددُ الأخطاء المكتشفة
//
// غرضُ هذه الحزمة أن تُقاس أخطاءُ المحرّك نفسِها: كم خطأً كشفه ممّا وقع
// (الاستدعاء)، وكم ممّا كشفه كان خطأً حقًّا (الدقّة)، وكم تلاوةٍ صحيحةٍ اتُّهمت
// (الإنذار الكاذب). والإنذارُ الكاذب في تطبيقٍ قرآنيٍّ أضرُّ من فوات خطأ: أن
// يُقال لقارئٍ أخطأتَ وهو مصيب أسوأُ من أن يُسكت عن خطأ.
//
// وما يُقاس هنا طبقاتٌ تعمل بلا متصفّح:
//   ١) بوّابةُ النصّ ومطابقةُ المسموع بالآية (الإبدال والحذف والزيادة والتكرار)
//   ٢) إسنادُ المسموع إلى كلمات الآية (مَحاذاةُ quran-asr)
//   ٣) ردُّ عَلامات نموذج الحروف إلى عربيّةٍ وموضعِ الحرف (ص↔ز، فتحة↔ضمّة…)
//   ٤) طبقةُ صلاحية التسجيل (قصٌّ، ضجيج، صمت، نطاقٌ ضيّق)
//   ٥) المقاديرُ الزمنية: المدُّ أقصرَ وأطولَ من وجهه
//
// أمّا نموذجا الصوت نفساهما فيحتاجان متصفّحًا وتنزيلًا، وقياسُهما مذكورٌ في
// رأسَي العاملَين ومقيسٌ في «تدبّر» — ولا يُدَّعى هنا قياسٌ لم يُجرَ.
//
// التشغيل: npm run test:regression

import fs from 'node:fs';
import { analyzeAudioQuality } from '../src/lib/audio-quality';
import { mapAsrToTarget, modelWords } from '../src/lib/quran-asr';
import { harakatNote, harakatSkipReason, lahnLetterIndex, LAHN_JALIY, LAHN_KIND, type HarakatFlag } from '../src/lib/harakat';
import { scoreTranscriptMatch, textCheckOf } from '../src/lib/match';
import { buildTarget, stripSurahBasmala, targetTextOf } from '../src/lib/quran';
import { analyzeWords, classifyWord } from '../src/lib/tajweed';
import type { SurahData } from '../src/lib/types';

let fails = 0;
function check(name: string, cond: boolean, extra = '') {
  console.log(`${cond ? '✔' : '✘'} ${name}${extra ? `  →  ${extra}` : ''}`);
  if (!cond) fails++;
}

const quran = JSON.parse(fs.readFileSync('public/quran.json', 'utf8'));
function surah(id: number): SurahData {
  const s = quran.surahs.find((x: { id: number }) => x.id === id);
  return stripSurahBasmala({
    id: s.id,
    meta: { id: s.id, name: s.name, englishName: '', englishNameTranslation: '', revelationType: '', numberOfAyahs: s.ayahs.length },
    ayahs: s.ayahs.map((a: { n: number; text: string }) => ({ number: a.n, numberInSurah: a.n, text: a.text })),
  } as SurahData);
}
const ayahText = (s: number, a: number) => targetTextOf(buildTarget(surah(s), 'ayah', a));

/* ================================================================== */
/* مجموعةُ التقييم: تلاواتٌ صحيحةٌ وأخرى فيها خطأٌ معلومُ البابِ والموضع    */
/* ================================================================== */

type Category = 'correct' | 'substitution' | 'omission' | 'insertion' | 'repetition' | 'partial';

interface Case {
  id: string;
  surahId: number;
  ayah: number;
  /** ما «سُمع» — يُحاكى به خرجُ محرّك السماع بعد كتابته حروفًا */
  heard: string;
  category: Category;
  /** هل يُنتظر من بوّابة النصّ أن تردَّ هذه التلاوة؟ */
  expectFlag: boolean;
  note: string;
}

const CASES: Case[] = [
  // ١) تلاواتٌ صحيحةٌ — لا يجوز أن يُتَّهم فيها القارئ
  { id: 'ok-fatiha-6', surahId: 1, ayah: 6, heard: 'اهدنا الصراط المستقيم', category: 'correct', expectFlag: false, note: 'الفاتحة ٦ كما هي' },
  { id: 'ok-fatiha-2', surahId: 1, ayah: 2, heard: 'الحمد لله رب العالمين', category: 'correct', expectFlag: false, note: 'الفاتحة ٢ كما هي' },
  { id: 'ok-ikhlas-1', surahId: 112, ayah: 1, heard: 'قل هو الله احد', category: 'correct', expectFlag: false, note: 'الإخلاص ١ كما هي' },
  { id: 'ok-kawthar-1', surahId: 108, ayah: 1, heard: 'انا اعطيناك الكوثر', category: 'correct', expectFlag: false, note: 'الكوثر ١ كما هي' },
  { id: 'ok-nas-1', surahId: 114, ayah: 1, heard: 'قل اعوذ برب الناس', category: 'correct', expectFlag: false, note: 'الناس ١ كما هي' },

  /**
   * ٢) إبدالُ حرفٍ — «زراط» مكان «صراط».
   *
   * بوّابةُ النصّ **لا تردّه** قصدًا: مطابقتُها متسامحةٌ لتحتمل تقاربَ الحروف في
   * السماع، فلو ردّت كلَّ حرفٍ قاربَ أخاه لرُدَّت تلاواتٌ صحيحةٌ كثيرة. وهذا
   * البابُ موضعُه الطبقةُ الصوتية (نموذج الحروف والحركات) لا طبقةُ النصّ —
   * والاختبارُ يُثبّت هذا التقسيم لئلّا يُظنّ أنّ النصّ يكفي.
   */
  { id: 'sub-sirat', surahId: 1, ayah: 6, heard: 'اهدنا الزراط المستقيم', category: 'substitution', expectFlag: false, note: 'الزاي مكان الصاد — بابُ الطبقة الصوتية' },
  { id: 'sub-dhalik', surahId: 112, ayah: 1, heard: 'قل هو الله اهد', category: 'substitution', expectFlag: false, note: 'الهاء مكان الألف — بابُ الطبقة الصوتية' },

  // ٣) حذفُ كلمة
  { id: 'omit-word', surahId: 1, ayah: 6, heard: 'اهدنا المستقيم', category: 'omission', expectFlag: true, note: 'سقطت «الصراط»' },
  { id: 'omit-two', surahId: 1, ayah: 2, heard: 'الحمد رب', category: 'omission', expectFlag: true, note: 'سقطت كلمتان' },

  // ٤) زيادةُ كلامٍ ليس من الآية
  { id: 'insert-word', surahId: 112, ayah: 1, heard: 'قل هو الله الواحد احد', category: 'insertion', expectFlag: false, note: 'زيدت «الواحد» — تُرى في الدقّة وفي الزوائد لا في البوّابة' },

  // ٥) تكرارُ كلمة (وهو جائزٌ في التعلّم: لا يُعدّ خطأً في النصّ)
  { id: 'repeat-word', surahId: 1, ayah: 6, heard: 'اهدنا الصراط الصراط المستقيم', category: 'repetition', expectFlag: false, note: 'كرّر «الصراط» ثم أتمّ' },

  // ٦) نصفُ آيةٍ — لا تُجاز ولا يُتَّهم القارئ بخطأ
  { id: 'partial', surahId: 1, ayah: 7, heard: 'صراط الذين انعمت عليهم', category: 'partial', expectFlag: true, note: 'قرأ نصفها ثم وقف' },
];

console.log('\n════════ ١) بوّابةُ النصّ: ماذا تردّ وماذا تُجيز ════════');

type Outcome = { id: string; category: Category; flagged: boolean; match: number; gate: string };
const outcomes: Outcome[] = [];
for (const c of CASES) {
  const score = scoreTranscriptMatch(c.heard, ayahText(c.surahId, c.ayah));
  const gate = textCheckOf(score);
  const flagged = gate !== 'ok';
  outcomes.push({ id: c.id, category: c.category, flagged, match: score.match, gate });
  check(
    `${c.id} (${c.note})`,
    flagged === c.expectFlag,
    `${gate} · مطابقة ${(score.match * 100).toFixed(0)}٪ · المنتظر ${c.expectFlag ? 'ردّ' : 'إجازة'}`,
  );
}

console.log('\n════════ ٢) المقاييس: الدقّة والاستدعاء والإنذار الكاذب ════════');
const tp = outcomes.filter((o) => o.flagged && CASES.find((c) => c.id === o.id)!.expectFlag).length;
const fp = outcomes.filter((o) => o.flagged && !CASES.find((c) => c.id === o.id)!.expectFlag).length;
const fn = outcomes.filter((o) => !o.flagged && CASES.find((c) => c.id === o.id)!.expectFlag).length;
const tn = outcomes.filter((o) => !o.flagged && !CASES.find((c) => c.id === o.id)!.expectFlag).length;
const precision = tp + fp ? tp / (tp + fp) : 1;
const recall = tp + fn ? tp / (tp + fn) : 1;
const fpRate = fp + tn ? fp / (fp + tn) : 0;
console.log(`   TP=${tp}  FP=${fp}  FN=${fn}  TN=${tn}`);
console.log(`   الدقّة ${(precision * 100).toFixed(0)}٪ · الاستدعاء ${(recall * 100).toFixed(0)}٪ · الإنذار الكاذب ${(fpRate * 100).toFixed(0)}٪`);
check('لا إنذارَ كاذبًا على تلاوةٍ صحيحة', fp === 0, `${fp} من ${fp + tn}`);
check('الاستدعاء على الأخطاء ١٠٠٪', recall === 1, `${(recall * 100).toFixed(0)}٪`);

console.log('\n════════ ٢ب) ما لا تملكه طبقةُ النصّ: يُسنَد إلى طبقته ولا يُسكت عنه ════════');
{
  // الإبدالُ لا يُرى في النصّ (مطابقةٌ تامّة) — ولذلك يجب ألّا يُجاز بلا فحص حروف
  const sub = scoreTranscriptMatch('اهدنا الزراط المستقيم', ayahText(1, 6));
  check('إبدالُ الحرف لا تراه بوّابةُ النصّ (وهذا مقصود)', textCheckOf(sub) === 'ok', `مطابقة ${(sub.match * 100).toFixed(0)}٪`);
  const off = harakatSkipReason({ harakatCheck: false, ayahText: ayahText(1, 6), riwayah: 'hafs', scope: 'ayah' });
  check('فحصُ الحروف مُطفأ: يُقال ذلك صراحةً ولا يُجاز صامتًا', off != null && !!off.reason, off ? `${off.skipped}: ${off.reason.slice(0, 50)}` : 'لا سبب');
  const noRef = harakatSkipReason({ harakatCheck: true, ayahText: '', riwayah: 'hafs', scope: 'ayah' });
  check('لا مرجعَ صوتيًّا للآية: يُقال ذلك ولا يُجاز صامتًا', noRef != null, noRef ? noRef.skipped : 'لا سبب');

  // الزيادةُ تُرى في الدقّة وإن لم تردّها البوّابة
  const ins = scoreTranscriptMatch('قل هو الله الواحد احد', ayahText(112, 1));
  check('كلامٌ زائد: الدقّةُ تنقص فيُعرف', ins.precision < 1, `دقّة ${(ins.precision * 100).toFixed(0)}٪`);
}

console.log('\n════════ ٣) إسنادُ المسموع إلى كلمات الآية (محاذاةُ الكلمات) ════════');
{
  const words = buildTarget(surah(1), 'ayah', 6).words.map((w) => w.word);
  const mk = (list: string[]) =>
    list.map((text, i) => ({ text, start: i * 16000 * 0.6, end: (i + 1) * 16000 * 0.6 - 800, conf: 0.9 }));
  const right = mapAsrToTarget(words, mk(modelWords(words.join(' '))), 16000, list_ms(words.length));
  check('التلاوةُ الصحيحة: لكلّ كلمةٍ حدُّها', right.matched === words.length, `${right.matched}/${words.length}`);

  const heardSub = modelWords(words.join(' ')).map((w) => w.replace('ص', 'ز'));
  const sub = mapAsrToTarget(words, mk(heardSub), 16000, list_ms(words.length));
  check('إبدالُ الصاد زايًا: الكلمةُ تبقى مُسنَدةً (الخطأُ في الحرف لا في النصّ)', sub.matched === words.length, `${sub.matched}/${words.length}`);

  const dropped = modelWords(words.join(' ')).filter((_, i) => i !== 1);
  const om = mapAsrToTarget(words, mk(dropped), 16000, list_ms(words.length));
  check('كلمةٌ ساقطة: لا يُخترع لها زمن', om.spans[1] === null, `spans[1]=${om.spans[1] ? 'له حدّ' : 'لا حدّ'}`);

  const alien = mapAsrToTarget(words, mk(modelWords('سلام عليكم كيف حالكم')), 16000, list_ms(4));
  check('كلامٌ أجنبيٌّ عن الآية: لا يُسنَد إلى كلماتها', alien.matched === 0, `${alien.matched} مُسنَدة`);
}
function list_ms(n: number): number {
  return n * 600;
}

console.log('\n════════ ٤) الحروفُ والحركات: ردُّ العَلامة إلى عربيّةٍ وموضعٍ صحيح ════════');
{
  const flag = (over: Partial<HarakatFlag>): HarakatFlag => ({
    word: 0,
    pos: 2,
    kind: 'letter',
    llr: 3,
    sure: true,
    letter: 'ص',
    ...over,
  });
  const sirat = 'ٱلصِّرَٰطَ';

  const zay = flag({ letter: 'ص', want: 'ص', heard: 'ز', kind: 'letter' });
  const note = harakatNote(zay);
  check('ص→ز: العبارةُ تُسمّي الحرفين', /الصاد/.test(note) && /الزاي/.test(note), note.slice(0, 70));
  check('ص→ز: لحنٌ جليّ', LAHN_JALIY.has(zay.kind), LAHN_KIND[zay.kind]);
  const where = lahnLetterIndex(sirat, { ...zay, nth: 3 });
  check('ص→ز: موضعُ الحرف يُحسب في الكلمة', where != null && where.nth === 3, JSON.stringify(where));

  const vowel = flag({ kind: 'vowel', letter: 'ر', want: 'َ', heard: 'ُ', nth: 4 });
  const vnote = harakatNote(vowel);
  check('فتحة→ضمّة: تُسمّى الحركتان', /مفتوح/.test(vnote) && /مضموم/.test(vnote), vnote.slice(0, 70));
  check('فتحة→ضمّة: ليست من اللحن الجليّ بابًا', !LAHN_JALIY.has(vowel.kind), LAHN_KIND[vowel.kind]);

  const bare = harakatNote(flag({ letter: 'ص', heard: 'ز', kind: 'letter', want: undefined }));
  check('عَلامةٌ بلا «الصواب»: لا تُعرض «undefined» للقارئ', !/undefined/.test(bare), bare.slice(0, 60));

  const del = flag({ kind: 'del', letter: 'م', nth: 2 });
  check('حذفُ حرف: لحنٌ جليّ', LAHN_JALIY.has(del.kind) && /حذف/.test(LAHN_KIND[del.kind]), LAHN_KIND[del.kind]);

  const shadda = flag({ kind: 'shadda', letter: 'ص' });
  check('تركُ الشدّة: لحنٌ جليّ', LAHN_JALIY.has(shadda.kind), LAHN_KIND[shadda.kind]);

  const ins = flag({ kind: 'vowelIns', letter: 'ل', nth: 2 });
  check('تحريكُ ساكن: يُذكر ولا يُعدّ جليًّا', !LAHN_JALIY.has(ins.kind), LAHN_KIND[ins.kind]);
}

console.log('\n════════ ٥) صلاحيةُ التسجيل: متى يُمتنع عن الحكم ════════');
{
  const sr = 16000;
  const tone = (ms: number, amp = 0.3, f = 150) => {
    const n = Math.round((ms / 1000) * sr);
    const x = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      // صوتٌ بنبرةٍ وتوافقيّات: يشبه بنيةَ الكلام
      x[i] = amp * (Math.sin((2 * Math.PI * f * i) / sr) + 0.5 * Math.sin((4 * Math.PI * f * i) / sr) + 0.25 * Math.sin((6 * Math.PI * f * i) / sr));
    }
    return x;
  };
  const noise = (ms: number, amp = 0.05) => {
    const n = Math.round((ms / 1000) * sr);
    const x = new Float32Array(n);
    let s = 7;
    for (let i = 0; i < n; i++) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      x[i] = ((s / 0x7fffffff) * 2 - 1) * amp;
    }
    return x;
  };
  const join = (...parts: Float32Array[]) => {
    const total = parts.reduce((a, b) => a + b.length, 0);
    const out = new Float32Array(total);
    let o = 0;
    for (const p of parts) {
      out.set(p, o);
      o += p.length;
    }
    return out;
  };

  const silence = new Float32Array(sr * 2);
  check('صمتٌ تامّ: يُمتنع عن الحكم', analyzeAudioQuality(silence).verdict === 'unusable', analyzeAudioQuality(silence).reasons[0] ?? '');

  const roomNoise = noise(2000, 0.05);
  const qn = analyzeAudioQuality(roomNoise);
  check('ضجيجُ غرفةٍ بلا كلام: يُمتنع', qn.verdict === 'unusable', `${qn.verdict} · ${qn.reasons[0] ?? ''}`);

  const clipped = join(tone(600, 1.4), tone(600, 1.4));
  const qc = analyzeAudioQuality(clipped);
  check('صوتٌ مقصوصٌ عند الذروة: يُمتنع', qc.verdict === 'unusable' && qc.clipRatio > 0.01, `قصّ ${(qc.clipRatio * 100).toFixed(1)}٪`);

  const faint = join(tone(700, 0.004), new Float32Array(sr * 0.2), tone(700, 0.004));
  const qf = analyzeAudioQuality(faint);
  check('تسجيلٌ هامدٌ جدًّا: يُمتنع', qf.verdict === 'unusable', `${qf.peakDb.toFixed(0)} dBFS`);

  const good = join(tone(700, 0.35), new Float32Array(Math.round(sr * 0.12)), tone(700, 0.3), new Float32Array(Math.round(sr * 0.12)), tone(700, 0.33));
  const qg = analyzeAudioQuality(good);
  check('تسجيلٌ سليم: لا يُمتنع عنه', qg.verdict !== 'unusable', `${qg.verdict} · SNR ${qg.snrDb.toFixed(0)} dB`);

  const short = tone(200, 0.3);
  check('مقطعٌ أقصرُ من ٤٠٠ م.ث: يُمتنع', analyzeAudioQuality(short).verdict === 'unusable', `${analyzeAudioQuality(short).durationMs.toFixed(0)} م.ث`);
}

console.log('\n════════ ٦) المقادير: المدُّ أقصرَ وأطولَ من وجهه ════════');
{
  const words = buildTarget(surah(1), 'ayah', 7).words.map((w) => w.word);
  const tjs = analyzeWords(words, 'hafs', 'tartil');
  const madd = tjs.find((t) => t.isMadd) ?? tjs[0];
  const win = { minMs: madd.minMs, maxMs: madd.maxMs };
  const mid = (madd.minMs + madd.maxMs) / 2;
  check('في وجهه: لا مخالفة', ['excellent', 'ok'].includes(classifyWord(mid, madd.expectedMs, 0.8, win)), `${mid.toFixed(0)} م.ث في [${win.minMs.toFixed(0)}, ${win.maxMs.toFixed(0)}]`);
  check('أقصرُ من وجهه: «أقصر»', classifyWord(Math.max(40, win.minMs * 0.35), madd.expectedMs, 0.8, win) === 'short', `${(win.minMs * 0.35).toFixed(0)} م.ث`);
  check('أطولُ من وجهه: «أطول»', classifyWord(win.maxMs * 2.2, madd.expectedMs, 0.8, win) === 'long', `${(win.maxMs * 2.2).toFixed(0)} م.ث`);
  check('بلا صوت: «لم تُسمع»', classifyWord(0, madd.expectedMs, 0.8, win) === 'silent', '0 م.ث');
}

console.log(fails ? `\nFAILED: ${fails}` : '\nALL PASS');
process.exit(fails ? 1 : 0);
