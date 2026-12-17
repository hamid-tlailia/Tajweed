/**
 * شاشاتُ التطبيق.
 *
 * خمسٌ منها أقسامٌ رئيسة في الشريط السفلي (home · mushaf · recite · learn ·
 * more)، وبقيّتُها شاشاتٌ داخلية يُدخَل إليها منها. والشريطُ يُبرز القسمَ الذي
 * تنتمي إليه الشاشةُ الجارية (انظر SECTION_OF) — فلا تبقى «الرئيسية» مضيئةً
 * والمستعملُ في غيرها، ولا تُكتب الحالةُ النشطة يدويًّا في مكانين.
 *
 * والأسماءُ القديمة (practice · lessons · reports · settings · progress)
 * تبقى مقبولةً وتُحوَّل، فلا ينكسر إعدادٌ محفوظٌ ولا رابطٌ قديم.
 */
export type AppScreen =
  | 'home'
  | 'mushaf'
  | 'recite'
  | 'learn'
  | 'more'
  | 'surahs'
  | 'result'
  | 'errors'
  | 'academy'
  | 'articulation'
  | 'memorize'
  | 'reports'
  | 'settings'
  | 'help';

/** الأقسامُ الخمسة في الشريط السفلي */
export type AppSection = 'home' | 'mushaf' | 'recite' | 'learn' | 'more';

/** إلى أيّ قسمٍ تنتمي كلُّ شاشة — منه تُشتقّ الحالةُ النشطة في الشريط */
export const SECTION_OF: Record<AppScreen, AppSection> = {
  home: 'home',
  mushaf: 'mushaf',
  surahs: 'mushaf',
  recite: 'recite',
  result: 'recite',
  errors: 'recite',
  learn: 'learn',
  academy: 'learn',
  articulation: 'learn',
  memorize: 'learn',
  more: 'more',
  reports: 'more',
  settings: 'more',
  help: 'more',
};

/** تحويلُ الأسماء القديمة إلى الجديدة (إعداداتٌ محفوظة من نسخةٍ سابقة) */
export function toScreen(v: string | null | undefined): AppScreen {
  switch (v) {
    case 'practice':
      return 'recite';
    case 'lessons':
      return 'academy';
    case 'progress':
      return 'reports';
    case undefined:
    case null:
    case '':
      return 'home';
    default:
      return (SECTION_OF as Record<string, AppSection>)[v] ? (v as AppScreen) : 'home';
  }
}

/** @deprecated الاسمُ القديم — يبقى لتوافق الشفرة القائمة */
export type AppTab = AppScreen;

// TAHQĪQ — shared domain types

export type ModelSize = 'tiny' | 'base';
export type EngineId = 'quran-asr' | 'whisper-attn' | 'whisper-ts' | 'whisper-energy' | 'offline-dtw';
export type ModelStatus = 'idle' | 'loading' | 'ready' | 'error';

/** الرواية المقروء بها — لكل رواية أصولُها في المدود والهمز والإمالة */
export type Riwayah = 'hafs' | 'warsh';

/**
 * مراتب القراءة الثلاثة المعروفة عند أهل الأداء (النشر لابن الجزري):
 * الترتيل أتمّها بيانًا، ثم التدوير، ثم الحدر أسرعها مع بقاء الأحكام.
 * تتغيّر مدة الحركة لا عدد الحركات.
 */
export type Tempo = 'hadr' | 'tadwir' | 'tartil';

/** الوضع اللوني: ليلي (افتراضي) أو نهاري */
export type ThemeMode = 'night' | 'day';

/** درجة «جيد» فأعلى تُعدّ اجتيازًا للآية ويُفتح ما بعدها */
export const PASS_SCORE = 70;

/** كلمة في الجلسة الحية: حكمها اللحظي أثناء القراءة */
/** read: تقدّم عليها الضوء (انتهى صوتها) وحكمُها قيد التريّث */
export type LiveWordStatus = WordStatus | 'pending' | 'current' | 'read';

export interface LiveWordResult {
  index: number;
  status: WordStatus;
  measuredMs: number;
  expectedMs: number;
}

export interface LiveAlert {
  index: number;
  word: string;
  title: string;
  action: string;
  tone: 'warn' | 'danger' | 'mint';
  at: number;
}

/** لقطة لحظية للمرافقة الحية تُعرض أثناء التسجيل */
export interface LiveSnapshot {
  cursor: number; // فهرس الكلمة الجارية (-1 قبل البدء)
  started: boolean; // سُمع صوت أول كلمة؟
  doneCount: number;
  violations: number;
  okCount: number;
  /** كم كلمة تقدّم بها الضوء على تقدير النموذج (بلا سكتةٍ ولا انخفاض صوت) */
  estimatedCount: number;
  /** لكل كلمة: حالتها وزمنها المقيس، ومقدارها ونافذة أوجهها بعدلة السرعة الجارية (لشريطها تحتها) */
  words: { status: LiveWordStatus; measuredMs: number; boundary?: string; expectedMs?: number; minMs?: number; maxMs?: number }[];
  currentVoicedMs: number;
  currentExpectedMs: number;
  /** نافذة الأوجه الجائزة للكلمة الجارية (قصْر/توسّط/إشباع حيث جازت) */
  currentMinMs: number;
  currentMaxMs: number;
  /** مَطُّ المدّ اللازم المتسامَح فيه للكلمة الجارية (0 إن لم يكن فيها لازم) */
  currentStretchMs?: number;
  /** مقدار الكلمة الجارية بالحركات — يُعرض للمتعلِّم مع الزمن */
  currentHarakat: number;
  /**
   * نسبةُ ما قُرئ من الكلمة الجارية (٠..١) — منها موضعُ الحرف الجاري في
   * التتبّع الحرفيّ. وهي من الزمن **المصوَّت** مقيسًا إلى أعلى أوجه الكلمة:
   * تقف عند سكتة القارئ، ولا تبلغ الواحد قبل أن يُسمع حدُّ الكلمة.
   */
  currentLetterRatio?: number;
  stalledMs: number; // صمتٌ منذ آخر صوت (بعد البدء)
  lastAlert: LiveAlert | null;
  /** كيف أُقفلت آخر كلمة: سكتة/انخفاض/تقدير نموذج/تجاوز */
  lastBoundary: 'gap' | 'dip' | 'model' | 'timeout' | null;
  finished: boolean;
  /** مجموع الزمن المصوّت منذ البدء (م.ث) */
  voicedMs: number;
  /** جُمّدت المرافقة: تبيّن أن المقروء ليس نصّ الآية */
  frozen: boolean;
  /** القارئ في البسملة التي ابتدأ بها قبل الآية (ليست من الآية ولا تُحسب) */
  inPrefix: boolean;
  /** مستوى صوت القارئ (متوسّطُ ما علا من الصوت، 0..1) — دونه لا يُحكم أثناء التلاوة بمقدار المدّ */
  voiceLevel?: number;
}

/**
 * التحقّق اللحظي من النصّ أثناء المرافقة الحية (بالسماع الذكي في الخلفية):
 *   off        السماع الذكي غير جاهز — يُتحقَّق بعد الإيقاف
 *   checking   لم يُسمع بعدُ ما يكفي للحكم
 *   same       ما سُمع حتى الآن من هذه الآية
 *   unsure     بين بين (سماعٌ مضطرب)
 *   warn       ما سُمع لا يشبه الآية — إنذارٌ أول
 *   other      تأكّد: المقروء ليس نصّ الآية — جُمّدت المرافقة
 */
export interface LiveTextCheck {
  status: 'off' | 'checking' | 'same' | 'unsure' | 'warn' | 'other';
  /** عدد الكلمات المسموعة حتى الآن */
  heard: number;
  /** نسبة المسموع الذي من الآية */
  precision: number;
  /** آخر نصٍّ سُمع (للعرض) */
  text: string;
  /**
   * ماذا يشبه المسموع؟ (من مطابقة المصحف كلّه)
   *   target  نصّ الآية المختارة
   *   quran   آيةٌ أخرى (تُذكر في otherLabel)
   *   speech  كلامٌ عاديٌّ ليس من القرآن
   *   unknown غير بيّن
   */
  kind?: 'target' | 'quran' | 'speech' | 'unknown';
  /** إن كان آيةً أخرى: مسماها («سورة الفاتحة — الآية ٥») */
  otherLabel?: string;
  /** القناة التي قدّمت النص: تعرّف المتصفح أو Whisper المحلي */
  source?: 'browser' | 'whisper';
}

/** مقارنة كلمة من تلاوة المستخدم بنظيرتها عند القارئ المعتمد */
export interface ReciterWordCompare {
  index: number;
  word: string;
  userMs: number;
  refMs: number;
  scaledRefMs: number; // زمن القارئ بعد تعديله بسرعة المستخدم
  sim: number; // 0..1
  /** اتجاه المخالفة إن خرجت الكلمة عن نسق القارئ: أقصر/أطول/لم تُسمع */
  dir?: 'ok' | 'short' | 'long' | 'silent';
}

/** نتيجة التحكيم: مقارنة تلاوة المستخدم بتلاوة القارئ المعتمد */
export interface ReciterCompare {
  refLabel: string; // اسم القارئ المرجعي
  matchPct: number; // 0..100
  passed: boolean;
  scale: number; // سرعة المستخدم نسبة إلى القارئ (المطبَّقة بعد الترجيح والحدود)
  /** سرعة المستخدم الخام نسبةً إلى القارئ (قبل الترجيح والحدود) */
  rawScale?: number;
  /** الآية قصيرة أو كلماتها مدودٌ لازمة: قُورنت أزمنتها بأزمنة القارئ كما هي تقريبًا */
  anchored?: boolean;
  perWord: ReciterWordCompare[];
  note?: string;
}

/** أزمنة القارئ المعتمد المخزَّنة مرجعًا لكل آية وقارئ */
export interface RefAlignment {
  label: string;
  /** معرّف القارئ (reciter.ts) */
  reciterId?: string;
  /** full: قيس بالسماع الذكي · fast: بقياس الصوت وحده (يُرقّى متى جُهِّز السماع) */
  quality?: 'full' | 'fast';
  durationMs: number;
  score: number; // درجة القارئ على قياس التطبيق نفسه
  words: { startMs: number; endMs: number }[];
}

export interface SurahMeta {
  id: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  revelationType: string; // 'Meccan' | 'Medinan'
  numberOfAyahs: number;
}

export interface Ayah {
  number: number;
  numberInSurah: number;
  text: string; // Uthmani text with full tashkeel
}

export interface SurahData {
  id: number;
  meta: SurahMeta;
  ayahs: Ayah[];
}

export interface RuleBadge {
  label: string;
  tone: 'gold' | 'mint' | 'slate';
  note?: string; // شرح موجز موثوق للحكم (يظهر في التلميح و«دليل الأحكام»)
}

export interface WordTajweed {
  word: string;
  syllables: number;
  isMadd: boolean;
  maddType: string | null; // أول حكم مد مكتشف (للعرض المختصر)
  isGhunna: boolean;
  ghunnaType: string | null; // أول حكم غُنّة مكتشف (للعرض المختصر)
  rules: RuleBadge[]; // كل الأحكام المكتشفة (مدود أولًا، ثم غُنن، ثم أحكام الحروف)
  expectedMs: number; // model expected duration for tajweed timing
  /**
   * نافذة الأوجه الجائزة لزمن الكلمة (بالملي ثانية): من قرأ بالقصر أو التوسط
   * أو الإشباع حيث جازت لم يُخطَّأ. وتساوي expectedMs حين لا أوجه للكلمة.
   */
  minMs: number;
  maxMs: number;
  /**
   * أعلى زمنٍ يُتسامح فيه قبل الحكم بالطول — للمدّ اللازم وحده (والفواتح منه):
   * القرّاء المعتمدون يمدّونه أطول من ستّ حركاتِ مقطعٍ بسرعتهم، فلا يُخطَّأ من
   * حاكاهم. (الحدّ الأدنى باقٍ ستَّ حركات: فمن قصّر أُخذ به.)
   */
  stretchMs?: number;
  /**
   * وزنُ الكلمة في تقدير سرعة القارئ (٠..١): المدود اللازمة والفواتح وما فيه
   * أوجهٌ واسعة أو وقف لا تصلح «مسطرةً» للسرعة — فهي موضع الامتحان نفسه.
   */
  rulerWeight?: number;
  /** مقدار الكلمة بالحركات (وحدة القياس في التجويد) — للعرض التعليمي */
  harakat: number;
  /** الكلمة في موضع وقفٍ (آخر الآية/المقطع) — تُحسب فيها أحكام الوقف */
  atWaqf?: boolean;
  /** من فواتح السور (تُهجَّى بأسماء حروفها: الٓمٓ ← أَلِفْ لَامْ مِيمْ) */
  fatiha?: boolean;
}

export type WordStatus = 'excellent' | 'ok' | 'short' | 'long' | 'silent';

/** حدّا كلمةٍ في التسجيل (م.ث) */
export interface WordSpan {
  startMs: number;
  endMs: number;
}

export interface WordAlignment {
  index: number;
  ayah: number;
  word: string;
  startMs: number;
  endMs: number;
  confidence: number; // 0..1
  status: WordStatus;
  tajweed: WordTajweed;
  /**
   * هل تبيّن لفظُ الكلمة في المسموع (بالسماع الذكي)؟ false: استمع فلم يسمعها
   * (أُسقطت أو أُبدلت، أو المقروء ليس الآية) — فلا يُحكم على زمنها «جيدًا».
   * غيرُ معرَّف: لم يُستمع بالألفاظ (نتيجةٌ لحظية) أو عرضٌ تجريبي.
   */
  textHeard?: boolean;
  /**
   * ما عُلِّم على حروف الكلمة وحركاتها (محرّك الحروف والحركات) — انظر harakat.ts.
   * `jaliy` فيه لحنٌ جليّ: أحالَ حرفًا أو بنيةَ الكلمة، فلا يُتجاوز عنه.
   */
  lahn?: {
    kind: string;
    note: string;
    sure: boolean;
    jaliy: boolean;
    letter: string;
    at: number | null;
    /** بابُ الحكم إن لم يكن حرفًا أو حركة: «emphasis» للتفخيم والترقيق، «leen» لمدّ اللين (تجريبيّان) */
    rule?: 'emphasis' | 'leen' | 'qalqala';
    /** الصوابُ وما سُمع بحرفٍ وحركة (انظر harakatPair) — للعرض وحده */
    want?: string;
    said?: string;
  }[];
  /**
   * سُمعت الكلمةُ بلفظها لكنّ المحاذاة لم تُعطِها حدًّا زمنيًّا يُعتدّ به
   * (يقع في المواضع المكرَّرة كـ«الرحمن الرحيم» في الفاتحة): فلا يُقال «لم
   * تُسمع» — إنّما لم يُقَس زمنُها.
   */
  timingUnmeasured?: boolean;
}

export interface CoachTip {
  index: number;
  word: string;
  status: WordStatus;
  title: string;
  action: string;
}

/**
 * سجلُّ جلسةِ تسميعٍ واحدة — يُلحَق ولا يُعدَّل.
 *
 * المخزَّنُ قبله (`AyahRecord`) يحفظ أفضلَ درجةٍ لكل آية ووقتَ آخر محاولة فحسب،
 * فلا يُستخرج منه تطوُّرُ الأداء مع الوقت ولا أكثرُ الأحكام خطأً. وهذه بياناتٌ
 * طلبها المتعلّم في التقارير، فلا تُختلق ولا تُقدَّر: تُسجَّل كما وقعت.
 * (سجلٌّ مستقلٌّ في مفتاحه، لم يُغيَّر به شيءٌ ممّا كان يُخزَّن.)
 */
export interface SessionRecord {
  /** وقتُ الجلسة */
  at: number;
  surahId: number;
  surahName: string;
  ayah: number;
  scope: 'ayah' | 'surah';
  /** الدرجة الذاتية ٠–١٠٠ */
  score: number;
  passed: boolean;
  textCheck: TextCheck;
  tempo: Tempo;
  /** كلماتُ الآية، وما خرج منها عن المقدار */
  words: number;
  short: number;
  long: number;
  silent: number;
  /** مواضعُ اللحن الجليّ والحركات (محرّك الحروف) */
  lahnJaliy: number;
  lahnVowel: number;
  /** أحكامُ الكلمات التي خرجت عن المقدار — منها «أكثر الأخطاء تكرارًا» */
  missedRules: string[];
  /** أحكامُ الكلمات التي جاءت في المقدار — منها «ما أتقنتَه» */
  okRules: string[];
}

export interface AyahRecord {
  bestScore: number;
  lastScore: number;
  passed: boolean;
  at: number;
}

export type TextCheck = 'ok' | 'weak' | 'mismatch' | 'unverified' | 'nospeech' | 'demo';

/**
 * هل يجوز الحكمُ على التلاوة (والاجتياز بها)؟
 *
 * لا تُجاز تلاوةٌ حتى يتبيّن أن المقروء هو الآية المختارة. فالأزمنةُ وحدها —
 * ولو قِيسَت من صوتٍ حقيقي — يمكن أن تُطابق أيَّ كلامٍ عربيّ («أكل أحمد تفاحة»
 * مثلًا)، لذلك يكون إخفاق السماع الذكي (`textUnavailable`) حالةً غير معتمدة:
 * تُعرض فيها الأزمنة للتشخيص والتدريب، ولا تُفتح بها الآية. أمّا العرض التجريبي
 * فهو استثناءٌ صريح لأنه صوتٌ مولَّد من نصّ الآية نفسه.
 */
export function timingVerdictAllowed(textCheck: TextCheck, _textUnavailable?: boolean): boolean {
  return textCheck === 'ok' || textCheck === 'demo';
}

export interface AlignmentResult {
  /**
   * غنّاتُ الوصل من هذا التسجيل تُحفظ في مخزن القارئ الذي أُخذت لقطتُه
   * (`commitReaderGhunna` في الخيط الرئيس). أزمنةٌ وبصمةٌ لا صوت.
   */
  ghunnaMemo?: import('./ghunna-selfref').GhunnaMemo;
  targetKey: string;
  targetLabel: string;
  engine: EngineId;
  transcript: string;
  transcriptMatch: number; // 0..1 — درجة مطابقة النصّ (F1 على الكلمات) أو تغطية الصوت
  matchSource: 'transcript' | 'coverage' | 'demo';
  predWords: { word: string; ok: boolean; prefix?: boolean }[];
  /**
   * بوّابة النصّ — هل قُرئت **هذه** الآية؟
   *   ok         تبيّن نصّ الآية في المسموع (يجوز الاجتياز)
   *   weak       تبيّن بعضُه فقط (نصفُ آية، أو سماعٌ رديء) — لا اجتياز
   *   mismatch   المسموع بعيدٌ عن الآية (كلامٌ آخر أو آيةٌ أخرى) — لا اجتياز
   *   unverified لم يُستمع بالألفاظ (نتيجةٌ لحظية، أو تعذّر السماع الذكي) — لا اجتياز
   *   nospeech   لم يُسمع في التسجيل كلامٌ أصلًا (صمتٌ أو ضجيج) — لا اجتياز
   *   demo       عرضٌ تجريبي
   */
  textCheck: TextCheck;
  /**
   * أخفق السماع الذكي: استمع إلى **كلامٍ بيّن** فلم يُخرج لفظًا عربيًّا واحدًا —
   * فاللفظ لم يُتحقَّق منه (ولا يُقال إن القارئ لم يقرأ الكلمات).
   */
  textUnavailable?: boolean;
  /**
   * تبيّن النصُّ بقياس **احتمال** نصّ الآية على الصوت (لا بتفريغٍ حرّ): يقع هذا
   * حين يهذي التفريغُ على التلاوة المجوَّدة، فيُردّ نصٌّ صحيح ثم يُقبل بالاحتمال.
   */
  textVerifiedByLikelihood?: boolean;
  /** حدودُ الكلمات من محاذاةٍ قسرية بـCTC لا من قياس الطاقة (التوقيت الدقيق) */
  preciseTiming?: boolean;
  /**
   * المسموع كما كتبه محرّك السماع بلا توجيهٍ بالآية — به يُعرَف أهو هذه الآية
   * أم غيرُها أم كلامٌ عاديّ، فلا يُسأل سؤالٌ مفتوحٌ عن نصٍّ معلوم.
   */
  textRaw?: string;
  /**
   * مواضعُ خالف فيها المسموعُ الآيةَ، وقد سُئل النموذج عن كلٍّ منها سؤالًا مغلقًا:
   * هل كلماتُ الآية هي ما في هذه الإطارات؟ فما قَبِلَه (accepted) خطأُ قراءةٍ من
   * النموذج لا من القارئ، وما ردّه فهو خطأٌ في التلاوة يُعرَض للقارئ.
   */
  asrDiffs?: { expected: string; heard: string; gap: number; accepted: boolean }[];
  /** كلماتٌ زائدة قيلت بين كلمتين من الآية سُمع لفظُهما */
  asrExtras?: { after: number; words: string[] }[];
  /** ثقةُ محرّك السماع في الحروف التي كتبها (٠–١) */
  asrConfidence?: number;
  /**
   * ما طبّقه المتصفّحُ فعلًا على المايك. فكتمُ الضجيج يقطع ذيلَ المدّ والهسيسَ
   * الذي يُفرّق الصادَ من الزاي — فإن أبقاه الجهازُ مشغَّلًا رغم طلب إطفائه
   * فسد الحكمُ على الحروف، ويجب أن يُقال للقارئ لا أن يُترك يظنّ تلاوته سليمة.
   */
  mic?: { noiseSuppression?: boolean; echoCancellation?: boolean; autoGainControl?: boolean; sampleRate?: number; capture?: string };
  /**
   * حكمُ الحروف والحركات (نموذج Hisnlabs/tajweed-v2 عبر `harakat.ts`):
   *   judged/letters  عددُ الحركات والحروف التي فُحصت فعلًا
   *   fit             بعدُ الصوت عن النصّ الصوتيّ لكلّ إطار (قريبُ الصفر إن كان هو)
   *   skipped         لم يُحكم: 'fit' المسموع ليس هذا النصّ، 'long' التسجيل أطول،
   *                   'noref' لا مرجعَ صوتيًّا للآية، 'off' لم يُطلب، 'failed' تعذّر
   *   narrow/noisy    نطاقٌ ضيّق (هاتف/بلوتوث) أو ضجيج — تُرفع معهما العتبات
   */
  harakat?: {
    judged: number;
    letters: number;
    jaliy: number;
    vowels: number;
    fit: number | null;
    skipped: string | null;
    /** سببُ تعذّر الفحص بلفظه — يُعرض للقارئ، فلا تمرّ تلاوةٌ بلا فحصٍ صامتًا */
    reason?: string;
    narrow: boolean;
    noisy: boolean;
  };
  /** لم يُسمع في التسجيل كلامٌ أصلًا (صمتٌ أو ضجيجُ محيط) — انظر audio.speechPresence */
  noSpeech?: boolean;
  /**
   * الطبقةُ الأولى: وصفُ صلاحية التسجيل للحكم (انظر audio-quality.ts).
   * `verdict: 'unusable'` يعني أنّ المحرّك **امتنع** عن الحكم على الحروف
   * والمقادير: لا خطأَ يُنسب للقارئ، ولا اجتيازَ يُمنح — إنّما يُطلب تسجيلٌ أصلح.
   */
  audio?: {
    verdict: 'good' | 'fair' | 'unusable';
    snrDb: number;
    peakDb: number;
    clipRatio: number;
    narrowBand: boolean;
    reasons: string[];
    advice: string | null;
  };
  /** امتنع المحرّكُ عن الحكم (جودةُ التسجيل) — الدرجةُ والاجتيازُ لا معنى لهما */
  abstained?: boolean;
  /**
   * أحكامُ التجويد مقيسةٌ على **رموزها بعد محاذاة الحروف** لا على زمن
   * الكلمة كلِّها. وهي الطبقةُ المعايَرة (انظر `docs/CALIBRATION.md`)،
   * فمتى قامت كان حكمُها هو المعتمد، وصار زمنُ الكلمة مؤشِّرًا تقريبيًّا
   * لا يُتَّهم به — فقد رُصد أنّه يَسِم ثماني كلماتٍ من تلاوةٍ صحيحةٍ لم
   * تقع فيها مخالفةٌ واحدةٌ في الطبقة المعايَرة.
   */
  ruleChecksCharLevel?: boolean;
  /**
   * سقط مسارُ الحروف فلم تُقَس الأحكامُ على رموزها، وهذا سببُه بلفظه —
   * يُعرض للقارئ، فلا يسقط القياسُ صامتًا. وعندئذٍ لا يُتَّهم بزمن الكلمة.
   */
  ruleChecksFell?: string;
  /**
   * قِيست الحروفُ ولم يكن في الآية موضعُ غنّةٍ ولا مدٍّ ولا قلقلة (مثل
   * ﴿فَقُتِلَ كَیۡفَ قَدَّرَ﴾). ليس سقوطًا ولا عيبًا في أحد، فلا يُقال بلفظ العجز.
   */
  ruleChecksNone?: boolean;
  /**
   * أحكامُ التجويد المقيسة من الصوت نفسِه (الغُنّة والقلقلة) — انظر
   * `tajweed-acoustics.ts`. وما تعذّر قياسُه يُردّ `unknown` ولا يُنسب خطأً.
   */
  ruleChecks?: {
    index: number;
    word: string;
    rule: 'ghunna' | 'qalqala' | 'madd' | 'izhar' | 'emphasis';
    label: string;
    verdict: 'ok' | 'short' | 'missing' | 'long' | 'unknown';
    /**
     * الحالةُ المعروضة، لا رابعَ لها: `error` خطأٌ مؤكَّدٌ بدليل ·
     * `correct` أداءٌ صحيحٌ بدليل · `insufficient` امتناعٌ لضعف الدليل.
     */
    state: 'error' | 'correct' | 'insufficient';
    measured: number;
    expected: number;
    confidence: number;
    note: string;
    /**
     * حالةُ الحدّ الذي يتوقّف عليه الحكم، من الحالة المشتركة (`boundary.ts`):
     * `undecided` موضعُ وقفٍ محتملٍ امتُنع عنه.
     */
    boundary?: 'waqf' | 'wasl' | 'undecided';
    /**
     * **كهرمانيٌّ «يحتاج مراجعة»** (أمرُ صاحب المستودع ١٧/١٢ ٢٠:١٦، «لا يبقى حكمٌ
     * صامت»): حكمٌ يُعرض على كلمته باسم حكمه ولا يدخل الدرجة — صورةُ الوصل عند حدٍّ
     * غيرِ محسوم، وما لم يُقَس على الضبط بلا اتّهامٍ كاذب.
     */
    review?: boolean;
    /** أحمرُ يُحتسب وإن كان بابُه تجريبيًّا في جملته (ترقيقُ الراء المفتوحة في الوصل) */
    counted?: boolean;
  }[];
  /**
   * صحّةُ المحرّك في هذا التحليل: كم حكمًا توقّف على حدّ، وكم منها امتُنع عنه
   * لأنّ الحدّ غيرُ محسوم، وكم عند وقف. تُجمع مع معدّل «لم يُقَس» (`engine-health.ts`).
   */
  boundaryHealth?: import('./boundary').BoundaryHealth;
  /** زمن الكلام المقاس في التسجيل (م.ث) — ٠ إن كان صمتًا أو ضجيجًا */
  speechMs?: number;
  /** نسبة كلمات الآية التي سُمعت / نسبة المسموع الذي من الآية (عند السماع بالألفاظ) */
  textRecall?: number;
  textPrecision?: number;
  /**
   * ماذا يشبه المسموع؟ (بمطابقة المصحف كلّه، لا الآية وحدها)
   *   target  نصّ الآية المختارة
   *   quran   آيةٌ أخرى — تُذكر في heardOf
   *   speech  كلامٌ عاديٌّ ليس من القرآن
   *   unknown غير بيّن (لم يُسمع بالألفاظ، أو التبس الأمر)
   */
  textKind?: 'target' | 'quran' | 'speech' | 'unknown';
  /** أقرب آيةٍ أخرى إلى المسموع إن كان «آيةً أخرى» */
  heardOf?: { surahId: number; surahName: string; ayah: number; match: number };
  overallScore: number; // 0..100
  verdict: string;
  durationMs: number;
  words: WordAlignment[];
  demo: boolean;
  createdAt: number;
  /** زمنُ الحكم بعد انتهاء التلاوة (م.ث) — يُعرض للقارئ */
  analysisMs?: number;
  /** تسميعُ السورة وقد وقف القارئ بعد آياتٍ منها: آخرُ آيةٍ حُكم عليها (من الأولى إليها) */
  readTo?: number | null;
  audioUrl: string | null;
  samples: Float32Array | null;
  tempo: Tempo;
  /**
   * سرعة القارئ الفعلية نسبةً إلى مرتبته المختارة (وسيط نِسَب أزمنة كلماته).
   * تُضرب فيها أزمنة النموذج قبل الحكم، فلا يُعاقَب القارئ على مرتبته بل على
   * خروجه عن نسق الأحكام داخل تلاوته.
   */
  tempoScale: number;
  /**
   * سرعة القارئ الخام نسبةً إلى القارئ المرجعي (١ = بسرعته). تُعرض في الملاحظة
   * وتدخل في الدرجة قليلًا؛ ولا تُطبَّق كما هي — المطبَّق tempoScale المحدود.
   */
  tempoRelative?: number;
  /** غلب المرجعُ على تقدير السرعة (آيةٌ قصيرة أو كلماتها مدودٌ لازمة) */
  tempoAnchored?: boolean;
  /**
   * المرتبةُ التي تُناسب سرعتَك المقيسة إن كانت غيرَ المختارة.
   *
   * فمن قرأ بالحدر والمرتبةُ ترتيل تُقاس كلُّ كلمةٍ منه «أقصر من المطلوب» —
   * وليس ذلك خطأً في تجويده، بل في المسطرة التي قِيس بها. فتُقترح عليه المرتبةُ
   * الموافقة ويُعاد التقييمُ بها بضغطة.
   */
  suggestedTempo?: Tempo;
  /** سرعتُك المقيسة نسبةً إلى الترتيل (١ = ترتيل، ٠٫٧٦ تدوير، ٠٫٥٥ حدر) */
  paceOfTartil?: number;
  /** القارئ المرجعي الذي قِيس إليه هذا التحليل (مسطرة السرعة) */
  reference?: { id: string; name: string; pace: number | null };
  tips: CoachTip[];
  summary: string;
  passed: boolean;
  /** التحكيم بالقارئ المعتمد — يُملأ عند توافر مرجعٍ للآية */
  reciter?: ReciterCompare;
  /** اجتياز الدرجة الذاتية وحدها (قبل ضمّ مطابقة القارئ) — ليُعاد الضمّ متى تغيّر المرجع */
  selfPassed?: boolean;
  /** هذه النتيجة هي التي فتحت الآية في التقدّم (فيُسحب الفتح إن خالفها مرجعٌ جاء بعدها) */
  progressGranted?: boolean;
  /**
   * نتيجةٌ لحظية (قياس الصوت وحده بلا سماع ذكي): تظهر فور إيقاف التسجيل،
   * ثم يُستأنف التحليل الأدقّ في الخلفية إن كان السماع الذكي مُجهَّزًا.
   */
  instant?: boolean;
}

export interface TargetSpec {
  key: string;
  label: string;
  words: { word: string; ayah: number }[];
}

export interface ModelEvent {
  status: 'loading' | 'ready' | 'error';
  progress?: number;
  message?: string;
}
