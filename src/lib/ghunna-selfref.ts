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
 *
 * **اختيارُ القارئ والعودةُ إلى مخزنه** (أمرُ صاحب المستودع ١٧/١٢ ١٨:٣٤ بتوقيت
 * قطر، تتمّةُ التجربة نفسها): «قارئٌ آخر» لا يفتح مخزنًا فارغًا في كلّ مرّة، بل
 * يُعرض القرّاءُ المسجَّلون في الجلسة («القارئ الأوّل»، «القارئ الثاني»…) ويختار
 * المستخدمُ صراحةً أحدَهم فيعود إلى مخزنه، أو «قارئٌ جديد» فيُفتح له مخزنٌ فارغ.
 * لا يُختار قارئٌ سابقٌ تلقائيًّا أبدًا، ولا يتغيّر مخزنُ أحدٍ بالانتقال، ولا يُنقل
 * شيءٌ من مخزنٍ إلى مخزن.
 *
 * **المخزنُ في الخيط الرئيس وحده**: التحليلُ يجري في عاملٍ منفصل (engine.worker)
 * لا تخزينَ للجلسة فيه ولا يرى زرَّ الواجهة. فيُرسَل إليه **لقطةٌ** من مخزن القارئ
 * النشط (`readerSnapshot`) مع خيارات التحليل، ويحسب المرجعَ منها حسابًا خالصًا
 * (`referenceFromSnapshot`)، ويعود بما يُحفظ (`GhunnaMemo`)، فيكتبه الخيطُ الرئيس في
 * مخزن **القارئ الذي أُخذت منه اللقطة** (`commitReaderGhunna`)، لا في مخزن من صار
 * نشطًا بعده. وتحليلٌ بلا لقطة (تلاوةُ القارئ المعتمد المرجعيّة، والتحليلُ اللحظيّ)
 * لا يقرأ من مخزنٍ ولا يكتب فيه.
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

/**
 * **قلّةُ المراجع: مرجعُ المتقنين بسرعة القارئ** (أمرُ صاحب المستودع ١٧/١٢ ٢٠:١٦،
 * «لا يبقى حكمٌ صامت»: «قلّةُ المراجع: يُحكم بالحارس، وبمرجع المتقنين بسرعة القارئ»).
 *
 * كان الموضعُ يُترك «لم يُقَس» إن لم تجتمع ثلاثُ غنّاتٍ موصولةٍ من القارئ نفسه.
 * والمرجعُ الآن وسيطُ غنّات المتقنين **على المسطرة «أ»** (ضعفُ متوسّط الحركات
 * القصيرة في التسجيل نفسه)، فالمسطرةُ هي سرعةُ القارئ: زمنُ الغنّة ÷ مسطرته ÷ وسيطِ
 * المتقنين عليها، ويُنبَّه بالحدّ نفسه ٠٫٤٩٧ (لا حدَّ جديد).
 *
 * ووسائطُ الخمسة على المسطرة «أ» (docs/validation/pooled-ruler-2026-12-16/REPORT.md §١٤،
 * مكتوبةٌ قبل هذا): الشريم ٥٫٩٤٣، ماهر ٧٫٢٨٧، الحصريّ ٨٫٤٤٩، عبد الباسط ٩٫٥٥٧،
 * العفاسي ١١٫٠٧٨. ويُؤخذ **أدناها** (الشريم، أسرعُ الخمسة): أرفقُها بالقارئ، فلا يُتّهم
 * إلّا من قصُرت غنّتُه عن نصف غنّة أسرع المتقنين بمسطرته. فالتنبيهُ عند ٢٫٩٥٤ على المسطرة.
 */
export const MASTERS_MEDIAN_A = 5.943;

export type MastersVerdict =
  | { kind: 'flag'; rm: number; ra: number }
  | { kind: 'ok'; rm: number; ra: number }
  | { kind: 'none' };

export function judgeGhunnaMasters(site: { ms: number; rulerAMs?: number }): MastersVerdict {
  if (!okMs(site.ms) || !okMs(site.rulerAMs)) return { kind: 'none' };
  const ra = site.ms / site.rulerAMs;
  const rm = ra / MASTERS_MEDIAN_A;
  return rm <= SELFREF_CUT ? { kind: 'flag', rm, ra } : { kind: 'ok', rm, ra };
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

const ORDINALS = ['الأوّل', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر'];

/** تسميةُ القارئ للعرض: «القارئ الأوّل»… ثمّ «القارئ ١١» */
export function readerLabel(id: string | null): string {
  const n = id ? Number(id.slice(1)) : NaN;
  if (!Number.isInteger(n) || n < 1) return 'القارئ';
  return n <= ORDINALS.length ? `القارئ ${ORDINALS[n - 1]}` : `القارئ ${n.toLocaleString('ar-EG')}`;
}

/** بصمةٌ رخيصةٌ للتسجيل: طولُه ومجموعُ عيّناتٍ منه (لا يُحفظ من الصوت شيء) */
export function recordingId(samples: Float32Array): string {
  let h = 0;
  const step = Math.max(1, Math.floor(samples.length / 257));
  for (let i = 0; i < samples.length; i += step) h = (h * 31 + Math.round(samples[i] * 1e4)) | 0;
  return `${samples.length}:${h >>> 0}`;
}

/* ── هويّةُ القارئ ── */

export interface ReaderListItem {
  id: string;
  label: string;
  /** عددُ التسجيلات المحفوظة غنّاتُها في مخزنه */
  recordings: number;
}

export interface ReaderIdentity {
  /** القارئُ الحاليّ في الجلسة */
  current: string | null;
  /** «القارئ الأوّل»… للعرض */
  label: string;
  /** قرّاءُ الجلسة كلُّهم، بترتيب فتحهم (ومنهم الحاليّ) */
  readers: ReaderListItem[];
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
  const readers = Object.keys(s.readers)
    .sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)))
    .map((id) => ({ id, label: readerLabel(id), recordings: new Set(s.readers[id].map((e) => e.rid)).size }));
  return {
    current: s.current,
    label: readerLabel(s.current),
    readers,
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

/**
 * «عودةٌ إلى قارئٍ سابق»: يصير مخزنُه هو النشط. اختيارٌ صريحٌ من المستخدم وحده،
 * لا يُقرأ فيه ولا يُكتب في مخزن أحد. يُرجع false إن لم يكن القارئ في الجلسة.
 */
export function selectReader(id: string): boolean {
  const s = load();
  if (!READER_ID.test(id) || !(id in s.readers)) return false;
  s.current = id;
  s.confirmed = true;
  save();
  return true;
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
 * لقطةُ مخزن القارئ النشط تُرسَل مع التحليل إلى العامل. أزمنةٌ وبصماتٌ لا غير.
 * `reader` لا شيء قبل أوّل تسجيلٍ في الجلسة (يُفتح القارئ الأوّل عند الحفظ).
 */
export interface ReaderSnapshot {
  reader: string | null;
  confirmed: boolean;
  entries: { rid: string; ms: number }[];
}

/** ما يُحفظ بعد التحليل: لمن أُخذت منه اللقطة، لا لمن صار نشطًا بعده */
export interface GhunnaMemo {
  reader: string | null;
  rid: string;
  ms: number[];
}

/** لقطةُ القارئ النشط الآن (في الخيط الرئيس، قبل إرسال التحليل) */
export function readerSnapshot(): ReaderSnapshot {
  const s = load();
  const list = s.current ? s.readers[s.current] ?? [] : [];
  return { reader: s.current, confirmed: s.confirmed, entries: list.map((e) => ({ rid: e.rid, ms: e.ms })) };
}

/**
 * مرجعُ الغنّة لتسجيلٍ واحد، من لقطةٍ لا من المخزن: حسابٌ خالصٌ يصلح في العامل.
 * `own` غنّاتُ الوصل في التسجيل نفسه (للحارس وحده؛ أمّا الحكمُ فيأخذها كما كان،
 * بلا الموضع المحكوم عليه).
 */
export function referenceFromSnapshot(snap: ReaderSnapshot, rid: string, own: readonly number[]): ReaderRef {
  const ownOk = own.filter(okMs);
  const ownMedian = ownOk.length >= SELFREF_MIN_REFS ? median(ownOk) : null;
  const pool = snap.entries.filter((e) => e.rid !== rid && okMs(e.ms)).map((e) => e.ms);
  // مخزنٌ فارغ (أوّلُ تسجيل، أو قارئٌ جديد، أو إعادةُ تحليل التسجيل الوحيد فيه)
  if (!pool.length) return { refs: [], mode: 'first', add: true, ownMedian, poolMedian: null };
  const poolMedian = median(pool);
  if (ownMedian != null) {
    const r = ownMedian / poolMedian;
    if (r > MEDIAN_GUARD_RATIO || r < 1 / MEDIAN_GUARD_RATIO) {
      return { refs: [], mode: 'guarded', add: false, ownMedian, poolMedian };
    }
  }
  return snap.confirmed
    ? { refs: pool, mode: 'bound', add: true, ownMedian, poolMedian }
    : { refs: pool, mode: 'unconfirmed', add: true, ownMedian, poolMedian };
}

/** المرجعُ من مخزن القارئ النشط الآن (في الخيط الرئيس؛ للاختبارات والمحاكاة) */
export function referenceFor(rid: string, own: readonly number[]): ReaderRef {
  return referenceFromSnapshot(readerSnapshot(), rid, own);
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
  commitReaderGhunna({ reader: load().current, rid, ms: [...ms] });
}

/**
 * يكتب ما عاد به التحليلُ في مخزن القارئ الذي أُخذت منه لقطتُه. فإن لم يكن له قارئٌ
 * بعدُ (أوّلُ تسجيلٍ في الجلسة) فُتح القارئ الأوّل. ولا يُكتب شيءٌ إن:
 *   - كان قارئُ اللقطة قد خرج من الجلسة؛
 *   - أو كان التسجيلُ نفسُه في مخزن قارئٍ آخر (لا يُنقل تسجيلٌ بين القرّاء).
 * وإعادةُ تحليل التسجيل عند قارئه تستبدل غنّاته.
 */
export function commitReaderGhunna(memo: GhunnaMemo | null | undefined): boolean {
  if (!memo || typeof memo.rid !== 'string' || !memo.rid || memo.rid.length > 64 || !Array.isArray(memo.ms)) return false;
  const s = load();
  let id = memo.reader;
  if (id == null) {
    if (s.current) return false; // لقطةٌ قبل أوّل قارئ وقد فُتح قارئٌ بعدها: لا يُخمَّن لمن هي
    id = newReader(s);
  }
  if (!READER_ID.test(id) || !(id in s.readers)) return false;
  for (const [other, list] of Object.entries(s.readers)) {
    if (other !== id && list.some((e) => e.rid === memo.rid)) return false;
  }
  const list = s.readers[id].filter((e) => e.rid !== memo.rid);
  for (const x of memo.ms) if (okMs(x)) list.push({ rid: memo.rid, ms: Math.round(x) });
  s.readers[id] = list.slice(-CAP);
  save();
  return true;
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
