/**
 * قياسُ أحكام التجويد **من الصوت نفسه** — الطبقةُ التي كانت ناقصة.
 *
 * كان الحكمُ على الغُنّة والقلقلة يُستخرج من زمن الكلمة كلِّها: تُضاف حركتا
 * الغُنّة وخمسٌ وأربعون ملّي ثانيةً للقلقلة إلى الزمن المتوقَّع، ثم يُقاس زمنُ
 * الكلمة إليه. وهذا لا يكشف شيئًا:
 *   • من ترك الغُنّة وأبطأ في المدّ بعدها خرج زمنُ الكلمة في مقداره فأُجيز؛
 *   • والقلقلةُ خمسٌ وأربعون ملّي ثانية، وهي دون أيّ سماحٍ في قياس الكلمة،
 *     فتركُها لا يُغيّر الحكم أصلًا.
 *
 * فهنا يُقاس كلُّ حكمٍ في موضعه:
 *   • **الغُنّة** صوتٌ أنفيٌّ مجهور: طاقتُه محتشدةٌ دون ٤٠٠ هرتز، وما فوق
 *     الكيلوهرتز فيه ضعيفٌ (مضادُّ الرنين الأنفيّ)، ويدوم حركتين. فيُبحث عن
 *     أطولِ امتدادٍ أنفيٍّ متّصلٍ داخل الكلمة ويُقاس زمنُه.
 *   • **القلقلة** انفجارُ حرفٍ ساكنٍ من (قطب جد): إطباقٌ يَخفت فيه الصوت، ثم
 *     انفجارٌ قصيرٌ عريضُ الطيف. فيُبحث عن الخفوت ثم الانفجار بعده.
 *
 * وقاعدةُ هذه الطبقة: **ما لم يُقَس لم يُحكم به**. فإن كان الدليلُ الصوتيّ
 * ضعيفًا (ضجيجٌ، أو نطاقٌ ضيّق، أو حدودُ كلمةٍ غيرُ موثوقة) رُدَّت الحالُ
 * `unknown` ولم يُنسب إلى القارئ خطأ — فالإنذارُ الكاذب في تطبيقٍ قرآنيٍّ
 * أضرُّ من فوات خطأ.
 *
 * ============================ ما قيس فعلًا ============================
 * عُوير هذا الكاشفُ على تلاواتِ ثلاثةٍ من المتقنين (الحصري والمنشاوي وعبد
 * الباسط): ٢٦٤ آيةً مُرّرت على المحرّك كما يُمرَّر تسجيلُ المستعمل، فخرج منها
 * **١١١٢ موضعَ قياس** (٢٤٣ موضعَ غُنّةٍ و٩٠٥ مواضعَ لا غُنّةَ فيها، و٢١٦ موضعَ
 * قلقلةٍ عند الوقف و٤٨ موضعًا بلا قلقلة). وهذه التلاواتُ صحيحةٌ بيقين، فكلُّ
 * موضعٍ منها حقيقةٌ مرجعية. والنتيجةُ بصراحة:
 *
 *   • زمنُ الصوت الأنفيّ: وسيطُه في مواضع الغُنّة ١٦٠ م.ث، وفي المواضع التي
 *     لا غُنّةَ فيها يبلغ المئينُ ٩٥ أربعَ مئةٍ وعشرين. فالتوزيعان متداخلان
 *     تداخلًا شديدًا: أفضلُ فصلٍ وجدناه حساسيةُ ٤٥٪ مع نوعيّةِ ٨٣٪.
 *   • وانفجارُ القلقلة: وسيطُه في مواضع القلقلة ٣٫٦ ديسيبل، وفي المواضع التي
 *     لا قلقلةَ فيها ٢٫٦ — ولو أُرسي القياسُ على آخر الصوت يقينًا لم يتحسّن
 *     (حساسية ٢٨٪ عند نوعيّةِ ٩٨٪).
 *
 * فالخلاصةُ المقيسة: **طاقةُ النُّطُق على نافذةٍ بحجم الكلمة لا تكفي لقياس
 * هذين الحكمين**، لا للاتّهام ولا للتأكيد الواسع. وعتبتا التأكيد هنا (٤٢٠ م.ث
 * للغُنّة و١٦ ديسيبل للقلقلة) هما المئينُ ٩٥ من المواضع السالبة: فالتأكيدُ
 * حين يقع يكون له معنى، وهو يقع في ٢٦٪ من مواضع الغُنّة و٧٪ من مواضع القلقلة.
 *
 * فلذلك **لا يُتَّهم القارئ بهذه الطبقة البتّة**: تُؤكَّد الموافقةُ حيث يكون
 * الدليلُ قاطعًا، وما سواه يُردّ «لم يتبيّن». والحكمُ القاطع على هذه الأحكام
 * يحتاج محاذاةً على مستوى الحرف (ليُقاس الصوتُ عند النون والميم نفسِهما لا في
 * الكلمة كلِّها) ومجموعةَ تسجيلاتٍ مُصنَّفة — وكلاهما مذكورٌ في docs/ENGINE.md.
 */

import { spectralFrames, type SpectralFrame } from './dsp';
import { HARAKA_MS } from './tajweed';
import type { WordAlignment, WordTajweed } from './types';

export type RuleVerdict = 'ok' | 'short' | 'missing' | 'long' | 'unknown';

/**
 * الحالاتُ الثلاثُ التي يُعرَض بها كلُّ حكم، لا رابعَ لها:
 *
 *   `error`        خطأٌ مؤكَّدٌ بالدليل (نقصٌ أو زيادة)
 *   `correct`      أداءٌ صحيحٌ مؤكَّدٌ بالدليل
 *   `insufficient` لا دليلَ كافٍ، فيُمتنع عن الحكم
 *
 * و`unknown` ليست ﻿«لا شيء» بل **امتناعٌ مقصود**: الموضعُ مقيسٌ والدليلُ
 * دونَ ما يكفي للجزم في أيِّ الجهتين. ولا يُنقَص بها من الدرجة شيء.
 */
export type RuleState = 'error' | 'correct' | 'insufficient';

/** الحالةُ المعروضةُ من الحكم المقيس */
export function ruleState(v: RuleVerdict): RuleState {
  if (v === 'missing' || v === 'short' || v === 'long') return 'error';
  if (v === 'ok') return 'correct';
  return 'insufficient';
}

export interface RuleMeasurement {
  /** فهرسُ الكلمة في الآية */
  index: number;
  word: string;
  /** بابُ الحكم المقيس */
  rule: 'ghunna' | 'qalqala' | 'madd';
  /** عنوانُ الحكم كما يُعرض (غُنّة الإخفاء، قلقلة كبرى…) */
  label: string;
  verdict: RuleVerdict;
  /** الحالةُ المعروضة: خطأٌ مؤكَّد · أداءٌ صحيح · امتناعٌ لضعف الدليل */
  state: RuleState;
  /** ما قِيس (م.ث) — الغُنّةُ زمنُها، والقلقلةُ قوّةُ انفجارها بالديسيبل */
  measured: number;
  /** المنتظر (م.ث للغُنّة والمدّ) */
  expected: number;
  /** ثقةُ القياس (٠..١) — دون العتبة لا يُحكم */
  confidence: number;
  /** جملةٌ تُعرض للقارئ */
  note: string;
}

/** حدودُ القياس — مُعايَرةٌ على إشاراتٍ مُركَّبة، وتُراجَع على تسجيلاتٍ حقيقية */
export const AC = {
  /** الغُنّة حركتان */
  GHUNNA_HARAKAT: 2,
  /**
   * أدنى زمنٍ أنفيٍّ تُؤكَّد به الغُنّة (م.ث) — فوق أعلى ما قِيس في كلمةٍ لا
   * غُنّةَ فيها على تلاوةٍ صحيحة (١٣٠ م.ث) بهامشٍ واسع.
   */
  GHUNNA_CONFIRM_MS: 420,
  /** وما دون هذا لا يُحكم به شيءٌ أصلًا: يُقال «لم يتبيّن» */
  GHUNNA_UNCLEAR_MS: 420,
  /**
   * علامةُ الصوت الأنفيّ (معايَرةٌ على تلاوة الحصري):
   *   • طاقةُ ما دون ٤٠٠ هرتز تعلو طاقةَ ٤٠٠–١٠٠٠ بثلاثة ديسيبل فأكثر
   *     (فالمُرنّةُ الأنفيّة قطبٌ منخفضٌ وصفرٌ فوقه، وهو ما يميّزها من الضمّة
   *     والواو — وكلتاهما منخفضةُ الرنين أيضًا لكن بلا هذا الانحدار)؛
   *   • وتعلو طاقةَ ١–٢٫٥ ك.هرتز بثلاثة ديسيبل فأكثر؛
   *   • والإطارُ مجهورٌ مسموع.
   */
  NASAL_LOW_OVER_LOWMID_DB: 3,
  NASAL_LOW_OVER_MID_DB: 3,
  /** أدنى طاقةٍ (نسبةً إلى ذروة الكلمة) يُنظر معها في الإطار */
  NASAL_MIN_LEVEL: 0.12,
  /** ومع ذلك لا بدّ أن يكون الإطارُ مجهورًا */
  NASAL_VOICING: 0.35,
  /** أدنى ارتفاعٍ مفاجئٍ (dB) تُؤكَّد به القلقلة — ولا يُتَّهم بدونه */
  QALQALA_CONFIRM_DB: 16,
  /** أقصى زمنٍ بين الإطباق والانفجار (م.ث) */
  QALQALA_GAP_MS: 140,
  /** أدنى ثقةٍ يُحكم معها */
  MIN_CONFIDENCE: 0.5,
  /** أقصرُ امتدادٍ أنفيٍّ يُعتدّ به (م.ث) */
  MIN_NASAL_RUN_MS: 40,
} as const;

const dB = (v: number) => 10 * Math.log10(Math.max(v, 1e-15));

/** الإطارُ غُنّة: مجهورٌ مسموع، وطيفُه ينحدر من النطاق الأدنى انحدارَ المُرنّة الأنفيّة */
function isNasal(f: SpectralFrame, floor: number): boolean {
  if (f.rms < floor) return false;
  if (f.voicing < AC.NASAL_VOICING) return false;
  return (
    dB(f.low) - dB(f.lowMid) >= AC.NASAL_LOW_OVER_LOWMID_DB &&
    dB(f.low) - dB(f.mid) >= AC.NASAL_LOW_OVER_MID_DB
  );
}

/**
 * أطولُ امتدادٍ أنفيٍّ متّصلٍ داخل مقطعٍ من الصوت (م.ث)، مع ثقةِ القياس.
 * يُسمح بإطارٍ واحدٍ غيرِ أنفيٍّ داخل الامتداد (انتقالُ الصوت لا يقطع الغُنّة).
 */
export function longestNasalRun(
  samples: Float32Array,
  startMs: number,
  endMs: number,
  sr = 16000,
): { ms: number; confidence: number; frames: number } {
  return longestNasalRunOf(spectralFrames(samples, (startMs / 1000) * sr, (endMs / 1000) * sr, sr));
}

/** اللبُّ نفسُه على إطاراتٍ محسوبةٍ سلفًا — تستعمله الاختبارات على تسجيلاتٍ محفوظة */
export function longestNasalRunOf(frames: SpectralFrame[]): { ms: number; confidence: number; frames: number } {
  if (frames.length < 3) return { ms: 0, confidence: 0, frames: frames.length };
  const peak = Math.max(...frames.map((f) => f.rms));
  const floor = Math.max(1e-5, peak * AC.NASAL_MIN_LEVEL);

  let best = 0;
  let cur = 0;
  let slack = 0;
  for (const f of frames) {
    if (isNasal(f, floor)) {
      cur++;
      slack = 0;
    } else if (cur > 0 && slack === 0) {
      slack = 1;
      cur++;
    } else {
      best = Math.max(best, cur - slack);
      cur = 0;
      slack = 0;
    }
  }
  best = Math.max(best, cur - slack);
  const hop = frames.length > 1 ? frames[1].tMs - frames[0].tMs : 10;
  const ms = best * hop;
  // الثقة: كلّما كان المقطعُ مسموعًا وطويلًا كفايةً كان القياسُ أوثق
  const voiced = frames.filter((f) => f.rms >= floor).length / frames.length;
  const confidence = Math.max(0, Math.min(1, voiced * (frames.length >= 8 ? 1 : frames.length / 8)));
  return { ms, confidence, frames: frames.length };
}

/**
 * كشفُ انفجار القلقلة: خفوتٌ (إطباق) يتبعه ارتفاعٌ مفاجئٌ عريضُ الطيف.
 * يُرجَع أعلى ارتفاعٍ وُجد (dB) وزمنُه، فإن لم يوجد فالارتفاعُ صفر.
 */
export function detectBurst(
  samples: Float32Array,
  startMs: number,
  endMs: number,
  sr = 16000,
): { db: number; atMs: number | null; confidence: number } {
  return detectBurstOf(spectralFrames(samples, (startMs / 1000) * sr, (endMs / 1000) * sr, sr));
}

/** اللبُّ نفسُه على إطاراتٍ محسوبةٍ سلفًا */
export function detectBurstOf(frames: SpectralFrame[]): { db: number; atMs: number | null; confidence: number } {
  if (frames.length < 4) return { db: 0, atMs: null, confidence: 0 };
  const db = (v: number) => 20 * Math.log10(Math.max(v, 1e-9));
  const peak = Math.max(...frames.map((f) => f.rms));
  const closure = peak * 0.18; // عتبةُ الإطباق: خفوتٌ بيّنٌ دون الذروة
  let bestDb = 0;
  let at: number | null = null;
  for (let i = 1; i < frames.length; i++) {
    if (frames[i - 1].rms > closure) continue; // لا إطباقَ قبل هذا الإطار
    // ابحث عن انفجارٍ خلال النافذة المسموح بها
    for (let j = i; j < frames.length && frames[j].tMs - frames[i - 1].tMs <= AC.QALQALA_GAP_MS; j++) {
      const rise = db(frames[j].rms) - db(frames[i - 1].rms);
      // الانفجارُ عريضُ الطيف: فيه نصيبٌ ظاهرٌ فوق ٢٫٥ كهرتز
      const broad = frames[j].high / (frames[j].low + frames[j].lowMid + frames[j].mid + frames[j].high + 1e-12);
      // يُحدّ الارتفاعُ بأربعين ديسيبل: الإطباقُ في تسجيلٍ حقيقيٍّ أرضيّةُ
      // ضجيجٍ لا صمتٌ رقميّ، فلا معنى لأرقامٍ خياليّة
      const capped = Math.min(40, rise);
      if (capped > bestDb && broad >= 0.05) {
        bestDb = capped;
        at = frames[j].tMs;
      }
    }
  }
  const voiced = frames.filter((f) => f.rms >= peak * 0.1).length / frames.length;
  return { db: bestDb, atMs: at, confidence: Math.max(0, Math.min(1, voiced + 0.25)) };
}

/* ------------------------------------------------------------------ */
/* تحديدُ موضع الحكم في الكلمة (الإرساء)                                */
/* ------------------------------------------------------------------ */

const DIACRITICS = /[\u064B-\u0652\u0670\u06D6-\u06ED\u0640]/g;
const bare = (w: string) => w.replace(DIACRITICS, '');
const QALQALA_LETTERS = new Set(['ق', 'ط', 'ب', 'ج', 'د']);

/**
 * نافذةُ قياس الغُنّة.
 *
 * موضعُ الغُنّة ليس الكلمةَ كلَّها: فغُنّةُ الإخفاء والإدغام والإقلاب على
 * النون الساكنة أو التنوين في **آخر** الكلمة وتمتدّ إلى أوّل ما بعدها، وغُنّةُ
 * المشدَّد في **وسطها**. وقياسُ الكلمة كلِّها يُدخل في الحساب حركاتٍ ومصوّتاتٍ
 * ليست من الغُنّة، فيضيع الفصلُ بين من أدّاها ومن تركها.
 */
function ghunnaWindow(word: string, startMs: number, endMs: number): { from: number; to: number } {
  const w = bare(word);
  const endsNasal = /[نم]$/.test(w) || /[ًٌٍ]$/.test(word);
  const span = Math.max(1, endMs - startMs);
  if (endsNasal) {
    // آخرُ الكلمة وما بعدها: الإخفاءُ يمتدّ على أوّل الحرف التالي
    return { from: endMs - Math.min(span * 0.55, 420), to: endMs + 260 };
  }
  // مشدَّدٌ في الوسط: يُترك طرفا الكلمة
  return { from: startMs + span * 0.15, to: endMs - span * 0.1 };
}

/**
 * نافذةُ قياس القلقلة: حرفُها آخرُ الكلمة في الكبرى، فتُقاس أواخرُها وما بعدها
 * قليلًا (ينتهي النَّفَس بعد الانفجار)، وأمّا الصغرى فوسطُ الكلمة.
 */
function qalqalaWindow(word: string, startMs: number, endMs: number, kubra: boolean): { from: number; to: number } {
  const span = Math.max(1, endMs - startMs);
  if (kubra) return { from: Math.max(startMs, endMs - Math.min(span * 0.5, 360)), to: endMs + 420 };
  return { from: startMs + span * 0.2, to: endMs };
}

/** هل في أحكام الكلمة غُنّةٌ تُقاس؟ */
function ghunnaLabel(tj: WordTajweed): string | null {
  if (!tj.isGhunna) return null;
  return tj.ghunnaType ?? tj.rules.find((r) => /غُنّة|غُنَّة/.test(r.label))?.label ?? 'غُنّة';
}

/**
 * اسمُ الغُنّة التي يقع عليها موضعُ الرمز، من **رسم الكلمة** لا من الرمز.
 *
 * فالرسمُ الصوتيُّ لا يفرِّق بين حكمين يتَّحد رمزُهما: ﻿«۾» للإقلاب
 * والإخفاء الشفويِّ جميعًا، و﻿«ں» للإخفاء والإقلاب. وكان المحرَّكُ يأخذ
 * اسمَ الرمز إذا كان في الكلمة أكثرُ من غُنّة، فسمّى إقلابَ ﴿لَيُنۢبَذَنَّ﴾
 * ﻿«غُنّةَ الإخفاء الشفويّ» — وهو خطأُ إسنادٍ في الاسم وإن صحَّ الموضعُ
 * والقياس. والصوابُ أن يُنتقى من أحكام الكلمة ما يوافق بابَ الرمز.
 */
export function ghunnaLabelOf(name: string, tj: WordTajweed | undefined): string | null {
  const all = (tj?.rules ?? []).map((r) => r.label).filter((l) => /غُنّة|غُنَّة/.test(l));
  if (!all.length) return null;
  /** ما يُقبل لكلِّ بابٍ من أبواب الرموز، مرتَّبًا بالأخصِّ فالأعمّ */
  const want: Record<string, RegExp[]> = {
    ikhfa: [/الإقلاب/, /الإخفاء(?!\s*الشفوي)/],
    'ikhfa-shafawi': [/الإقلاب/, /الإخفاء\s*الشفوي/],
    'idgham-ghunna': [/الإدغام/],
    'shadda-ghunna': [/مَدِّية|مشدَّد|المشدَّد/],
  };
  for (const re of want[name] ?? []) {
    const hit = all.filter((l) => re.test(l));
    if (hit.length === 1) return hit[0];
  }
  // وإن لم يتبيّن: لا يُسمّى بالظنّ، فيُترك للاسم العامّ من `RULE_LABEL`
  return all.length === 1 ? all[0] : null;
}

/** هل في أحكام الكلمة قلقلةٌ تُقاس؟ وهل هي كبرى (في آخرها)؟ */
function qalqalaOf(tj: WordTajweed): { label: string; kubra: boolean } | null {
  const r = tj.rules.find((x) => /قَلْقَلَة/.test(x.label));
  if (!r) return null;
  return { label: r.label, kubra: /كبرى/.test(r.label) };
}

/**
 * قياسُ أحكام التلاوة على كلمات التسجيل.
 *
 * `audioOk` حكمُ طبقةِ صلاحية التسجيل: إن لم يكن التسجيلُ صالحًا فلا قياسَ
 * أصلًا (تُردّ قائمةٌ فارغة)، وإن كان «على ضعف» رُفعت عتبةُ الثقة.
 */
export function measureRules(
  samples: Float32Array,
  words: WordAlignment[],
  tjs: WordTajweed[],
  opts: {
    tempoScale: number;
    sampleRate?: number;
    audioQuality?: 'good' | 'fair' | 'unusable';
    /** فهارسُ الكلمات التي وقف عندها القارئ (من سكتات المحاذاة) */
    stops?: Set<number>;
  },
): RuleMeasurement[] {
  const sr = opts.sampleRate ?? 16000;
  if (opts.audioQuality === 'unusable' || !samples.length) return [];
  const strict = opts.audioQuality === 'fair' ? 0.7 : AC.MIN_CONFIDENCE;
  const out: RuleMeasurement[] = [];

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const tj = tjs[i];
    if (!tj) continue;
    const spanMs = Math.max(0, w.endMs - w.startMs);
    // كلمةٌ لم تُسمع أو حدُّها ضئيل: لا قياس
    if (spanMs < 80 || w.textHeard === false || w.status === 'silent') continue;

    /* ---------- الغُنّة ---------- */
    const gl = ghunnaLabel(tj);
    if (gl) {
      const expected = AC.GHUNNA_HARAKAT * HARAKA_MS * opts.tempoScale;
      const win = ghunnaWindow(w.word, w.startMs, w.endMs);
      const run = longestNasalRun(samples, Math.max(0, win.from), win.to, sr);
      /**
       * سياسةُ هذه الطبقة: تأكيدٌ أو امتناع، ولا اتّهام. فالفصلُ بين كلمات
       * الغُنّة وغيرِها ظاهرٌ في الطرف الأعلى وحده (انظر رأس الملفّ).
       */
      let verdict: RuleVerdict = 'unknown';
      if (run.confidence >= strict && run.ms >= AC.GHUNNA_CONFIRM_MS) verdict = 'ok';
      out.push({
        index: i,
        word: w.word,
        rule: 'ghunna',
        label: gl,
        verdict,
        state: ruleState(verdict),
        measured: Math.round(run.ms),
        expected: Math.round(expected),
        confidence: Math.round(run.confidence * 100) / 100,
        note:
          verdict === 'ok'
            ? `غُنّةٌ ظاهرةٌ في «${w.word}»: قِيس صوتٌ أنفيٌّ نحو ${Math.round(run.ms)} م.ث (مقدارُها حركتان ≈ ${Math.round(expected)} م.ث).`
            : `لم يتبيّن قياسُ الغُنّة في «${w.word}» — القياسُ الصوتيُّ لهذا الحكم لا يُثبت تركَه، فلا يُنسب إليك خطأ.`,
      });
    }

    /* ---------- القلقلة ---------- */
    const q = qalqalaOf(tj);
    /**
     * القلقلةُ الكبرى لا تكون إلا عند الوقف: فإن وصل القارئ فلا قلقلة أصلًا،
     * ولا يُسأل عنها. ومواضعُ الوقف تُعرف من سكتات المحاذاة.
     */
    const stopped = opts.stops ? opts.stops.has(i) : i === words.length - 1;
    if (q && (!q.kubra || stopped)) {
      const win = qalqalaWindow(w.word, w.startMs, w.endMs, q.kubra);
      const b = detectBurst(samples, Math.max(0, win.from), win.to, sr);
      let verdict: RuleVerdict = 'unknown';
      if (b.confidence >= strict && b.db >= AC.QALQALA_CONFIRM_DB) verdict = 'ok';
      out.push({
        index: i,
        word: w.word,
        rule: 'qalqala',
        label: q.label,
        verdict,
        state: ruleState(verdict),
        measured: Math.round(b.db * 10) / 10,
        expected: AC.QALQALA_CONFIRM_DB,
        confidence: Math.round(b.confidence * 100) / 100,
        note:
          verdict === 'ok'
            ? `قلقلةٌ ظاهرةٌ في «${w.word}» (انفجارٌ ${Math.round(b.db)} ديسيبل بعد الإطباق).`
            : `لم يتبيّن قياسُ القلقلة في «${w.word}» — وهذا لا يعني تركَها، فلا يُنسب إليك خطأ.`,
      });
    }
  }
  return out;
}

/** مُلخَّصٌ يُعرض في التقرير: كم حكمًا قِيس، وكم منه خولف، وكم تعذّر */
export function rulesSummary(list: RuleMeasurement[]): {
  measured: number;
  ok: number;
  violations: number;
  unknown: number;
} {
  return {
    measured: list.length,
    ok: list.filter((r) => r.verdict === 'ok').length,
    violations: list.filter((r) => r.verdict === 'short' || r.verdict === 'missing' || r.verdict === 'long').length,
    unknown: list.filter((r) => r.verdict === 'unknown').length,
  };
}

/* ================================================================== */
/* قياسُ الأحكام على رموزها (المحاذاة على مستوى الحرف)                  */
/* ================================================================== */

/**
 * عتباتُ الحكم على أحكام الأداء، مقيسةً إلى **مسطرة التلاوة نفسِها**
 * (زمنُ مدٍّ طبيعيٍّ = حركتان عند هذا القارئ في هذا التسجيل).
 *
 * مُعايَرةٌ على تلاوات المتقنين (مواضعُ صحيحةٌ بيقين) وعلى تلاواتٍ تُرك فيها
 * الحكمُ عمدًا بصوتٍ واحد:
 *
 *                        صحيحةٌ (متقنون + صاحب التطبيق)   متروكةٌ عمدًا
 *   غُنّةُ الإخفاء (ںںں)        ٣٫٠٩ – ٤٫٣٣                 ١٫٤٤ · ١٫٦٧
 *   غُنّةُ المشدَّد (نننن)      ٣٫٣٦ – ١١٫٨                  ١٫٨٩
 *   المدُّ بأربعة رموز         ١٫١٧ – ٦٫٧٣                  ٠٫٩٠
 *
 * فالعتباتُ دون أدنى الصحيح وفوق أعلى المتروك، وما بينهما يُردّ «لم يتبيّن».
 */
export const RULE_TH = {
  /**
   * الغُنَن: لكلِّ حكمٍ عتبتُه، لأنّ رموزَه تشمل من الصوت غيرَ ما تشمله رموزُ
   * أخيه — فالإخفاءُ الشفويّ ميمٌ شفويّةٌ قصيرةٌ بطبعها (وسيطُها ٢٫٢٩ من
   * مسطرة الحركتين) والإخفاءُ الحلقيُّ أطولُ منه (وسيطُه ٥٫٦٣). وعتبةُ
   * الاتّهام في كلٍّ منها **دون أدنى ما قيس عند المتقنين** بهامش، وعتبةُ
   * التأكيد عند أدناه. والأعدادُ مقيسةٌ على ٢٦٤ آيةً من ثلاث تلاوات متقنة
   * (قياسٌ أوّلُ قديم، بقي هنا سجلًّا؛ والقائمُ اليوم في الفقرة التالية):
   *
   *   الحكم          n    أدنى   وسيط   أقصى
   *   إخفاء          ٨١   ٣٫٢٦   ٥٫٦٣   ١٢٫٧
   *   إدغامٌ بغُنّة   ٣٦   ٣٫٢٥   ٧٫٩٢   ١١٫٠
   *   غُنّةُ المشدَّد ١٥٦  ٢٫٧٥   ٦٫٨٣   ١٥٫٢
   *   إخفاءٌ شفويّ   ١٢   ١٫٣٨   ٢٫٢٩   ٢٫٧١
   *   إظهار         ١٢٣  ٠٫٠٨   ٠٫٣٨   ٠٫٨٣
   */
  /**
   * عتباتُ الغُنّة لكلِّ حكمٍ على حِدَة، موضوعةٌ تحت **أدنى ما قيس عند
   * المتقنين** في الوصل (١٨٠٦ مواضع من ٨٢٥ تلاوة، ثقةٌ ≥ ٠٫٣؛ ملفُّ المعايرة
   * المعتمد في ١٥ ديسمبر، sha 9a12513c، بالمسطرة المعتمدة يومئذٍ):
   *   الإخفاء        أدنى ٣٫٠٧ · الخمسُ الأدنى ٣٫٧٤ · وسيط ٤٫٦٦ (n=408)
   *   الإخفاء الشفويّ أدنى ٢٫٩٤ · الخمسُ الأدنى ٣٫٦٢ · وسيط ٤٫٦٩ (n=485)
   *   الإدغام        أدنى ٣٫٠٦ · الخمسُ الأدنى ٣٫٤٣ · وسيط ٤٫٥٦ (n=257)
   *   المشدَّد       أدنى ٣٫٠٣ · الخمسُ الأدنى ٣٫٥٤ · وسيط ٥٫١١ (n=656)
   * (وكانت على الملفّ السابق بالمسطرة القديمة: ٢٫٨٣ و٢٫٥٩ و٢٫٦٧ و٢٫٦٧ أدنى؛
   * وأدنى الإدغام ٢٫٦٧ كان تحت عتبة الاتّهام ٢٫٧، وهو سببُ اعتماد المسطرة.
   * الجدولُ كاملًا في docs/validation/ruler-margins على فرع measure-fixes.)
   *
   * وكان الإخفاءُ الشفويُّ موضوعًا على ١٫٠ لأنّ المقيسَ قبلَ قياسِ الإطباق
   * المجهور كان ١٢ موضعًا فقط ووسيطُه ١٫٥١، فكان يتَّهم ١٢٫٤٪ من الصحيح.
   * ولمّا أُدخل زمنُ الإطباق في الغُنّة صار توزيعُه كسائر الغُنَن.
   */
  GHUNNA: {
    ikhfa: { missing: 2.4, short: 2.7, ok: 3.0 },
    'idgham-ghunna': { missing: 2.4, short: 2.7, ok: 3.0 },
    'shadda-ghunna': { missing: 2.3, short: 2.6, ok: 3.0 },
    'ikhfa-shafawi': { missing: 1.8, short: 2.0, ok: 3.0 },
  } as const,
  /**
   * الإظهار: الحكمُ فيه أن تُنطق النونُ أو الميمُ خالصةً **بلا غُنّة**، فلا
   * يُقاس نقصُها بل زيادتُها. وأقصى ما قيس عند المتقنين ٠٫٨٦، فالاتّهامُ
   * بزيادة الغُنّة من ١٫٥ (نحوَ ضِعفِ أقصاهم)، والتأكيدُ إلى ٠٫٩.
   */
  IZHAR_LONG: 1.5,
  IZHAR_OK: 0.9,
  /**
   * الإظهارُ يُكشف بثقة المحاذاة لا بالزمن — وهذا مقيسٌ على موجبٍ بشريٍّ
   * مصرَّحٍ به. فحكمُ الإظهار أن تُنطق النونُ أو الميمُ **بيّنةً خالصة**،
   * والنموذجُ يعرف البيّنةَ على اليقين: ثقتُه عند المتقنين (٦٣٨ موضعًا
   * موصولًا) وسيطُها ١٫٠٠ **وأدناها ٠٫٧١**. فإذا غُنَّ الحرفُ لم يبقَ
   * نونًا بيّنةً فتنهار الثقة: في تسجيلٍ زِيدت فيه الغُنّةُ عمدًا كانت
   * ٠٫٠٢ و٠٫١٤ — وزمنُ الحرف نفسُه لم يتغيّر (٢٠ و٤٠ م.ث كما في الصحيح)،
   * وإنّما انتقلت الغُنّةُ إلى الفجوة بعده: طالت من ٢٢٠ م.ث إلى ٤٦٠،
   * وارتفعت طاقتُها من −٩ د.ب إلى −٠٫٥.
   *
   * ولا يُقاس بالفجوة نفسِها: فجواتُ الإظهار عند المتقنين واسعةُ التوزيع
   * (مع الزمن: وسيط ١٫٧٥ وp90 ٢٫٧٦ وأقصى ٥٫٢٢)، فالخطأُ ٢٫٩–٣٫٣ داخلَها.
   * وأمّا الثقةُ فتفصل فصلًا تامًّا: ٠٫٧١ أدنى الصحيح في مقابل ٠٫١٤ أقصى
   * الخطأ. والحدُّ ٠٫٤ بينهما.
   */
  IZHAR_MIN_PROB: 0.4,
  /**
   * المدّ: نسبةُ المقيس إلى المنتظَر (رموزُه ÷ ٢) — دون هذا مقصور.
   *
   * وكان ٠٫٦ حين كان القياسُ يقف عند آخر نبرةٍ يُخرجها النموذج فيُنقص
   * المدَّ. فلمّا صار يمتدُّ إلى انقطاع الصائت ارتفع توزيعُ المتقنين كلُّه،
   * فرُفع الحدُّ معه **إلى موضعه نفسِه من التوزيع**: أدنى ما قِيس عند
   * المتقنين يومئذٍ (٤٣٧٢ موضعًا) ٠٫٦٨٨، والخطأُ المصرَّحُ به في ﴿إِنَّاۤ﴾
   * ٠٫٦٢٥ — فالحدُّ ٠٫٦٥ بينهما.
   *
   * وعلى الملفّ المعتمد في ١٥ ديسمبر بالمسطرة المعتمدة، والعدُّ على المحكوم
   * فيه وحده (ويُمتنع عن ٢٣٤ موضعًا من المنفصل وصلة الهاء الكبرى): أدنى
   * المتقنين ٠٫٧٣٧ على ٤١٣٩ موضعًا (﴿لَفِى﴾ ٣٢:١٠ لعبد الباسط، مدٌّ طبيعيٌّ
   * قبل خاءٍ مهموسة)، و﴿إِنَّاۤ﴾ ٠٫٥٨١. والحدُّ ٠٫٦٥ باقٍ بينهما لم يُمسّ،
   * وهامشُه ٠٫٠٨٧. والمدُّ قبل المهموس أقصرُ في النطق الصحيح نفسه، فذيلُ
   * هذا التوزيع منه: docs/validation/madd-before-mahmus.
   *
   * وليس هذا توسيعًا للاتّهام طلبًا للاستدعاء: الاتّهامُ الكاذبُ في المدّ
   * مقيسٌ بصفرٍ قبلَه وبعدَه، وهو اليوم صفرٌ على ٤١٣٩ موضعًا محكومًا فيه. وإنّما هو إبقاءُ الحدِّ حيث كان من
   * التوزيع بعد أن تغيّر مقياسُه — ولو تُرك على ٠٫٦ لصار حدًّا لمقياسٍ لم
   * يعد قائمًا.
   */
  MADD_SHORT_REL: 0.65,
  /** وفوقه: موفًّى (وما بينهما لم يتبيّن) */
  MADD_OK_REL: 0.75,
  /**
   * **المدُّ اللازم لا يُؤكَّد إلا إذا جاوز ضِعفَ مقداره المنتظَر.**
   *
   * مسطرةُ الحركتين (`paceUnit`) من محاذاةٍ ذاتِ خطوة ٢٠ م.ث، والحركةُ
   * القصيرةُ فيها ٤٠ م.ث في كلِّ تسجيلٍ تقريبًا، فتقف المسطرةُ عند سقفها
   * (١٦٠ م.ث) ولا تَتبع سرعةَ القارئ. فلا تفصل نسبةُ اللازم بين التامِّ
   * والمقصور: قصَره صاحبُ التطبيق عمدًا في ﴿ٱلضَّاۤلِّینَ﴾ فكانت ٣٫٦،
   * وأتمَّه فكانت ١٩٫٦؛ وعند المتقنين ١٢٫٠ و١٣٫٤ — و٢٫٠ للمنشاوي في
   * ﴿ءَاۤلۡـَٔـٰنَ﴾. فما بين حدِّ القصر وهذا الحدِّ لا يُقال فيه «موفًّى»
   * ولا «مقصور»، بل يُمتنع. وهذا الحدُّ لا يتّهم أحدًا: يُنقص التأكيدَ وحده.
   */
  LAZIM_OK_REL: 2,
  /** أدنى ثقةِ محاذاةٍ يُحكم معها */
  MIN_PROB: 0.3,
  /**
   * وفي الأحكام التي لم تُجرَّب عليها تلاوةٌ متعمَّدةُ الخطأ بعد (الإخفاءُ
   * الشفويُّ والإدغامُ والإظهار) تُشترط ثقةٌ أعلى، إذ لم يُقَس استدعاؤها —
   * فلا يُتَّهم بها إلا على محاذاةٍ واثقة.
   */
  MIN_PROB_UNPROVEN: 0.6,
  /**
   * القلقلةُ الكبرى (عند الوقف): عمقُ الإطباق بالديسيبل، ومعه نسبتُه إلى
   * وسيط إطباقِ قلقلات التلاوة نفسِها (`applyQalqalaRef`) — فمن قلقل في
   * تلاوته ثم تركها في موضعٍ شهد عليه سائرُ مواضعه، ولو كان مايكُه ضعيفًا.
   *
   * قِيس على ٢٢٤ موضعًا صحيحًا بيقين (الملفّ المعتمد في ١٥ ديسمبر): أدنى
   * الإطباق ٩٫٦ ديسيبل، وهو ﴿ٱلۡحَرِیقِ﴾ ٨٥:١٠ للحصريّ، دون الحدّ ١٠، وهو
   * الاتّهامُ الكاذبُ القائمُ الذي لم يُصلَح بعد؛ وتاليه ١١٫٠، والوسيط ٢١٫٣،
   * وأدنى النسبة ٠٫٤٤ (الموضعُ نفسُه) وتاليها ٠٫٥٢. وفي موضعين تُركت فيهما
   * القلقلةُ عمدًا: ٦٫٧ و٨٫٨ ديسيبل (نسبتهما ٠٫٣٦ و٠٫٤٧). فالحدَّان في الوسط
   * من الطرفين إلّا ذلك الموضع.
   */
  QALQALA_MISSING_DB: 10,
  QALQALA_REL_MISSING: 0.42,
  QALQALA_OK_DB: 14,
  /**
   * شاهدٌ ثانٍ للقلقلة الكبرى: الفتُّ الموضعيُّ (`insertion.ts`).
   *
   * وعلّتُه نقصٌ موثَّقٌ في المقياس الأوّل: ﴿وَقَبَ﴾ المتروكةُ عمدًا عمقُ
   * إطباقها ٢٦٫٣ د.ب، لأنّ الباءَ آخرُ الكلمة وبعدها وقفٌ طويل، فانحدارُ
   * الطاقة عند الوقف لا يُفرَّق عن انحدار القلقلة. وأمّا الفتُّ فيراها:
   * النموذجُ يسمع هناك باءً ساكنةً لا رمزَ قلقلة.
   *
   * وقِيس على ٢٩١ موضعَ قلقلةٍ كبرى عند المتقنين: فتُّ ٢٩٠ منها **صفرٌ**
   * وواحدٌ ٥٫٤٩، و﴿وَقَبَ﴾ ٨٫٦٢. (وفي الملفّ المعتمد في ١٥ ديسمبر ٢٢٤ موضعًا
   * صحيحًا بيقين، فتُّها كلُّها صفر.) فالحدُّ ٧ بينهما. ولا يُعمل به إلا في
   * الكبرى، فموضعٌ موصولٌ عند المنشاويِّ فتُّه ١٣٫٧ وهو صحيح.
   */
  QALQALA_FIT_MISSING: 7,
} as const;

/** الأحكامُ التي لم يُقَس استدعاؤها بعد على تلاوةٍ متعمَّدةِ الخطأ */
/**
 * أحكامٌ لم يُقَس كشفُها بعد، فلا تُتَّهم على ثقةِ محاذاةٍ ضعيفة.
 *
 * وقد خرج منها **الإخفاءُ الشفويُّ والإدغامُ والإظهار** لمّا وردت مواضعُ
 * بشريّةٌ مصرَّحٌ بتركها فيها: وكان هذا القيدُ هو الذي يمنع كشفَها —
 * فالإدغامُ المتروكُ عمدًا في أربعة مواضعَ نسبتُه ١٫٥٠–١٫٦٣ (والصحيحُ
 * ٤٫٠٠–٥٫٥٠) وثقتُه ٠٫٣٢–٠٫٦٤، فكان يُمتنع عن ثلاثةٍ منها لضعف الثقة.
 * وضعفُ الثقة ثَمَّ ليس جهلًا بل شهادةٌ: النموذجُ لا يسمع غُنّةً هناك.
 * ورفعُ القيد لا يُحدث اتّهامًا كاذبًا بالقياس: أدنى ما قِيس عند المتقنين
 * موصولًا ٢٫٩٤ للشفويّ و٣٫٠٦ للإدغام (الملفّ المعتمد في ١٥ ديسمبر)، وكلاهما
 * فوق عتبة الاتّهام.
 */
const UNPROVEN = new Set<string>([]);

/** حكمُ موضعٍ واحدٍ من مواضع الأداء */
export function judgeSite(s: {
  kind: 'ghunna' | 'qalqala' | 'madd' | 'izhar';
  name?: string;
  symbols: number;
  ratio: number;
  prob: number;
  /** القلقلةُ وحدها */
  dipDb?: number;
  dipRel?: number;
  kubra?: boolean;
  /** أقصى بُعدِ إطارٍ عن أحسن حرفٍ يسمعه النموذج (الفتُّ الموضعيّ) */
  fitPeak?: number;
  /** مدٌّ عارضٌ للسكون: ثلاثةُ أوجهٍ جائزة، فالمنتظَرُ أدناها */
  aaridh?: boolean;
  /** وقف القارئُ على الموضع (سكوتٌ غيرُ مجهور بعده أو آخرُ المقطع) */
  atPause?: boolean;
  /** مدٌّ جائزٌ منفصل (انظر `RuleSite.munfasil`) */
  munfasil?: boolean;
  /** القلقلة: قبل حرفها حرفُ مدّ (انظر `RuleSite.afterMadd`) */
  afterMadd?: boolean;
}): { verdict: RuleVerdict; expectedRatio: number } {
  const minProb = UNPROVEN.has(s.name ?? '') ? RULE_TH.MIN_PROB_UNPROVEN : RULE_TH.MIN_PROB;
  /**
   * أحكامُ الوصل لا تقع عند الوقف: التنوينُ يسقط فلا إخفاءَ ولا إدغام،
   * والنصُّ الصوتيُّ المرجعيُّ مكتوبٌ على الوصل. فإن وقف القارئُ على
   * الموضع فليس موضعَ حكمٍ أصلًا، ويُمتنع عنه.
   *
   * وهذا مقيس: ستّةُ مواضعِ إخفاءٍ عند المتقنين وقفوا عليها عند علامة ﻿«ۖ»
   * (شِیَعࣰاۖ · تُرَابࣰاۖ · بَـٰلِغَةࣱۖ) نسبتُها ١٫٠٠–١٫١٣ وهي في الوصل
   * ٢٫٨٣ فأكثر، فكانت تُتَّهم ظلمًا؛ ومثلُها جَاۤنࣱّ في المشدَّد.
   */
  if (s.atPause && (s.kind === 'ghunna' || s.kind === 'izhar')) {
    const th = RULE_TH.GHUNNA[(s.name ?? 'ikhfa') as keyof typeof RULE_TH.GHUNNA];
    return { verdict: 'unknown', expectedRatio: th ? th.ok : RULE_TH.IZHAR_OK };
  }
  if (s.kind === 'izhar') {
    /**
     * الإظهار: زيادةُ غُنّةٍ حيث لا غُنّة. ويُكشف بانهيار ثقة المحاذاة لا
     * بالزمن — انظر `IZHAR_MIN_PROB` ففيه القياسُ وعلّتُه. ويبقى الزمنُ
     * شاهدًا ثانيًا (`IZHAR_LONG`) وإن لم يُرصد به خطأٌ بعد.
     */
    const expectedRatio = RULE_TH.IZHAR_OK;
    // انهيارُ ثقة المحاذاة في حرفٍ حكمُه البيانُ = غُنّةٌ زِيدت عليه
    if (s.prob < RULE_TH.IZHAR_MIN_PROB) return { verdict: 'long', expectedRatio };
    if (s.prob < RULE_TH.MIN_PROB_UNPROVEN) return { verdict: 'unknown', expectedRatio };
    if (s.ratio >= RULE_TH.IZHAR_LONG) return { verdict: 'long', expectedRatio };
    if (s.ratio <= RULE_TH.IZHAR_OK) return { verdict: 'ok', expectedRatio };
    return { verdict: 'unknown', expectedRatio };
  }
  if (s.kind === 'ghunna') {
    const th = RULE_TH.GHUNNA[(s.name ?? 'ikhfa') as keyof typeof RULE_TH.GHUNNA] ?? RULE_TH.GHUNNA.ikhfa;
    const expectedRatio = th.ok;
    /**
     * ضعفُ ثقة المحاذاة في رموز الغُنّة ليس جهلًا بها، بل شهادةٌ أخرى: النموذجُ
     * لا يكاد يرى صوتًا أنفيًّا هناك. فإن انضمّ إليه قِصَرُ الزمن فالغُنّةُ
     * متروكةٌ يقينًا. وإنّما يُمتنع حين يكون الزمنُ وافيًا والثقةُ ضعيفة —
     * فذاك موضعُ الشكّ. وأمّا ما لم يُقَس استدعاؤه فلا يُتَّهم على ثقةٍ ضعيفة.
     */
    if (s.ratio < th.missing) {
      return UNPROVEN.has(s.name ?? '') && s.prob < minProb
        ? { verdict: 'unknown', expectedRatio }
        : { verdict: 'missing', expectedRatio };
    }
    if (s.prob < minProb) return { verdict: 'unknown', expectedRatio };
    if (s.ratio < th.short) return { verdict: 'short', expectedRatio };
    if (s.ratio >= th.ok) return { verdict: 'ok', expectedRatio };
    return { verdict: 'unknown', expectedRatio };
  }
  if (s.kind === 'madd') {
    /**
     * مدُّ اللِّين: رمزُه مشتركٌ مع الإدغام، والمحاذاةُ عليه ضعيفةُ الثقة في
     * أكثر ما قِيس (٦ من ٩ مواضعَ دون ٠٫٥٥)، فلا يُحكم عليه بعد.
     */
    if (s.name === 'madd-leen') return { verdict: 'unknown', expectedRatio: s.symbols / 2 };
    /**
     * **المدُّ العارضُ للسكون: ثلاثةُ أوجهٍ جائزةٍ لا وجهٌ واحد** — القصرُ
     * حركتان والتوسّطُ أربعٌ والإشباعُ ستّ. والنصُّ الصوتيُّ المرجعيُّ يكتب
     * وجهًا واحدًا، فمن قصَره وقد جاز له القصرُ كان يُتَّهم ظلمًا.
     *
     * وهذا سببُ **ستّةٍ من سبعة** اتّهاماتٍ كاذبةٍ في المدّ عند المتقنين،
     * كلُّها آخرُ آيةٍ وُقف عليها (یَعۡمَلُونَ · بَعِیدࣱ · تُكَذِّبُونَ ·
     * یَشۡعُرُونَ · قَاۤىِٕمُونَ · شَهِیدٌ) ونسبتُها ١٫٠٠–١٫١٧ — أي قصرٌ
     * تامٌّ جائز. وسببُ اتّهامٍ ثامنٍ في ﴿أَبَابِیلَ﴾ لم يُصرِّح صاحبُه
     * بتقصيره، وقِيس صائتُه من الصوت الخامِّ فكان ٣٧٠ م.ث — أطولَ من موضعٍ
     * آخرَ لم يُتَّهم (٣١٠).
     *
     * فالمنتظَرُ في العارض أدنى الجائز (حركتان) لا ما كُتب.
     */
    /**
     * **المنفصلُ عند حفص: القصرُ والتوسّطُ كلاهما صحيح** (القصرُ من طريق
     * الطيّبة، والتوسّطُ من الشاطبيّة)، فالمنتظَرُ أدناهما: حركتان. ولا
     * يُتَّهم بالقِصَر أصلًا — فالمتقنون أنفسُهم قِيس منفصلُهم ١٫٢٥ و١٫٣٨
     * (عبد الباسط في الفجر، المنشاوي في الروم)، وهو مقدارُ ما قصَره صاحبُ
     * التطبيق عمدًا في ﴿إِنَّاۤ﴾ (١٫٢٥). ولا يُحكم باختلاف المقدار بين
     * مواضعه في التلاوة الواحدة: قِيس عند المتقنين في السورة الواحدة ما بين
     * ١٫٦٢ و١٥ (المنشاوي في الزخرف)، فالقياسُ لا يفصل بعدُ.
     */
    if (s.munfasil) {
      const expectedRatio = 1;
      if (s.prob < RULE_TH.MIN_PROB) return { verdict: 'unknown', expectedRatio };
      return { verdict: s.ratio >= RULE_TH.MADD_OK_REL ? 'ok' : 'unknown', expectedRatio };
    }
    const expectedRatio = s.aaridh ? Math.min(1, s.symbols / 2) : s.symbols / 2;
    /**
     * المدُّ بخلاف الغُنّة: ضعفُ الثقة فيه علامةُ ابتلاعِ المحاذاة لحرف المدّ
     * (يُنسب زمنُه إلى جاره)، لا علامةُ قصرٍ من القارئ — فيُمتنع عن الحكم.
     */
    if (s.prob < RULE_TH.MIN_PROB) return { verdict: 'unknown', expectedRatio };
    const rel = s.ratio / Math.max(0.5, expectedRatio);
    if (rel < RULE_TH.MADD_SHORT_REL) return { verdict: 'short', expectedRatio };
    // المدُّ اللازم (ستُّ حركاتٍ لا غير): لا يُؤكَّد إلا فوق `LAZIM_OK_REL`
    if (!s.aaridh && s.symbols >= 6 && rel < RULE_TH.LAZIM_OK_REL) return { verdict: 'unknown', expectedRatio };
    if (rel >= RULE_TH.MADD_OK_REL) return { verdict: 'ok', expectedRatio };
    return { verdict: 'unknown', expectedRatio };
  }
  /**
   * القلقلة: يُحكم بها عند الوقف وحده (الكبرى)، فعمقُ إطباقها هناك مفصولٌ
   * عن تركِها. وأمّا الصغرى (وسطَ الكلمة) فتوزيعُها متداخل، فيُمتنع عنها.
   */
  /**
   * **الكبرى بعد حرف مدّ: امتناعٌ لا حكم** (2026-12-16، بأمر صاحب التطبيق).
   * المقياسُ يكشف تركَ القلقلة الكبرى إذا خلّف صمتًا، ولم يُمتحَن قطّ على تركٍ
   * بعد حرف مدّ، واتّهم فيه ﴿ٱلۡحَرِیقِ﴾ 85:10 للحصريّ وهو صحيح. وخُتم معيارٌ
   * قبل القياس الطيفيّ (`docs/validation/qalqala-85-10/CRITERION.md`) نصّ على
   * هذه العاقبة إن لم يفصل، فلم يفصل. فيُعرض الموضعُ «ممتنعٌ عن الحكم فيه».
   * وزال اتّهامُ 85:10 **بالامتناع لا بالإصلاح**. لا عتبةَ مُسَّت هنا.
   */
  if (s.kubra && s.afterMadd) return { verdict: 'unknown', expectedRatio: 0 };
  if (s.kubra && typeof s.dipDb === 'number') {
    if (s.dipDb < RULE_TH.QALQALA_MISSING_DB) return { verdict: 'missing', expectedRatio: 0 };
    if (typeof s.dipRel === 'number' && s.dipRel < RULE_TH.QALQALA_REL_MISSING) {
      return { verdict: 'missing', expectedRatio: 0 };
    }
    if (typeof s.fitPeak === 'number' && s.fitPeak >= RULE_TH.QALQALA_FIT_MISSING) {
      return { verdict: 'missing', expectedRatio: 0 };
    }
    if (s.dipDb >= RULE_TH.QALQALA_OK_DB) return { verdict: 'ok', expectedRatio: 0 };
  }
  return { verdict: 'unknown', expectedRatio: 0 };
}
