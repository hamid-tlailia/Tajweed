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
  kind: 'letter' | 'letterFar' | 'del' | 'shadda' | 'vowelIns' | 'vowel' | 'drop' | 'madd' | 'lengthen';
  /** مقدارُ رجحان الخطأ على نصّ الآية (باللوغاريتم الطبيعي) */
  llr: number;
  /** بلغ حدَّ القطع لا حدَّ الاحتمال */
  sure: boolean;
  /** الحرفُ الذي عليه الخطأ */
  letter: string;
  /** ترتيبُ الحرف في الكلمة (بحروفها المنطوقة) وتكرارُه */
  nth?: number;
  occ?: number;
  want?: string;
  heard?: string;
  heard2?: string;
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
  /**
   * قياسُ تفخيم الراء وترقيقِها من الصيغة الثانية — انظر emphasis.ts.
   * تأكيدٌ أو امتناع، ولا اتّهامَ بعد.
   */
  emphasis?: import('./emphasis').EmphasisMeasure[];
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

/** مرجعُ آيةٍ من `data/phonetic`: نصُّها الصوتيّ وحدودُ كلماتها فيه */
export type PhoneticEntry = [string, number[]];

export interface HarakatRequest {
  script: string;
  words: [number, number][];
  ends: number[];
  judge: number[];
  optional: number;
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
  opts: { surahId: number; from?: number } = { surahId: 0 },
): HarakatRequest | null {
  if (!entry) return null;
  let [script, flat] = entry;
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
  return { script: sub, words, ends, judge, optional: withBasmala ? 4 : 0 };
}

/* ───────────────────────── العَلامةُ عربيّةً ───────────────────────── */

const LETTER_NAME: Record<string, string> = {
  'ء': 'الهمزة', 'ب': 'الباء', 'ت': 'التاء', 'ث': 'الثاء', 'ج': 'الجيم', 'ح': 'الحاء', 'خ': 'الخاء', 'د': 'الدال',
  'ذ': 'الذال', 'ر': 'الراء', 'ز': 'الزاي', 'س': 'السين', 'ش': 'الشين', 'ص': 'الصاد', 'ض': 'الضاد', 'ط': 'الطاء',
  'ظ': 'الظاء', 'ع': 'العين', 'غ': 'الغين', 'ف': 'الفاء', 'ق': 'القاف', 'ك': 'الكاف', 'ل': 'اللام', 'م': 'الميم',
  'ن': 'النون', 'ه': 'الهاء', 'و': 'الواو', 'ي': 'الياء',
};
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
};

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
      return `مددتَ الحركة: «${L}${f.want}» قرأتَها «${L}${f.want}${LONG_OF[f.want ?? ''] ?? ''}»`;
    case 'drop':
      return `قرأتَ ${name} ساكنةً «${L}ْ»، والصواب ${VOWEL_STATE[f.want ?? ''] ?? ''} «${L}${f.want}»`;
    default: {
      const want = `${VOWEL_STATE[f.want ?? ''] ?? ''} «${L}${f.want}»`;
      return f.heard
        ? `قرأتَ ${name} ${VOWEL_STATE[f.heard] ?? ''} «${L}${f.heard}»، والصواب ${want}`
        : `قرأتَ ${name} ساكنةً «${L}ْ»، والصواب ${want}`;
    }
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

/** أبوابُ الخطأ في كلمةٍ واحدة، بلا تكرار */
export function lahnKinds(flags: HarakatFlag[]): string {
  return [...new Set(flags.map((f) => LAHN_KIND[f.kind]).filter(Boolean))].join(' · ');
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
          },
          [copy.buffer],
        );
      }),
  );
  chain = run.catch(() => {});
  const r = await run;
  return {
    flags: Array.isArray(r.flags) ? r.flags : [],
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

/**
 * احتمالاتُ النموذج لكلّ إطار — مادّةُ المحاذاة على مستوى الحرف.
 *
 * العاملُ يُجيب `type: 'logprobs'` بمصفوفة [T × V] كما هي، فنُحاذي بها رموزَ
 * النصّ الصوتيّ في شيفرتنا (`char-align.ts`). ولا يُمَسّ العاملُ نفسُه.
 *
 * وحدُّ النموذج ٣٠٠٠ إطارِ مِل (٣٠ ثانية تقريبًا)، فما طال عن ذلك يُردّ null
 * ويُمتنع عن القياس بدل أن يُقاس نصفُ التلاوة ويُحكم به على كلّها.
 */
export async function harakatLogprobs(
  samples: Float32Array,
): Promise<{ lp: Float32Array; T: number; V: number; stepMs: number } | null> {
  if (samples.length > 16000 * 29) return null;
  if (!(await loadHarakat())) return null;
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
  const paddedMs = ((samples.length + 2 * Math.round(0.4 * 16000)) / 16000) * 1000;
  return { lp: r.lp as Float32Array, T: r.T as number, V: r.V as number, stepMs: paddedMs / r.T };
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
  const basmala = ayah === 1 && surahId !== 1 ? (await loadPhonetic(1))?.a?.['1'] : undefined;
  return buildHarakatRequest(entry, ayahText, target.words.length, basmala, { surahId });
}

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
async function buildSurahRequest(surahId: number, target: TargetSpec): Promise<HarakatRequest | null> {
  const data = await loadPhonetic(surahId);
  if (!data?.a) return null;
  const basmala = surahId !== 1 ? (await loadPhonetic(1))?.a?.['1'] : undefined;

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

  for (const ayah of order) {
    const entry = data.a[String(ayah)];
    const list = byAyah.get(ayah)!;
    if (!entry) return null;
    const req = buildHarakatRequest(entry, ayahTextOf(target, ayah), list.length, basmala, { surahId });
    if (!req) return null;
    const scriptShift = script.length;
    const wordShift = words.length;
    if (!words.length) optional = req.optional;
    else if (req.optional) {
      // بسملةٌ في غير أوّل آيةٍ لا تكون؛ وإن وقعت فلا تُفحص السورةُ كاملةً
      return null;
    }
    script += req.script;
    for (const [a, b] of req.words) words.push(a < 0 ? [-1, -1] : [a + scriptShift, b + scriptShift]);
    for (const e of req.ends) ends.push(e + wordShift);
    for (const j of req.judge) judge.push(j + wordShift);
    ends.push(words.length - 1); // آخرُ كلّ آيةٍ موضعُ وقف
  }
  /**
   * الكلماتُ المرسلة = كلماتُ السورة، وقبلها بسملةُ أوّلِها إن كانت (أربعُ
   * كلماتٍ جائزةُ التركِ — وهي `optional`، وبها يُزاح فهرسُ العَلامات لاحقًا).
   */
  if (words.length !== target.words.length + optional) return null;
  return { script, words, ends: [...new Set(ends)], judge, optional };
}

/** نصُّ آيةٍ بعينها من كلمات الهدف (لعلامات الوقف داخلها) */
function ayahTextOf(target: TargetSpec, ayah: number): string {
  return target.words.filter((w) => w.ayah === ayah).map((w) => w.word).join(' ');
}
