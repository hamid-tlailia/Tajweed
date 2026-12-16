import type { AlignmentResult } from './types';
import { wordFindings, wordGaps, type WordFinding } from './findings';

/**
 * درجةُ التلاوة من أبوابها المقيسة وحدها.
 *
 * كانت الدرجةُ تُبنى من ثقة السماع وزمن الكلمة كلِّها (الطبقة الخشنة)، والطبقةُ
 * الخشنة نفسُها تقول للقارئ «لا يُحتسب في الدرجة». فخرجت ٩٦٪ خضراء مع «ولا
 * ملاحظة» لآيةٍ لم يُقَس فيها التجويد أصلًا (تجربةُ الكوثر ١٦ ديسمبر).
 *
 * والقاعدةُ الآن: الدرجةُ متوسِّطُ ما قِيس من الأبواب الثلاثة كما تُعرض في
 * بطاقاتها. والبابُ الذي لم يُقَس لا يدخلها، ويُسمّى للقارئ باسمه. ولا يُجاز
 * بالحفظ وحده: لا اجتيازَ ما لم يُقَس النطقُ أو التجويد.
 *
 * والخطأُ المؤكَّد (الأحمر) وحده يُنقص الباب. وأمّا «خطأٌ محتمل — يحتاج مراجعة»
 * فيُعرض ولا يدخل الحساب صوابًا ولا خطأً: موضعٌ لم يُفصل فيه. كان يُنقصها فسقط
 * القارئُ الصحيح بكهرمانيّةٍ كاذبة (﴿وَٱلۡفَجۡرِ﴾ ٢٦ و﴿وَٱنۡحَرۡ﴾ ٤٥: التجويد ٠٪).
 * ولا يُجاز وفي النطق أو التجويد خطأٌ مؤكَّد مهما بلغت الدرجة (`confirmed`): كانت
 * أخطاؤه المقصودة تجتاز بالمتوسّط (٢٩ و٣١ و٣٧ و٤١ و٤٧ من تسجيلات ١٦ ديسمبر).
 */

export type Section = 'hifz' | 'pron' | 'tajweed';

export const SECTION_AR: Record<Section, string> = {
  hifz: 'الحفظ',
  pron: 'النطق والتشكيل',
  tajweed: 'التجويد',
};

export type ResultCat = 'hifz' | 'letters' | 'tashkeel' | 'tajweed';

/** بابُ الكلمة في الصفحة: من خطئها الأصليّ */
export function catOf(f: WordFinding): ResultCat {
  const p = f.primary;
  if (p.label === 'كلمة ناقصة' || p.label === 'كلمة زائدة') return 'hifz';
  if (p.kind === 'letter') return 'letters';
  if (p.kind === 'harakah') return 'tashkeel';
  return 'tajweed';
}

const pct = (x: number) => Math.max(0, Math.min(100, Math.round(x * 100)));

export interface Sections {
  hifz: number | null;
  pron: number | null;
  tajweed: number | null;
  /** أبوابٌ لم تُقَس في هذه التلاوة (النطق أو التجويد) — لا تدخل الدرجة */
  unmeasured: Exclude<Section, 'hifz'>[];
  /** متوسِّطُ المقيس، أو null إن لم يُقَس بابٌ قطّ */
  overall: number | null;
  /** أخطاءُ النطق والتجويد المؤكَّدة: لا اجتيازَ معها */
  confirmed: number;
}

type ScoreInput = Pick<
  AlignmentResult,
  | 'words'
  | 'textCheck'
  | 'matchSource'
  | 'transcriptMatch'
  | 'harakat'
  | 'ruleChecks'
  | 'ruleChecksCharLevel'
  | 'ruleChecksFell'
  | 'ruleChecksNone'
  | 'asrDiffs'
  | 'asrExtras'
  | 'abstained'
>;

export function sectionsOf(result: ScoreInput, errorFindings?: WordFinding[]): Sections {
  const r = result as AlignmentResult;
  const errs = errorFindings ?? wordFindings(r, 'error');
  const n = r.words.length;
  const textCheck = r.textCheck ?? (r.matchSource === 'demo' ? 'demo' : r.matchSource === 'coverage' ? 'unverified' : 'ok');
  if (r.abstained) return { hifz: null, pron: null, tajweed: null, unmeasured: ['pron', 'tajweed'], overall: null, confirmed: 0 };

  /**
   * «لم تُسمع»: كلمةٌ لم يتبيّن لفظُها — فقدُها بابُ الحفظ، وليست شاهدًا على
   * نطقٍ ولا تجويد. وكانت تُعدّ في بطاقة التجويد خطأً، فخرج «التجويد ٠٪» لتلاوةٍ
   * لم يُقَس فيها موضعُ تجويدٍ واحد (المُلك ٢ و١٩ من تسجيلات ١٦ ديسمبر).
   */
  const unheard = (f: WordFinding) => [f.primary, ...(f.secondary ?? [])].some((x) => x.label === 'لم تُسمع');
  const judgedErrs = errs.filter((f) => !unheard(f));

  const gaps = wordGaps(r);
  const missing = new Set([...gaps.missing, ...errs.filter(unheard).map((f) => f.index)]);
  const hifz: number | null =
    textCheck === 'unverified' || textCheck === 'nospeech'
      ? null
      : textCheck === 'ok' || textCheck === 'demo'
        ? pct(n ? (n - missing.size - gaps.extra.length) / n : 0)
        : Math.round((r.transcriptMatch ?? 0) * 100);

  const isPron = (f: WordFinding) => {
    const c = catOf(f);
    return c === 'letters' || c === 'tashkeel';
  };
  const sure = (f: WordFinding) => f.confidence === 'confirmed';
  const pronErr = judgedErrs.filter((f) => isPron(f) && sure(f)).length;
  // موضعُ «يحتاج مراجعة» يُطرح من المقام: لم يُفصل فيه
  const pronOpen = judgedErrs.filter((f) => isPron(f) && !sure(f)).length;
  const judgedPron = Math.max(0, (r.harakat?.skipped ? 0 : (r.harakat?.judged ?? 0)) - pronOpen);
  const pron: number | null = judgedPron ? pct((judgedPron - pronErr) / judgedPron) : null;

  /**
   * مواضعُ التجويد المقيسة: ما حكمت فيه طبقةٌ تقدر أن تتّهم — المحاذاةُ على
   * مستوى الحرف، وصيغةُ الراء — ولم يكن حكمُها «لم يتبيّن»؛ وكلُّ موضعٍ
   * اتُّهم فيه القارئ داخلٌ في المقام لا محالة. وأمّا كلمةٌ فيها مدٌّ أو غنّة
   * لم يُقِسها إلا زمنُ الكلمة كلِّها فليست مقيسة.
   */
  const tajSites = new Set<number>();
  for (const c of r.ruleChecks ?? []) {
    if (c.state === 'insufficient') continue;
    if (r.ruleChecksCharLevel || c.rule === 'emphasis') tajSites.add(c.index);
  }
  const tajErrIdx = judgedErrs.filter((f) => catOf(f) === 'tajweed' && sure(f)).map((f) => f.index);
  for (const i of tajErrIdx) tajSites.add(i);
  for (const f of judgedErrs) if (catOf(f) === 'tajweed' && !sure(f)) tajSites.delete(f.index);
  const tajweed: number | null = tajSites.size ? pct((tajSites.size - tajErrIdx.length) / tajSites.size) : null;

  const unmeasured: Sections['unmeasured'] = [];
  if (pron == null) unmeasured.push('pron');
  if (tajweed == null) unmeasured.push('tajweed');
  const vals = [hifz, pron, tajweed].filter((v): v is number => v != null);
  const overall = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
  const confirmed = pronErr + tajErrIdx.length;
  return { hifz, pron, tajweed, unmeasured, overall, confirmed };
}

/** «لم يُقَس التجويد» / «لم يُقَس النطقُ ولا التجويد» — جملةٌ صريحة لا رمز */
export function unmeasuredLine(u: Sections['unmeasured']): string {
  if (!u.length) return '';
  if (u.length === 2) return 'ولم يُقَس النطقُ ولا التجويد في هذه التلاوة، فلم يدخلا الدرجة.';
  return u[0] === 'pron'
    ? 'ولم يُقَس النطقُ والتشكيل في هذه التلاوة، فلم يدخل الدرجة.'
    : 'ولم يُقَس التجويدُ في هذه التلاوة، فلم يدخل الدرجة.';
}
