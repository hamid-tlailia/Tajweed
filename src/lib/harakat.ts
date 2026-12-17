// TAHQĪQ — محرّك الحروف والحركات (اللحن الجليّ وتغيير الحركة)
//
// العاملُ نفسه `public/tajweed-worker.js` منقولٌ من مستودع «تدبّر» **بايتًا
// ببايت** (`npm run sync:tadabbur` يتحقّق)، ومرجعُه الصوتيّ `public/data/phonetic`
// كذلك. ونموذجُه Hisnlabs/tajweed-v2 (Apache-2.0): مُرمِّزُ Whisper-base مُحكَمٌ
// على تلاوة القرآن، ورأسُ CTC يكتب النصّ الصوتيّ القرآنيّ — كلَّ حرفٍ بحركته —
// خمسين إطارًا في الثانية.
//
// وهذا الملفّ هو الغراءُ وحده: يبني رسالةَ `check` من هدف التطبيق (سورة/آية/كلمات)
// كما يبنيها `checkHarakat` في «تدبّر»، ويردّ ما أعلمه العاملُ إلى كلمات الآية
// وإلى عربيّةٍ تُقرأ.
//
// وما يفعله: عند كلّ حركةٍ من حركات الآية تُعرض الحركاتُ الثلاث على الصوت —
// احتمالُ النصّ الصوتيّ حولها بالفتحة، ثم بالضمّة، ثم بالكسرة — فلا تُعلَّم
// الحركة إلا إن كانت غيرُها أرجحَ من حركة الآية بمقدارٍ مقيس. وكذلك الحرفُ
// يُقرأ حرفًا آخر يُشبهه (الصاد زايًا، الضاد دالًا)، والحرفُ المحذوف، والشدّةُ
// المتروكة، والمدُّ المقصور، والحركةُ الممدودة، والساكنُ المُحرَّك.

import { recitationPieces } from './audio';
import type { TargetSpec } from './types';
import { drillSpanOf } from './quran';

/**
 * مواضعُ تقطيع التسجيل عند سكتاته — في audio.ts، فالسماعُ يحتاجها كذلك.
 * (منقولةٌ عن `quranModelPieces` في «تدبّر»، وتُصدَّر بهذا الاسم لأنّ
 * الاختبارات والمستعملين كانوا عليه.)
 */
export const harakatPieces = recitationPieces;

/** علامةٌ على خطأٍ في حرفٍ أو حركة، كما يُخرجها العامل */
export interface HarakatFlag {
  /** الكلمة في قائمة الكلمات التي أُرسلت (تُردّ إلى فهرس كلمة الآية في mapHarakat) */
  word: number;
  pos: number;
  kind: 'letter' | 'letterFar' | 'del' | 'shadda' | 'vowelIns' | 'vowel' | 'drop' | 'madd' | 'lengthen' | 'tafkheem' | 'leen' | 'qalqala';
  /** مقدارُ رجحان الخطأ على نصّ الآية (باللوغاريتم الطبيعي) */
  llr: number;
  /** بلغ حدَّ القطع لا حدَّ الاحتمال */
  /**
   * حكمٌ من العامل عند حدٍّ غيرِ محسوم: يُعرض بصورة الوصل شرطًا («إن وصلتَ هنا…»)
   * كهرمانيًّا، ولا يُسكت عنه (أمرُ ١٧/١٢ ٢٠:١٦).
   */
  undecided?: boolean;
  sure: boolean;
  /** الحرفُ الذي عليه الخطأ */
  letter: string;
  /** ترتيبُ الحرف في الكلمة (بحروفها المنطوقة) وتكرارُه */
  nth?: number;
  occ?: number;
  want?: string;
  heard?: string;
  heard2?: string;
  /** القلقلة: في آخر الكلمة عند الوقف (كبرى) أم في وسطها (صغرى) */
  kubra?: boolean;
  /** مدّ الحركة قبل همزةٍ ساكنة: تُركت الهمزةُ ومُدّ ما قبلها («يُؤْمِنُونَ» قُرئت «يُومِنُونَ») */
  hamzaNext?: boolean;
}

/**
 * هل يُفحص هذا التحليلُ أصلًا؟ وإن لا فلماذا — في مكانٍ واحد، يستعمله المحرّك
 * قبل أن يحاول، ويستعمله التحليلُ إن لم تصله نتيجةٌ أصلًا. فلا يمرّ تحليلٌ
 * بلا فحصِ حروفٍ دون أن يُقال للقارئ لماذا.
 */
export function harakatSkipReason(o: {
  harakatCheck?: boolean;
  ayahText?: string;
  riwayah?: string;
  scope?: string;
}): { skipped: string; reason: string } | null {
  if (!o.harakatCheck) return { skipped: 'off', reason: 'فحصُ الحروف والحركات مُطفأٌ في الإعدادات.' };
  if (!o.ayahText) {
    return { skipped: 'scope', reason: 'لا نصَّ للهدف المختار، فلا مرجعَ يُقاس إليه.' };
  }
  if (o.riwayah !== 'hafs') return { skipped: 'riwayah', reason: 'مرجعُ الحروف مبنيٌّ برواية حفص وحدها.' };
  return null;
}

/** ما يصل التحليلَ من فحص الحروف: نتيجةٌ كاملة أو سببُ تعذّرها */
export type HarakatOutcome = (HarakatResult & { offset: number }) | { skipped: string; reason: string };

export interface HarakatResult {
  flags: HarakatFlag[];
  /**
   * قياسُ أحكام الأداء على رموزها في النصّ الصوتيّ (غُنّة · مدّ · قلقلة) —
   * يُبنى من المحاذاة على مستوى الحرف. انظر rule-measure.ts.
   */
  sites?: import('./rule-measure').SiteMeasure[];
  /** مسطرةُ التلاوة: زمنُ حركتين عند هذا القارئ في هذا التسجيل (م.ث) */
  madd2Ms?: number;
  /** المسطرةُ «أ»: ضعفُ متوسّط الحركات القصيرة (م.ث) — للحارس الاحتياطيّ في الغنّة */
  rulerAMs?: number;
  /**
   * الحالةُ المشتركة للحدود بفهارس كلمات الآية: `boundary[i]` حدُّ ما بعد الكلمة i
   * (وقف · وصل · غيرُ محسوم). انظر `boundary.ts`.
   */
  boundary?: import('./boundary').BoundaryState[];
  /**
   * قياسُ تفخيم الراء وترقيقِها من الصيغة الثانية — انظر emphasis.ts.
   * تأكيدٌ أو امتناع، ولا اتّهامَ بعد.
   */
  emphasis?: import('./emphasis').EmphasisMeasure[];
  /**
   * سقط مسارُ الحروف فلم تُقَس الأحكامُ على رموزها: 'skipped' لم يقبل النموذجُ
   * النصّ، 'error' تعذّر حسابُ الاحتمالات، 'fit' لم تنطبق الحروفُ على الصوت،
   * 'pace' لم تُبنَ مسطرةُ التلاوة. ويُقال للقارئ ولا يُسكَت عنه.
   */
  charFell?: 'skipped' | 'error' | 'fit' | 'pace';
  /** قِيست الحروف ولم يكن في الآية موضعُ غنّةٍ ولا مدٍّ ولا قلقلة: لا سقوط. */
  noRuleSites?: boolean;
  /** أحكامُ تفخيمٍ وترقيقٍ من العامل امتُنع عنها لأنّ الحدَّ غيرُ محسوم (`emphasisAbstainAtUndecided`) */
  emphasisAbstained?: number;
  /** عددُ الحركات التي حُكم عليها فعلًا (لا حركةَ وقفٍ ولا موضعَ وصل) */
  judged: number;
  /** عددُ مواضع الحروف التي فُحصت */
  letters: number;
  /** بعدُ الصوت عن النصّ الصوتيّ لكلّ إطار: قريبٌ من الصفر إن كان هو */
  fit: number | null;
  /** لم يُحكم: 'fit' المسموع ليس هذا النصّ، 'long' التسجيل أطولُ من الحدّ */
  skipped: 'fit' | 'long' | null;
  pauses: number[];
  /** ضِيقُ نطاق التسجيل (dB) وعلوُّ الصوت على الضجيج — بهما تُرفع العتبات */
  band: number | null;
  snr: number | null;
  narrow: boolean;
  noisy: boolean;
}

/* ───────────────────────── بناء رسالة الفحص ───────────────────────── */

/** علامةُ وقفٍ تُجيز الوقوف بعد الكلمة، فلا تُحكم حركتُها الأخيرة هناك */
const WAQF_SIGN = /[ۖ-ۜ]/;
/** كلُّ ما ليس حرفًا: الحركاتُ والعلاماتُ ورموزُ الوقف وأرقامُ الآيات */
const NOT_LETTER = /[ً-ٰٟۖ-ۭ]/;

/**
 * الكلماتُ التي بعدها علامةُ وقف، بترتيبها في كلمات الآية — كما في «تدبّر»
 * (`waqfAfter`): فالواقفُ هناك يقرأ آخرَ الكلمة على غير ما كُتب («عَمَلًا ۚ»
 * تُقرأ «عَمَلَا»)، فلا تُحكم حركتُها.
 */
export function waqfAfter(text: string): Set<number> {
  const out = new Set<number>();
  let n = -1;
  for (const raw of String(text ?? '').replace(/[ ⁠‌﻿]/g, '').split(/\s+/)) {
    const kept = /[ء-ي]/.test(raw);
    if (kept) n++;
    if (n >= 0 && WAQF_SIGN.test(raw)) out.add(n);
  }
  return out;
}

/**
 * الكلماتُ المختومةُ بتاءٍ مربوطة (ة)، بترتيبها في كلمات الآية كـ`waqfAfter`.
 * النصُّ الصوتيّ يكتبها تاءً على الوصل («ظَالِمَتُن»)، والواقفُ عليها يقولها هاءً:
 * فلا يُحكم عند الوقف على حرفها الأخير بالإبدال (انظر `taa` في `HarakatRequest`).
 */
export function taaMarbutaEnds(text: string): Set<number> {
  const out = new Set<number>();
  let n = -1;
  for (const raw of String(text ?? '').replace(/[\u200A\u2060\u200C\uFEFF]/g, '').split(/\s+/)) {
    const letters = raw.replace(/[^ء-ي]/g, '');
    if (!letters) continue;
    n++;
    if (letters.endsWith('ة')) out.add(n);
  }
  return out;
}

/** مرجعُ آيةٍ من `data/phonetic`: نصُّها الصوتيّ وحدودُ كلماتها فيه */
export type PhoneticEntry = [string, number[]];

export interface HarakatRequest {
  script: string;
  words: [number, number][];
  ends: number[];
  judge: number[];
  optional: number;
  /** بياناتُ الأحكام لكلّ رمزٍ من النصّ الصوتيّ (التفخيم والترقيق ومدّ اللين) — انظر `RulesEntry` */
  rules?: HarakatRules;
  /**
   * رموزٌ في أوّل النصّ تُسمع ولا يُحكم عليها: همزةُ الوصل المزيدةُ في تسميع
   * كلمةٍ وحدها (انظر withWaslHamza) — تُعين على المحاذاة ولا يُتّهم بها القارئ.
   */
  head?: number;
  /**
   * الكلماتُ المختومةُ بتاءٍ مربوطة. النصُّ الصوتيّ لا يفرّقها من التاء المفتوحة،
   * وعند الوقف تُقال هاءً: فلا يحكم العاملُ هناك بإبدال حرفها الأخير (ولا نون تنوينها).
   */
  taa?: number[];
}

/**
 * بياناتُ أحكام الآية من `public/data/rules/NNN.json` (tools: gen_rules_data.py،
 * من quran-transcript كما يبني به HisnLabs مرجعَه):
 *   t  حرفٌ لكلّ مجموعةٍ صوتيّة: F مفخَّم · f مفخَّمٌ أدنى · r مرقَّق
 *   g  طولُ كلّ مجموعةٍ برموز النصّ الصوتيّ (أرقامٌ بالأساس ٣٦)
 *   l  مواضعُ مدّ اللين [من، إلى) في النصّ الصوتيّ للآية
 * والبيانُ مكتوبٌ بالوقف في آخر الآية والوصلِ فيما سواه.
 */
export interface RulesEntry {
  t: string;
  g: string;
  l?: [number, number][];
}

/** البيانُ رمزًا برمز كما يأخذه العامل: طولُ كلٍّ منهما طولُ النصّ الصوتيّ */
export interface HarakatRules {
  /** عند أوّل رمزٍ من كلّ مجموعة صنفُها (F/f/r)، و«.» فيما سواه */
  taf: string;
  /** «l» على رموز مدّ اللين، و«.» فيما سواها */
  lin: string;
  /** الكلماتُ التي تنتهي بها آية (البيانُ مكتوبٌ بالوقف عندها) */
  aend: number[];
}

/** بيانُ آيةٍ رمزًا برمز — أو null إن لم يطابق نصَّها الصوتيّ طولًا */
export function rulesPerSymbol(r: RulesEntry | undefined, scriptLength: number): { taf: string; lin: string } | null {
  if (!r || typeof r.t !== 'string' || typeof r.g !== 'string' || r.t.length !== r.g.length) return null;
  if (!/^[Ffr]*$/.test(r.t)) return null;
  const taf: string[] = [];
  for (let i = 0; i < r.t.length; i++) {
    const n = parseInt(r.g[i], 36);
    if (!(n >= 1)) return null;
    taf.push(r.t[i], '.'.repeat(n - 1));
  }
  const tafStr = taf.join('');
  if (tafStr.length !== scriptLength) return null;
  const lin = new Array<string>(scriptLength).fill('.');
  for (const site of r.l ?? []) {
    if (!Array.isArray(site) || site.length !== 2) return null;
    const [a, z] = site;
    if (!Number.isInteger(a) || !Number.isInteger(z) || a < 0 || z > scriptLength || a >= z) return null;
    for (let k = a; k < z; k++) lin[k] = 'l';
  }
  return { taf: tafStr, lin: lin.join('') };
}

/**
 * بناءُ رسالة الفحص لآيةٍ واحدة — منقولٌ عن `checkHarakat` في «تدبّر».
 *
 * `basmala` مرجعُ الفاتحة ١ (نصُّها الصوتيّ): فآيةُ أوّلِ كلِّ سورةٍ في المرجع
 * كلماتُها الأربعُ الأولى بلا نصٍّ صوتيّ (البسملة، وقد يتركها القارئ)، فيُوصل
 * بها نصُّ البسملة ويُجعل تركُها جائزًا (`optional`).
 *
 * ويُرجع null متى تعذّر الحكم: لا مرجعَ للآية، أو كلماتُ المرجع لا تُقابل
 * كلماتِ الآية (فلا تُحمَّل أزمنةٌ على كلماتٍ لا تُشبهها).
 */
export function buildHarakatRequest(
  entry: PhoneticEntry | undefined,
  ayahText: string,
  wordCount: number,
  basmala: PhoneticEntry | undefined,
  opts: { surahId: number; from?: number; rules?: RulesEntry; basmalaRules?: RulesEntry } = { surahId: 0 },
): HarakatRequest | null {
  if (!entry) return null;
  let [script, flat] = entry;
  let perSymbol = rulesPerSymbol(opts.rules, script.length);
  const from = opts.from ?? 0;
  let spans: [number, number][] = [];
  for (let i = from; i < flat.length / 2; i++) spans.push([flat[2 * i], flat[2 * i + 1]]);

  // الكلماتُ الأولى بلا نصٍّ صوتيّ: بسملةُ أوّلِ السورة
  let lead = 0;
  while (lead < spans.length && spans[lead][0] < 0) lead++;
  const withBasmala = lead === 4 && from === 0 && opts.surahId !== 1;
  if (withBasmala) {
    if (!basmala) return null;
    const [bs, bf] = basmala;
    const shift = bs.length;
    spans = [
      [bf[0], bf[1]],
      [bf[2], bf[3]],
      [bf[4], bf[5]],
      [bf[6], bf[7]],
      ...spans.slice(4).map(([s, e]) => (s < 0 ? ([s, e] as [number, number]) : ([s + shift, e + shift] as [number, number]))),
    ];
    script = bs + script;
    const b = rulesPerSymbol(opts.basmalaRules, bs.length);
    perSymbol = b && perSymbol ? { taf: b.taf + perSymbol.taf, lin: b.lin + perSymbol.lin } : null;
  } else if (lead) return null;

  // كلماتُ الآية وحدها (بلا البسملة) لا بدّ أن تُقابل كلمات التطبيق ١:١
  if (spans.length - (withBasmala ? 4 : 0) !== wordCount) return null;

  const starts = spans.filter(([s]) => s >= 0).map(([s]) => s);
  if (!starts.length) return null;
  const lo = Math.min(...starts);
  const hi = Math.max(...spans.map(([, e]) => e));
  const sub = script.slice(lo, hi);
  const words = spans.map(([s, e]) => (s < 0 ? ([-1, -1] as [number, number]) : ([s - lo, e - lo] as [number, number])));

  const judge = words.map((_, i) => i).filter((i) => !(withBasmala && i < 4));
  const ends = [words.length - 1];
  // وحيث أجازت علامةُ الوقف الوقوفَ: فالوقفُ هناك قد لا يظهر سكتةً بين الكلمتين
  const offset = withBasmala ? 4 : 0;
  for (const k of waqfAfter(ayahText)) {
    const i = k - from + offset;
    if (i >= 0 && i < words.length) ends.push(i);
  }
  if (withBasmala) ends.push(3); // يُوقف على «الرحيم» قبل الآية
  const req: HarakatRequest = { script: sub, words, ends, judge, optional: withBasmala ? 4 : 0 };
  const taa: number[] = [];
  for (const k of taaMarbutaEnds(ayahText)) {
    const i = k - from + offset;
    if (i >= 0 && i < words.length) taa.push(i);
  }
  if (taa.length) req.taa = taa;
  if (perSymbol) {
    req.rules = {
      taf: perSymbol.taf.slice(lo, hi),
      lin: perSymbol.lin.slice(lo, hi),
      aend: withBasmala ? [3, words.length - 1] : [words.length - 1],
    };
  }
  return req;
}

/* ───────────────────────── العَلامةُ عربيّةً ───────────────────────── */

const LETTER_NAME: Record<string, string> = {
  'ء': 'الهمزة', 'ب': 'الباء', 'ت': 'التاء', 'ث': 'الثاء', 'ج': 'الجيم', 'ح': 'الحاء', 'خ': 'الخاء', 'د': 'الدال',
  'ذ': 'الذال', 'ر': 'الراء', 'ز': 'الزاي', 'س': 'السين', 'ش': 'الشين', 'ص': 'الصاد', 'ض': 'الضاد', 'ط': 'الطاء',
  'ظ': 'الظاء', 'ع': 'العين', 'غ': 'الغين', 'ف': 'الفاء', 'ق': 'القاف', 'ك': 'الكاف', 'ل': 'اللام', 'م': 'الميم',
  'ن': 'النون', 'ه': 'الهاء', 'و': 'الواو', 'ي': 'الياء',
};
const RAA_OR_ALLAH = new Set(['ر', 'ل']);
const VOWEL_STATE: Record<string, string> = { 'َ': 'مفتوحةً', 'ُ': 'مضمومةً', 'ِ': 'مكسورةً' };
const LONG_OF: Record<string, string> = { 'َ': 'ا', 'ُ': 'و', 'ِ': 'ي' };
const ORDINAL = ['', 'الأوّل', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر'];

/** بابُ الخطأ كما يُعنوَن به */
export const LAHN_KIND: Record<HarakatFlag['kind'], string> = {
  letter: 'إبدال حرف',
  letterFar: 'إبدال حرف',
  del: 'حذف حرف',
  shadda: 'ترك الشدّة',
  vowelIns: 'تحريك ساكن',
  vowel: 'تغيير حركة',
  drop: 'حذف حركة',
  madd: 'قصر المدّ',
  lengthen: 'مدّ حركة قصيرة',
  tafkheem: 'التفخيم والترقيق',
  leen: 'مدّ اللين',
  qalqala: 'القلقلة',
};

/** أبوابٌ تجريبيّة: قِيست على قارئٍ واحد، فتُعرض مؤشِّرًا لا حكمًا قاطعًا */
export const LAHN_EXPERIMENTAL = new Set<HarakatFlag['kind']>(['tafkheem', 'leen', 'qalqala']);

/**
 * اللحنُ الجليّ: ما أحالَ الحرفَ أو بنيةَ الكلمة — لا يُتجاوز عنه.
 * وأمّا تغييرُ الحركة وحذفُها وتحريكُ الساكن فيُنبَّه عليها ولا تُسقط الاجتياز
 * وحدها (وهو تقسيمُ «تدبّر» نفسُه: LAHN_JALIY).
 */
export const LAHN_JALIY = new Set<HarakatFlag['kind']>(['letter', 'letterFar', 'del', 'shadda', 'madd', 'lengthen']);

/** العَلامةُ جملةً عربيّة — منقولٌ عن `harakatNoteBody` في «تدبّر» */
export function harakatNote(f: HarakatFlag): string {
  const name = LETTER_NAME[f.letter] ?? 'الحرف';
  const L = f.letter ?? '';
  switch (f.kind) {
    case 'letter':
    case 'letterFar': {
      // حرفان سُمعا على السواء (الزاي والظاء مكان الصاد): يُسمَّيان معًا، فأيُّهما
      // كان أكثرُ مما يُبيّنه الصوت
      const said = f.heard2
        ? `${LETTER_NAME[f.heard ?? ''] ?? ''} «${f.heard}» أو ${LETTER_NAME[f.heard2] ?? ''} «${f.heard2}»`
        : `${LETTER_NAME[f.heard ?? ''] ?? ''} «${f.heard}»`;
      const dad =
        f.want === 'ض' && f.heard === 'ظ'
          ? ' — والضادُ تخرج من حافّة اللسان مع ما يليها من الأضراس، لا من طرفه كالظاء'
          : '';
      /**
       * الحرفُ الصحيح: `want` إن جاء، وإلّا `letter` — فالعَلامةُ قد تأتي بلا
       * `want` من إصداراتٍ أقدمَ من النموذج، ولا يُعرض للقارئ «undefined».
       */
      const right = f.want || f.letter;
      return `قرأتَ ${said} مكان ${LETTER_NAME[right] ?? 'الحرف'} «${right}»${dad}`;
    }
    case 'del':
      return `حذفتَ ${name} «${L}»`;
    case 'shadda':
      return `لم تُشدِّد ${name}: «${L}ّ» قرأتَها «${L}»`;
    case 'vowelIns':
      return `حرّكتَ ${name} «${L}${f.heard ?? ''}»، والصواب ساكنةً «${L}ْ»`;
    case 'madd':
      return `قصرتَ المدّ: «${L}${f.want}${LONG_OF[f.want ?? ''] ?? ''}» قرأتَها «${L}${f.want}»`;
    case 'lengthen':
      if (f.hamzaNext) return `تركتَ الهمزة الساكنة ومددتَ ما قبلها: «${L}${f.want}${HAMZA_SEAT[f.want ?? ''] ?? 'ء'}ْ» قرأتَها «${L}${f.want}${LONG_OF[f.want ?? ''] ?? ''}»`;
      return `مددتَ الحركة: «${L}${f.want}» قرأتَها «${L}${f.want}${LONG_OF[f.want ?? ''] ?? ''}»`;
    case 'drop':
      return `قرأتَ ${name} ساكنةً «${L}ْ»، والصواب ${VOWEL_STATE[f.want ?? ''] ?? ''} «${L}${f.want}»`;
    case 'tafkheem': {
      const allah = L === 'ل';
      const what = allah ? 'لامَ لفظ الجلالة' : name;
      if (f.want === 'r') return `فخّمتَ ${what} «${L}»: والصوابُ ترقيقُها هنا`;
      return RAA_OR_ALLAH.has(L)
        ? `رقّقتَ ${what} «${L}»: والصوابُ تفخيمُها هنا`
        : `رقّقتَ ${name} «${L}»، وهو من حروف الاستعلاء: والصوابُ تفخيمُه`;
    }
    case 'qalqala':
      return f.kubra
        ? `لم تُقلقِل ${name} «${L}» عند الوقف: والصوابُ قلقلةٌ كبرى، نبرةٌ واضحةٌ بعد سكونه`
        : `لم تُقلقِل ${name} «${L}ْ»: والصوابُ قلقلةٌ صغرى، نبرةٌ خفيفةٌ بعد سكونه`;
    case 'leen': {
      const n = Number(f.heard);
      const said = Number.isFinite(n) ? `نحو ${n.toFixed(1)} حركة` : 'قصيرًا';
      return `مددتَ اللينَ على ${name} «${L}» ${said} فقط: والقصرُ جائز، والتوسّطُ (أربعُ حركات) أو الطولُ (ستّ) أولى عند الوقف`;
    }
    default: {
      const want = `${VOWEL_STATE[f.want ?? ''] ?? ''} «${L}${f.want}»`;
      return f.heard
        ? `قرأتَ ${name} ${VOWEL_STATE[f.heard] ?? ''} «${L}${f.heard}»، والصواب ${want}`
        : `قرأتَ ${name} ساكنةً «${L}ْ»، والصواب ${want}`;
    }
  }
}

/**
 * الصوابُ وما سُمع، بحرفٍ وحركة — لسطر «الصواب: بُ · سمعت: بَ» في النتيجة.
 * لا يُعاد إلا حيث يُعرف الطرفان من العلامة نفسها؛ وأحكامُ الأداء (التفخيم
 * والقلقلة واللين) لا تُختصر في حرفين فلا يُعاد لها شيء.
 */
export function harakatPair(f: HarakatFlag): { want: string; said: string } | undefined {
  const L = f.letter ?? '';
  if (!L) return undefined;
  const long = (v: string | undefined) => LONG_OF[v ?? ''] ?? '';
  switch (f.kind) {
    case 'letter':
    case 'letterFar': {
      if (!f.heard) return undefined;
      return { want: f.want || L, said: f.heard2 ? `${f.heard} أو ${f.heard2}` : f.heard };
    }
    case 'del':
      return { want: L, said: '—' };
    case 'shadda':
      return { want: `${L}\u0651`, said: L };
    case 'vowelIns':
      return f.heard ? { want: `${L}\u0652`, said: `${L}${f.heard}` } : undefined;
    case 'madd':
      return f.want ? { want: `${L}${f.want}${long(f.want)}`, said: `${L}${f.want}` } : undefined;
    case 'lengthen':
      if (f.want && f.hamzaNext) return { want: `${L}${f.want}${HAMZA_SEAT[f.want] ?? 'ء'}\u0652`, said: `${L}${f.want}${long(f.want)}` };
      return f.want ? { want: `${L}${f.want}`, said: `${L}${f.want}${long(f.want)}` } : undefined;
    case 'drop':
      return f.want ? { want: `${L}${f.want}`, said: `${L}\u0652` } : undefined;
    case 'vowel':
      return f.want ? { want: `${L}${f.want}`, said: `${L}${f.heard ?? '\u0652'}` } : undefined;
    default:
      return undefined;
  }
}

/** صورُ الحرف في الرسم: الحرفُ المنطوق قد يُكتب بأكثر من صورة */
const WRITTEN_AS: Record<string, string> = {
  'ء': 'ءأإؤئٕٔ',
  'ت': 'تة',
  'ه': 'هة',
  'ي': 'يىی',
  'ا': 'اٰآ',
};

/**
 * موضعُ الحرف في الكلمة كما تُكتب: الحرفُ الذي عليه الخطأ — رقمُ تكراره في
 * المنطوق يُطلب مثلُه في المكتوب («ٱلصِّرَٰطَ» تُنطق بالصاد أوّلًا وتُكتب ثالثةً).
 */
export function lahnLetterIndex(word: string, f: HarakatFlag): { i: number; nth: number } | null {
  if (!word || !f.letter) return null;
  const forms = WRITTEN_AS[f.letter] ?? f.letter;
  const chars = [...word];
  let base = 0;
  let seen = 0;
  let first: { i: number; nth: number } | null = null;
  for (let i = 0; i < chars.length; i++) {
    if (NOT_LETTER.test(chars[i])) continue;
    base++;
    if (forms.includes(chars[i])) {
      seen++;
      if (first == null) first = { i, nth: base };
      if (seen === (f.occ ?? 1)) return { i, nth: base };
    }
  }
  return first;
}

/** «الحرف الثالث والرابع» لكلّ ما في الكلمة من خطأ */
export function lahnWhere(flags: HarakatFlag[], word: string): string {
  const nths = [...new Set(flags.map((f) => lahnLetterIndex(word, f)?.nth).filter((n): n is number => n != null))].sort(
    (a, b) => a - b,
  );
  if (!nths.length) return '';
  return `الحرف ${nths.map((n) => ORDINAL[n] ?? n).join(' و')}`;
}

/** كرسيُّ الهمزة الساكنة بحركة ما قبلها: «يُؤْ»، «يَأْ»، «بِئْ» */
const HAMZA_SEAT: Record<string, string> = { 'ُ': 'ؤ', 'َ': 'أ', 'ِ': 'ئ' };

/** بابُ الخطأ لعلامةٍ واحدة: مدُّ الحركة قبل همزةٍ ساكنة تركٌ للهمزة */
export function lahnKindOf(f: HarakatFlag): string {
  if (f.kind === 'lengthen' && f.hamzaNext) return 'ترك الهمزة';
  return LAHN_KIND[f.kind] ?? '';
}

/** أبوابُ الخطأ في كلمةٍ واحدة، بلا تكرار */
export function lahnKinds(flags: HarakatFlag[]): string {
  return [...new Set(flags.map(lahnKindOf).filter(Boolean))].join(' · ');
}

/* ───────────────────────── العامل ───────────────────────── */

export type HarakatStatus = 'idle' | 'loading' | 'ready' | 'error';

let worker: Worker | null = null;
let readiness: Promise<boolean> | null = null;
let status: HarakatStatus = 'idle';
let seq = 0;
const pending = new Map<number, { resolve: (r: any) => void; reject: (e: Error) => void }>();
let chain: Promise<unknown> = Promise.resolve();
let onProgress: ((p: { loaded: number; total: number }) => void) | null = null;

export function harakatStatus(): HarakatStatus {
  return status;
}

/** تنزيلُ نموذج الحروف والحركات (نحو ٢٣ م.ب) مرّةً واحدة ثم من مخزن المتصفّح */
export function loadHarakat(progress?: (p: { loaded: number; total: number }) => void): Promise<boolean> {
  if (progress) onProgress = progress;
  if (readiness) return readiness;
  readiness = new Promise<boolean>((resolve) => {
    if (typeof window === 'undefined' || typeof Worker === 'undefined') {
      status = 'error';
      resolve(false);
      return;
    }
    let w: Worker;
    try {
      w = new Worker('/tajweed-worker.js');
    } catch (e) {
      console.warn('[TAHQIQQ] harakat worker unavailable:', e);
      status = 'error';
      resolve(false);
      return;
    }
    status = 'loading';
    let settled = false;
    const done = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (ok) {
        worker = w;
        status = 'ready';
      } else {
        status = 'error';
        try {
          w.terminate();
        } catch {
          /* noop */
        }
        worker = null;
        readiness = null;
      }
      resolve(ok);
    };
    const timer = window.setTimeout(() => done(false), 240_000);
    w.onmessage = (ev: MessageEvent<any>) => {
      const m = ev.data;
      if (!m) return;
      if (m.type === 'progress') {
        onProgress?.({ loaded: m.loaded ?? 0, total: m.total ?? 0 });
        return;
      }
      if (m.type === 'ready') {
        done(true);
        return;
      }
      const p = m.id != null ? pending.get(m.id) : undefined;
      if (p) {
        pending.delete(m.id);
        if (m.type === 'error') p.reject(new Error(String(m.message ?? 'harakat error')));
        else p.resolve(m);
        return;
      }
      if (m.type === 'error') {
        console.warn('[TAHQIQQ] harakat load failed:', m.message);
        done(false);
      }
    };
    w.onerror = (e) => {
      console.warn('[TAHQIQQ] harakat worker error:', e?.message ?? e);
      for (const [, p] of pending) p.reject(new Error(e?.message ?? 'worker error'));
      pending.clear();
      done(false);
    };
    w.postMessage({ type: 'load' });
  });
  return readiness;
}

/**
 * فحصُ الحروف والحركات. `cuts` مواضعُ تقطيع التسجيل (سكتاته) كما يحسبها
 * `quranModelPieces` في «تدبّر»؛ ومتى لم تُعطَ فُحص التسجيل قطعةً واحدة.
 */
export async function checkHarakat(
  samples: Float32Array,
  req: HarakatRequest,
  cuts?: number[],
): Promise<HarakatResult | null> {
  if (!(await loadHarakat())) return null;
  const w = worker;
  if (!w) return null;
  const id = ++seq;
  const copy = samples.slice();
  // طلباتٌ بالتتابع: نموذجٌ واحدٌ لا يُشغَّل على طلبين معًا (كـharakatCall)
  const run = chain.then(
    () =>
      new Promise<any>((resolve, reject) => {
        pending.set(id, { resolve, reject });
        w.postMessage(
          {
            type: 'check',
            id,
            samples: copy,
            cuts: cuts && cuts.length > 1 ? cuts : [0, copy.length],
            script: req.script,
            words: req.words,
            ends: req.ends,
            judge: req.judge,
            optional: req.optional,
            rules: req.rules,
            taa: req.taa,
          },
          [copy.buffer],
        );
      }),
  );
  chain = run.catch(() => {});
  const r = await run;
  return {
    flags: Array.isArray(r.flags) ? r.flags.filter((f: { pos?: number }) => !(req.head && typeof f.pos === 'number' && f.pos < req.head)) : [],
    judged: Number(r.judged ?? 0),
    letters: Number(r.letters ?? 0),
    fit: r.fit ?? null,
    skipped: r.skipped ?? null,
    pauses: Array.isArray(r.pauses) ? r.pauses : [],
    band: r.band ?? null,
    snr: r.snr ?? null,
    narrow: !!r.narrow,
    noisy: !!r.noisy,
  };
}

/* ───────────────────── متابعةُ القارئ أثناء التلاوة ───────────────────── */

/** نداءٌ للعامل بالتتابع مع غيره (نموذجٌ واحد لا يُشغَّل على طلبين معًا) */
function harakatCall(msg: Record<string, unknown>, transfer: Transferable[] = [], timeoutMs = 15_000): Promise<any> {
  const w = worker;
  if (!w) return Promise.reject(new Error('harakat worker not ready'));
  const id = ++seq;
  const run = chain.then(
    () =>
      new Promise<any>((resolve, reject) => {
        // عاملٌ قديمٌ في مخزن المتصفّح لا يعرف الرسالة فلا يُجيب: لا يُحبس خلفه فحصُ التلاوة
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error('harakat call timed out'));
        }, timeoutMs);
        pending.set(id, {
          resolve: (r) => {
            clearTimeout(timer);
            resolve(r);
          },
          reject: (e) => {
            clearTimeout(timer);
            reject(e);
          },
        });
        w.postMessage({ ...msg, id }, transfer);
      }),
  );
  chain = run.catch(() => {});
  return run;
}

/**
 * يبدأ متابعةَ القارئ بنموذج التلاوة نفسه: محاذاةٌ تمضي مع الصوت، فلا تُضاء
 * كلمةٌ حتى تُسمع حروفُها (لا بمضيّ زمنٍ مقدَّرٍ لمرتبةٍ ما). يُرجع false إن لم
 * يكن النموذج جاهزًا — فتبقى المرافقةُ بالطاقة وحدها.
 */
export async function startFollow(req: Pick<HarakatRequest, 'script' | 'words' | 'optional'>): Promise<boolean> {
  if (status !== 'ready' || !worker) return false;
  try {
    await harakatCall({ type: 'followStart', script: req.script, words: req.words, optional: req.optional });
    return true;
  } catch (e) {
    console.warn('[TAHQIQQ] follow start failed:', e);
    return false;
  }
}

/**
 * يُطعم المتابعةَ مقطعًا من التسجيل (`start` زمنُ أوّله بالثانية)، وتُؤخذ منه
 * الإطاراتُ حتى `upto`. يُرجع الكلمةَ التي بلغها القارئ (بفهرس كلمات الطلب،
 * ‎-1 قبل أوّلها) أو null إن تعذّر.
 */
export async function feedFollow(samples: Float32Array, start: number, upto: number): Promise<{ word: number; ms: number } | null> {
  if (status !== 'ready' || !worker) return null;
  const copy = samples.slice();
  try {
    const r = await harakatCall({ type: 'followFeed', samples: copy, start, upto }, [copy.buffer]);
    const word = Number(r.word);
    return Number.isInteger(word) ? { word, ms: Number(r.ms) || 0 } : null;
  } catch (e) {
    console.warn('[TAHQIQQ] follow feed failed:', e);
    return null;
  }
}

export function stopFollow(): void {
  if (status !== 'ready' || !worker) return;
  harakatCall({ type: 'followStop' }).catch(() => {});
}

/**
 * احتمالاتُ النموذج لكلّ إطار — مادّةُ المحاذاة على مستوى الحرف.
 *
 * العاملُ يُجيب `type: 'logprobs'` بمصفوفة [T × V] كما هي، فنُحاذي بها رموزَ
 * النصّ الصوتيّ في شيفرتنا (`char-align.ts`). ولا يُمَسّ العاملُ نفسُه.
 *
 * وحدُّ النموذج ٣٠٠٠ إطارِ مِل (٣٠ ثانية تقريبًا)، فما طال عن ذلك يُردّ null
 * ويُمتنع عن القياس بدل أن يُقاس نصفُ التلاوة ويُحكم به على كلّها.
 */
/** أقصى ما يسع النموذجَ في نداءٍ واحد (ثانية) */
const LP_MAX_SEC = 29;
/** نافذةُ التقطيع للتسجيل الأطول، وتداخلُها (ثانية) */
const LP_CHUNK_SEC = 24;
const LP_OVERLAP_SEC = 3;
/** أقصى تسجيلٍ يُقطَّع — فوقه لا يُقاس (نحوُ خمس دقائق) */
const LP_HARD_MAX_SEC = 300;
const LEAD_SAMPLES = Math.round(0.4 * 16000);

/** نداءٌ واحدٌ للنموذج على مقطعٍ يسعه */
async function logprobsChunk(
  samples: Float32Array,
): Promise<{ lp: Float32Array; T: number; V: number; stepMs: number } | null> {
  const w = worker;
  if (!w) return null;
  const id = ++seq;
  const copy = samples.slice();
  const run = chain.then(
    () =>
      new Promise<any>((resolve, reject) => {
        pending.set(id, { resolve, reject });
        w.postMessage({ type: 'logprobs', id, samples: copy }, [copy.buffer]);
      }),
  );
  chain = run.catch(() => {});
  const r = await run;
  if (!r || !r.lp || !r.T || !r.V) return null;
  /**
   * خطوةُ الإطار: العاملُ يحشو التسجيل بأربعِ أعشار الثانية من الصمت في كلّ
   * طرف (LEAD)، ثم يُخرج T إطارًا للمجموع. فالخطوةُ = المجموع ÷ T، وزمنُ
   * الإطار في التسجيل الأصلي يُزاح بمقدار الحشو.
   */
  const paddedMs = ((samples.length + 2 * LEAD_SAMPLES) / 16000) * 1000;
  return { lp: r.lp as Float32Array, T: r.T as number, V: r.V as number, stepMs: paddedMs / r.T };
}

/** نافذةٌ من نوافذ التقطيع: إطاراتُها وموضعُ أوّلها من التسجيل (بالعيّنات) */
export interface LogprobPart {
  from: number;
  lp: Float32Array;
  T: number;
  V: number;
  stepMs: number;
}

/**
 * خَصفُ إطارات النوافذ على شبكةٍ واحدة.
 *
 * كلُّ لحظةٍ تُؤخذ من النافذة التي هي في وسطها: فنصفُ التداخل يُقتسَم بين كلِّ
 * جارتين، وتُهمَل أطرافُ النوافذ حيث يكون سياقُ النموذج ناقصًا. والشبكةُ
 * بخطوة النافذة الأولى، وزمنُ الإطار `t` هو `t*step − lead` من أوّل التسجيل —
 * كما في النداء الواحد، فلا يتغيّر شيءٌ في `ctcForcedAlign`.
 */
export function stitchLogprobs(
  parts: LogprobPart[],
  totalSamples: number,
  chunk: number,
  overlap: number,
  sampleRate = 16000,
): { lp: Float32Array; T: number; V: number; stepMs: number } | null {
  if (!parts.length) return null;
  if (parts.length === 1) return parts[0];
  const V = parts[0].V;
  if (parts.some((p) => p.V !== V || p.T <= 0)) return null;
  const step = parts[0].stepMs;
  if (!(step > 0)) return null;
  const leadMs = (LEAD_SAMPLES / sampleRate) * 1000;
  const totalMs = (totalSamples / sampleRate) * 1000;
  const T = Math.max(1, Math.ceil((totalMs + 2 * leadMs) / step));
  const lp = new Float32Array(T * V);
  const half = ((overlap / sampleRate) * 1000) / 2;
  const own = parts.map((p, i) => {
    const startMs = (p.from / sampleRate) * 1000;
    const endMs = (Math.min(totalSamples, p.from + chunk) / sampleRate) * 1000;
    return {
      startMs: i === 0 ? -Infinity : startMs + half,
      endMs: i === parts.length - 1 ? Infinity : endMs - half,
    };
  });
  for (let t = 0; t < T; t++) {
    const tMs = t * step - leadMs;
    let pi = own.findIndex((o) => tMs >= o.startMs && tMs < o.endMs);
    if (pi < 0) pi = tMs < 0 ? 0 : parts.length - 1;
    const p = parts[pi];
    const localMs = tMs - (p.from / sampleRate) * 1000 + leadMs;
    const f = Math.max(0, Math.min(p.T - 1, Math.round(localMs / p.stepMs)));
    lp.set(p.lp.subarray(f * V, f * V + V), t * V);
  }
  return { lp, T, V, stepMs: step };
}

/**
 * لوغاريتماتُ احتمال النموذج لكلّ إطار — ولو طال التسجيل.
 *
 * والنموذجُ لا يسع في النداء الواحد أكثرَ من ٢٩ ثانية، فكانت الفاتحةُ كاملةً
 * بالترتيل تُردّ فلا تُحاذى حروفُها ولا تُقاس أحكامُها على رموزها. فصار
 * الأطولُ يُقطَّع نوافذَ أربعٍ وعشرين ثانيةً بتداخل ثلاث، ثمّ تُخصَف
 * الإطاراتُ على شبكةٍ واحدة: كلُّ لحظةٍ تُؤخذ من النافذة التي هي في وسطها،
 * فتُهمَل أطرافُ النوافذ حيث تكون أضعفَ (سياقُ النموذج هناك ناقص). ويبقى
 * زمنُ الإطار منسوبًا إلى أوّل التسجيل مزاحًا بالحشو، كما في النداء الواحد،
 * فلا يتغيّر شيءٌ في `ctcForcedAlign`.
 */
export async function harakatLogprobs(
  samples: Float32Array,
): Promise<{ lp: Float32Array; T: number; V: number; stepMs: number } | null> {
  if (samples.length > 16000 * LP_HARD_MAX_SEC) return null;
  if (!(await loadHarakat())) return null;
  if (samples.length <= 16000 * LP_MAX_SEC) return logprobsChunk(samples);

  const chunk = 16000 * LP_CHUNK_SEC;
  const overlap = 16000 * LP_OVERLAP_SEC;
  const hop = chunk - overlap;
  const parts: LogprobPart[] = [];
  for (let from = 0; from < samples.length; from += hop) {
    const to = Math.min(samples.length, from + chunk);
    const r = await logprobsChunk(samples.subarray(from, to));
    if (!r) return null;
    parts.push({ from, ...r });
    if (to >= samples.length) break;
  }
  if (!parts.length) return null;
  if (parts.length === 1) return parts[0];

  return stitchLogprobs(parts, samples.length, chunk, overlap);
}

/** مقدارُ الحشو الذي يضيفه العامل قبل الصوت (م.ث) — يُطرح من أزمنة الإطارات */
export const HARAKAT_LEAD_MS = 400;

/* ───────────────────────── المرجعُ الصوتيّ ───────────────────────── */

const phoneticBySurah = new Map<number, Promise<{ a?: Record<string, PhoneticEntry> } | null>>();

/** نصُّ السورة الصوتيّ من `public/data/phonetic` (يُجلب مرّةً ويُخزَّن) */
export function loadPhonetic(surahId: number): Promise<{ a?: Record<string, PhoneticEntry> } | null> {
  let p = phoneticBySurah.get(surahId);
  if (!p) {
    p = fetch(`/data/phonetic/${String(surahId).padStart(3, '0')}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    p.then((v) => {
      if (!v) phoneticBySurah.delete(surahId);
    });
    phoneticBySurah.set(surahId, p);
  }
  return p;
}

const rulesBySurah = new Map<number, Promise<{ a?: Record<string, RulesEntry> } | null>>();

/** بياناتُ أحكام السورة من `public/data/rules` (تُجلب مرّةً وتُخزَّن؛ وإن تعذّرت فُحص بدونها) */
export function loadRules(surahId: number): Promise<{ a?: Record<string, RulesEntry> } | null> {
  let p = rulesBySurah.get(surahId);
  if (!p) {
    p = fetch(`/data/rules/${String(surahId).padStart(3, '0')}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    p.then((v) => {
      if (!v) rulesBySurah.delete(surahId);
    });
    rulesBySurah.set(surahId, p);
  }
  return p;
}

/**
 * بناءُ الطلب من هدف التطبيق: لا يُحكم إلا على آيةٍ واحدة بعينها — فالسورة
 * كلّها تسجيلٌ واحدٌ لا يُقابَل بنصٍّ صوتيّ واحد في هذا المحرّك.
 */
export async function harakatRequestFor(
  target: TargetSpec,
  ayahText: string,
): Promise<HarakatRequest | null> {
  const [sidStr, scope, ayahStr] = target.key.split(':');
  const surahId = Number(sidStr);
  if (!Number.isFinite(surahId)) return null;
  if (scope === 'surah') return buildSurahRequest(surahId, target);
  const ayah = Number(ayahStr);
  const data = await loadPhonetic(surahId);
  const entry = data?.a?.[String(ayah)];
  if (!entry) return null;
  const drill = drillSpanOf(target.key);
  if (drill != null)
    return wordRequest(entry, surahId, (await loadRules(surahId))?.a?.[String(ayah)], drill.from, target.words[0]?.word ?? '', drill.to);
  const basmala = ayah === 1 && surahId !== 1 ? (await loadPhonetic(1))?.a?.['1'] : undefined;
  const rules = (await loadRules(surahId))?.a?.[String(ayah)];
  const basmalaRules = basmala ? (await loadRules(1))?.a?.['1'] : undefined;
  return buildHarakatRequest(entry, ayahText, target.words.length, basmala, { surahId, rules, basmalaRules });
}

/**
 * رسالةُ فحصِ **كلمةٍ واحدة** من الآية (تسميعُ الكلمة الخاطئة وحدها).
 *
 * تُبنى رسالةُ الآية بلا بسملتها، ثمّ يُقتطع منها نصُّ الكلمة. والقارئُ
 * يقف على الكلمة وحدها، فيُعامَل آخرُها معاملةَ الوقف (`ends`): لا تُحكم
 * حركتُها الأخيرة ولا ما بعد الحرف الحاملِ لها (التنوين، وما يُدغم في الكلمة
 * التالية)، كما يفعل العاملُ عند كلّ وقف. وبيانُ التفخيم مكتوبٌ بالوصل في
 * وسط الآية، والوقفُ قد يقلبه (راءُ «ٱلْقَدْرِ» تُفخَّم وقفًا) — فلا يُحكم
 * بتفخيمٍ هناك إلا في آخر كلمةٍ من الآية، وبيانُها مكتوبٌ بالوقف أصلًا.
 */
export function wordRequest(
  entry: PhoneticEntry,
  surahId: number,
  rules: RulesEntry | undefined,
  k: number,
  written = '',
  to: number = k,
): HarakatRequest | null {
  const flat = entry[1];
  const n = flat.length / 2;
  let lead = 0;
  while (lead < n && flat[2 * lead] < 0) lead++;
  const whole = buildHarakatRequest(entry, '', n - lead, undefined, { surahId, from: lead, rules });
  if (!whole) return null;
  const one = sliceWordRequest(whole, k, to === whole.words.length - 1, to);
  if (one && to === k && taaMarbutaEnds(written).has(0)) one.taa = [0];
  return one ? withWaslHamza(one, written) : null;
}

/**
 * همزةُ الوصل يُبتدأ بها: في وسط الآية لا تُنطق («رَبِّ ٱلْعَالَمِينَ» نصُّها
 * الصوتيّ «لعَاالَمِين»)، والقارئُ إذا قرأ الكلمةَ وحدها ابتدأها بهمزةٍ
 * محرَّكة («أَلْعَالَمِين»، «اِهْدِنَا»، «اُدْعُوا»). فتُزاد في أوّل نصّها كما
 * تُكتب في أوّل الآية («ءَلحَمدُ»)، وإلّا سُمعت حركتُها زائدةً على الحرف.
 * وحركتُها: الفتحُ في «ال»، والضمُّ إن ضُمّ ثالثُ الفعل، والكسرُ فيما سوى ذلك.
 */
export function withWaslHamza(req: HarakatRequest, written: string): HarakatRequest {
  const w = written.replace(/[\u200A\u2060\u200C\uFEFF]/g, '');
  if (!w.startsWith('ٱ') || req.script.startsWith('ء')) return req;
  let vowel = 'ِ';
  if (/^ٱل/.test(w)) vowel = 'َ';
  else {
    let letters = 0;
    for (let i = 1; i < w.length; i++) {
      if (!/[\u0621-\u064A]/.test(w[i])) continue;
      letters++;
      if (letters === 2) {
        let j = i + 1;
        let marks = '';
        while (j < w.length && !/[\u0621-\u064A]/.test(w[j])) marks += w[j++];
        if (marks.includes('ُ')) vowel = 'ُ';
        break;
      }
    }
  }
  const add = 'ء' + vowel;
  const out: HarakatRequest = {
    ...req,
    script: add + req.script,
    words: req.words.map(([a, b], i) => (i === 0 ? [0, b + add.length] : [a + add.length, b + add.length]) as [number, number]),
    head: add.length,
  };
  if (req.rules) out.rules = { ...req.rules, taf: 'r.' + req.rules.taf, lin: '..' + req.rules.lin };
  return out;
}

/**
 * يقتطع من رسالةِ آيةٍ كلمتَها k وحدها — أو كلماتِها من k إلى `to` موصولةً —
 * موقوفًا على آخرها.
 */
export function sliceWordRequest(req: HarakatRequest, k: number, ayahEnd: boolean, to: number = k): HarakatRequest | null {
  if (to < k) return null;
  for (let i = k; i <= to; i++) {
    const sp = req.words[i];
    if (!sp || sp[0] < 0 || sp[1] <= sp[0]) return null;
  }
  const s = req.words[k][0];
  const e = req.words[to][1];
  const script = req.script.slice(s, e);
  const n = to - k + 1;
  const words = req.words.slice(k, to + 1).map(([a, b]) => [a - s, b - s] as [number, number]);
  const out: HarakatRequest = { script, words, ends: [n - 1], judge: words.map((_, i) => i), optional: 0 };
  const taa = (req.taa ?? []).filter((i) => i >= k && i <= to).map((i) => i - k);
  if (taa.length) out.taa = taa;
  if (req.rules) {
    let taf = req.rules.taf.slice(s, e);
    if (!ayahEnd) {
      // الوقفُ على آخر الكلمات: لا يُحكم بتفخيمٍ في حركتها الأخيرة وما بعدها
      const lastStart = words[n - 1][0];
      let lastVowel = -1;
      for (let p = lastStart; p < script.length; p++) if (VOWEL_MARKS.has(script[p])) lastVowel = p;
      const from = Math.max(lastStart, lastVowel - 1);
      if (lastVowel > lastStart) taf = taf.slice(0, from) + '.'.repeat(taf.length - from);
    }
    out.rules = { taf, lin: req.rules.lin.slice(s, e), aend: [n - 1] };
  }
  return out;
}

const VOWEL_MARKS = new Set(['َ', 'ُ', 'ِ']);

/**
 * رسالةُ فحصٍ **للسورة كاملة**.
 *
 * كان فحصُ الحروف والحركات لا يعمل إلا في تسميع آيةٍ واحدة، فمن سمّع سورةً
 * كاملة لم تُفحَص حروفُه البتّة — فتمرّ «صراط» مقروءةً بالتاء، ويمرّ قصرُ
 * المدّ اللازم، ولا يُقال له شيء. وهذا أسوأُ ما في البابِ كلِّه.
 *
 * والعلاجُ أن تُوصل مراجعُ الآيات نصًّا صوتيًّا واحدًا: يُزاح نصُّ كلّ آيةٍ
 * بطول ما قبله، وتُزاح معه حدودُ كلماتها، ويُجعل آخرُ كلّ آيةٍ موضعَ وقف.
 * فيُحاذى التسجيلُ كلُّه مرّةً واحدة، وتُنسب كلُّ عَلامةٍ إلى كلمتها في السورة.
 */
/**
 * طلبُ **المتابعة** (لا الفحص): كطلب الفحص، إلا أنّ آيةً لا مرجعَ صوتيًّا لها
 * (كالبقرة ١٨١) لا تُبطل السورةَ كلّها — تبقى كلماتُها بلا نصٍّ فيتخطّاها الضوءُ
 * بالمتابعة، وتُتابَع بالطاقة وحدها. فلا يُحكم بهذا الطلب على حرفٍ أبدًا.
 */
export async function followRequestFor(target: TargetSpec): Promise<HarakatRequest | null> {
  const [sidStr, scope] = target.key.split(':');
  const surahId = Number(sidStr);
  if (!Number.isFinite(surahId)) return null;
  if (scope === 'surah') return buildSurahRequest(surahId, target, true);
  return harakatRequestFor(target, '');
}

async function buildSurahRequest(surahId: number, target: TargetSpec, lenient = false): Promise<HarakatRequest | null> {
  const data = await loadPhonetic(surahId);
  if (!data?.a) return null;
  const basmala = surahId !== 1 ? (await loadPhonetic(1))?.a?.['1'] : undefined;
  const rulesData = (await loadRules(surahId))?.a;
  const basmalaRules = basmala ? (await loadRules(1))?.a?.['1'] : undefined;

  // كلماتُ الهدف مجموعةً بآياتها، بترتيبها
  const byAyah = new Map<number, { word: string }[]>();
  const order: number[] = [];
  for (const w of target.words) {
    if (!byAyah.has(w.ayah)) {
      byAyah.set(w.ayah, []);
      order.push(w.ayah);
    }
    byAyah.get(w.ayah)!.push(w);
  }
  if (!order.length) return null;

  let script = '';
  const words: [number, number][] = [];
  const ends: number[] = [];
  const judge: number[] = [];
  let optional = 0;
  // بياناتُ الأحكام موصولةً كالنصّ؛ وإن نقصت آيةٌ واحدةٌ منها لم تُرسل للسورة البتّة
  let taf: string | null = '';
  let lin = '';
  const aend: number[] = [];
  const taa: number[] = [];

  for (const ayah of order) {
    const entry = data.a[String(ayah)];
    const list = byAyah.get(ayah)!;
    const req = entry
      ? buildHarakatRequest(entry, ayahTextOf(target, ayah), list.length, basmala, {
          surahId,
          rules: rulesData?.[String(ayah)],
          basmalaRules,
        })
      : null;
    if (!req) {
      // للمتابعة وحدها: كلماتُ الآية بلا نصٍّ صوتيّ، فيتخطّاها الضوءُ إلى ما بعدها
      if (!lenient || (!words.length && ayah === 1 && surahId !== 1)) return null;
      for (let i = 0; i < list.length; i++) words.push([-1, -1]);
      taf = null;
      continue;
    }
    const scriptShift = script.length;
    const wordShift = words.length;
    if (!words.length) optional = req.optional;
    else if (req.optional) {
      // بسملةٌ في غير أوّل آيةٍ لا تكون؛ وإن وقعت فلا تُفحص السورةُ كاملةً
      return null;
    }
    if (taf !== null && req.rules) {
      taf += req.rules.taf;
      lin += req.rules.lin;
      for (const k of req.rules.aend) aend.push(k + wordShift);
    } else taf = null;
    script += req.script;
    for (const [a, b] of req.words) words.push(a < 0 ? [-1, -1] : [a + scriptShift, b + scriptShift]);
    for (const e of req.ends) ends.push(e + wordShift);
    for (const t of req.taa ?? []) taa.push(t + wordShift);
    for (const j of req.judge) judge.push(j + wordShift);
    ends.push(words.length - 1); // آخرُ كلّ آيةٍ موضعُ وقف
  }
  /**
   * الكلماتُ المرسلة = كلماتُ السورة، وقبلها بسملةُ أوّلِها إن كانت (أربعُ
   * كلماتٍ جائزةُ التركِ — وهي `optional`، وبها يُزاح فهرسُ العَلامات لاحقًا).
   */
  if (words.length !== target.words.length + optional) return null;
  const out: HarakatRequest = { script, words, ends: [...new Set(ends)], judge, optional };
  if (taa.length) out.taa = taa;
  if (taf !== null && taf.length === script.length) out.rules = { taf, lin, aend: [...new Set(aend)] };
  return out;
}

/** نصُّ آيةٍ بعينها من كلمات الهدف (لعلامات الوقف داخلها) */
function ayahTextOf(target: TargetSpec, ayah: number): string {
  return target.words.filter((w) => w.ayah === ayah).map((w) => w.word).join(' ');
}
