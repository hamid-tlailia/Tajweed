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
/** حروفُ الاستعلاء — تُستثنى حركاتُها من المسطرة لأنّها مفخَّمةٌ بذاتها */
const ISTI_LA = new Set(['خ', 'ص', 'ض', 'ط', 'ظ', 'غ', 'ق']);
/** أدنى عددِ حركاتٍ محيَّدةٍ تُبنى عليها مسطرةُ الحركة */
export const EMPH_MIN_RULER = 8;
/** حدُّ تأكيد التفخيم: نسبةُ F2 إلى مسطرة الحركة */
export const EMPH_TAFKHEEM_OK = 0.9;
/** أدنى ثقةِ محاذاةٍ يُقاس معها مقطعُ الحركة */
const EMPH_MIN_PROB = 0.4;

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
  /** `ok` تأكيدُ تفخيمٍ ظاهر، و`unknown` امتناع. ولا اتّهامَ بعد. */
  verdict: 'ok' | 'unknown';
}

/**
 * مسطرةُ القارئ لكلِّ حركة: وسيطُ F2 في الحركات القصيرة التي لا تجاور
 * مُفخَّمًا (حرفَ استعلاءٍ أو راءً أو لامَ جلالة).
 */
export function vowelRuler(align: CharAlignment, script: string, samples: Float32Array, sampleRate = 16000): Record<string, number> {
  const syms = [...script];
  const byHaraka: Record<string, number[]> = {};
  for (const sp of align.spans) {
    const c = syms[sp.pos];
    if (!SHORT_VOWELS.has(c) || sp.prob < 0.5) continue;
    const prev = syms[sp.pos - 1] ?? '';
    const next = syms[sp.pos + 1] ?? '';
    if (ISTI_LA.has(prev) || ISTI_LA.has(next) || prev === 'ر' || next === 'ر') continue;
    if (prev === 'ل' && syms[sp.pos - 2] === 'ل') continue; // لامُ الجلالة
    const { f2 } = formantsAt(samples, (sp.startMs + sp.endMs) / 2, sampleRate);
    if (f2 > 0) (byHaraka[c] ??= []).push(f2);
  }
  const out: Record<string, number> = {};
  for (const [h, v] of Object.entries(byHaraka)) {
    if (v.length < EMPH_MIN_RULER) continue;
    const s = [...v].sort((a, b) => a - b);
    out[h] = s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
  }
  return out;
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
): EmphasisMeasure[] {
  if (!sites.length) return [];
  const rulers = vowelRuler(align, script, samples, sampleRate);
  const out: EmphasisMeasure[] = [];
  for (const s of sites) {
    const ruler = rulers[s.haraka];
    if (!ruler) continue;
    const sp = align.spans.find((x) => x.pos === s.segPos);
    if (!sp || sp.prob < EMPH_MIN_PROB) continue;
    const { f2 } = formantsAt(samples, (sp.startMs + sp.endMs) / 2, sampleRate);
    if (!f2) continue;
    const ratio = f2 / ruler;
    const verdict: 'ok' | 'unknown' = s.expect === 'tafkheem' && ratio <= EMPH_TAFKHEEM_OK ? 'ok' : 'unknown';
    out.push({ ...s, f2, ruler: Math.round(ruler), ratio: Math.round(ratio * 1000) / 1000, verdict });
  }
  return out;
}
