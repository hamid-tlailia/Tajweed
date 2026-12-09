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
  /** حكمُ الرسم: تفخيمٌ أو ترقيقٌ أو يجوز الوجهان */
  expect: EmphasisExpect;
}

export interface EmphasisMeasure extends EmphasisSite {
  f2: number;
  /** مسطرةُ هذه الحركة عند هذا القارئ في هذا التسجيل (هرتز) */
  ruler: number;
  /** النسبةُ إليها */
  ratio: number;
  /** أعند وقفٍ هذه الراء؟ (آخرُ الكلام أو بعدها سكتةٌ نصفُ ثانيةٍ فأكثر) */
  atEnd: boolean;
  /**
   * `ok` تأكيدُ تفخيمٍ ظاهر · `long` ترقيقُ راءٍ مفخَّمة · `unknown` امتناع.
   * ولا اتّهامَ إلا في الراء المتحرّكة المفتوحة في الوصل.
   */
  verdict: 'ok' | 'long' | 'unknown';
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
): EmphasisSite[] {
  const syms = [...script];
  const out: EmphasisSite[] = [];
  words.forEach(([a, b], w) => {
    const wordIndex = w - optional;
    if (wordIndex < 0 || a < 0) return;
    const info = raaOf(wordIndex);
    if (!info) return;
    const inScript = [];
    for (let p = a; p < b; p++) if (syms[p] === 'ر') inScript.push(p);
    // الرسمان يجب أن يتّفقا في عدد الراءات، وإلّا فقد أُدغمت واحدةٌ فيُمتنع
    if (!inScript.length || inScript.length !== info.raaCount) return;
    const pos = inScript[0]; // `raRule` يحكم على أوّل راءٍ في الكلمة
    const next = syms[pos + 1];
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
    out.push({ wordIndex, pos, segPos, haraka, sakin, expect });
  });
  return out;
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
    const ruler = rulers[s.haraka];
    if (!ruler) continue;
    const sp = align.spans.find((x) => x.pos === s.segPos);
    if (!sp || sp.prob < EMPH_MIN_PROB) continue;
    const f2 = robustF2(samples, sp.startMs, sp.endMs, sampleRate, s.haraka);
    if (!f2) continue;
    const ratio = f2 / ruler;
    /** أعند وقفٍ هذه الراء؟ آخرُ الكلام أو بعدها سكتةٌ نصفُ ثانيةٍ فأكثر */
    const self = align.spans.find((x) => x.pos === s.pos);
    const nxt = align.spans.find((x) => x.pos === s.pos + 1);
    const atEnd = !nxt || (self ? nxt.startMs - self.endMs >= 500 : false);
    /** الموضعُ الذي انفصل توزيعُه فجاز الاتّهامُ فيه */
    const judgeable = !s.sakin && !atEnd && s.haraka === '\u064E' && s.expect === 'tafkheem';
    const verdict: EmphasisMeasure['verdict'] =
      judgeable && ratio >= EMPH_TARQEEQ_ERR
        ? 'long'
        : s.expect === 'tafkheem' && ratio <= EMPH_TAFKHEEM_OK
          ? 'ok'
          : 'unknown';
    out.push({ ...s, f2, ruler: Math.round(ruler), ratio: Math.round(ratio * 1000) / 1000, atEnd, verdict });
  }
  return out;
}
