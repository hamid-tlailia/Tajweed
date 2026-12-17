/**
 * **حكمُ الغنّة بالمرجع الذاتيّ في الجلسة** — عودةُ الأحمر (أمرُ صاحب المستودع،
 * ١٦ ديسمبر ٢٠٢٦، ٢٢:٠٠)، على الحالة المشتركة للحدود (`boundary.ts`).
 *
 * المعيار (docs/validation/pooled-ruler-2026-12-16/REPORT.md §12–14، وحدُّه
 * ٠٫٤٩٧ مكتوبٌ قبل الأرقام 077843d):
 *   - يُحكم على غنّة الإخفاء والإدغام بغنّة وحدهما.
 *   - نسبتُها = زمنُها الخامّ ÷ وسيطِ أزمنة غنّات القارئ نفسِه الأخرى في الجلسة
 *     (الإخفاء والإدغام بغنّة والمشدَّد)، والموضعُ نفسُه مستثنى. لا مسطرة.
 *   - لا يُحكم بأقلَّ من ثلاث غنّاتٍ مرجعًا.
 *   - تُنبَّه إن كانت النسبة ≤ ٠٫٤٩٧.
 *   - **الحدّ**: موضعٌ عند وقفٍ أو عند حدٍّ غيرِ محسوم لا يُحكم عليه، ولا يدخل
 *     المرجعَ أيضًا. فلا يُقاس إلّا الوصل.
 *
 * والحارسُ الاحتياطيّ (REPORT §6): زمنُ الغنّة ÷ المسطرة «أ» (ضعفُ متوسّط
 * الحركات القصيرة في التسجيل، من ثلاثٍ فأكثر)، فإن نزل عن ٢٫٥٨١ نبّه وحده
 * ولو امتنع المرجعُ الذاتيّ لقلّة المراجع. وهو للغياب شبهِ التامّ لا حَكَم.
 *
 * لا عتبةَ هنا جديدة: ٠٫٤٩٧ و٢٫٥٨١ كما كُتبا قبل الأرقام. والجلسةُ في هذا الملفّ:
 * ما بقي هذا التبويبُ مفتوحًا (`sessionStorage`)، ويُفترض أنّ القارئ واحد.
 */

import type { BoundaryState } from './boundary';

/** حدُّ التنبيه على نسبة الغنّة إلى وسيط غنّات القارئ (مكتوبٌ قبل الأرقام، 077843d) */
export const SELFREF_CUT = 0.497;
/** أقلُّ عددٍ من غنّات المرجع */
export const SELFREF_MIN_REFS = 3;
/** أرضُ الحارس على المسطرة «أ»: ٥٫٩٤٣ (وسيطُ الشريم) × e^(−٠٫٨٣٤) */
export const GUARD_FLOOR_A = 2.581;

/** الأحكامُ التي يُحكم عليها */
export const SELFREF_JUDGED = new Set(['ikhfa', 'idgham-ghunna']);
/** وما يدخل المرجع */
export const SELFREF_REF = new Set(['ikhfa', 'idgham-ghunna', 'shadda-ghunna']);

export type SelfRefVerdict =
  | { kind: 'flag'; by: 'selfref' | 'guard'; sr: number | null; ra: number | null; median: number | null; refs: number }
  | { kind: 'ok'; sr: number; median: number; refs: number }
  | { kind: 'few'; refs: number }
  | { kind: 'boundary'; state: Exclude<BoundaryState, 'wasl'> };

const median = (a: number[]): number => {
  const s = [...a].sort((x, y) => x - y);
  const n = s.length;
  return n % 2 ? s[(n - 1) >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2;
};

const okMs = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x > 0 && x < 60000;

/**
 * الحكمُ على موضعٍ واحد.
 * `refs` أزمنةُ غنّات الوصل الأخرى للقارئ نفسِه (في الجلسة وفي التسجيل نفسه)، بلا الموضع.
 */
export function judgeGhunnaSelfRef(site: {
  ms: number;
  /** حالةُ الحدّ الذي يتوقّف عليه الموضع؛ لا شيء = داخلَ الكلمة (وصل) */
  boundary?: BoundaryState;
  refs: readonly number[];
  /** المسطرة «أ» للتسجيل (م.ث)، إن بُنيت */
  rulerAMs?: number;
}): SelfRefVerdict {
  if (site.boundary === 'waqf' || site.boundary === 'undecided') return { kind: 'boundary', state: site.boundary };
  const refs = site.refs.filter(okMs);
  const ra = okMs(site.rulerAMs) && okMs(site.ms) ? site.ms / site.rulerAMs : null;
  const guard = ra != null && ra < GUARD_FLOOR_A;
  if (refs.length < SELFREF_MIN_REFS || !okMs(site.ms)) {
    return guard ? { kind: 'flag', by: 'guard', sr: null, ra, median: null, refs: refs.length } : { kind: 'few', refs: refs.length };
  }
  const med = median(refs);
  const sr = site.ms / med;
  if (sr <= SELFREF_CUT) return { kind: 'flag', by: 'selfref', sr, ra, median: med, refs: refs.length };
  if (guard) return { kind: 'flag', by: 'guard', sr, ra, median: med, refs: refs.length };
  return { kind: 'ok', sr, median: med, refs: refs.length };
}

/* ───────────────────────── مخزنُ الجلسة ───────────────────────── */

interface Entry {
  /** بصمةُ التسجيل: يُستبدل ما كان له إن أُعيد تحليلُه */
  rid: string;
  ms: number;
}

const KEY = 'tahqiq.ghunnaSession.v1';
/** سقفُ المخزن: آخرُ ما قِيس يكفي، ولا يكبر بلا حدّ */
const CAP = 600;
let mem: Entry[] | null = null;

function storage(): Storage | null {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage : null;
  } catch {
    return null;
  }
}

function load(): Entry[] {
  if (mem) return mem;
  mem = [];
  const st = storage();
  if (!st) return mem;
  try {
    const raw = st.getItem(KEY);
    const v = raw ? JSON.parse(raw) : null;
    if (Array.isArray(v)) {
      for (const e of v.slice(-CAP)) {
        if (e && typeof e.rid === 'string' && e.rid.length <= 64 && okMs(e.ms)) mem.push({ rid: e.rid, ms: e.ms });
      }
    }
  } catch {
    /* مخزنٌ تالف: يُبدأ من جديد */
  }
  return mem;
}

function save(list: Entry[]): void {
  const st = storage();
  if (!st) return;
  try {
    st.setItem(KEY, JSON.stringify(list.slice(-CAP)));
  } catch {
    /* لا مساحة: يبقى في الذاكرة */
  }
}

/** بصمةٌ رخيصةٌ للتسجيل: طولُه ومجموعُ عيّناتٍ منه (لا يُحفظ من الصوت شيء) */
export function recordingId(samples: Float32Array): string {
  let h = 0;
  const step = Math.max(1, Math.floor(samples.length / 257));
  for (let i = 0; i < samples.length; i += step) h = (h * 31 + Math.round(samples[i] * 1e4)) | 0;
  return `${samples.length}:${h >>> 0}`;
}

/** أزمنةُ غنّات الجلسة من غير هذا التسجيل */
export function sessionRefs(rid: string): number[] {
  return load()
    .filter((e) => e.rid !== rid)
    .map((e) => e.ms);
}

/** حفظُ غنّات الوصل من هذا التسجيل (تُستبدل إن كان قد حُلِّل من قبل) */
export function rememberSessionGhunna(rid: string, ms: readonly number[]): void {
  const list = load().filter((e) => e.rid !== rid);
  for (const x of ms) if (okMs(x)) list.push({ rid, ms: Math.round(x) });
  mem = list.slice(-CAP);
  save(mem);
}

/** للاختبارات والمدوّنة: مخزنٌ فارغ */
export function resetSessionGhunna(): void {
  mem = [];
  const st = storage();
  try {
    st?.removeItem(KEY);
  } catch {
    /* لا شيء */
  }
}
