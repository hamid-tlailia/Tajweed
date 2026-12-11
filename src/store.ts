// TAHQĪQ — global app store (zustand)

import { create } from 'zustand';
import { parsePosition } from '@/lib/position';
import type { SavedPosition } from '@/lib/position';
import { engineAlign, engineLoadModel } from '@/lib/engine';
import { compareWithReciter } from '@/lib/compare';
import { decodeBlobTo16k } from '@/lib/audio';
import { fetchSurah, fetchSurahs, buildTarget } from '@/lib/quran';
import { fetchReciterBlob, resolveReciter, stylesFor, setReciterOffline } from '@/lib/reciter';
import type { RecitationStyle, ReciterProfile } from '@/lib/reciter';
import type {
  AlignmentResult,
  AppScreen,
  SessionRecord,
  AyahRecord,
  ModelSize,
  ModelStatus,
  RefAlignment,
  Riwayah,
  SurahData,
  SurahMeta,
  Tempo,
  ThemeMode,
} from '@/lib/types';
import { PASS_SCORE, timingVerdictAllowed, toScreen } from '@/lib/types';
import { applyLang, toLang, type Lang } from '@/lib/i18n';

const surahCache = new Map<number, SurahData>();
const fileProgress = new Map<string, number>();
const PROGRESS_KEY = 'tahqiq-progress-v1';
const SESSIONS_KEY = 'tahqiq-sessions-v1';
/** أقصى ما يُحفظ من الجلسات (نحو سنةٍ من التمرين اليومي) */
const SESSIONS_MAX = 2000;
const SETTINGS_KEY = 'tahqiq-settings-v1';
// v3: صار المرجعُ مفتاحُه (السورة:الآية:القارئ) — فلكل مرتبةٍ ونوع تلاوةٍ قارئُها — وأُصلحت
// عتبة الصوت في المقاطع المقصوصة (كانت تُفسد قياس مقاطع القرّاء القصيرة): تُهمَل مراجع v2.
const REF_KEY = 'tahqiq-ref-v3';

function loadProgress(): Record<string, Record<number, AyahRecord>> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, Record<number, AyahRecord>>) : {};
  } catch {
    return {};
  }
}

function loadSessions(): SessionRecord[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = JSON.parse(localStorage.getItem(SESSIONS_KEY) || '[]');
    return Array.isArray(raw) ? (raw as SessionRecord[]) : [];
  } catch {
    return [];
  }
}

function saveSessions(list: SessionRecord[]) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(list.slice(-SESSIONS_MAX)));
  } catch {
    /* quota */
  }
}

function saveProgress(p: Record<string, Record<number, AyahRecord>>) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
  } catch {
    /* quota */
  }
}

type PersistedSettings = Partial<
  Pick<
    TahqiqStore,
    | 'tempo'
    | 'tau'
    | 'riwayah'
    | 'modelSize'
    | 'alertOn'
    | 'theme'
    | 'lang'
    | 'useReciterGate'
    | 'instantEval'
    | 'preciseTiming'
    | 'harakatCheck'
    | 'favorites'
    | 'quranFontScale'
    | 'offlineMode'
    | 'referenceChoice'
    | 'recitationStyle'
  >
>;

/**
 * آخرُ موضعٍ قرأ فيه (السورة والآية والنطاق): يُستعاد عند الفتح بدل الفاتحة كلَّ
 * مرة. يُتحقَّق منه عند القراءة (أرقامٌ صحيحة في حدودها) — فهو مدخلٌ من التخزين.
 */
const POSITION_KEY = 'tahqiq-position-v1';
function loadPosition(): SavedPosition | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(POSITION_KEY);
    return raw ? parsePosition(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}
function savePosition(p: SavedPosition): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(POSITION_KEY, JSON.stringify({ surahId: p.surahId, ayah: p.ayah, scope: p.scope }));
  } catch {
    /* quota */
  }
}

function loadSettings(): PersistedSettings {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveSettings(s: {
  tempo: Tempo;
  tau: number;
  riwayah: Riwayah;
  modelSize: ModelSize;
  alertOn: boolean;
  theme: ThemeMode;
  /** لغةُ الواجهة */
  lang: Lang;
  useReciterGate: boolean;
  instantEval: boolean;
  /** التوقيت الدقيق: محاذاةٌ قسرية بـCTC (نموذجٌ إضافي ~٢٤٠ م.ب) */
  preciseTiming: boolean;
  /** فحصُ الحروف والحركات (نموذجٌ إضافي ~٢٣ م.ب) */
  harakatCheck: boolean;
  /** السورُ المفضَّلة */
  favorites: number[];
  /** حجمُ خطّ المصحف */
  quranFontScale: number;
  /** وضعُ عدم الاتصال */
  offlineMode: boolean;
  referenceChoice: string;
  recitationStyle: RecitationStyle;
}) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* quota */
  }
}

/** مراجع القارئ المعتمد المخزَّنة (أزمنة الكلمات فقط — لا صوت) */
function loadRefs(): Record<string, RefAlignment> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(REF_KEY);
    const j = raw ? JSON.parse(raw) : {};
    return j && typeof j === 'object' ? (j as Record<string, RefAlignment>) : {};
  } catch {
    return {};
  }
}

function saveRefs(r: Record<string, RefAlignment>) {
  try {
    localStorage.setItem(REF_KEY, JSON.stringify(r));
  } catch {
    /* quota */
  }
}

/**
 * تطبيق الثيم على عنصر <html> وشريط المتصفح.
 * النهاريُّ العاجيُّ هو الأصل (لا صنفَ له)، والليليُّ صنفٌ يُضاف.
 */
export function applyTheme(mode: ThemeMode) {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('theme-night', mode === 'night');
  const chrome = mode === 'night' ? '#062E25' : '#0B5D47';
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', chrome));
}

interface RefEvalState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  key: string; // مفتاح المرجع الجاري/الأخير
  stage: string;
  error: string | null;
  /** بدأ تلقائيًّا (لا بضغط المستخدم) — فلا يُعرض خطؤه إلا تنبيهًا خفيفًا */
  auto?: boolean;
}

/** مفتاح مرجع القارئ لآية: (السورة:الآية:القارئ) */
export function refKey(surahId: number, ayah: number, reciterId: string): string {
  return `${surahId}:${ayah}:${reciterId}`;
}

/**
 * التحكيمُ بقارئٍ معيَّن **أُزيل من الحكم**.
 *
 * كان الاجتيازُ يُشترط فيه أن تُطابق أزمنةُ كلماتك أزمنةَ قارئٍ بعينه؛ وهذا
 * ليس من علم الأداء في شيء: القارئان المتقنان يختلفان في السرعة والوقف
 * والنفَس، والمقاديرُ إنّما تُقاس بالحركات لا بزمن فلان. فصار الحكمُ على
 * تلاوتك من حروفك وحركاتك ومقاديرك وحدها، ويبقى القارئُ حيث ينفع: سماعُ
 * الآية قبل التلاوة، وشواهدُ الدروس، وقياسُ سرعتك لاقتراح المرتبة.
 */

interface TahqiqStore {
  surahs: SurahMeta[];
  surahsStatus: 'loading' | 'ready' | 'error';
  selectedSurahId: number;
  surahCache: Record<number, SurahData>;
  surahStatus: 'idle' | 'loading' | 'ready' | 'error';
  selectedAyah: number;
  scope: 'ayah' | 'surah';
  riwayah: Riwayah;
  tempo: Tempo;
  activeTab: AppScreen;
  progress: Record<string, Record<number, AyahRecord>>;
  /** سجلُّ جلسات التسميع — يُلحَق بكل نتيجةٍ مكتملة، ومنه تُبنى التقارير */
  sessions: SessionRecord[];
  /** السورُ المفضَّلة (أرقامُها) — تُحفظ مع الإعدادات */
  favorites: number[];
  toggleFavorite: (id: number) => void;
  /** حجمُ خطّ المصحف: مُضاعِفٌ من ٠٫٨ إلى ١٫٦ */
  quranFontScale: number;
  setQuranFontScale: (v: number) => void;
  /** وضعُ عدم الاتصال: لا يُجلب صوتُ القارئ ولا شيءٌ من الشبكة */
  offlineMode: boolean;
  setOfflineMode: (v: boolean) => void;
  /** الحرفُ المطلوب تدريبُ مخرجه (يُفتح من شاشة تصحيح الأخطاء) */
  articulationLetter: string | null;
  setArticulationLetter: (c: string | null) => void;
  /** فهرسُ الكلمة المطلوب فتحُ تصحيحها (يُضبط من صفوف شاشة النتيجة) */
  errorFocus: number | null;
  setErrorFocus: (i: number | null) => void;
  /**
   * تسميعُ كلمةٍ واحدة من آيةٍ (من شاشة تصحيح الأخطاء): رقمُ الكلمة في الآية
   * المختارة، وnull للآية كلّها. ويُلغى متى اختيرت سورةٌ أو آيةٌ أو نطاقٌ آخر.
   */
  drillWord: number | null;
  /** آخرُ الكلمات المعادة معًا (حين تُعاد الكلمةُ مع ما يتّصل بها)، وإلّا null */
  drillTo: number | null;
  setDrillWord: (k: number | null) => void;
  /**
   * إعادةُ التسميع من شاشة تصحيح الأخطاء: تُفتح شاشةُ التسميع على الآية (أو
   * على كلمةٍ منها وحدها إن أُعطيت)، ولا تُمسح النتيجةُ السابقة حتى يُسجَّل.
   */
  reciteAgain: (surahId: number, ayah: number, word?: number | null, to?: number | null) => void;
  /** بابُ الأكاديمية المطلوب فتحُه (يُضبط من شاشة «التعلّم») */
  lessonChapter: string | null;
  setLessonChapter: (id: string | null) => void;
  theme: ThemeMode;
  /** لغةُ الواجهة: العربية أصلًا والإنجليزية خيار */
  lang: Lang;
  setLang: (l: Lang) => void;

  modelSize: ModelSize;
  tau: number;
  modelStatus: ModelStatus;
  modelProgress: number;
  modelMessage: string | null;

  recording: boolean;
  micError: string | null;
  processing: boolean;
  stage: string;
  result: AlignmentResult | null;
  activeWord: number;
  alertOn: boolean;

  /**
   * التقييم اللحظي: تُعرض النتيجة فور إيقاف التسجيل (قياسُ أزمنةٍ بلا سماع
   * ذكي)، ثم يُستأنف التحليل الأدقّ في الخلفية ويُستبدل بالنتيجة إن اختلف.
   */
  instantEval: boolean;
  /** التوقيت الدقيق: محاذاةٌ قسرية بـCTC بدل قياس الطاقة (نموذجٌ إضافي) */
  preciseTiming: boolean;
  /**
   * فحصُ الحروف والحركات: يُعلِّم الحرفَ المُبدَل والمحذوف والشدّةَ المتروكة
   * والمدَّ المقصور والحركةَ المغيَّرة (نموذجُ tajweed-v2، نحو ٢٣ م.ب مرّةً واحدة).
   */
  harakatCheck: boolean;
  /** التحليل الأدقّ جارٍ في الخلفية بعد نتيجةٍ لحظية */
  refining: boolean;
  setInstantEval: (b: boolean) => void;
  setPreciseTiming: (b: boolean) => void;
  setHarakatCheck: (b: boolean) => void;
  setRefining: (b: boolean) => void;
  /**
   * طلبُ إعادة تقييم آخر تسجيل: عدّادٌ يُزاد، ولوحةُ التسجيل تُعلِّمه منفَّذًا.
   * ولا يكفي أن تُرقَب الزيادةُ وحدها: اللوحةُ تُفكَّك في تبويب النتيجة، فلو
   * رُقبت الزيادةُ فقط لضاع الطلبُ الصادرُ من هناك — فيُقارَن بالمنفَّذ ليُلتقط
   * عند أوّل تركيبٍ لها.
   */
  rerunToken: number;
  rerunHandled: number;
  requestRerun: () => void;
  markRerunHandled: (token: number) => void;

  /** التحكيم بالقارئ المعتمد */
  refEval: RefEvalState;
  refCache: Record<string, RefAlignment>;
  useReciterGate: boolean;
  /**
   * القارئ المرجعي: 'auto' (بحسب الرواية والمرتبة ونوع التلاوة) أو معرّف قارئٍ بعينه.
   * ومرجعٌ ما حاضرٌ في كل تحليل وإن لم يختر المستخدم شيخًا.
   */
  referenceChoice: string;
  /** نوع التلاوة المرجعية: مرتَّل / مجوَّد */
  recitationStyle: RecitationStyle;
  setReferenceChoice: (id: string) => void;
  setRecitationStyle: (s: RecitationStyle) => void;
  /** القارئ المرجعي الفعلي الآن (المختار أو التلقائي) */
  referenceOf: () => { reciter: ReciterProfile; auto: boolean };
  /**
   * تقييم تلاوة القارئ المعتمد للآية الحالية (جلب صوته وقياسه بالمحرّك) — يدويًّا
   * بالزرّ، أو تلقائيًّا في الخلفية (auto) عند اختيار الآية وبعد كل تسجيل.
   */
  evaluateReciter: (opts?: { auto?: boolean; fastOnly?: boolean }) => Promise<void>;
  setUseReciterGate: (b: boolean) => void;
  refKeyOf: () => string; // مفتاح مرجع الآية والقارئ الحاليَّين
  /** ضمُّ مرجع القارئ (إن حضر) إلى النتيجة الحالية — يُستدعى متى جهز المرجع بعد النتيجة */
  applyReference: () => void;
  /** تهيئة مرجع الآية الحالية تلقائيًّا في الخلفية بعد مهلةٍ يسيرة (إن لم يكن محفوظًا) */
  schedulePrefetch: (delayMs?: number) => void;

  init: () => Promise<void>;
  /** تجهيز السماع الذكي تلقائيًّا إن لم يكن قد جُهِّز (ولا يُعاد بعد فشل) */
  autoLoadModel: () => void;
  setTheme: (t: ThemeMode) => void;
  setAlertOn: (b: boolean) => void;
  /** اختيار سورة — وآيةٍ منها إن أُعطيت (للاستئناف من آخر موضع) */
  selectSurah: (id: number, ayah?: number) => void;
  selectAyah: (n: number) => void;
  setScope: (s: 'ayah' | 'surah') => void;
  setRiwayah: (r: Riwayah) => void;
  setTempo: (t: Tempo) => void;
  setActiveTab: (t: AppScreen) => void;
  setModelSize: (s: ModelSize) => void;
  setTau: (t: number) => void;
  loadModel: () => Promise<void>;
  setRecording: (r: boolean, micError?: string | null) => void;
  setProcessing: (p: boolean, stage?: string) => void;
  setResult: (r: AlignmentResult | null) => void;
  setActiveWord: (i: number) => void;
  advanceAyah: () => boolean;
  progressKey: () => string;
}

function persistSettings(get: () => TahqiqStore) {
  const s = get();
  saveSettings({
    tempo: s.tempo,
    tau: s.tau,
    riwayah: s.riwayah,
    modelSize: s.modelSize,
    alertOn: s.alertOn,
    theme: s.theme,
    lang: s.lang,
    useReciterGate: s.useReciterGate,
    instantEval: s.instantEval,
    preciseTiming: s.preciseTiming,
    harakatCheck: s.harakatCheck,
    favorites: s.favorites,
    quranFontScale: s.quranFontScale,
    offlineMode: s.offlineMode,
    referenceChoice: s.referenceChoice,
    recitationStyle: s.recitationStyle,
  });
}

/** مؤقّت التهيئة التلقائية لمرجع الآية (يُلغى إن تغيّرت الآية قبل انقضائه) */
let prefetchTimer: ReturnType<typeof setTimeout> | null = null;

/** النتيجة بلا تحكيم (حين يتبدّل القارئ المرجعي: لا تبقى مقارنةٌ بقارئٍ لم يعد مرجعًا) */
function selfOnly(r: AlignmentResult | null): AlignmentResult | null {
  if (!r || r.selfPassed === undefined || !r.reciter) return r;
  return { ...r, passed: r.selfPassed, reciter: undefined };
}

export const useTahqiq = create<TahqiqStore>()((set, get) => ({
  surahs: [],
  surahsStatus: 'loading',
  selectedSurahId: 1,
  surahCache: {},
  surahStatus: 'idle',
  selectedAyah: 1,
  scope: 'ayah',
  riwayah: 'hafs',
  tempo: 'tartil',
  activeTab: 'home',
  progress: {},
  sessions: [],
  favorites: [],
  quranFontScale: 1,
  offlineMode: false,
  articulationLetter: null,
  errorFocus: null,
  drillWord: null,
  drillTo: null,
  lessonChapter: null,
  theme: 'day',
  lang: 'ar',

  // «الأدقّ» هي الأصل: بوّابة النصّ كلها قائمةٌ على تمييز الألفاظ، والنموذج الأصغر
  // يُخفق في تمييزها فتُردّ تلاوةٌ سليمة. (٨٠ م.ب تُنزَّل مرةً ثم تُخزَّن في المتصفح،
  // ومن اختار «السريعة» من الإعدادات بقي اختياره.)
  modelSize: 'base',
  tau: 0.8,
  modelStatus: 'idle',
  modelProgress: 0,
  modelMessage: null,

  recording: false,
  micError: null,
  processing: false,
  stage: '',
  result: null,
  activeWord: -1,
  alertOn: true,
  instantEval: true,
  // اختياريّ: نموذجُه كبير، فلا يُجلب إلا لمن طلبه
  preciseTiming: false,
  // أصلُ التطبيق أن يحكم على التجويد، فيُفحص الحروفُ والحركات ما لم يُوقفه القارئ
  harakatCheck: true,
  refining: false,
  rerunToken: 0,
  rerunHandled: 0,

  refEval: { status: 'idle', key: '', stage: '', error: null },
  refCache: {},
  useReciterGate: true,
  referenceChoice: 'auto',
  recitationStyle: 'murattal',

  setTheme: (theme) => {
    set({ theme });
    applyTheme(theme);
    persistSettings(get);
  },
  setLang: (l) => {
    const lang = toLang(l);
    set({ lang });
    applyLang(lang);
    persistSettings(get);
  },

  setInstantEval: (instantEval) => {
    set({ instantEval });
    persistSettings(get);
  },
  setPreciseTiming: (preciseTiming) => {
    set({ preciseTiming });
    persistSettings(get);
  },
  setHarakatCheck: (harakatCheck) => {
    set({ harakatCheck });
    persistSettings(get);
  },
  setRefining: (refining) => set({ refining }),
  /**
   * طلبُ إعادة تقييم آخر تسجيلٍ بالإعدادات الحالية — من أيّ لوحة.
   * (لوحةُ التسجيل هي التي تحتفظ بآخر مُدخَل، فترقب هذا العدّاد وتُعيد.)
   */
  requestRerun: () => set((st) => ({ rerunToken: st.rerunToken + 1 })),
  setQuranFontScale: (quranFontScale) => {
    set({ quranFontScale: Math.min(1.6, Math.max(0.8, quranFontScale)) });
    persistSettings(get);
  },
  setOfflineMode: (offlineMode) => {
    setReciterOffline(offlineMode);
    set({ offlineMode });
    persistSettings(get);
  },
  setArticulationLetter: (articulationLetter) => set({ articulationLetter }),
  setErrorFocus: (errorFocus) => set({ errorFocus }),
  setDrillWord: (drillWord) => set({ drillWord, drillTo: null }),
  reciteAgain: (surahId, ayah, word = null, to = null) => {
    const drillWord = word != null && Number.isInteger(word) && word >= 0 ? word : null;
    const drillTo = drillWord != null && to != null && Number.isInteger(to) && to > drillWord && to - drillWord < 3 ? to : null;
    if (get().selectedSurahId !== surahId) {
      // سورةٌ أخرى: تُختار (فتُمسح نتيجتُها) ثمّ يُضبط ما بعدها
      set({ scope: 'ayah' });
      get().selectSurah(surahId, ayah);
      set({ drillWord, drillTo, activeTab: 'recite' });
      return;
    }
    set({ scope: 'ayah', selectedAyah: ayah, drillWord, drillTo, activeWord: -1, activeTab: 'recite' });
    savePosition({ surahId, ayah, scope: 'ayah' });
  },
  setLessonChapter: (lessonChapter) => set({ lessonChapter }),
  toggleFavorite: (id) => {
    const cur = get().favorites;
    set({ favorites: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] });
    persistSettings(get);
  },
  markRerunHandled: (rerunHandled) => set({ rerunHandled }),
  setUseReciterGate: (useReciterGate) => {
    set({ useReciterGate });
    persistSettings(get);
    get().applyReference();
  },

  setAlertOn: (alertOn) => {
    set({ alertOn });
    persistSettings(get);
  },

  referenceOf: () => {
    const { riwayah, tempo, recitationStyle, referenceChoice } = get();
    return resolveReciter(riwayah, tempo, recitationStyle, referenceChoice);
  },

  refKeyOf: () => refKey(get().selectedSurahId, get().selectedAyah, get().referenceOf().reciter.id),

  setReferenceChoice: (referenceChoice) => {
    set({ referenceChoice, refEval: { status: 'idle', key: '', stage: '', error: null }, result: selfOnly(get().result) });
    persistSettings(get);
    void get().evaluateReciter({ auto: true });
  },

  setRecitationStyle: (recitationStyle) => {
    const ok = stylesFor(get().riwayah).includes(recitationStyle) ? recitationStyle : 'murattal';
    set({
      recitationStyle: ok,
      referenceChoice: 'auto',
      refEval: { status: 'idle', key: '', stage: '', error: null },
      result: selfOnly(get().result),
    });
    persistSettings(get);
    void get().evaluateReciter({ auto: true });
  },

  evaluateReciter: async (opts) => {
    const auto = !!opts?.auto;
    const { scope, surahCache, selectedSurahId, selectedAyah, riwayah, tempo, tau, modelSize, refEval, refCache, modelStatus } =
      get();
    const data = surahCache[selectedSurahId];
    if (scope !== 'ayah' || !data) return;
    const { reciter } = get().referenceOf();
    const key = refKey(selectedSurahId, selectedAyah, reciter.id);
    if (refEval.status === 'loading' && refEval.key === key) return;
    // التلقائي لا يُعيد ما فشل للآية نفسها (لا إلحاح على شبكةٍ منقطعة)، ولا يعمل بلا اتصال
    if (auto && refEval.status === 'error' && refEval.key === key) return;
    if (auto && typeof navigator !== 'undefined' && navigator.onLine === false) return;

    const cached = refCache[key];
    // مرجع محفوظ سابقًا → جاهز فورًا. وما قِيس بالصوت وحده (قبل تجهيز السماع الذكي)
    // يُرقّى إلى القياس الكامل متى جُهِّز — والمستخدم لا يسجّل ولا يُحلَّل له شيء.
    const busy = get().processing || get().recording;
    const upgrade = !!cached && cached.quality === 'fast' && modelStatus === 'ready' && !busy && !opts?.fastOnly;
    if (cached && !upgrade) {
      set({ refEval: { status: 'ready', key, stage: '', error: null, auto } });
      get().applyReference();
      return;
    }
    // التهيئة التلقائية لا تزاحم تسجيلًا جاريًا أو تحليلًا (وتُستأنف بعده من setResult)
    if (auto && busy) return;

    const stage = (t: string) =>
      set({ refEval: { status: 'loading', key, stage: t, error: null, auto } });
    stage(`جلب صوت القارئ المعتمد (${reciter.name})…`);
    try {
      const blob = await fetchReciterBlob(reciter.id, selectedSurahId, selectedAyah);
      stage('فكّ ترميز الصوت…');
      const samples = await decodeBlobTo16k(blob);

      // القياس الكامل (بالسماع الذكي) إن كان جاهزًا؛ وإلا فقياس الصوت وحده في الخيط —
      // فلا يُزاحم تهيئةُ المرجع التلقائية تحليلَ تلاوة المستخدم في العامل.
      const full = modelStatus === 'ready' && !opts?.fastOnly;
      const target = buildTarget(data, 'ayah', selectedAyah);
      const res = await engineAlign(
        { samples, url: null, demo: false },
        {
          tau,
          modelSize,
          target,
          riwayah,
          tempo,
          fast: !full,
          reference: { id: reciter.id, name: reciter.name, pace: reciter.pace },
        },
        {
          stage: (t) => stage(t),
          model: (e) => {
            if (e.status === 'loading') set({ modelStatus: 'loading', modelProgress: e.progress ?? 0 });
            else if (e.status === 'ready') set({ modelStatus: 'ready', modelProgress: 1, modelMessage: null });
          },
        },
      );

      const ref: RefAlignment = {
        label: reciter.name,
        reciterId: reciter.id,
        quality: full ? 'full' : 'fast',
        durationMs: res.durationMs,
        score: res.overallScore,
        words: res.words.map((w) => ({ startMs: w.startMs, endMs: w.endMs })),
      };
      const next = { ...get().refCache, [key]: ref };
      saveRefs(next);
      set({ refCache: next, refEval: { status: 'ready', key, stage: '', error: null, auto } });
      get().applyReference();
    } catch (e: any) {
      set({
        refEval: {
          status: 'error',
          key,
          stage: '',
          auto,
          error:
            e?.message === 'OFFLINE'
              ? 'تعذّر جلب صوت القارئ المعتمد — هذه الخطوة تحتاج اتصالًا بالإنترنت (مرة واحدة لكل آية). ويبقى القارئ المرجعي مسطرةً للسرعة في كل تحليل.'
              : (e?.message ?? 'تعذّر تقييم تلاوة القارئ المعتمد — أعد المحاولة.'),
        },
      });
    }
  },

  schedulePrefetch: (delayMs = 1500) => {
    if (prefetchTimer) clearTimeout(prefetchTimer);
    prefetchTimer = setTimeout(() => {
      prefetchTimer = null;
      // التهيئة المسبقة بقياس الصوت وحده (في الخيط، عشرات الملّي ثانية): لا تُشغل العامل
      // فيتأخّر التحقّق اللحظي إن بدأ القارئ التسجيل — وتُرقّى بعد أول تحليل
      void get().evaluateReciter({ auto: true, fastOnly: true });
    }, delayMs);
  },

  applyReference: () => {
    /**
     * لم يعد المرجعُ يُحكِّم شيئًا: كان يُضمّ إلى النتيجة فيُجيز أو يسحب
     * الاجتياز بمطابقة قارئ، وقد أُزيل ذلك. وبقي المرجعُ لإضاءة الكلمات مع
     * صوت القارئ ولقياس سرعتك (اقتراحُ المرتبة)، وكلاهما لا يُحكم به.
     */
  },

  init: async () => {
    const saved = loadSettings();
    const progress = loadProgress();
    const refs = loadRefs();
    set({
      progress,
      refCache: refs,
      ...(saved.tempo ? { tempo: saved.tempo } : {}),
      ...(typeof saved.tau === 'number' ? { tau: saved.tau } : {}),
      // حفصٌ وحدها الآن: إعدادٌ محفوظٌ بـ«ورش» لا يُستعاد (انظر RiwayahPanel)
      riwayah: 'hafs',
      ...(saved.modelSize ? { modelSize: saved.modelSize } : {}),
      ...(typeof saved.alertOn === 'boolean' ? { alertOn: saved.alertOn } : {}),
      ...(saved.theme ? { theme: saved.theme } : {}),
      lang: toLang(saved.lang),
      ...(typeof saved.useReciterGate === 'boolean' ? { useReciterGate: saved.useReciterGate } : {}),
      ...(typeof saved.instantEval === 'boolean' ? { instantEval: saved.instantEval } : {}),
      ...(typeof saved.preciseTiming === 'boolean' ? { preciseTiming: saved.preciseTiming } : {}),
      ...(typeof saved.harakatCheck === 'boolean' ? { harakatCheck: saved.harakatCheck } : {}),
      ...(Array.isArray(saved.favorites) ? { favorites: saved.favorites.filter((x: unknown) => typeof x === 'number') } : {}),
      ...(typeof saved.quranFontScale === 'number' ? { quranFontScale: saved.quranFontScale } : {}),
      ...(typeof saved.offlineMode === 'boolean' ? { offlineMode: saved.offlineMode } : {}),
      ...(typeof saved.referenceChoice === 'string' ? { referenceChoice: saved.referenceChoice } : {}),
      ...(saved.recitationStyle === 'murattal' || saved.recitationStyle === 'mujawwad'
        ? { recitationStyle: saved.recitationStyle }
        : {}),
    });
    applyTheme(get().theme);
    applyLang(get().lang);
    setReciterOffline(get().offlineMode);
    if (get().surahsStatus === 'ready') return;
    set({ surahsStatus: 'loading' });
    try {
      const surahs = await fetchSurahs();
      set({ surahs, surahsStatus: 'ready' });
      set({ sessions: loadSessions() });
      // يُستعاد آخرُ موضع (لا الفاتحة كلَّ مرة)
      const pos = loadPosition();
      if (pos) {
        set({ scope: pos.scope });
        get().selectSurah(pos.surahId, pos.ayah);
      } else get().selectSurah(get().selectedSurahId || 1);
    } catch {
      set({ surahsStatus: 'error' });
    }
    // السماع الذكي شرطُ الاجتياز (التحقّق من أنّ المقروء هو الآية)، فيُجهَّز تلقائيًّا
    // عند الفتح — مرةً واحدة ثم يُخزَّن في المتصفّح ويعمل دون إنترنت.
    get().autoLoadModel();
  },

  autoLoadModel: () => {
    if (get().modelStatus !== 'idle') return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    void get().loadModel();
  },

  selectSurah: (id, ayah = 1) => {
    const first = Number.isInteger(ayah) && ayah >= 1 ? ayah : 1;
    set({ selectedSurahId: id, selectedAyah: first, result: null, activeWord: -1, drillWord: null, drillTo: null });
    savePosition({ surahId: id, ayah: first, scope: get().scope });
    // آيةٌ محفوظة تتجاوز عددَ آيات السورة (تخزينٌ عبث به) تُردّ إلى الأولى
    const clampAyah = (d: SurahData) => {
      if (get().selectedSurahId !== id) return;
      const last = d.meta.numberOfAyahs;
      if (get().selectedAyah > last) {
        set({ selectedAyah: 1 });
        savePosition({ surahId: id, ayah: 1, scope: get().scope });
      }
    };
    void (async () => {
      const cached = surahCache.get(id);
      if (cached) {
        set((s) => ({ surahCache: { ...s.surahCache, [id]: cached }, surahStatus: 'ready' }));
        clampAyah(cached);
        get().schedulePrefetch();
        return;
      }
      set({ surahStatus: 'loading' });
      try {
        const d = await fetchSurah(id);
        surahCache.set(id, d);
        set((s) => ({ surahCache: { ...s.surahCache, [id]: d }, surahStatus: 'ready' }));
        clampAyah(d);
        get().schedulePrefetch();
      } catch {
        set({ surahStatus: 'error' });
      }
    })();
  },

  selectAyah: (n) => {
    set({ selectedAyah: n, result: null, activeWord: -1, drillWord: null, drillTo: null, refEval: { status: 'idle', key: '', stage: '', error: null } });
    savePosition({ surahId: get().selectedSurahId, ayah: n, scope: get().scope });
    // القارئ المرجعي حاضرٌ في كل تحليل: يُهيَّأ مرجعُ الآية في الخلفية ولو لم يُطلب
    get().schedulePrefetch();
  },
  setScope: (scope) => {
    set({ scope, drillWord: null, drillTo: null });
    savePosition({ surahId: get().selectedSurahId, ayah: get().selectedAyah, scope });
  },
  /**
   * تبديلُ الرواية — بلا واجهةٍ تدعوه الآن: حفصٌ وحدها معتمدة (انظر
   * RiwayahPanel). ويبقى كما هو لأنّ أصولَ ورشٍ في محرّك الأحكام ساكنةٌ
   * تنتظر مرجعًا صوتيًّا لها، فيعود الاختيارُ بسطرٍ واحد.
   */
  setRiwayah: (riwayah) => {
    // القارئ المختار من روايةٍ أخرى لا يصلح مرجعًا: يعود الاختيار تلقائيًّا
    const { referenceChoice, recitationStyle } = get();
    const keep = referenceChoice === 'auto' || resolveReciter(riwayah, get().tempo, recitationStyle, referenceChoice).auto === false;
    set({
      riwayah,
      result: null,
      activeWord: -1,
      refEval: { status: 'idle', key: '', stage: '', error: null },
      ...(keep ? {} : { referenceChoice: 'auto' }),
      ...(stylesFor(riwayah).includes(recitationStyle) ? {} : { recitationStyle: 'murattal' as RecitationStyle }),
    });
    persistSettings(get);
    get().schedulePrefetch();
  },
  setTempo: (tempo) => {
    set({ tempo, result: null, activeWord: -1, refEval: { status: 'idle', key: '', stage: '', error: null } });
    persistSettings(get);
    get().schedulePrefetch();
  },
  setActiveTab: (activeTab) => set({ activeTab: toScreen(activeTab) }),
  setModelSize: (modelSize) => {
    set({ modelSize, modelStatus: 'idle', modelProgress: 0, modelMessage: null });
    persistSettings(get);
  },
  setTau: (tau) => {
    set({ tau });
    persistSettings(get);
  },

  loadModel: async () => {
    const size = get().modelSize;
    fileProgress.clear();
    set({ modelStatus: 'loading', modelProgress: 0, modelMessage: null });
    try {
      await engineLoadModel(size, (p) => {
        fileProgress.set(p.file || 'file', p.progress ?? 0);
        const vals = [...fileProgress.values()];
        const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
        set({ modelProgress: Math.max(0, Math.min(1, avg)) });
      });
      set({ modelStatus: 'ready', modelProgress: 1 });
    } catch (e: any) {
      set({
        modelStatus: 'error',
        modelMessage: e?.message ?? 'تعذّر تحميل النموذج — سيُستخدم المحرّك الاحتياطي تلقائيًا',
      });
    }
  },

  setRecording: (recording, micError = null) => set({ recording, micError }),
  setProcessing: (processing, stage = '') => set({ processing, stage, ...(processing ? { activeTab: 'result' as const } : {}) }),
  setActiveWord: (activeWord) => set({ activeWord }),

  progressKey: () => `${get().selectedSurahId}:${get().riwayah}`,

  setResult: (result) => {
    if (!result) {
      set({ result: null, activeWord: -1 });
      return;
    }
    const { selectedSurahId, selectedAyah, scope, riwayah, progress, refCache } = get();

    // مرجعُ القارئ لا يُحكِّم شيئًا: يُهيَّأ في الخلفية لإضاءة الكلمات مع صوته
    // ولقياس سرعتك (اقتراحُ المرتبة) — والاجتيازُ من حروفك ومقاديرك وحدها.
    const { reciter } = get().referenceOf();
    let final: AlignmentResult = { ...result, selfPassed: result.passed };
    let needRef = false;
    if (!result.demo && scope === 'ayah') {
      const ref = refCache[refKey(selectedSurahId, selectedAyah, reciter.id)];
      // لا تحكيمَ بقارئ: المرجعُ يُحفظ لإضاءة الكلمات مع صوته ولقياس السرعة لا للاجتياز
      needRef = !ref || ref.quality === 'fast';
    }

    let nextProgress = progress;
    if (scope === 'ayah') {
      const key = `${selectedSurahId}:${riwayah}`;
      const prev = progress[key]?.[selectedAyah];
      const passed = final.passed || !!prev?.passed;
      // اجتيازٌ منحته هذه النتيجة الآن (لم يكن قبلها) — ولا يُسحب بعدها بمرجع قارئ.
      final = { ...final, progressGranted: final.passed && !prev?.passed };
      const rec: AyahRecord = {
        bestScore: Math.max(prev?.bestScore ?? 0, final.overallScore),
        lastScore: final.overallScore,
        passed,
        at: Date.now(),
      };
      nextProgress = { ...progress, [key]: { ...(progress[key] ?? {}), [selectedAyah]: rec } };
      saveProgress(nextProgress);
    }
    /**
     * سجلُّ الجلسة — يُلحَق بكل نتيجةٍ استُمع فيها بالألفاظ (لا اللحظية ولا
     * التجريبية): فتقاريرُ المتعلّم تُبنى على ما وقع فعلًا لا على تقدير.
     */
    let nextSessions = get().sessions;
    if (!final.demo && !final.instant) {
      const judged = final.words;
      const rulesOf = (pick: (w: (typeof judged)[number]) => boolean) =>
        judged.filter(pick).flatMap((w) => (w.tajweed?.rules ?? []).map((r) => r.label));
      const rec: SessionRecord = {
        at: Date.now(),
        surahId: selectedSurahId,
        surahName: get().surahCache[selectedSurahId]?.meta.name ?? '',
        ayah: selectedAyah,
        scope,
        score: final.overallScore,
        passed: final.passed,
        textCheck: final.textCheck,
        tempo: final.tempo,
        words: judged.length,
        short: judged.filter((w) => w.status === 'short').length,
        long: judged.filter((w) => w.status === 'long').length,
        silent: judged.filter((w) => w.status === 'silent').length,
        lahnJaliy: judged.reduce((n, w) => n + (w.lahn ?? []).filter((l) => l.jaliy && l.sure).length, 0),
        lahnVowel: judged.reduce((n, w) => n + (w.lahn ?? []).filter((l) => !l.jaliy).length, 0),
        missedRules: rulesOf((w) => w.status === 'short' || w.status === 'long' || w.status === 'silent'),
        okRules: rulesOf((w) => w.status === 'ok' || w.status === 'excellent'),
      };
      nextSessions = [...nextSessions, rec].slice(-SESSIONS_MAX);
      saveSessions(nextSessions);
    }
    set({ result: final, activeWord: -1, activeTab: 'result', progress: nextProgress, sessions: nextSessions });
    // بعد أن تفرغ الواجهة من التحليل (processing) يُهيَّأ المرجع أو يُرقّى، ثم يُضمّ
    if (needRef) {
      if (prefetchTimer) clearTimeout(prefetchTimer);
      prefetchTimer = setTimeout(() => {
        prefetchTimer = null;
        void get().evaluateReciter({ auto: true });
      }, 600);
    }
  },

  advanceAyah: () => {
    const { selectedSurahId, selectedAyah, surahCache } = get();
    const data = surahCache[selectedSurahId];
    const last = data?.meta.numberOfAyahs ?? 0;
    if (!last || selectedAyah >= last) return false;
    set({ selectedAyah: selectedAyah + 1, result: null, activeWord: -1, activeTab: 'recite', scope: 'ayah', drillWord: null, drillTo: null });
    savePosition({ surahId: selectedSurahId, ayah: selectedAyah + 1, scope: 'ayah' });
    return true;
  },
}));

export { PASS_SCORE };
