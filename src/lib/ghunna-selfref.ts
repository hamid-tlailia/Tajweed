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
 * ما بقي هذا التبويبُ مفتوحًا (`sessionStorage`).
 *
 * **المرجعُ مربوطٌ بالقارئ لا بالتبويب** (أمرُ صاحب المستودع ١٧/١٢ ١٥:٠٠، تجربةٌ
 * هندسيّةٌ محدودة؛ الأرقام في docs/validation/ghunna-isolated-2026-12-17):
 * كان مخزنُ الجلسة واحدًا للتبويب، فإن قرأ اثنان على جهازٍ واحد اختلطت غنّاتهما
 * (٢٤٨ أحمرَ زائدًا و٨ ضائعة في ٤٥ سيناريو). فصار لكلّ قارئٍ مخزنُه في الجلسة:
 *   - أوّلُ تسجيلٍ في الجلسة يفتح مخزنَ القارئ الأوّل.
 *   - ثمّ يُسأل «هل أنت القارئ نفسه؟»: «نعم» يؤكّد الهويّة للجلسة، و«قارئٌ آخر»
 *     يفتح مخزنًا جديدًا فارغًا (فيمتنع حتّى تجتمع ثلاثُ غنّات).
 *   - ما لم تُؤكَّد الهويّة فالحارسُ وحده يحكم: ما أجازه قُرئ من مخزن القارئ
 *     الحاليّ وأُضيف إليه، وما ردّه لم يُقرأ ولم يُضف (السياسةُ التي عُرضت أرقامها
 *     ووُوفق عليها؛ ومنعُ الإضافة كلّها قِيس فكان أسوأ: docs/validation/
 *     ghunna-reader-ref-2026-12-17).
 *   - **حارسُ الوسيط ×١٫٥** احتياطٌ لا بديل، يعمل في الحالين: إن كان في التسجيل
 *     ثلاثُ غنّاتٍ موصولةٍ فأكثر واختلف وسيطُها عن وسيط المخزن بأكثر من ١٫٥ ضعفًا
 *     (أو أقلّ من ثلثيه)، لم يُقرأ من المخزن ولم يُضف إليه، وحُكم بغنّات التسجيل
 *     وحدها. فيحمي إن أخطأ الجواب، ويُسقط مع الجواب الصحيح ٣ أحكامٍ من ٧١١.
 *   - لا يبقى شيءٌ بعد الجلسة، ومخزنُ النسخة السابقة (تبويبٌ مختلط) يُمحى ولا يُقرأ.
 */

import type { BoundaryState } from './boundary';

/** حدُّ التنبيه على نسبة الغنّة إلى وسيط غنّات القارئ (مكتوبٌ قبل الأرقام، 077843d) */
export const SELFREF_CUT = 0.497;
/** أقلُّ عددٍ من غنّات المرجع */
export const SELFREF_MIN_REFS = 3;
/** أرضُ الحارس على المسطرة «أ»: ٥٫٩٤٣ (وسيطُ الشريم) × e^(−٠٫٨٣٤) */
export const GUARD_FLOOR_A = 2.581;

/**
 * حارسُ الوسيط: أقصى نسبةٍ بين وسيط غنّات التسجيل ووسيط مخزن القارئ يُخلطان عندها
 * (في الاتّجاهين). أذن به صاحبُ المستودع ١٧/١٢ ١٥:٠٠ على أرقام التقرير، وليس عتبةَ حكم.
 */
export const MEDIAN_GUARD_RATIO = 1.5;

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

/* ───────────────────────── مخزنُ الجلسة، لكلّ قارئ ───────────────────────── */

interface Entry {
  /** بصمةُ التسجيل: يُستبدل ما كان له إن أُعيد تحليلُه */
  rid: string;
  ms: number;
}

interface Store {
  /** مخازنُ القرّاء في هذه الجلسة: أزمنةٌ بالملّي ثانية لا غير */
  readers: Record<string, Entry[]>;
  /** القارئُ الحاليّ، أو لا أحد قبل أوّل تسجيل */
  current: string | null;
  /** هل أكّد القارئُ في هذه الجلسة أنّه القارئُ نفسه (أو أعلن أنّه قارئٌ آخر)؟ */
  confirmed: boolean;
  /** عدّادُ القرّاء لتسميتهم */
  n: number;
}

const KEY = 'tahqiq.ghunnaReaders.v1';
/** مخزنُ النسخة السابقة: تبويبٌ واحدٌ لكلّ من قرأ — لا يُقرأ، ويُمحى */
const OLD_KEY = 'tahqiq.ghunnaSession.v1';
/** سقفُ مخزن القارئ: آخرُ ما قِيس يكفي، ولا يكبر بلا حدّ */
const CAP = 600;
/** أقصى عدد القرّاء في جلسة: أبعدُ من الواقع بكثير، حمايةً للمخزن */
const MAX_READERS = 20;
let mem: Store | null = null;
const listeners = new Set<() => void>();

function storage(): Storage | null {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage : null;
  } catch {
    return null;
  }
}

const empty = (): Store => ({ readers: {}, current: null, confirmed: false, n: 0 });
const READER_ID = /^r[0-9]{1,3}$/;

function load(): Store {
  if (mem) return mem;
  mem = empty();
  const st = storage();
  if (!st) return mem;
  try {
    st.removeItem(OLD_KEY);
  } catch {
    /* لا شيء */
  }
  try {
    const raw = st.getItem(KEY);
    const v = raw ? JSON.parse(raw) : null;
    if (v && typeof v === 'object' && v.readers && typeof v.readers === 'object') {
      for (const [id, list] of Object.entries(v.readers).slice(0, MAX_READERS)) {
        if (!READER_ID.test(id) || !Array.isArray(list)) continue;
        const out: Entry[] = [];
        for (const e of list.slice(-CAP)) {
          if (e && typeof e.rid === 'string' && e.rid.length <= 64 && okMs(e.ms)) out.push({ rid: e.rid, ms: e.ms });
        }
        mem.readers[id] = out;
      }
      if (typeof v.current === 'string' && v.current in mem.readers) mem.current = v.current;
      mem.confirmed = mem.current != null && v.confirmed === true;
      mem.n = Number.isInteger(v.n) && v.n >= 0 && v.n < 1000 ? v.n : Object.keys(mem.readers).length;
    }
  } catch {
    /* مخزنٌ تالف: يُبدأ من جديد */
    mem = empty();
  }
  return mem;
}

function save(): void {
  const st = storage();
  const s = load();
  for (const id of Object.keys(s.readers)) s.readers[id] = s.readers[id].slice(-CAP);
  if (st) {
    try {
      st.setItem(KEY, JSON.stringify(s));
    } catch {
      /* لا مساحة: يبقى في الذاكرة */
    }
  }
  for (const f of listeners) f();
}

function newReader(s: Store): string {
  s.n += 1;
  const id = `r${s.n}`;
  s.readers[id] = [];
  const ids = Object.keys(s.readers);
  // لا يكبر بلا حدّ: يُترك أقدمُ القرّاء (غيرُ الحاليّ)
  while (ids.length > MAX_READERS) delete s.readers[ids.shift()!];
  s.current = id;
  return id;
}

/** بصمةٌ رخيصةٌ للتسجيل: طولُه ومجموعُ عيّناتٍ منه (لا يُحفظ من الصوت شيء) */
export function recordingId(samples: Float32Array): string {
  let h = 0;
  const step = Math.max(1, Math.floor(samples.length / 257));
  for (let i = 0; i < samples.length; i += step) h = (h * 31 + Math.round(samples[i] * 1e4)) | 0;
  return `${samples.length}:${h >>> 0}`;
}

/* ── هويّةُ القارئ ── */

export interface ReaderIdentity {
  /** القارئُ الحاليّ في الجلسة */
  current: string | null;
  /** ترتيبُه (١، ٢، …) للعرض */
  ordinal: number | null;
  confirmed: boolean;
  /** في مخزنه غنّاتٌ محفوظة */
  hasData: boolean;
  /** يُسأل «هل أنت القارئ نفسه؟»: في المخزن ما يُخلط به ولم تُؤكَّد الهويّة */
  ask: boolean;
}

export function readerIdentity(): ReaderIdentity {
  const s = load();
  const hasData = !!(s.current && s.readers[s.current]?.length);
  return {
    current: s.current,
    ordinal: s.current ? Number(s.current.slice(1)) : null,
    confirmed: s.confirmed,
    hasData,
    ask: hasData && !s.confirmed,
  };
}

/** «نعم، أنا القارئ نفسه»: يُقرأ من مخزنه ويُضاف إليه */
export function confirmSameReader(): void {
  const s = load();
  if (!s.current) newReader(s);
  s.confirmed = true;
  save();
}

/** «قارئٌ آخر»: مخزنٌ جديدٌ فارغ، لا يُقرأ من مخزن غيره ولا يُكتب فيه */
export function startNewReader(): void {
  const s = load();
  newReader(s);
  s.confirmed = true;
  save();
}

export function subscribeReader(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}

/* ── المرجعُ لتسجيلٍ واحد ── */

export type ReaderRefMode =
  /** أوّلُ تسجيلٍ في الجلسة، أو مخزنٌ فارغ: غنّاتُ التسجيل وحدها */
  | 'first'
  /** هويّةٌ مؤكَّدة: مخزنُ القارئ */
  | 'bound'
  /**
   * هويّةٌ غيرُ مؤكَّدة: مخزنُ القارئ الحاليّ بعد أن أجازه الحارس، ويُضاف إليه.
   * (كانت قراءةً بلا إضافة، فقِيس: قارئٌ واحدٌ لا يجيب السؤال زاد عليه تنبيهٌ على
   * ماهر ٦٤:٢ وفقد كشفَ ٧٤:٦ وثلثَ الأحكام، والإضافةُ بعد الحارس هي السياسةُ التي
   * عُرضت أرقامُها ووُوفق عليها ١٧/١٢ ١٥:٠٠: صفرٌ وصفرٌ للقارئ الواحد.)
   */
  | 'unconfirmed'
  /** الحارسُ ردّ المخزن: غنّاتُ التسجيل وحدها */
  | 'guarded';

export interface ReaderRef {
  /** أزمنةُ المخزن (بلا هذا التسجيل) يُضاف إليها ما في التسجيل نفسه */
  refs: number[];
  mode: ReaderRefMode;
  /** هل تُحفظ غنّاتُ هذا التسجيل في مخزن القارئ؟ */
  add: boolean;
  /** وسيطُ التسجيل ووسيطُ المخزن، لتوثيق الحارس */
  ownMedian: number | null;
  poolMedian: number | null;
}

/**
 * مرجعُ الغنّة لتسجيلٍ واحد. `own` غنّاتُ الوصل في التسجيل نفسه (للحارس وحده؛
 * أمّا الحكمُ فيأخذها كما كان، بلا الموضع المحكوم عليه).
 */
export function referenceFor(rid: string, own: readonly number[]): ReaderRef {
  const s = load();
  const ownOk = own.filter(okMs);
  const ownMedian = ownOk.length >= SELFREF_MIN_REFS ? median(ownOk) : null;
  const pool = s.current ? (s.readers[s.current] ?? []).filter((e) => e.rid !== rid).map((e) => e.ms) : [];
  // مخزنٌ فارغ (أوّلُ تسجيل، أو قارئٌ جديد، أو إعادةُ تحليل التسجيل الوحيد فيه)
  if (!pool.length) return { refs: [], mode: 'first', add: true, ownMedian, poolMedian: null };
  const poolMedian = median(pool);
  if (ownMedian != null) {
    const r = ownMedian / poolMedian;
    if (r > MEDIAN_GUARD_RATIO || r < 1 / MEDIAN_GUARD_RATIO) {
      return { refs: [], mode: 'guarded', add: false, ownMedian, poolMedian };
    }
  }
  return s.confirmed
    ? { refs: pool, mode: 'bound', add: true, ownMedian, poolMedian }
    : { refs: pool, mode: 'unconfirmed', add: true, ownMedian, poolMedian };
}

/** أزمنةُ مخزن القارئ الحاليّ من غير هذا التسجيل (للاختبارات والمدوّنة) */
export function sessionRefs(rid: string): number[] {
  const s = load();
  return s.current ? (s.readers[s.current] ?? []).filter((e) => e.rid !== rid).map((e) => e.ms) : [];
}

/**
 * حفظُ غنّات الوصل من هذا التسجيل في مخزن القارئ الحاليّ (تُستبدل إن كان قد حُلِّل
 * من قبل). أوّلُ تسجيلٍ في الجلسة يفتح مخزنَ القارئ الأوّل.
 */
export function rememberSessionGhunna(rid: string, ms: readonly number[]): void {
  const s = load();
  if (!s.current) newReader(s);
  const id = s.current!;
  const list = (s.readers[id] ?? []).filter((e) => e.rid !== rid);
  for (const x of ms) if (okMs(x)) list.push({ rid, ms: Math.round(x) });
  s.readers[id] = list.slice(-CAP);
  save();
}

/** للاختبارات والمدوّنة: جلسةٌ فارغة */
export function resetSessionGhunna(): void {
  mem = empty();
  const st = storage();
  try {
    st?.removeItem(KEY);
    st?.removeItem(OLD_KEY);
  } catch {
    /* لا شيء */
  }
  for (const f of listeners) f();
}
