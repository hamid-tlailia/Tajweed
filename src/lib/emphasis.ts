/**
 * التفخيمُ والترقيقُ من الصِّيَغ الرنينيّة — `src/lib/emphasis.ts`
 *
 * ========================== ما يُقاس ==========================
 * التفخيمُ رفعُ أقصى اللسان، وأثرُه الصوتيُّ **انخفاضُ الصيغة الثانية (F2)**
 * في الحركة المجاورة. فمن فخَّم الراءَ انخفضت فتحتُها، ومن رقَّقها بقيت على
 * حالها.
 *
 * ======================= لِمَ المسطرةُ لكلِّ حركة =======================
 * الصيغةُ الثانية تتبع الحركةَ نفسَها قبل أن تتبع التفخيم: الكسرةُ عاليتُها
 * (وسيطُها عند من قِيس ١٩٥٠–٢٥٢٠ هرتز) والفتحةُ أدنى (١٤٥٥–١٥٢٥). فقياسُ
 * الراء المكسورة إلى وسيط الفتحات يقيس **الحركةَ** لا التفخيم، وكان ذلك
 * أوّلَ ما جُرِّب فأعطى فصلًا كاذبًا (مرقَّقة ١٫٦٢ ومفخَّمة ٠٫٧٢) إنّما
 * مصدرُه أنّ المرقَّقةَ مكسورةٌ والمفخَّمةَ مفتوحة. فالمسطرةُ لكلِّ حركةٍ
 * على حِدَة، من حركات التلاوة نفسِها التي لا تجاور مُفخَّمًا.
 *
 * ===================== الراءُ المتحرّكةُ أبينُ من الساكنة =====================
 * ظُنَّ أوّلَ الأمر أنّ المتحرّكةَ لا تُقاس: قِيس ﴿ٱلۡكَوۡثَرَ﴾ في ثلاث
 * تلاواتٍ لصوتٍ واحدٍ فخرج ١٫٤١ و١٫٥١ و١٫٠٧. ثمّ تبيّن أنّ العلّةَ موضعُها
 * لا نوعُها: راءٌ في آخر الآية، فحركتُها تُقتضَب عند الوقف. فلمّا قِيست
 * راءاتٌ متحرّكةٌ وسطَ الكلام انفصل التوزيعان انفصالًا تامًّا:
 *
 *   متحرّكةٌ مفخَّمة  n=٢٥  ٠٫٥٩–٠٫٨٣  (وسيط ٠٫٦٦)
 *   متحرّكةٌ مرقَّقة  n=٩   ٠٫٩٣–١٫٠٣  (وسيط ٠٫٩٧)
 *
 * والساكنةُ أضعفُ دلالةً، لأنّها تُقاس على الحركة التي **قبلها** لا على
 * حركتها (٠٫٦٣–١٫٠٠ مفخَّمةً).
 *
 * ========================= ما لا يُقاس =========================
 * • حروفُ الاستعلاء: قِيست فلم تفصل (وسيطُ القاف ١٫٠٣ وسيطُ الخاء ٠٫٨٢)،
 *   لأنّ القافَ لهويّةٌ أثرُها في F2 غيرُ أثر المُطبَقات، ولأنّها مفخَّمةٌ
 *   بذاتها فلا يكاد القارئُ يتركها.
 * • والاتّهام: لا يُتَّهم بهذه الطبقة البتّة. فأقصى ما قِيس من المواضع
 *   الصحيحة بيقين ١٤ موضعًا (راءٌ ساكنةٌ مفخَّمة)، فيها شاذٌّ واحدٌ عند
 *   ١٫٧٦ — أي ٧٪ لو اتُّهم عند ٠٫٩٨، وحدُّنا واحدٌ في المئة. فالطبقةُ
 *   **تؤكِّد أو تمتنع**، ولا تُنقص درجةً، حتى تُجمَع مواضعُ أكثر.
 */

import { formantsAt } from './dsp';
import type { CharAlignment } from './char-align';

/** الحركاتُ القصيرة في الرسم الصوتيّ */
const SHORT_VOWELS = new Set(['َ', 'ُ', 'ِ']);
/** ما قد يلي الراءَ الأخيرةَ في الكلمة دون أن يكون حرفًا */
const MARKS_AFTER = new Set(['َ', 'ُ', 'ِ', 'ّ', 'ْ', 'ۡ', 'ً', 'ٌ', 'ٍ', '\u08F0', '\u08F1', '\u08F2']);
/**
 * الحركاتُ التي يُقاس عليها: الفتحةُ والكسرة.
 *
 * والضمّةُ تُستثنى بالقياس لا بالتقدير: صيغتُها الأولى والثانيةُ متقاربتان
 * منخفضتان، فيدمجهما غلافُ LPC في قمّةٍ واحدة فيأخذ المنتقي الثالثةَ مكانَ
 * الثانية — فخرجت مسطرةُ الضمّة عند الثلاثة ١٨١٠ و٢٢٧٥ و٢٤١٥ هرتز، وصيغةُ
 * الضمّة الثانيةُ نحوُ ألفٍ ومئتين. ولذلك لا أثرَ للتفخيم في قياسها: وسيطُ
 * الراء المفخَّمة المضمومة ٠٫٩٦ أي لا انخفاضَ البتّة (والمفتوحةُ ٠٫٧٢).
 */
const MEASURED_VOWELS = new Set(['\u064E', '\u0650']);
/** حروفُ الاستعلاء — تُستثنى حركاتُها من المسطرة لأنّها مفخَّمةٌ بذاتها */
const ISTI_LA = new Set(['خ', 'ص', 'ض', 'ط', 'ظ', 'غ', 'ق']);
/** أدنى عددِ حركاتٍ محيَّدةٍ تُبنى عليها مسطرةُ الحركة */
export const EMPH_MIN_RULER = 8;
/** حدُّ تأكيد التفخيم: نسبةُ F2 إلى مسطرة الحركة */
export const EMPH_TAFKHEEM_OK = 0.9;
/**
 * حدُّ الاتّهام بترقيق راءٍ مفخَّمة — ولا يُتَّهم به إلا في موضعٍ واحدٍ
 * انفصل توزيعُه انفصالًا تامًّا: **راءٌ متحرّكةٌ مفتوحةٌ في الوصل**.
 *
 * وهذا ما قِيس على ١٣٤٢ تلاوةً للمتقنين (٦٥٨ موضعَ راءٍ) — ولكلِّ بابٍ
 * توزيعُه، والمقارنةُ بينها هي الحكم:
 *
 *   مفخَّمةٌ متحرّكةٌ مفتوحةٌ في الوصل  n=٩٦   ٠٫٦٢–٠٫٨٧ · وسيط ٠٫٦٨ · p95 ٠٫٧٢
 *   مرقَّقةٌ متحرّكةٌ مكسورةٌ في الوصل  n=٢٦٦  ٠٫٦٧–١٫١٤ · وسيط ٠٫٩٨ · p05 ٠٫٩٠
 *   مفخَّمةٌ ساكنةٌ في الوصل           n=١٣٥  ٠٫٦٤–١٫٣٦ · وسيط ٠٫٧٩
 *   مفخَّمةٌ ساكنةٌ عند وقف            n=٦٨   ٠٫٦٦–١٫١٨ · وسيط ٠٫٨٧
 *   مرقَّقةٌ ساكنةٌ عند وقف            n=٥٥   ٠٫٦٨–١٫١٨ · وسيط ٠٫٩٨
 *
 * فالحدُّ ٠٫٩٠: فوق أقصى المفخَّمة المتحرّكة الموصولة بثلاثٍ من مئة، وفي
 * موضع الخمس الأدنى من المرقَّقة المتحرّكة — فمن رقَّق راءً مفخَّمةً
 * متحرّكةً موصولةً انكشف، والاتّهامُ الكاذبُ مقيسٌ بصفرٍ من ٩٦ موضعًا.
 * وكان الحدُّ ٠٫٨٥ حين كان المقيسُ ٥٢ موضعًا أقصاها ٠٫٧٨، فلمّا صارت ٩٦
 * بلغ أقصاها ٠٫٨٧ فرُفع الحدُّ إليه وفوقَه.
 *
 * **وأمّا الراءُ الساكنةُ فلا تُحكم، وقد قِيس المنعُ لا قُدِّر**: توزيعُها
 * (٠٫٦٤–١٫٣٦ موصولةً و٠٫٦٦–١٫١٨ موقوفًا عليها) يغمر توزيعَ المرقَّقة
 * بتمامه، لأنّها تُقاس على الحركة التي قبلها لا على حركتها. ولذلك لم
 * تُكشف راءا صاحب التطبيق المرقَّقتان عمدًا (﴿ٱلۡكَوۡثَرَ﴾ ١٫١١ و﴿وَٱنۡحَرۡ﴾
 * ١٫٠٧) وهما في مدى المفخَّمة الصحيحة (p95 ١٫٠٤، أقصى ١٫١٨): فالامتناعُ
 * عنهما صوابٌ لا نقص.
 */
export const EMPH_TARQEEQ_ERR = 0.9;
/**
 * الصيغةُ الثانية تُقاس في ثلاثة مواضعَ من الحركة ويُؤخذ وسيطُها، ويُمتنع
 * إن تباعدت القياسات. فالقياسُ في نقطةٍ واحدةٍ يُخطئ أحيانًا فيأخذ الصيغةَ
 * الثالثة مكانَ الثانية، وهو مصدرُ الأذناب التي أفسدت التوزيع (ستّةُ مواضعَ
 * من ١١٩ فوق ١٫٢ وأقصاها ١٫٧٦).
 */
const EMPH_PROBES = [0.3, 0.5, 0.7];
/** أقصى تباعدٍ بين أعلى قياسٍ وأدناه، نسبةً إلى الوسيط */
const EMPH_MAX_SPREAD = 0.3;
/**
 * مدى الصيغة الثانية الممكنُ لكلِّ حركة في الحلق البشريّ — لا عتبةُ حكم.
 *
 * والحاجةُ إليه مقيسة: بقيت في توزيع الفتحة المفخَّمة أذنابٌ عند ١٫٦١ و١٫٧٦
 * من المسطرة، أي نحوُ ٢٦٠٠ هرتز وهو **سقفُ مدى البحث نفسُه** — فالمنتقي
 * أخذ الصيغةَ الثالثة مكانَ الثانية، واتّفقت القياساتُ الثلاثةُ على الخطأ
 * فلم يَكشفه التباعد. وصيغةُ الفتحة الثانيةُ في الصوت الرجاليّ نحوُ
 * ١١٠٠–١٩٠٠ هرتز، والكسرةِ ١٨٠٠–٢٦٠٠. فما خرج عن مدى حركته قياسٌ فاسد
 * يُمتنع عنه، لا نطقٌ غريب.
 */
const F2_RANGE: Record<string, [number, number]> = {
  '\u064E': [1000, 2100],
  '\u0650': [1600, 2700],
};
/** أدنى ثقةِ محاذاةٍ يُقاس معها مقطعُ الحركة */
const EMPH_MIN_PROB = 0.4;

/**
 * الصيغةُ الثانية في مقطعِ حركةٍ: وسيطُ ثلاثة قياساتٍ فيه، ويُمتنع (صفر) إن
 * تباعدت — فالتباعدُ علامةُ خطأٍ في انتقاء القمّة لا علامةُ شيءٍ في النطق.
 */
export function robustF2(
  samples: Float32Array,
  startMs: number,
  endMs: number,
  sampleRate = 16000,
  haraka?: string,
): number {
  const span = endMs - startMs;
  if (span <= 0) return 0;
  const got: number[] = [];
  for (const at of EMPH_PROBES) {
    const { f2 } = formantsAt(samples, startMs + span * at, sampleRate);
    if (f2 > 0) got.push(f2);
  }
  if (got.length < 2) return 0;
  got.sort((a, b) => a - b);
  const med = got.length % 2 ? got[(got.length - 1) / 2] : (got[got.length / 2 - 1] + got[got.length / 2]) / 2;
  if (!med) return 0;
  if ((got[got.length - 1] - got[0]) / med > EMPH_MAX_SPREAD) return 0;
  const range = haraka ? F2_RANGE[haraka] : undefined;
  if (range && (med < range[0] || med > range[1])) return 0;
  return Math.round(med);
}

export type EmphasisExpect = 'tafkheem' | 'tarqeeq' | 'both';

export interface EmphasisSite {
  wordIndex: number;
  /** موضعُ الراء في الرسم الصوتيّ */
  pos: number;
  /** موضعُ الحركة المقيسة (قبلَ الراء إن سكنت، وبعدَها إن تحرّكت) */
  segPos: number;
  /** الحركةُ المقيسة */
  haraka: string;
  /** أساكنةٌ الراء؟ (وهي وحدها التي تُقاس اليوم) */
  sakin: boolean;
  /** حكمُ الرسم: تفخيمٌ أو ترقيقٌ أو يجوز الوجهان (في الوصل) */
  expect: EmphasisExpect;
  /** حكمُها عند الوقف إن كانت آخرَ حروف الكلمة (`raaWaqfExpectOf`)، وإلّا فلا وقفَ عليها */
  waqfExpect?: EmphasisExpect;
  /** أهي آخرُ حروف الكلمة (لا يليها إلا حركةٌ أو شدّةٌ أو سكون)؟ */
  final?: boolean;
  /** الحركةُ القصيرةُ التي تسبق الراءَ مباشرةً، إن كانت */
  prevVowel?: string;
  /** الحرفُ الذي عليه تلك الحركة */
  prevCons?: string;
}

export interface EmphasisMeasure extends EmphasisSite {
  f2: number;
  /** مسطرةُ هذه الحركة عند هذا القارئ في هذا التسجيل (هرتز) */
  ruler: number;
  /** النسبةُ إليها */
  ratio: number;
  /** أعند وقفٍ هذه الراء؟ (آخرُ الكلام أو بعدها سكتةٌ نصفُ ثانيةٍ فأكثر) */
  atEnd: boolean;
  /** الصيغةُ الثانية في آخر الحركة السابقة قبيلَ الراء (−٨٠ إلى −٢٠ م.ث) */
  approach?: number;
  /** نسبتُها إلى مسطرة تلك الحركة */
  approachRatio?: number;
  /** الحكمُ في الصيغة التي قُرئت بها (وقفًا أو وصلًا) */
  expectHere?: EmphasisExpect;
  /**
   * `ok` تأكيدُ تفخيمٍ ظاهر · `long` ترقيقُ راءٍ مفخَّمة · `heavy` تفخيمُ راءٍ
   * مرقَّقة · `unknown` امتناع. ولا يُتّهم بالترقيق إلا في الراء المتحرّكة
   * المفتوحة في الوصل، ولا بالتفخيم إلا في موضعٍ قِيس انفصالُه (`judgeHeavy`).
   */
  verdict: 'ok' | 'long' | 'heavy' | 'unknown';
}

/**
 * مسطرةُ القارئ لكلِّ حركة: وسيطُ F2 في الحركات القصيرة التي لا تجاور
 * مُفخَّمًا (حرفَ استعلاءٍ أو راءً أو لامَ جلالة).
 */
export function neutralVowelF2(
  align: CharAlignment,
  script: string,
  samples: Float32Array,
  sampleRate = 16000,
): Record<string, number[]> {
  const syms = [...script];
  const byHaraka: Record<string, number[]> = {};
  for (const sp of align.spans) {
    const c = syms[sp.pos];
    if (!MEASURED_VOWELS.has(c) || sp.prob < 0.5) continue;
    const prev = syms[sp.pos - 1] ?? '';
    const next = syms[sp.pos + 1] ?? '';
    if (ISTI_LA.has(prev) || ISTI_LA.has(next) || prev === 'ر' || next === 'ر') continue;
    if (prev === 'ل' && syms[sp.pos - 2] === 'ل') continue; // لامُ الجلالة
    const f2 = robustF2(samples, sp.startMs, sp.endMs, sampleRate, c);
    if (f2 > 0) (byHaraka[c] ??= []).push(f2);
  }
  return byHaraka;
}

/** وسيطُ كلِّ حركةٍ من قياساتها، ولا تُعتدُّ حركةٌ دون `EMPH_MIN_RULER` موضعًا */
export function rulersFrom(byHaraka: Record<string, number[]>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [h, v] of Object.entries(byHaraka)) {
    if (v.length < EMPH_MIN_RULER) continue;
    const s = [...v].sort((a, b) => a - b);
    out[h] = s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
  }
  return out;
}

/** مسطرةُ هذا التسجيل وحدَه */
export function vowelRuler(
  align: CharAlignment,
  script: string,
  samples: Float32Array,
  sampleRate = 16000,
): Record<string, number> {
  return rulersFrom(neutralVowelF2(align, script, samples, sampleRate));
}

/**
 * مواضعُ الراء وحكمُها من الرسم العربيّ.
 *
 * والحكمُ لا يُستنبط هنا: `raRule` في `tajweed.ts` يستخرجه من رسم الكلمة
 * (مكسورةٌ فمرقَّقة · مفتوحةٌ أو مضمومةٌ فمفخَّمة · ساكنةٌ فبما قبلها · وبعد
 * ياءٍ ساكنةٍ أو حاجزِ استعلاءٍ يجوز الوجهان). وهذه الدالّةُ تَصِل حكمَه
 * بموضع الراء في الرسم الصوتيّ وبمقطع الحركة المقيسة.
 *
 * `raaLabelOf` يُمرَّر من `alignment.ts` ليبقى هذا الملفُّ غيرَ مرتبطٍ
 * بتحليل الكلمة: يُرجع شارةَ الراء لكلمةٍ بفهرسها، أو `null`.
 */
export function findRaaSites(
  script: string,
  words: [number, number][],
  optional: number,
  raaOf: (wordIndex: number) => { expect: EmphasisExpect; raaCount: number } | null,
  /** حكمُ الراء عند الوقف على الكلمة (`raaWaqfExpectOf`) */
  waqfOf?: (wordIndex: number) => { expect: EmphasisExpect; raaCount: number } | null,
): EmphasisSite[] {
  const syms = [...script];
  const out: EmphasisSite[] = [];
  words.forEach(([a, b], w) => {
    const wordIndex = w - optional;
    if (wordIndex < 0 || a < 0) return;
    const info = raaOf(wordIndex);
    if (!info) return;
    /**
     * الراءُ المشدَّدة يكتبها الرسمُ الصوتيُّ راءين («شَررِ»)، فتُعدّ الراءاتُ
     * المتتاليةُ راءً واحدة كما في الرسم. وكانت تُسقَط قبلُ لاختلاف العدد،
     * فلم تُقَس ﴿شَرِّ﴾ قطّ.
     */
    const inScript: number[] = [];
    let runEnd = -1;
    for (let p = a; p < b; p++) {
      if (syms[p] !== 'ر') continue;
      if (p - 1 >= a && syms[p - 1] === 'ر') { runEnd = p; continue; }
      inScript.push(p);
      runEnd = p;
    }
    // الرسمان يجب أن يتّفقا في عدد الراءات، وإلّا فقد أُدغمت واحدةٌ فيُمتنع
    if (!inScript.length || inScript.length !== info.raaCount) return;
    const pos = inScript[0]; // `raRule` يحكم على أوّل راءٍ في الكلمة
    const next = syms[pos + 1];
    // ما بعد الراء إلى آخر الكلمة علاماتٌ فقط؟ فهي آخرُ حروفها
    const final = inScript.length === 1 && syms.slice(runEnd + 1, b).every((c) => MARKS_AFTER.has(c));
    const before = syms[pos - 1] ?? '';
    const prevVowel = pos - 1 >= a && SHORT_VOWELS.has(before) ? before : undefined;
    const prevCons = prevVowel ? syms[pos - 2] : undefined;
    const sakin = !(next != null && SHORT_VOWELS.has(next));
    const segPos = sakin ? pos - 1 : pos + 1;
    const haraka = syms[segPos] ?? '';
    if (!SHORT_VOWELS.has(haraka)) return;
    /**
     * الراءُ المتحرّكةُ حكمُها من حركتها نفسِها: مكسورةٌ فمرقَّقة، ومفتوحةٌ
     * أو مضمومةٌ فمفخَّمة — ولا حاجةَ فيها إلى نظرٍ فيما قبلها.
     *
     * وإنّما تُؤخذ من الرسم الصوتيّ لا من شارة `raRule`، لأنّ الشارةَ تَصِف
     * الوقفَ أيضًا: ﻿﴿نَصِيرࣰا﴾ و﴿وَنَذِيرࣰا﴾ راءٌ منوَّنةٌ بالفتح، فهي
     * موصولةً **مفخَّمةٌ** بفتحتها، وموقوفةً ساكنةٌ بعد ياءٍ فمرقَّقة. فتسمّيها
     * الشارةُ مرقَّقةً نظرًا إلى الوقف، والرسمُ الصوتيُّ يكتب التنوينَ أي
     * الوصل — فقياسُها على الترقيق خطأٌ، وقد ظهر ذلك في القياس: ٠٫٦١ و٠٫٦٥
     * وهما في مدى التفخيم (وسيطُه ٠٫٦٦).
     *
     * والساكنةُ وحدها تُؤخذ من الشارة، فحكمُها بما قبلها (كسرةٌ أصليّة ·
     * حاجزُ استعلاء · ياءٌ ساكنة) وذاك من اختصاص `raRule`.
     */
    const expect: EmphasisExpect = sakin
      ? info.expect
      : syms[pos + 1] === '\u0650'
        ? 'tarqeeq'
        : 'tafkheem';
    const wq = final && waqfOf ? waqfOf(wordIndex) : null;
    out.push({ wordIndex, pos, segPos, haraka, sakin, expect, final, prevVowel, prevCons, ...(wq ? { waqfExpect: wq.expect } : {}) });
  });
  return out;
}

/**
 * حدُّ تفخيم الراء المرقَّقة، على **آخر الحركة التي قبلها** (من ٨٠ إلى ٢٠
 * م.ث قبل الراء) مقسومًا على مسطرة تلك الحركة عند القارئ نفسه. فالراء
 * المفخَّمة تجرّ ما قبلها إلى الخلف فتنخفض صيغتُه الثانية، وهذا أثرُ
 * المخرج لا طبقةُ الصوت ولا جودةُ التسجيل، لأنّ القسمة على حركات القارئ
 * نفسِه في التسجيل نفسِه تُسقطهما.
 *
 * القياس (١٢ ديسمبر، بمسار المحرّك نفسه) بعد فتحةٍ وحدها، ولا استعلاءَ ولا راءَ قبلها
 * (الأرقامُ في scripts/fixtures/raa-heavy-sites.json، ويتحقّق منها test-emphasis):
 * - مرقَّقة عند ١٤ قارئًا متقنًا (١٣٨٥ تلاوة آية، ٢٠٧ مواضع): أدناها ٠٫٩٣.
 * - مفخَّمة عندهم (٥٢٥ موضعًا): ٧٨٪ منها تحت الحدّ، فهذا مدى حساسيته للمخرج.
 * - ومنها ٥٨ وقفًا على مثل «البشرِ» و«القمرِ»: مكسورةٌ وصلًا مفخَّمةٌ وقفًا،
 *   وكان حكمُ الوصل سيتّهم ٣٨ منها، فيُحكم عند الوقف بحكمه (`raaWaqfExpectOf`).
 * - «شَرِّ» التي فخّمها صاحبُ التطبيق عمدًا في الفلق: ٠٫٥٩–٠٫٦٦ (٤ مواضع)،
 *   والصحيحةُ منه ١٫٠١–١٫٨٠ (٢٦ موضعًا).
 * - على ٨ تشويهات لتسجيلاته (ضجيج، هاتف، خفض الصوت، صدى، رفع الطبقة
 *   وخفضها ٦٪): الصحيحة لا تنزل تحت ٠٫٩٢، والخطأ قد يفوت مع ضجيجٍ قويٍّ أو صدى.
 * والكسرةُ قبل الراء لا تُحكم بهذا الحدّ: المرقَّقة بعدها (٠٫٥٩–١٫٠٧) تتداخل
 * مع المفخَّمة (٠٫٤٥–١٫١٩). ولها حدٌّ ومقياسٌ خاصّان (`EMPH_HEAVY_ERR_KASRA`).
 */
export const EMPH_HEAVY_ERR = 0.84;
/** ما يُعدّ قياسًا سليمًا لآخر الحركة */
const APPROACH_RANGE: [number, number] = [700, 3000];

/** الصيغةُ الثانية لآخر الحركة قبل الراء، ونسبتُها إلى مسطرة تلك الحركة */
export function approachOf(
  align: CharAlignment,
  s: EmphasisSite,
  samples: Float32Array,
  sampleRate: number,
  rulers: Record<string, number>,
): { f2: number; ratio: number } | null {
  if (!s.prevVowel) return null;
  const ruler = rulers[s.prevVowel];
  if (!ruler) return null;
  const raa = align.spans.find((x) => x.pos === s.pos);
  const vow = align.spans.find((x) => x.pos === s.pos - 1);
  if (!raa || !vow || raa.prob < EMPH_MIN_PROB) return null;
  const got: number[] = [];
  for (let ms = raa.startMs - 80; ms <= raa.startMs - 20; ms += 10) {
    const { f2 } = formantsAt(samples, ms, sampleRate);
    if (f2 >= APPROACH_RANGE[0] && f2 <= APPROACH_RANGE[1]) got.push(f2);
  }
  if (got.length < 4) return null;
  got.sort((a, b) => a - b);
  const f2 = got[Math.floor(got.length / 2)];
  return { f2: Math.round(f2), ratio: f2 / ruler };
}

/**
 * حدُّ تفخيم الراء المرقَّقة **بعد كسرة**، وقد كان هذا الموضعُ لا يُحكم.
 *
 * المقياسُ ثلاثةٌ في الكسرة التي قبل الراء، ويُتّهم القارئ إذا نزلت **كلُّها**
 * تحت الحدّ (أكبرُها أدنى منه)، فلا يكفي واحدٌ منها:
 * - آخرُها (−٨٠ إلى −٢٠ م.ث) إلى مسطرة الكسرة عند القارئ،
 * - وأقصاه (−٤٠ إلى −١٠ م.ث) إلى المسطرة،
 * - وآخرُها إلى أوّلها في الكسرة نفسِها (٢٠–٥٠٪ منها): هبوطُ الصيغة الثانية
 *   داخل الحرف، فلا يتأثّر بالحرف الذي قبل الكسرة ولا بنطق القارئ للكسرة عامّة.
 *
 * وُضع الحدُّ من تلاوات المتقنين **وحدها** (١٤ قارئًا، ٩٧ موضعَ راءٍ مرقَّقةٍ
 * بعد كسرةٍ قِيست، ليس قبلها حرفُ استعلاء): أدنى قياسٍ عندهم ٠٫٦٠٥ (تستكثر
 * عند السديس)، ثم ٠٫٦٨ و٠٫٧١. فالحدُّ ٠٫٥٨ تحت أدناهم.
 * والثمنُ معلوم: الراءُ المفخَّمة بحقٍّ بعد كسرةٍ عند المتقنين (مثل مرصاد)
 * وسيطُها ٠٫٧٨ ولا ينزل منها شيءٌ تحت الحدّ، فلا يُكشف إلا التفخيمُ الظاهر،
 * ويفوت الخفيف. والكسرةُ القصيرة (أقلُّ من ثلاث قراءاتٍ في أوّلها) لا تُقاس:
 * ثلثُ مواضع المتقنين. وذلك ما يقتضيه «ألّا يُظلم القارئ الصحيح».
 * والأرقام في scripts/fixtures/raa-kasra-sites.json ويتحقّق منها test-emphasis.
 */
export const EMPH_HEAVY_ERR_KASRA = 0.58;

/** وسيطُ الصيغة الثانية بين زمنين (خطوةٌ ٥ م.ث)، أو ٠ إن قلّت القراءاتُ السليمة */
function f2Between(samples: Float32Array, a: number, z: number, sampleRate: number): number {
  const got: number[] = [];
  for (let ms = a; ms <= z; ms += 5) {
    const { f2 } = formantsAt(samples, ms, sampleRate);
    if (f2 >= APPROACH_RANGE[0] && f2 <= APPROACH_RANGE[1]) got.push(f2);
  }
  if (got.length < 3) return 0;
  got.sort((x, y) => x - y);
  return got[Math.floor(got.length / 2)];
}

/** مقاييسُ الكسرة قبل الراء (انظر `EMPH_HEAVY_ERR_KASRA`) */
export interface KasraApproach {
  /** آخرُ الكسرة إلى مسطرتها */
  app: number;
  /** أقصاها إلى مسطرتها */
  late: number;
  /** آخرُها إلى أوّلها */
  drop: number;
  /** صيغةُ آخرها (هرتز) */
  f2: number;
}

export function kasraApproachOf(
  align: CharAlignment,
  s: EmphasisSite,
  samples: Float32Array,
  sampleRate: number,
  rulers: Record<string, number>,
): KasraApproach | null {
  if (s.prevVowel !== '\u0650') return null;
  const ruler = rulers['\u0650'];
  if (!ruler) return null;
  const raa = align.spans.find((x) => x.pos === s.pos);
  const vow = align.spans.find((x) => x.pos === s.pos - 1);
  if (!raa || !vow || raa.prob < EMPH_MIN_PROB) return null;
  const vd = vow.endMs - vow.startMs;
  const app = f2Between(samples, raa.startMs - 80, raa.startMs - 20, sampleRate);
  const late = f2Between(samples, raa.startMs - 40, raa.startMs - 10, sampleRate);
  const early = f2Between(samples, vow.startMs + 0.2 * vd, vow.startMs + 0.5 * vd, sampleRate);
  if (!app || !late || !early) return null;
  return { app: app / ruler, late: late / ruler, drop: app / early, f2: Math.round(app) };
}

/** أفُخِّمت راءٌ حكمُها الترقيقُ بعد كسرة؟ (`EMPH_HEAVY_ERR_KASRA`) */
export function judgeHeavyKasra(s: EmphasisSite, expectHere: EmphasisExpect, m: KasraApproach): boolean {
  if (expectHere !== 'tarqeeq') return false;
  if (s.prevVowel !== '\u0650') return false;
  if (!s.prevCons || ISTI_LA.has(s.prevCons) || s.prevCons === 'ر') return false;
  if (!(m.app > 0 && m.late > 0 && m.drop > 0)) return false;
  return Math.max(m.app, m.late, m.drop) < EMPH_HEAVY_ERR_KASRA;
}

/**
 * أفُخِّمت راءٌ حكمُها الترقيقُ في الصيغة التي قُرئت بها؟ لا يُحكم إلا حيث
 * انفصل التوزيعان: فتحةٌ قبل الراء مباشرةً، وليس قبلها حرفُ استعلاءٍ ولا راء.
 */
export function judgeHeavy(s: EmphasisSite, expectHere: EmphasisExpect, approachRatio: number): boolean {
  if (expectHere !== 'tarqeeq') return false;
  if (s.prevVowel !== '\u064E') return false;
  if (!s.prevCons || ISTI_LA.has(s.prevCons) || s.prevCons === 'ر') return false;
  return approachRatio < EMPH_HEAVY_ERR;
}

/**
 * قياسُ مواضع الراء ونسبةُ كلٍّ منها إلى مسطرة حركته.
 * ولا يُحكم إلا على **الراء الساكنة المفخَّمة**: تأكيدٌ أو امتناع.
 */
export function measureEmphasis(
  align: CharAlignment,
  sites: EmphasisSite[],
  script: string,
  samples: Float32Array,
  sampleRate = 16000,
  /**
   * مسطرةٌ جاهزة. تُمرَّر في المعايرة حيث تلاواتُ المتقنين محفوظةٌ **آيةً
   * آية** من تلاوةٍ واحدةٍ متّصلة، فتُجمَع حركاتُ القارئ من آياته كلِّها
   * (وهو حالُ التلاوة الطويلة نفسُه: صوتٌ واحدٌ ومايكٌ واحد). وفي التطبيق
   * تُحسب من التسجيل وحدَه.
   */
  rulersOverride?: Record<string, number>,
): EmphasisMeasure[] {
  if (!sites.length) return [];
  const rulers = rulersOverride ?? vowelRuler(align, script, samples, sampleRate);
  const out: EmphasisMeasure[] = [];
  for (const s of sites) {
    /** أعند وقفٍ هذه الراء؟ آخرُ الكلام أو بعدها سكتةٌ نصفُ ثانيةٍ فأكثر */
    const self = align.spans.find((x) => x.pos === s.pos);
    const nxt = align.spans.find((x) => x.pos === s.pos + 1);
    const atEnd = !nxt || (self ? nxt.startMs - self.endMs >= 500 : false);
    const expectHere: EmphasisExpect = atEnd && s.final ? (s.waqfExpect ?? s.expect) : s.expect;
    const kas = kasraApproachOf(align, s, samples, sampleRate, rulers);
    const app = kas ? { f2: kas.f2, ratio: Math.max(kas.app, kas.late, kas.drop) } : approachOf(align, s, samples, sampleRate, rulers);
    const heavy = kas ? judgeHeavyKasra(s, expectHere, kas) : !!app && judgeHeavy(s, expectHere, app.ratio);
    const ruler = rulers[s.haraka];
    const sp = align.spans.find((x) => x.pos === s.segPos);
    const f2 = ruler && sp && sp.prob >= EMPH_MIN_PROB ? robustF2(samples, sp.startMs, sp.endMs, sampleRate, s.haraka) : 0;
    // يُسجَّل الموضعُ إن قِيس أحدُ الأمرين، ليُعرف ما فُحص ولم يُتّهم
    if (!f2 && !app) continue;
    const ratio = f2 ? f2 / ruler : 0;
    /** الموضعُ الذي انفصل توزيعُه فجاز الاتّهامُ فيه */
    const judgeable = !s.sakin && !atEnd && s.haraka === '\u064E' && s.expect === 'tafkheem';
    const verdict: EmphasisMeasure['verdict'] = heavy
      ? 'heavy'
      : !f2
        ? 'unknown'
        : judgeable && ratio >= EMPH_TARQEEQ_ERR
        ? 'long'
        : s.expect === 'tafkheem' && ratio <= EMPH_TAFKHEEM_OK
          ? 'ok'
          : 'unknown';
    out.push({
      ...s, f2, ruler: Math.round(ruler ?? 0), ratio: Math.round(ratio * 1000) / 1000, atEnd, verdict, expectHere,
      ...(app ? { approach: app.f2, approachRatio: Math.round(app.ratio * 1000) / 1000 } : {}),
    });
  }
  return out;
}
