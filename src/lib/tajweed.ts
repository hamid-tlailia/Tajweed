// TAHQĪQ — محرِّك قواعد التجويد (رواية حفص عن عاصم من طريق الشاطبية)
//
// المرجع: الضبط المعتمد في المتون (تحفة الأطفال للجمزوري، المقدمة الجزريَّة)
// مع الاستناد إلى علامات المصحف العثماني نفسه (رسم مجمع الملك فهد عبر نسخة
// ar.quran-uthmani من AlQuran Cloud):
//   ۢ (U+06E2) ميم صغيرة فوق النون/التنوين  → علامة الإقلاب في المصحف
//   ۥ (U+06E5) واو صغيرة / ۦ (U+06E6) ياء صغيرة فوق هاء الضمير → علامة مد الصلة
//   ۤ (U+06E4) فوق الألف → همزٌ مبدَّل/مقرَّر (أَهۡوَاۤءَ، جَاۤءَ)
//   ࣰࣱࣲ (U+08F0–U+08F2) تنوين الفتح/الضم/الكسر في الرسم العثماني
//   ٰ (U+0670) ألف خنجرية (مد ألف)  ·  ۡ (U+06E1) سكون رأسي عثماني
//   ۖۗۚۛ (U+06D6–U+06DC) علامات الوقف → تُتجاوز وتُعرض كما هي
//
// يكتشف المحرِّك — لكل كلمة، مع سياق الكلمتين السابقة والتالية:
//   المدود: طبيعي · واجب متصل · جائز منفصل · بدل · لازم (كلمي مُثقَّل/مُخفَّف، حرفي فواتح)
//           · الصلة الصغرى/الكبرى · لين (وقفًا) · عارض للسكون (وقفًا) · العِوَض (وقفًا)
//   النون الساكنة والتنوين: إظهار حلقي · إدغام بغُنّة (ينمو) · إدغام بغير غُنّة (ل ر) · إقلاب (ب)
//           · إخفاء (١٥ حرفًا) · وداخل الكلمة الواحدة تُبنى أحكامُها على الحرف الذي يليها
//             (أَنتُم · مِنۡهَا · أُنزِلَ) — والمعوَّل على رسم المصحف: النون المدغَمة/المخفاة تُعرَّى
//             من السكون (مِّن لَّدُنۡهُ · مَن ذَا)، والمُحرَّكة لالتقاء الساكنين تُثبت حركتها
//             فلا حكمَ لها (مِنَ ٱللَّهِ · عَنِ ٱلۡمُنكَرِ) بل تُنطق ظاهرةً بحركتها
//   الميم الساكنة: إخفاء شفوي (ب) · إدغام متماثل صغير (م) · إظهار شفوي (باقي الحروف)
//           — داخل الكلمة وبين كلمتين
//   الغُنن: مدِّية (نّ/مّ مشددتان) · إخفاء · إدغام · إقلاب · شفوي · متماثل
//   القلقلة: صغرى (سكون أصلي وسط الكلمة) · كبرى (آخر الكلمة عند الوقف)
//   الراءات: مفخَّمة / مرقَّقة / يجوز فيها الوجهان (فِرۡقٍ ونظيرتها)
//   اللام: تعريف شمسية/قمرية · لفظ الجلالة مفخَّمة/مرقَّقة
//   التفخيم الذاتي لحروف الاستعلاء (خصّ ضغطٍ قِظْ)
// ويستنتج «الزمن النموذجي» لكل كلمة لمقارنته بالمُقاس وفق عتبة السماح τ.

import type { Riwayah, RuleBadge, Tempo, WordStatus, WordTajweed } from './types';
import { clamp } from './util';

/** مقياس زمن الحركة بحسب مرتبة القراءة — عدد حركات المدّ ثابت */
export const TEMPO_SCALE: Record<Tempo, number> = {
  hadr: 0.55,
  tadwir: 0.76,
  tartil: 1,
};

export const TEMPO_META: Record<Tempo, { label: string; hint: string }> = {
  hadr: { label: 'حدْر', hint: 'قراءة سريعة مع إتمام الأحكام — مناسبة للحفظ والمراجعة' },
  tadwir: { label: 'تدوير', hint: 'بين الحدر والترتيل — المرتبة الوسطى عند أهل الأداء' },
  tartil: { label: 'ترتيل', hint: 'قراءة متأنّية للتعليم؛ أوضح المدود والغنن' },
};

/* ------------------------------------------------------------------ */
/* الحركات والمحارف (مدروسة على الرسم العثماني)                        */
/* ------------------------------------------------------------------ */

const HARAKA_CLASSES =
  '\\u0640\\u064B-\\u0652\\u0653-\\u065F\\u0670\\u06D6-\\u06EF' +
  '\\u0883-\\u0885\\u0898-\\u089F\\u08A6\\u08AA-\\u08AF\\u08B2-\\u08B8' +
  '\\u08BA\\u08D3-\\u08D8\\u08E2-\\u08E5\\u08F0-\\u08FE';
const HARAKA_RE = new RegExp('[' + HARAKA_CLASSES + ']');
const HARAKAT_RE = new RegExp('[' + HARAKA_CLASSES + '\\u0640]', 'g');

/** إزالة كل الحركات والعلامات الزخرفية (آمنة على الرسم العثماني) */
export function stripTashkeel(s: string): string {
  return s.replace(HARAKAT_RE, '');
}

/** توحيد عربي للمقارنة/التجزئة (بلا تشكيل؛ توحيد الألف والياء والتاء المربوطة) */
export function normalizeArabic(s: string): string {
  return s
    .replace(HARAKAT_RE, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/[ىی]/g, 'ي') // ی فارسية والألف المقصورة → ي
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[\u200a\u2060\u200c\ufeff]/g, '')
    .replace(/[\u06DD\u06DE\u06E9]/g, ' ') // علامات المصحف (۝ ۞ ۩)
    .toLowerCase()
    .replace(/[^\u0600-\u06FFa-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/* ------------------------------------------------------------------ */
/* رموز الحركة                                                         */
/* ------------------------------------------------------------------ */

const FATHA = '\u064E';
const KASRA = '\u0650';
const DAMMA = '\u064F';
const SUKUN = '\u0652';
const TANF = '\u064B'; // تنوين فتح
const TANM = '\u064C'; // تنوين ضم
const TANH = '\u064D'; // تنوين كسر
const SHADDA = '\u0651';
const KARAKHAN = '\u0670'; // الألف الخنجرية (مد ألف)
const UT_SUKUN = '\u06E1'; // سكون عثماني رأسي
const UT_TANF = '\u08F0'; // تنوين فتح عثماني
const UT_TANMM = '\u08F1'; // تنوين ضم عثماني
const UT_TANKH = '\u08F2'; // تنوين كسر عثماني
const UT_HAMZA = '\u06E4'; // همزة افتراضية فوق الألف (همز مبدَّل)
const UT_QALB = '\u06E2'; // ميم صغيرة → علامة الإقلاب في المصحف
const UT_SILA_W = '\u06E5'; // واو صغيرة → صلة الضمة
const UT_SILA_Y = '\u06E6'; // ياء صغيرة → صلة الكسرة
const UT_MADDAH = '\u0653'; // مدّة (علامة فواتح/آ)

const SHORT = new Set([FATHA, KASRA, DAMMA]);
const TANWEE = new Set([TANF, TANM, TANH]);
const STOP_SIGN = /[\u06D6-\u06DC]/; // علامات الوقف (ۖۗۘۙۚۛۜ) — تُتجاوز
const SILENT_MARK = /[\u06DF\u06E0\u06E3\u06E7\u06E8\u065F]/; // علامات الصمت/الوقف المصغرة (۟ ۠ ۣ ۧ ۨ) — حرفها لا يُنطق بحركة

const HAMZA_CARRIERS = new Set(['أ', 'إ', 'ء', '\u0624', '\u0626']);
const QALQALA = new Set(['ق', 'ط', 'ب', 'ج', 'د']);
const ISTI_LA = new Set(['خ', 'ص', 'ض', 'ط', 'ظ', 'غ', 'ق']); // حروف الاستعلاء — مُفخَّمة دائمًا
const QAMARIYYA = new Set(['ب', 'ج', 'ح', 'خ', 'ع', 'غ', 'ف', 'ق', 'ك', 'م', 'ه', 'و', 'ي', 'ا', 'أ', 'إ', 'ء']);
const LAM_PREFIXES = ['و', 'ف', 'ب', 'ك', 'ل']; // حروف تتصل قبل (ال): وَال، فَال، بِال، كَال، لِل

/** حروف الإظهار الحلقي للنون الساكنة والتنوين: ء هـ ع ح غ خ */
const IZHAAR_HALQI = new Set(['ء', 'أ', 'إ', 'ه', 'ع', 'ح', 'غ', 'خ']);
/** حروف الإخفاء الخمسة عشر */
const IKHFA = new Set(['ت', 'ث', 'ج', 'د', 'ذ', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ف', 'ق', 'ك']);
/** يرملون: بغُنّة في (ينمو)، وبغير غُنّة في (ل ر) */
const IDGHAM_LA_RA = new Set(['ل', 'ر']);
const IDGHAM_GHUNNA = new Set(['ي', 'ن', 'م', 'و']);

/**
 * الكلمات الأربع التي لا يُدغم فيها لحفص نونٌ في الواو ولا في الياء — إذ لا إدغام
 * لنونٍ ساكنة في كلمةٍ واحدة — بل تُخفى النونُ بغُنّة: ٱلدُّنْيَا · بُنْيَان · قِنْوَان · صِنْوَان.
 */
const INNER_IKHFA_WORDS = new Set(['الدنيا', 'بنيان', 'قنوان', 'صنوان']);

/*
 * تنبيهٌ ضبطيّ مهم (لا كود هنا بعد الآن):
 *
 * في مثل «مِنَ ٱللَّهِ · مِنَ ٱلسَّمَآءِ · عَنِ ٱلۡمُنكَرِ · أَنِ ٱقۡتُلُوا۟ · يَكُنِ ٱلشَّيۡطَٰنُ» يظهر
 * آخرُ الكلمة بحركةٍ (فتحة أو كسرة) وإن كان ساكنًا في الأصل، وإنما حُرِّك لالتقاء الساكنين
 * حين سقطت همزة الوصل وصلًا. والنونُ المتحركةُ هذه **خارجةٌ عن أحكام النون الساكنة والتنوين**
 * (فتوى إسلام ويب ٣٣٩٩٠٧: «ينطق بها في حالة الوصل متحركة حركة كاملة… وبهذا تخرج عن أحكام
 * النون الساكنة والتنوين»)، فتُنطق ظاهرةً ولا تُدغَم ولا تُخفى: «مِنَ ٱلسَّمَآءِ» ← مِـنَـسْـسَمَاء.
 *
 * ويشهد له رسمُ المصحف نفسه: النونُ الساكنةُ إذا أُدغمت كُتبت بلا حركةٍ وجاء الحرفُ بعدها
 * مشدَّدًا «مِّن لَّدُنۡهُ» (١٨:٢) · «مِّن رَّبِّهِمۡ» (٢:٥)، وأمّا هذه فكُتبت بحركتها «مِنَ ٱللَّهِ» (٢:٦١).
 * فمن كتبها بلا حركةٍ فهو ساكنٌ (عليه الحكم)، ومن كتبها بحركةٍ فهو متحرّكٌ لا حكمَ له.
 */

/** فواتح السور المقطَّعة (فيها مد لازم حرفي) */
const FAWATIH = new Set([
  'الم', 'الر', 'المر', 'المص', 'كهيعص', 'حم', 'عسق', 'طه', 'طسم', 'طس', 'يس', 'ص', 'ق', 'ن',
]);

/** حروف الجر/العطف اللاصقة المؤثرة في لام الجلالة */
const ALLAH_PREFIXES = ['و', 'ف', 'ب', 'ك', 'ت'];

/* ------------------------------------------------------------------ */
/* نموذج الأزمنة: كل شيء يُقاس بـ«الحركة» لا بالملي ثانية المطلقة       */
/* ------------------------------------------------------------------ */

/**
 * الحركة — وحدة القياس الوحيدة في هذا الملف.
 *
 * تعريفها عند أهل الأداء: **الفترة الزمنية اللازمة للنطق بحرفٍ واحد متحرك**
 * (بَ / بُ / بِ) بسرعة القراءة نفسها؛ فالحركتان = زمن «بَبَ»، وأربع حركات =
 * زمن «بَبَبَبَ». ومنه الميزان المشهور: «زمنُ النطق بـ (قَا) = زمنُ النطق بـ
 * (قَ قَ)» — أي أن المقطع الممدود مدًّا طبيعيًّا **جملةً** حركتان، لا حركةٌ
 * للمقطع ثم حركتان للألف فوقهما. هذا هو الضابط الذي بُني عليه النموذج هنا،
 * وهو ما كان غيابه سبب «زيادة المدود الطبيعية»: كانت الألف تُحسب مرتين
 * (مرةً في مقطع ما قبلها ومرةً في المدّ)، فيُطلب من القارئ أربعةُ أضعاف
 * الحركة حيث يكفي ضعفاها.
 *
 * المصادر: نهاية القول المفيد لمحمد مكي نصر (تعريف الحركتين بزمن «بَبَ»)،
 * الميزان في أحكام تجويد القرآن («الحركة = النطق بحرف واحد متحرك… والحركتان
 * مساويتان لألف كاملة»)، تحفة الأطفال والجزرية في مقادير المدود والغنن،
 * وفتوى إسلام ويب ٣٢٠٨٣٣ (المد الطبيعي حركتان اتفاقًا لا يُزاد عليهما).
 *
 * القيمة بالملي ثانية: الحركة في الترتيل ≈ ٢٨٠ م.ث — وهي داخل ما قدَّره أهل
 * الأداء بـ«ربع ثانيةٍ إلى ثلثها»، وموافقةٌ لِقياس تلاوات المرتَّلِين المتقنين
 * (نحو ٠٫٢٥–٠٫٣٥ ث للحركة في الترتيل). ومقياس المرتبة TEMPO_SCALE يقصّر
 * زمن الحركة، لا عدد الحركات: فالحدر ١٥٤ م.ث والتدوير ٢١٣ م.ث للحركة.
 */
export const HARAKA_MS = 280;

/**
 * أوجه كل مدٍّ بحسب الرواية: [الوجه المختار (المركز)، أدنى الأوجه، أعلاها].
 * الأوجه الجائزة كلها صحيحة، فلا يُخطَّأ قارئٌ اختار أحدها — ويُقاس على
 * المركز في «الإتقان». المرجع: تحفة الأطفال، المقدمة الجزرية، والنشر في
 * القراءات العشر لابن الجزري (وأصول حفص من الشاطبية، وورش من طريق الأزرق).
 */
const MADD_FACES: Record<Riwayah, Record<MaddKind, [number, number, number]>> = {
  hafs: {
    tabee: [2, 2, 2], // المد الطبيعي: حركتان اتفاقًا، لا يُزاد ولا يُنقص
    badal: [2, 2, 2], // البدل عند حفص كَالطبيعي حركتان
    muttasil: [4.5, 4, 5], // الواجب المتصل: أربع أو خمس
    // الجائز المنفصل: أربع أو خمس من الشاطبية، والقصرُ حركتان من طريق الطيّبة —
    // وكلاهما صحيحٌ لحفص (بقول صاحب التطبيق)، فلا يُخطَّأ من قصر
    munfasil: [4.5, 2, 5],
    lazim: [6, 6, 6], // اللازم كلميًّا كان أو حرفيًّا: ستّ
    lazimAyn: [6, 4, 6], // عينُ ﴿كهيعص﴾: التوسط (٤) والإشباع (٦)
    silaSughra: [2, 2, 2], // الصلة الصغرى: حركتان
    silaKubra: [4.5, 4, 5], // الصلة الكبرى: أربع أو خمس
    leen: [4, 2, 6], // اللين عند الوقف: القصر/التوسط/الإشباع
    arid: [4, 2, 6], // العارض للسكون: ٢ أو ٤ أو ٦
    iwad: [2, 2, 2], // العِوَض على التنوين المفتوح: حركتان
  },
  warsh: {
    tabee: [2, 2, 2],
    badal: [4, 2, 6], // لورش ثلاثة أوجه، والمختار في طريق الأزرق أربع
    muttasil: [6, 6, 6], // ورش يُشبع المتصل ستًّا
    munfasil: [6, 6, 6], // وكذلك المنفصل
    lazim: [6, 6, 6],
    lazimAyn: [6, 4, 6],
    silaSughra: [2, 2, 2],
    silaKubra: [6, 6, 6],
    leen: [4, 2, 6],
    arid: [4, 2, 6],
    iwad: [2, 2, 2],
  },
};

/** الوجه المختار (المركز) لكل مدٍّ — عدد حركاته */
const MADD_HARAKAT: Record<Riwayah, Record<MaddKind, number>> = {
  hafs: Object.fromEntries(
    Object.entries(MADD_FACES.hafs).map(([k, f]) => [k, f[0]]),
  ) as Record<MaddKind, number>,
  warsh: Object.fromEntries(
    Object.entries(MADD_FACES.warsh).map(([k, f]) => [k, f[0]]),
  ) as Record<MaddKind, number>,
};

/** الغُنّة حركتان في كل أحوالها — اتفاقًا (التحفة: «وغنَّ ميمًا ثم نونًا شُدِّدا») */
const GHUNNA_HARAKAT = 2;

/**
 * الحرف الساكن (ما ليس حرف مدٍّ ولا مغنَّنًا) ≈ نصف حركة: زمنُه أقصرُ من
 * المقطع المتحرك لأن الحركة هي «النطق بحرف متحرك»، والساكن بعضُ مقطع.
 * وهو في الشدة نصفٌ كذلك (الشدة = ساكن + متحرك)، وتسقط لامُ التعريف الشمسية
 * في الحرف المشدَّد بعدها فلا تُحسب (ٱلرَّحۡمَـٰنِ ← أرۡرَّحۡمَـٰن).
 */
const SUKUN_HARAKAT = 0.5;
/** همزة الوصل: تُنطق مبتدأً بها (حركة) وتسقط وصلًا (صفر) */
const WASL_HARAKAT = 1;
/**
 * حركةُ الحرف الأخير عند الوقف: الوقفُ بالسكون هو الأصل (إلا الرومَ والإشمام)،
 * فتسقط الحركةُ الأخيرة فلا تُحسب حركةً كاملة، بل بقيةَ مقطعٍ يسيرة.
 */
const WAQF_TAIL_HARAKAT = 0.35;
/** غُنّة التنوين الخفيفة عند الإظهار (ليست غُنّةً كاملةً بحركتين) */
const TANWEEN_NASAL_HARAKAT = 0.25;

/** زمن ثابت لكل كلمة (بدء النطق وقطعه) فوق زمن مقاطعها */
const WORD_FIXED_MS = 70;
/** أدنى زمنٍ تُعطاه كلمة مهما قصرت */
const MIN_WORD_MS = 240;
/** زمن القلقلة (انفجار الحرف بعد سكونه) — لا يتبع عدد الحركات */
const QALQALA_MS = 45;

const MADD_PROFILE: Record<Riwayah, Record<MaddKind, number>> = {
  hafs: Object.fromEntries(
    Object.entries(MADD_HARAKAT.hafs).map(([k, h]) => [k, Math.round(h * HARAKA_MS)]),
  ) as Record<MaddKind, number>,
  warsh: Object.fromEntries(
    Object.entries(MADD_HARAKAT.warsh).map(([k, h]) => [k, Math.round(h * HARAKA_MS)]),
  ) as Record<MaddKind, number>,
};

/**
 * حروف فواتح السور تُهجَّى **بأسمائها** لا بأصواتها: «الٓمٓ» ← أَلِفْ · لَامْ · مِيمْ.
 * ومن الاسم تُؤخذ الأحكام والأزمنة كلُّها (تحفة الأطفال):
 *   • «واللازمُ الحرفيُّ أولَ السُّوَرْ … يجمعُها حروفُ كَمْ عَسَلْ نَقَصْ»: ما هجاؤه
 *     ثلاثةُ أحرفٍ أوسطُها حرفُ مدّ (لَامْ مِيمْ نُونْ قَافْ صَادْ سِينْ كَافْ) فمدُّه
 *     لازمٌ ستَّ حركات — «مُثقَّلٌ» إن أُدغم آخرُ اسمه فيما بعده (لَامْ مِيمْ ← لَامِّيمْ)،
 *     و«مُخفَّفٌ» إن لم يُدغم (مِيمْ في آخر الٓمٓ).
 *   • «وعينُ ذو وجهينِ والطولُ أخَصّ»: عَيْنْ (كهيعص · عسق) حرفُ لينٍ بعده سكونٌ أصلي،
 *     فيها التوسّط (٤) والإشباع (٦) والإشباعُ مقدَّم.
 *   • «وذاك أيضًا في فواتح السُّوَرْ في لفظ حيٌّ طاهرٌ»: حَا يَا طَا هَا رَا — مدٌّ طبيعيٌّ حرفيٌّ حركتان.
 *   • والألف (أَلِفْ) لا مدَّ فيها أصلًا: حرفان متحركان وساكن.
 * و`last` آخرُ حرفٍ في الاسم (ساكن) — عليه تُبنى أحكامُ ما بين الأسماء: ميمٌ في ميم
 * ← إدغامُ متماثلين بغنّة، ونونٌ في ميم ← إدغامٌ بغنّة، ونونٌ قبل حرف إخفاء ← إخفاء
 * (عٓسٓقٓ · كٓهيعٓصٓ)، وميمٌ قبل غيرهما ← إظهارٌ شفوي (الٓمٓصٓ · الٓمٓرٓ)، ودالُ «صَادْ» ← قلقلة.
 */
type FatihaKind = 'alif' | 'lazim' | 'ayn' | 'tabee';
const FATIHA_LETTERS: Record<string, { name: string; kind: FatihaKind; last: string }> = {
  ا: { name: 'أَلِفْ', kind: 'alif', last: 'ف' },
  ل: { name: 'لَامْ', kind: 'lazim', last: 'م' },
  م: { name: 'مِيمْ', kind: 'lazim', last: 'م' },
  ن: { name: 'نُونْ', kind: 'lazim', last: 'ن' },
  ق: { name: 'قَافْ', kind: 'lazim', last: 'ف' },
  ص: { name: 'صَادْ', kind: 'lazim', last: 'د' },
  س: { name: 'سِينْ', kind: 'lazim', last: 'ن' },
  ك: { name: 'كَافْ', kind: 'lazim', last: 'ف' },
  ع: { name: 'عَيْنْ', kind: 'ayn', last: 'ن' },
  ح: { name: 'حَا', kind: 'tabee', last: '' },
  ي: { name: 'يَا', kind: 'tabee', last: '' },
  ط: { name: 'طَا', kind: 'tabee', last: '' },
  ه: { name: 'هَا', kind: 'tabee', last: '' },
  ر: { name: 'رَا', kind: 'tabee', last: '' },
};

/** أسماء أحكام الفواتح (تُستعمل في الشارات والشروح والاختبارات) */
export const LABEL_LAZIM_HARFI_MUTHAQQAL = 'مَدٌّ لَازِمٌ حَرْفِيٌّ مُثَقَّل';
export const LABEL_LAZIM_HARFI_MUKHAFFAF = 'مَدٌّ لَازِمٌ حَرْفِيٌّ مُخَفَّف';
export const LABEL_TABEE_HARFI = 'مَدٌّ طَبِيعِيٌّ حَرْفِيّ';
export const LABEL_LEEN_LAZIM = 'مَدُّ لِينٍ لَازِم (عَيْن)';
export const LABEL_IZHAR_YASIN_NUN = 'إظهار نون «يسٓ» و«نٓ»';

/**
 * مَطٌّ زائد على أعلى الأوجه يُتسامَح فيه في **المدّ اللازم** وحده: قياسُ أزمنة
 * القرّاء المعتمدين (السديس، الشاطري، الرفاعي، العفاسي، الحصري، عبد الباسط —
 * نحو ٥٠ ألف كلمة لكلٍّ منهم) يُظهر أنهم يمدّون اللازمَ أطولَ من ستِّ «حركاتِ
 * مقطع» بسرعتهم نفسها (الٓمٓ عندهم ٥٫٤–٩٫٩ ث)، فلا يُحكم على من حاكاهم بالطول.
 * أمّا الحدّ الأدنى فيبقى ستَّ حركاتٍ كاملة — فمن قصّر اللازم أُخذ به.
 * المعامل = ١ + LAZIM_STRETCH × (نصيب اللازم من حركات الكلمة).
 */
const LAZIM_STRETCH = 1.2;

type MaddKind =
  | 'tabee'
  | 'badal'
  | 'muttasil'
  | 'munfasil'
  | 'lazim'
  | 'lazimAyn'
  | 'silaSughra'
  | 'silaKubra'
  | 'leen'
  | 'arid'
  | 'iwad';

/** كلمات تُفتح ألفها عند ورش وجوبًا (لا تقليل فيها) — بالصورة المجرَّدة */
const WARSH_FATH_ONLY = new Set([
  'الي', // إِلَى
  'علي', // عَلَى
  'حتي', // حَتَّى
  'لدي', // لَدَى
  'الربا',
  'ربا', // الرِّبَا
  'مرضات', // مَرْضَاتِ
  'كلاهما',
  'اوكلاهما', // أَوَكِلَاهُمَا
  'مازكي', // مَا زَكَى
  'مشكوه', // كَمِشْكَاةٍ
]);


/* ------------------------------------------------------------------ */
/* تجزئة الكلمة إلى محارف (حرف + علاماته)                               */
/* ------------------------------------------------------------------ */

interface Tok {
  ch: string; // الحرف الأساسي
  h: string; // الحركة الرئيسة (فتحة/كسرة/ضمة/سكون/تنوين) — '' عند غيابها
  sh: boolean; // مشدَّد
  hz: boolean; // ۤ همزة افتراضية فوق الألف (همز مبدَّل — علامة رسمية)
  hm: boolean; // ٔ/ٕ همزة حقيقية مرسومة على سطر/نبرة (تُنطق همزًا)
  qb: boolean; // ۢ علامة قلب (ميم صغيرة)
  sl: boolean; // ۥ/ۦ علامة مد الصلة
  kh: boolean; // ٰ ألف خنجرية (مد ألف على هذا الموضع)
}

/** صورةُ المحرف كما تُعرض في شرح عدّ الحركات — بشدّته وحركته وألفه الخنجرية */
function tokLabel(t: Tok): string {
  return t.ch + (t.sh ? SHADDA : '') + t.h + (t.kh ? KARAKHAN : '') + (t.hz ? UT_HAMZA : '');
}

function tokenize(word: string): Tok[] {
  const out: Tok[] = [];
  const last = () => out[out.length - 1];
  for (const c of word) {
    if (c >= '\u0600' && c <= '\u06D5' && !HARAKA_RE.test(c)) {
      out.push({ ch: c === '\u06CC' ? 'ي' : c, h: '', sh: false, hz: false, hm: false, qb: false, sl: false, kh: false });
    } else if (!out.length || c === '\u0640' || STOP_SIGN.test(c) || SILENT_MARK.test(c) || c === UT_MADDAH) {
      // تطويل + علامات الوقف + الصمت + مدَّة: لا أثر حكمي لها (حرفُها يبقى بلا حركة)
    } else if (c === SHADDA) {
      last().sh = true;
    } else if (c === '\u0654' || c === '\u0655') {
      // همزة حقيقية على نبرة/سطر — تُنطق همزًا (دَاۤىِٕمࣱ ← دَائِمࣱ).
      // إن كانت على ألف/ياء/واو بلا حركة فالنبرة نفسها هي همزة؛ وإلا نُضيف محرف همزة.
      if (last().kh) {
        // ألفٌ خنجريةٌ اتُّخذت كُرسيًّا للهمزة لا مدًّا (فَٱدَّٰرَٰٔۡتُمۡ ← فادّارَأْتُم):
        // تُرفع علامةُ المدّ عن الحرف ويُثبت الهمزُ محرفًا مستقلًّا يلحقه سكونُه
        last().kh = false;
        out.push({ ch: 'ء', h: '', sh: false, hz: false, hm: true, qb: false, sl: false, kh: false });
      } else if (last().h === '' && ['ا', 'ي', 'ى', 'و'].includes(last().ch)) {
        last().ch = 'ء';
        last().hm = true;
      } else {
        out.push({ ch: 'ء', h: '', sh: false, hz: false, hm: true, qb: false, sl: false, kh: false });
      }
    } else if (c === UT_SUKUN) {
      if (!last().h) last().h = SUKUN;
    } else if (c === UT_TANF) {
      if (!last().h) last().h = TANF;
    } else if (c === UT_TANMM) {
      if (!last().h) last().h = TANM;
    } else if (c === UT_TANKH) {
      if (!last().h) last().h = TANH;
    } else if (c === UT_HAMZA) {
      last().hz = true;
    } else if (c === UT_QALB) {
      last().qb = true;
    } else if (c === UT_SILA_W || c === UT_SILA_Y) {
      last().sl = true;
    } else if (c === KARAKHAN) {
      last().kh = true; // المد الألفي معلَّم على حامله (ٱلرَّحۡمَـٰنِ)
    } else if (HARAKA_RE.test(c)) {
      if (!last().h) last().h = c;
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* مساعدات حكمية                                                       */
/* ------------------------------------------------------------------ */

export type { RuleBadge };

const isSukun = (t: Tok | undefined): boolean => !!t && (t.h === '' || t.h === SUKUN);
const isTanween = (t: Tok | undefined): boolean => !!t && TANWEE.has(t.h);
const isHamzaCarrier = (t: Tok | undefined): boolean => !!t && HAMZA_CARRIERS.has(t.ch);
/** همزة تُنطق فعلًا: حرف همز صريح أو علامة همز على نبرة/سطر */
const isRealHamza = (t: Tok | undefined): boolean => !!t && (HAMZA_CARRIERS.has(t.ch) || t.hm);
/** ألف فارقة ختامية بعد واو الجماعة (فَعَلُوا۟، آمَنُوا): صامتة لا تُبنى عليها أحكام الختام */
const isSilentFinalAlef = (t: Tok | undefined, prev: Tok | undefined): boolean =>
  !!t && t.ch === 'ا' && t.h === '' && !t.kh && !!prev && prev.ch === 'و' && isSukun(prev);

/**
 * نوع المد إن كان toks[i] حرف مد صحيحًا:
 * ألف/ألف مقصورة بعد فتحة · واو ساكنة بعد ضمة · ياء ساكنة بعد كسرة · ألف خنجرية.
 * (وهذا يستثني ما ليس بمد: يَوۡمَ، عَلَيۡهِمۡ… إذ اشترط تجانس الحركة)
 */
function maddKindOf(toks: Tok[], i: number): 'alef' | 'waw' | 'ya' | null {
  const t = toks[i];
  if (!t || !t.ch) return null;
  if (t.kh) return 'alef';
  if (t.h !== '') return null; // حرف المد أصلًا ساكن بلا حركة
  const p = toks[i - 1];
  if (!p) return null;
  if (t.ch === 'ا' && p.h === FATHA) return 'alef';
  if (t.ch === 'ى' && p.h === FATHA) return 'alef';
  if (t.ch === 'و' && p.h === DAMMA) return 'waw';
  if (t.ch === 'ي' && p.h === KASRA) return 'ya';
  return null;
}

/** أول حرف أساسي من نص (يتجاوز العلامات، يوحِّد الياء الفارسية) */
function firstBaseLetter(word: string): string {
  for (const c of word) {
    if (c >= '\u0600' && c <= '\u06D5' && !HARAKA_RE.test(c)) return c === '\u06CC' ? 'ي' : c;
  }
  return '';
}

/**
 * أول حرفٍ أساسي من الكلمة التالية — يُبنى عليه حكمُ خاتمة الكلمة السابقة (نونًا كانت أو ميمًا).
 * ولا يُنظر عبر همزة الوصل (ٱ): فقد قُضي في analyzeWord أن خاتمةَ الكلمة قبلها لا حكمَ لها،
 * إذ يُحرَّك ساكنُها لالتقاء الساكنين فيُنطق ظاهرًا.
 */
export function ruleLetterOfNext(word: string): string {
  const t = tokenize(word);
  return t.length ? t[0].ch : '';
}

/** تبدأ الكلمة بهمزة قطع؟ (للمنفصل والصلة الكبرى) */
function startsWithHamza(word: string): boolean {
  return HAMZA_CARRIERS.has(firstBaseLetter(word));
}

/** آخر حركة ذات معنى من الكلمة السابقة (يُعتد بالساكن: يُنظر لما قبله) */
function prevVowelKind(prevToks: Tok[]): 'fatha' | 'damma' | 'kasra' | 'ya' | null {
  for (let i = prevToks.length - 1; i >= 0; i--) {
    const t = prevToks[i];
    if (SHORT.has(t.h)) {
      return t.h === KASRA ? 'kasra' : t.h === DAMMA ? 'damma' : 'fatha';
    }
    if (isSukun(t) && t.ch) {
      const b = prevToks[i - 1];
      if (t.ch === 'ي') return 'ya';
      if (b) return b.h === KASRA ? 'kasra' : b.h === DAMMA ? 'damma' : 'fatha';
      return null;
    }
  }
  return null;
}

function strippedBase(word: string): string {
  return normalizeArabic(word).replace(/\s/g, '');
}

/** ينتهي بتنوين فتح + ألف/ألف مقصورة؟ (فِرَارࣰا، هُدࣰى) */
function endsWithTanweenAlef(toks: Tok[]): boolean {
  const n = toks.length;
  for (let i = n - 1; i >= Math.max(0, n - 2); i--) {
    if (toks[i].h === TANF) {
      const after = toks[i + 1];
      return !!after && (after.ch === 'ا' || after.ch === 'ى') && after.h === '';
    }
  }
  return false;
}

/** يبدأ بلفظ الجلالة؟ (ٱللَّه، للَّه، وَٱللَّه، بِٱللَّه… وٱللَّهُمَّ) */
function allahStartIndex(toks: Tok[]): number {
  if (toks.length < 2) return -1;
  let i = 0;
  if (ALLAH_PREFIXES.includes(toks[0].ch) && toks.length >= 3) i = 1;
  const t0 = toks[i];
  const t1 = toks[i + 1];
  const t2 = toks[i + 2];
  const t3 = toks[i + 3];
  if ((t0.ch === 'ا' || t0.ch === '\u0671') && t1?.ch === 'ل' && t2?.ch === 'ل' && t3?.ch === 'ه') return i;
  if (t0.ch === 'ل' && t1?.ch === 'ل' && t1.sh && t2?.ch === 'ه') return i;
  return -1;
}

/** حركة ما قبل لام الجلالة (تقرِّر التفخيم/الترقيق) */
function allahPrefixVowel(toks: Tok[], prevToks: Tok[]): 'fatha' | 'damma' | 'kasra' | 'ya' | null {
  if (ALLAH_PREFIXES.includes(toks[0]?.ch ?? '') && SHORT.has(toks[0].h)) {
    return toks[0].h === KASRA ? 'kasra' : toks[0].h === DAMMA ? 'damma' : 'fatha';
  }
  if (toks[0]?.ch === 'ل' && toks[1]?.ch === 'ل' && toks[1].sh && SHORT.has(toks[0].h)) {
    return toks[0].h === KASRA ? 'kasra' : toks[0].h === DAMMA ? 'damma' : 'fatha';
  }
  return prevVowelKind(prevToks);
}

/** أحكام راء الكلمة — تُرجع شارة واحدة مُمثِّلة (الأهم) */
function raRule(toks: Tok[]): RuleBadge | null {
  const muraqqa = { label: 'راء مرقَّقة', tone: 'slate' as const, note: NOTE_RA_MURAQQA };
  const mufakkhama = { label: 'راء مفخَّمة', tone: 'slate' as const, note: NOTE_RA_MUFAKHKHAMA };
  const wajhan = { label: 'راء يجوز فيها الوجهان', tone: 'slate' as const, note: NOTE_RA_WAJHAN };
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t.ch !== 'ر') continue;
    const prev = toks[i - 1];
    const next = toks[i + 1];
    const tanwin = isTanween(t);

    // بعد ياء ساكنة (خَيۡرࣱ، سَیِّرࣱ): كسرةٌ قبل الياء → ترقيق، وإلا فعند حفص يجوز الوجهان مع ترجيح الترقيق
    if (prev && prev.ch === 'ي' && isSukun(prev) && (isSukun(t) || tanwin)) {
      if (toks[i - 2]?.h === KASRA) return muraqqa;
      return wajhan;
    }
    // استعلاء حاجز بين الكسرة والراء (مِصۡرَۢ، إِصۡرࣱ) → يجوز الوجهان ولو تحرَّكت الراء (عند حفص)
    if (prev && ISTI_LA.has(prev.ch) && isSukun(prev) && toks[i - 2]?.h === KASRA) return wajhan;
    // متحركة بحركة قصيرة
    if (SHORT.has(t.h)) return t.h === KASRA ? muraqqa : mufakkhama;
    // منوَّنة: حركة التنوين حركةٌ موقوتة تُعامل كالقصيرة (ذُكۡرࣱ: مفخَّمة)
    if (tanwin) return t.h === TANH ? muraqqa : mufakkhama;
    if (isSukun(t) && prev) {
      // بعد همزة وصل مكسورة (ٱرۡجِعِي) → مرقَّقة (كسرة عارضة)
      if ((prev.ch === 'ا' || prev.ch === '\u0671') && prev.h === KASRA) return muraqqa;
      const kasraBefore = prev.h === KASRA || (isSukun(prev) && toks[i - 2]?.h === KASRA);
      if (kasraBefore) {
        // استعلاء بعد الراء مكسور الحركة (فِرۡقࣲ) → يجوز الوجهان
        if (next && ISTI_LA.has(next.ch) && (next.h === KASRA || next.h === TANH)) return wajhan;
        // استعلاء حاجز بين الكسرة والراء (مِصۡرَۢ) → يجوز الوجهان
        if (ISTI_LA.has(prev.ch) && isSukun(prev)) return wajhan;
        // وإلا فالكسرة الأصلية تُرقِّقها (فِرَارࣰا، قِرۡطَاسࣰ عند حفص)
        return muraqqa;
      }
      // ساكنة مسبوقة بفتح أو ضم (أو بساكن ليس قبله كسر) → مفخَّمة
      return mufakkhama;
    }
  }
  return null;
}

/**
 * حكمُ راءِ الكلمة من رسمها، لطبقة قياس التفخيم (`emphasis.ts`).
 *
 * و`raaCount` عددُ الراءات في الرسم: تُطابَق به راءاتُ الرسم الصوتيّ، فإن
 * اختلف العددان فقد أُدغمت راءٌ فيُمتنع عن القياس. و`raRule` يحكم على **أوّل**
 * راءٍ في الكلمة، فلذلك يُقاس أوّلُها وحده.
 */
export function raaExpectOf(word: string): { expect: 'tafkheem' | 'tarqeeq' | 'both'; raaCount: number } | null {
  if (!word) return null;
  const raaCount = (word.match(/\u0631/g) ?? []).length;
  if (!raaCount) return null;
  const badge = raRule(tokenize(word));
  if (!badge) return null;
  const expect =
    badge.label === 'راء مرقَّقة' ? 'tarqeeq' : badge.label === 'راء مفخَّمة' ? 'tafkheem' : 'both';
  return { expect, raaCount };
}

/**
 * حكمُ الراء **عند الوقف** على كلمةٍ آخرُها راء: تُسكَّن الراءُ فيُحكم بما قبلها
 * (﴿قُدِرَ﴾ مرقَّقةٌ بكسرة الدال، ﴿ٱلۡقَدۡرِ﴾ مفخَّمةٌ بفتحة القاف، ﴿شَرِّ﴾
 * مفخَّمةٌ بفتحة الشين). ويُرجع `null` إن لم تكن الراءُ آخرَ حروف الكلمة أو
 * كانت منوَّنةً بالفتح (فالوقفُ عليها بالألف، فهي مفتوحةٌ مفخَّمة لا موقوفٌ عليها).
 */
export function raaWaqfExpectOf(word: string): { expect: 'tafkheem' | 'tarqeeq' | 'both'; raaCount: number } | null {
  if (!word) return null;
  const w = word.replace(/[\u06D6-\u06ED]/g, '');
  const m = w.match(/\u0631([\u064B-\u0652\u06E1\u08F0-\u08F2]*)$/);
  if (!m) return null;
  if (/[\u064B\u08F0]/.test(m[1])) return null;
  const shadda = m[1].includes('\u0651') ? '\u0651' : '';
  return raaExpectOf(w.slice(0, w.length - m[1].length) + shadda + '\u0652');
}

/* ------------------------------------------------------------------ */
/* التحليل الرئيس                                                      */
/* ------------------------------------------------------------------ */

/**
 * مواضع الوقف في المقاطع: آخرُ كلمةٍ من كل آية موضعُ وقفٍ معتاد (ومنه تُبنى
 * أحكام العارض واللين والعِوَض)، وأولُ كلمةٍ بعدها مبتدأٌ تُنطق فيه همزة الوصل.
 */
export function waqfMarksOf(words: { word: string; ayah: number }[]): { atEnd: boolean; atStart: boolean }[] {
  return words.map((w, i) => ({
    atEnd: i === words.length - 1 || words[i + 1].ayah !== w.ayah,
    atStart: i === 0 || words[i - 1].ayah !== w.ayah,
  }));
}

/**
 * تحليل متسلسل: يُمرَّر سياق السابقة والتالية لكل كلمة.
 * وحين تُمرَّر `marks` (من waqfMarksOf) عوملت أواخرُ الآيات مواضعَ وقفٍ:
 * فتُحسب أزمنةُ العارض واللين والعِوَض حيث تُقرأ فعلًا، وتُنطق همزةُ الوصل
 * حيث يُبتدأ بها — ولا يُحمَّل القارئُ زمنَ وقفٍ لم يقفه.
 */
export function analyzeWords(
  words: string[],
  riwayah: Riwayah = 'hafs',
  tempo: Tempo = 'tartil',
  marks?: { atEnd: boolean; atStart: boolean }[],
): WordTajweed[] {
  return words.map((raw, i) =>
    analyzeWord(raw, i + 1 < words.length ? words[i + 1] : '', i > 0 ? words[i - 1] : '', riwayah, tempo, marks?.[i]),
  );
}

/** تحليل كلمات المقاطع (بأرقام آياتها) — يُستعمل في التطبيق كله */
export function analyzeTargetWords(
  words: { word: string; ayah: number }[],
  riwayah: Riwayah = 'hafs',
  tempo: Tempo = 'tartil',
): WordTajweed[] {
  return analyzeWords(
    words.map((w) => w.word),
    riwayah,
    tempo,
    waqfMarksOf(words),
  );
}

export function analyzeWord(
  raw: string,
  nextWord = '',
  prevWord = '',
  riwayah: Riwayah = 'hafs',
  tempo: Tempo = 'tartil',
  mark?: { atEnd: boolean; atStart: boolean },
): WordTajweed {
  const word = raw;
  const p = MADD_PROFILE[riwayah];
  const faces = MADD_FACES[riwayah];
  const isWarsh = riwayah === 'warsh';
  const toks = tokenize(word);
  const prevToks = tokenize(prevWord);
  const n = toks.length;
  const stripped = strippedBase(word);

  /**
   * موضع الوقف: الكلمةُ الأخيرة من الآية (أو من المقاطع) يقف عليها القارئ
   * عادةً، فحكمُها حكمُ الوقف في الأزمنة (العارض واللين والعِوَض). وما في
   * وسط الآية يُحسب على الوصل — ولو ذُكرت شارةُ الحكم «(عند الوقف)» تعليمًا.
   */
  const atWaqf = mark ? mark.atEnd : nextWord === '';
  const atStart = mark ? mark.atStart : prevWord === '';

  const maddBadges: RuleBadge[] = [];
  const ghunnaBadges: RuleBadge[] = [];
  const otherBadges: RuleBadge[] = [];
  const madds: { label: string; ms: number }[] = [];
  const ghunnas: { label: string; ms: number }[] = [];
  /**
   * مواضع المدود والغنن على المحارف — منها وحدها يُبنى الزمن، فلا يُحسب مدٌّ
   * مرتين (وكان العارض يُضاف فوق الطبيعي للحرف نفسه) ولا تُجمع حركتا المقطع
   * إلى حركتي المدّ (وكانت «مَا» تُطلب بأربع حركات وحقيقُها حركتان).
   */
  const maddSpots: {
    i: number;
    kind: MaddKind;
    /** المدّ على المحرف نفسه (الألف الخنجرية ـٰ) — فيحلّ محلّ حركته */
    sameToken: boolean;
    /** المدّ حرفٌ مقدَّر لا محرفٌ قائم (واوُ الصلة وياءُها بعد هاء الضمير) */
    virtual: boolean;
    /**
     * 'vowel': أوجه المدّ هي زمن المقطع الممدود جملةً (حركتُه الأولى محسوبةٌ
     *          في الحرف الذي قبله) — وهو المدود كلها.
     * 'segment': أوجه المدّ هي زمن هذا الحرف وحده (حرفُ اللين عند الوقف).
     */
    mode: 'vowel' | 'segment';
  }[] = [];
  const ghunnaSpots = new Set<number>();
  let qalqalaMs = 0;

  /**
   * @param i        موضع الحرف في الكلمة (‎-1 إن لم يُحدَّد)
   * @param sameToken المدّ على المحرف نفسه (الألف الخنجرية ـٰ)
   * @param virtual  المدّ حرفٌ مقدَّر لا محرفٌ قائم (واوُ الصلة وياءُها)
   */
  const pushMadd = (
    kind: MaddKind,
    label: string,
    i = -1,
    sameToken = false,
    virtual = false,
  ) => {
    madds.push({ label, ms: p[kind] });
    maddBadges.push({ label, tone: 'gold', note: maddNote(label, riwayah) });
    if (i >= 0) maddSpots.push({ i, kind, sameToken, virtual, mode: 'vowel' });
  };
  const pushGhunna = (label: string, i = -1, harakat: number = GHUNNA_HARAKAT) => {
    ghunnas.push({ label, ms: Math.round(harakat * HARAKA_MS) });
    ghunnaBadges.push({ label, tone: 'mint', note: GHUNNA_NOTES[label] ?? GHUNNA_NOTE });
    if (i >= 0) ghunnaSpots.add(i);
  };

  // مقاطع تقريبية = الحركات القصيرة/التنوين + سكون ختامي
  const syllables =
    toks.reduce((a, t) => a + (SHORT.has(t.h) || TANWEE.has(t.h) ? 1 : 0), 0) +
    (n > 0 && !SHORT.has(toks[n - 1].h) && !TANWEE.has(toks[n - 1].h) ? 1 : 0);

  /* ==================== فواتح السور: تُهجَّى بأسماء حروفها ==================== */
  // لها محلّلٌ مستقلّ: أحكامُ الحروف العامة (لام التعريف، القلقلة، النون والميم
  // الساكنتان…) تُبنى على أصوات الحروف، والفواتح تُنطق بأسمائها — فكانت «الٓمٓ»
  // تُوسم «لام قمرية» و«قٓ» قلقلةً كبرى، ويُحسب زمنُها كأنه كلمة من ثلاثة أحرف.
  const isFatiha =
    FAWATIH.has(stripped) &&
    toks.length > 0 &&
    toks.every((t) => !SHORT.has(t.h) && !TANWEE.has(t.h) && !!FATIHA_LETTERS[t.ch]);
  if (isFatiha) return analyzeFatihaWord(word, toks, nextWord, riwayah, tempo, atWaqf, syllables);

  /* ==================== المدود (نقاط المد داخل الكلمة) ==================== */
  const nextHamza = startsWithHamza(nextWord);
  const trailingSilentAlef = isSilentFinalAlef(toks[n - 1], toks[n - 2]);
  /**
   * هل حرفُ المدّ جاء بعد همزة؟ — سواء أكانت الهمزةُ محرفًا سابقًا (ءَامَنَ، إِیمَـٰنَ)
   * أم كانت الخنجريةُ مرسومةً على الهمزة نفسها (قُرۡءَٰنًا، ٱلۡـَٔـٰنَ، سَوۡءَٰتُهُمَا):
   * فمدُّه إذن مَدُّ بدلٍ — وحفصٌ يقصره حركتين، وورشٌ يوسِّطه أربعًا.
   */
  const afterHamza = (i: number): boolean =>
    isRealHamza(toks[i - 1]) || (!!toks[i]?.kh && isRealHamza(toks[i]));

  for (let i = 0; i < n; i++) {
    if (!maddKindOf(toks, i)) continue;
    const next = toks[i + 1];
    const endsHere = i === n - 1 || (trailingSilentAlef && i === n - 2);
    const nextIsSilentAlef = trailingSilentAlef && i + 1 === n - 1;
    const same = !!toks[i].kh; // الألف الخنجرية: المدّ على المحرف نفسه (ٱلرَّحۡمَـٰنِ)

    if (next && next.sh) {
      // لازم كلمي مُثقَّل: سكون أصلي مع شدة بعد المد (ٱلضَّاۤلِّينَ، ٱلۡحَاۤقَّةُ)
      pushMadd('lazim', 'مَدٌّ لَازِمٌ كَلِمِيٌّ مُثَقَّل', i, same);
    } else if (next && isSukun(next) && next.ch && !nextIsSilentAlef) {
      // لازم كلمي مُخفَّف: سكون أصلي غير مشدَّد بعد المد (ءَاۤلۡـَٔـٰنَ)
      pushMadd('lazim', 'مَدٌّ لَازِمٌ كَلِمِيٌّ مُخَفَّف', i, same);
    } else if (next && !nextIsSilentAlef && isRealHamza(next)) {
      // واجب متصل: همزٌ ملاصق لحرف المد في الكلمة (جَاۤءَ، ٱلسَّمَاۤءِ، دَاۤىِٕمࣱ)
      pushMadd('muttasil', 'مَدٌّ وَاجِبٌ مُتَّصِل', i, same);
    } else if (endsHere) {
      // ختامي: جائز منفصل إن بدأت التالية بهمزة قطع، وإلا فطبيعي
      if (nextHamza) {
        pushMadd('munfasil', 'مَدٌّ جَائِزٌ مُنْفَصِل', i, same);
        // إن كان المد بعد همزة اجتمع معه بدلٌ (دُعَاۤءِیۤ إِلَّا: للقارئ الوجهان)
        if (afterHamza(i)) pushMadd('badal', 'مَدُّ الْبَدَل');
      } else if (afterHamza(i)) {
        pushMadd('badal', 'مَدُّ الْبَدَل', i, same); // البدل أخص من الطبيعي ختامًا (ءَامَنُوا۟)
      } else {
        pushMadd('tabee', 'مَدٌّ طَبِيعِي', i, same);
      }
    } else if (afterHamza(i)) {
      // بدل: حرف المد جاء بعد همزة في غير ختام الكلمة (ءَامَنَ، إِيمَٰنَ)
      pushMadd('badal', 'مَدُّ الْبَدَل', i, same);
    } else {
      pushMadd('tabee', 'مَدٌّ طَبِيعِي', i, same);
    }
  }

  /* ==================== الصلة: هاء الضمير (بالعلامة أو بالبنية) ==================== */
  const lastTok = toks[n - 1];
  const beforeLast = toks[n - 2];
  const isAllah = n > 0 && allahStartIndex(toks) >= 0; // ≥0: لتشمل وَ/فَ/بِ/كَ/تَٱللَّه
  if (lastTok && lastTok.ch === 'ه' && !lastTok.sh && !isAllah) {
    const marked = lastTok.sl;
    const structural =
      isSukun(lastTok) &&
      !!beforeLast &&
      SHORT.has(beforeLast.h) &&
      !beforeLast.sh &&
      maddKindOf(toks, n - 2) === null &&
      beforeLast.ch !== 'ل';
    if (marked || structural) {
      if (nextHamza) pushMadd('silaKubra', 'مَدُّ الصِّلَة الْكُبْرَى', n - 1, false, true);
      else if (nextWord || marked) pushMadd('silaSughra', 'مَدُّ الصِّلَة الصُّغْرَى', n - 1, false, true);
    }
  }

  /* ==================== لين / عارض للسكون / العِوَض (أحكام الوقف) ==================== */
  // مد اللين: و/ي ساكنة مفتوح ما قبلها يليها حرف واحد يُسكَّن عند الوقف (خَوۡفٌ، بَيۡتٌ).
  // المفتوح لا يكون ياءً/واوًا (يَوۡمَ: لا لين — التحفة: «ولا لين في يوم لما تقدَّم»)
  if (n >= 3 && lastTok) {
    const leen = toks[n - 2];
    const before = toks[n - 3];
    if (
      (leen.ch === 'و' || leen.ch === 'ي') &&
      isSukun(leen) &&
      !leen.sh &&
      !maddKindOf(toks, n - 2) &&
      !!before &&
      before.h === FATHA &&
      before.ch !== 'و' &&
      before.ch !== 'ي' &&
      (SHORT.has(lastTok.h) || isTanween(lastTok))
    ) {
      pushMadd('leen', 'مَدُّ اللِّين (عند الوقف)');
      // زمنُه لا يُحسب إلا حيث يقف القارئ فعلًا: حرفُ اللين وصلًا ساكنٌ خفيف
      if (atWaqf) maddSpots.push({ i: n - 2, kind: 'leen', sameToken: false, virtual: false, mode: 'segment' });
    }
  }
  if (
    n >= 2 &&
    lastTok &&
    (SHORT.has(lastTok.h) || (isTanween(lastTok) && !endsWithTanweenAlef(toks))) &&
    maddKindOf(toks, n - 2)
  ) {
    pushMadd('arid', 'مَدٌّ عَارِضٌ لِلسُّكُون (عند الوقف)');
    // العارض وجهٌ من أوجه الوقف على المد نفسه — فلا يُجمع إلى الطبيعي/البدل
    // للحرف نفسه (وهو ما كان يُطيل أواخر الآيات بلا سبب)، بل يحلّ محلّه.
    // ولا يحلّ محلّ متصلٍ ولا لازم: فسببُهما (الهمز/السكون الأصلي) أقوى من
    // السكون العارض، فـ﴿جَاۤءَ﴾ وقفًا متصلٌ أربعٌ أو خمس لا عارض (النشر، التحفة).
    if (atWaqf) {
      const k = maddSpots.findIndex((sp) => sp.i === n - 2);
      const cur = k >= 0 ? maddSpots[k].kind : null;
      if (cur === 'tabee' || cur === 'badal') maddSpots[k].kind = 'arid';
      else if (k < 0) maddSpots.push({ i: n - 2, kind: 'arid', sameToken: !!toks[n - 2]?.kh, virtual: false, mode: 'vowel' });
      // وإلا (متصل/لازم قبل آخر الكلمة) فالشارة تُذكر تعليمًا والزمن للمدّ الأقوى سببًا
    }
  }
  let iwadAt = -1;
  if (atWaqf && endsWithTanweenAlef(toks)) {
    pushMadd('iwad', 'مَدُّ الْعِوَض (عند الوقف على التنوين)');
    // الألف الأخيرة تُنطق بدل التنوين: مقطعٌ ممدود حركتان (كمد العِوَض)
    iwadAt = n - 1;
    maddSpots.push({ i: iwadAt, kind: 'iwad', sameToken: false, virtual: false, mode: 'vowel' });
  }

  /* ==================== النون الساكنة والتنوين (بين كلمتين) ==================== */
  // النون الحاكمة: ن ساكنة ختامية غير مشددة، أو أي حرف عليه تنوين (الأصح: آخر واحد) أو علامة قلب ۢ
  let nunRuleIdx = -1;
  if (lastTok && lastTok.ch === 'ن' && isSukun(lastTok) && !lastTok.sh) nunRuleIdx = n - 1;
  // التنوين لا يكون إلا في آخر الكلمة (أو على ما قبل ألفٍ فارقة) — فيُلتقط أيَّ موضعٍ كان
  // (شَيۡـًٔا: التنوين على الياء لا على آخر محرفٍ من الكلمة).
  // أمّا علامة القلب ۢ فلا تُقبل بين كلمتين إلا على آخر حرفٍ في الكلمة (مِنۢ بَعۡدِ · حِلُّۢ بِهَٰذَا)؛
  // فإن وقعت على نونٍ داخلةٍ على الباء (أَنۢبِئۡهُمۡ · أَنۢبِئُهُم) فهي إقلابٌ داخل الكلمة تتولّاه كتلته.
  for (let i = 0; i < n; i++) {
    if (isTanween(toks[i])) nunRuleIdx = i;
    else if (toks[i].qb && i === n - 1) nunRuleIdx = i;
  }

  // همزة الوصل (ٱ) تسقط وصلًا، لكن إن ابتدأت الكلمةُ التالية بها فلا حكمَ على خاتمة الكلمة السابقة:
  // يُحرَّك ساكنُها لالتقاء الساكنين فيُنطق ظاهرًا بحركةٍ كاملة، ويُضبط ذلك في المصحف بالحركة نفسها
  // («هُمُ ٱلۡمُفۡلِحُونَ» · «مِنَ ٱللَّهِ» · «وَبِٱلۡیَوۡمِ ٱلۡـَٔاخِرِ»)، والتنوينُ يُكسَر
  // («خَیۡرًا ٱلۡوَصِیَّةُ» ← خَیۡرِنِ ٱلۡوَصِیَّة) — فخرجت بحركتها عن أحكام النون الساكنة والتنوين.
  // ولا يُوجد في المصحف ساكنٌ ختاميٌّ قبل همزة وصلٍ بغير حركة، فالرسمُ نفسه ناطقٌ بالحكم.
  const nextWasl = tokenize(nextWord)[0]?.ch === '\u0671';
  const fol = nextWasl ? '' : ruleLetterOfNext(nextWord);
  // ولا يُلتقط هنا نونٌ ظاهرةُ الحركة (مِنَ ٱللَّهِ · عَنِ ٱلۡمُنكَرِ · أَنِ ٱقۡتُلُوا۟): نونٌ خرجت
  // بحركتها عن أحكام النون الساكنة والتنوين فهي منطوقةٌ ظاهرة لا حكمَ لها فيما بعدها.
  // (وأما النون الساكنة التي رُسمت بلا حركةٍ وأُدغمت في لامٍ أو راءٍ مشدَّدتين مثل «مِّن لَّدُنۡهُ»
  // فتُلتقط من الشرط الأول: isSukun تقبل الحرفَ الخاليَ من الحركة.)
  if (nunRuleIdx >= 0 && fol) {
    const markedQalb = toks[nunRuleIdx].qb;
    if (markedQalb || fol === 'ب') {
      otherBadges.push({ label: 'إقلاب', tone: 'mint', note: NOTE_IQLAB });
      pushGhunna('غُنَّة الإقلاب', nunRuleIdx);
    } else if (IZHAAR_HALQI.has(fol)) {
      otherBadges.push({ label: 'إظهار حلقي', tone: 'mint', note: NOTE_IZHAAR });
    } else if (IDGHAM_GHUNNA.has(fol)) {
      otherBadges.push({ label: 'إدغام بغُنّة', tone: 'mint', note: NOTE_IDGHAM_GHUNNA });
      pushGhunna('غُنَّة الإدغام', nunRuleIdx);
    } else if (IDGHAM_LA_RA.has(fol)) {
      otherBadges.push({ label: 'إدغام بغير غُنّة', tone: 'mint', note: NOTE_IDGHAM_BILA });
    } else if (IKHFA.has(fol)) {
      otherBadges.push({ label: 'إخفاء', tone: 'mint', note: NOTE_IKHFA });
      pushGhunna('غُنَّة الإخفاء', nunRuleIdx);
    }
  }

  /* ==================== غُنّة المشدَّدتين (نّ / مّ): غُنّة مدِّية ==================== */
  for (let i = 0; i < n; i++) {
    if ((toks[i].ch === 'ن' || toks[i].ch === 'م') && toks[i].sh) {
      pushGhunna('غُنّة مَدِّية', i);
      break;
    }
  }

  /* ==================== النون الساكنة داخل الكلمة ==================== */
  // النون الساكنة داخل الكلمة الواحدة تُبنى أحكامُها على الحرف الذي يليها مباشرةً:
  // ب ← إقلاب · حروف الحلق ← إظهار · الخمسة عشر ← إخفاء · (والواو والياء في الأربع كلمات ← إخفاء).
  for (let i = 0; i < n - 1; i++) {
    const t = toks[i];
    if (t.ch !== 'ن' || !isSukun(t) || t.sh) continue;
    const nx = toks[i + 1];
    const innerIkhfaNote = INNER_IKHFA_WORDS.has(stripped) ? NOTE_IKHFA_INNER_ONE : NOTE_IKHFA_INNER;
    if (nx.ch === 'ب' || t.qb || nx.qb) {
      // أُنۢبِئُهُمۡ: إقلاب داخل الكلمة — يؤكِّده قلم المصحف ۢ
      otherBadges.push({ label: 'إقلاب (داخل الكلمة)', tone: 'mint', note: NOTE_IQLAB_INNER });
      pushGhunna('غُنَّة الإقلاب', i);
    } else if (IZHAAR_HALQI.has(nx.ch)) {
      // أَنۡهَٰر · أَنۡعَمۡتَ · تَنۡحِتُونَ · ٱلۡمُنۡخَنِقَة · فَسَيُنۡغِضُونَ
      otherBadges.push({ label: 'إظهار داخل الكلمة', tone: 'slate', note: NOTE_IZHAAR_INNER });
    } else if (nx.ch === 'ي' || nx.ch === 'و') {
      // لا إدغام لنونٍ ساكنة في كلمةٍ واحدة عند حفص: تُخفى بغُنّة (ٱلدُّنۡیَا · بُنۡيَان · صِنۡوَان · قِنۡوَان)
      otherBadges.push({ label: 'إخفاء داخل الكلمة', tone: 'mint', note: innerIkhfaNote });
      pushGhunna('غُنَّة الإخفاء', i);
    } else if (IKHFA.has(nx.ch)) {
      // أَنتُم · مِنكُم · يُنفِقُونَ · أُنزِلَ · يَنظُرُونَ · عَنكَبُوتٌ: إخفاءٌ حقيقيّ داخل الكلمة
      otherBadges.push({ label: 'إخفاء داخل الكلمة', tone: 'mint', note: innerIkhfaNote });
      pushGhunna('غُنَّة الإخفاء', i);
    } else if (IDGHAM_LA_RA.has(nx.ch)) {
      // يُمكِن أن تقع اللام والراء بعد نونٍ ساكنة داخلةٍ على الكلمة (لا نظير لها في المصحف)
      otherBadges.push({ label: 'إدغام بغير غُنّة', tone: 'mint', note: NOTE_IDGHAM_BILA });
    } else {
      otherBadges.push({ label: 'إخفاء داخل الكلمة', tone: 'mint', note: innerIkhfaNote });
      pushGhunna('غُنَّة الإخفاء', i);
    }
    break; // نون داخلية واحدة تكفي
  }

  /* ==================== الميم الساكنة (ختامية بين كلمتين) ==================== */
  if (lastTok && lastTok.ch === 'م' && isSukun(lastTok) && !lastTok.sh && fol) {
    if (fol === 'ب') {
      otherBadges.push({ label: 'إخفاء شفوي', tone: 'mint', note: NOTE_IKHFA_SHAFAWI });
      pushGhunna('غُنَّة الإخفاء الشفوي', n - 1);
    } else if (fol === 'م') {
      otherBadges.push({ label: 'إدغام متماثل صغير', tone: 'mint', note: NOTE_IDGHAM_MITHLAYN });
      pushGhunna('غُنَّة الإدغام', n - 1);
    } else {
      otherBadges.push({ label: 'إظهار شفوي', tone: 'mint', note: NOTE_IZHAAR_SHAFAWI });
    }
  }

  /* ==================== الميم الساكنة داخل الكلمة ==================== */
  // كالميم الختامية: باءٌ ← إخفاء شفوي · ميمٌ ← إدغام متماثل · وما عداهما ← إظهار شفوي
  // (ٱلۡحَمۡدُ · أَمۡوَٰلُهُمۡ · أَنۡعَمۡتَ · يَمۡدُدۡكُمۡ).
  for (let i = 0; i < n - 1; i++) {
    const t = toks[i];
    if (t.ch !== 'م' || !isSukun(t) || t.sh) continue;
    const nx = toks[i + 1];
    if (nx.ch === 'ب') {
      otherBadges.push({ label: 'إخفاء شفوي', tone: 'mint', note: NOTE_IKHFA_SHAFAWI });
      pushGhunna('غُنَّة الإخفاء الشفوي', i);
    } else if (nx.ch === 'م') {
      otherBadges.push({ label: 'إدغام متماثل صغير', tone: 'mint', note: NOTE_IDGHAM_MITHLAYN });
      pushGhunna('غُنَّة الإدغام', i);
    } else {
      otherBadges.push({ label: 'إظهار شفوي', tone: 'mint', note: NOTE_IZHAAR_SHAFAWI });
    }
    break; // ميم داخلية واحدة تكفي
  }

  /* ==================== القلقلة ==================== */
  {
    // آخر حرف مؤثر: يتجاوز الألف التنوينية الصامتة (عَدࣰّا → الدال)
    let lastEff = n - 1;
    if (trailingSilentAlef && n >= 2 && isTanween(toks[n - 2])) lastEff = n - 2;
    let done = false;
    for (let i = 0; i < n && !done; i++) {
      const t = toks[i];
      if (!QALQALA.has(t.ch)) continue;
      if (i === lastEff) {
        // كبرى: آخر الكلمة يُسكَّن عند الوقف (ٱلۡفَلَقِ، عَدࣰّا، مُحِيطُۢ)
        otherBadges.push({ label: 'قَلْقَلَة كبرى (عند الوقف)', tone: 'gold', note: NOTE_QALQALA_KUBRA });
        qalqalaMs += QALQALA_MS;
        done = true;
      } else if (i < n - 1 && t.h === SUKUN && !t.sh) {
        // صغرى: سكون أصلي صريح في وسط الكلمة (ٱجۡعَلۡ)
        otherBadges.push({ label: 'قَلْقَلَة صغرى', tone: 'gold', note: NOTE_QALQALA_SUGHRA });
        qalqalaMs += QALQALA_MS;
        done = true;
      }
    }
  }

  /* ==================== الراءات ==================== */
  {
    const rb = raRule(toks);
    if (rb) otherBadges.push(rb);
  }

  /* ==================== اللام ==================== */
  if (isAllah) {
    const pv = allahPrefixVowel(toks, prevToks);
    if (pv === 'kasra' || pv === 'ya') {
      otherBadges.push({ label: 'لام الجلالة مرقَّقة', tone: 'slate', note: NOTE_LAM_ALLAH_TARQIQ });
    } else {
      otherBadges.push({ label: 'لام الجلالة مفخَّمة', tone: 'slate', note: NOTE_LAM_ALLAH_TAFKHIM });
    }
  } else if (n >= 3) {
    // لام التعريف: قد تسبقها عاطفة/جرّ متصلة (وَٱلۡعَصۡرِ، فَٱلِ، بِٱلۡحَقِّ، كَٱلۡحَبِّ)
    const pos = LAM_PREFIXES.includes(toks[0].ch) ? 1 : 0;
    const t0 = toks[pos];
    const l0 = toks[pos + 1];
    const follow = toks[pos + 2];
    if (t0 && (t0.ch === 'ا' || t0.ch === '\u0671') && l0 && l0.ch === 'ل' && follow?.ch) {
      // الشمسية في رسم المصحف: الحرف بعد اللام مشدَّد (ٱلنَّاس) ولو لم يُرسم سكون على اللام
      if (follow.sh) otherBadges.push({ label: 'لاَم شمسيّة', tone: 'slate', note: NOTE_LAM_SHAMS });
      else if (isSukun(l0) && QAMARIYYA.has(follow.ch)) otherBadges.push({ label: 'لاَم قَمَريّة', tone: 'slate', note: NOTE_LAM_QAMAR });
      else if (isSukun(l0)) otherBadges.push({ label: 'لاَم شمسيّة', tone: 'slate', note: NOTE_LAM_SHAMS });
    }
  }

  /* ==================== التفخيم الذاتي لحروف الاستعلاء ==================== */
  for (const t of toks) {
    if (ISTI_LA.has(t.ch) && (SHORT.has(t.h) || isTanween(t) || (t.h === SUKUN && t.sh))) {
      otherBadges.push({ label: 'حرف استعلاء (تفخيم)', tone: 'slate', note: NOTE_ISTILA });
      break;
    }
  }

  /* ==================== فروق رواية ورش عن نافع (من طريق الأزرق) ==================== */
  if (isWarsh) {
    // ١) النَّقْل: حركة الهمزة تنتقل إلى الساكن الصحيح المنفصل قبلها وتسقط الهمزة
    //    (مِنْ آمَنَ ← مِنَامَن)، ولا يُنقل إلى حرف مدٍّ ولا لين.
    if (startsWithHamza(nextWord) && n > 0) {
      const last = toks[n - 1];
      const isSakinConsonant =
        !!last &&
        !!last.ch &&
        !['ا', 'ى', 'و', 'ي'].includes(last.ch) &&
        !last.sh &&
        !TANWEE.has(last.h) &&
        (last.h === SUKUN || last.h === '') &&
        maddKindOf(toks, n - 1) === null &&
        !isSilentFinalAlef(last, toks[n - 2]);
      if (isSakinConsonant) {
        otherBadges.push({ label: 'نَقْل حركة الهمزة', tone: 'slate', note: NOTE_WARSH_NAQL });
      }
    }

    // ٢) إبدال الهمز الساكن حرفَ مدٍّ من جنس حركة ما قبله (يَأْكُلُ ← يَاكُلُ، يُؤْمِنُ ← يُومِنُ،
    //    الذِّئْبُ ← الذِّيبُ) — ويُترك على الأصل إن جاء بعده حرف مدّ.
    for (let i = 1; i + 1 < n; i++) {
      const t = toks[i];
      if (!isRealHamza(t) || !isSukun(t)) continue;
      const before = toks[i - 1];
      if (!before || !SHORT.has(before.h)) continue;
      // يُترك على الأصل إن جاء بعد الهمزة حرف علّة (نحو: مَأْوَى) أو همزةٌ أخرى،
      // وكذلك الهمزة المتطرّفة (نحو: ٱقۡرَأۡ) فحكمها حكم الوقف لا الإبدال.
      const after = toks[i + 1];
      if (!after?.ch || ['ا', 'و', 'ي', 'ى'].includes(after.ch) || isRealHamza(after)) continue;
      otherBadges.push({ label: 'إبدال الهمز الساكن', tone: 'mint', note: NOTE_WARSH_IBDAL });
      break;
    }

    // ٣) الهمزتان في كلمة: يحقّق ورش الأولى ويسهّل الثانية (أو يبدلها حرف مدّ من طريق الأزرق)
    for (let i = 0; i + 1 < n; i++) {
      if (isRealHamza(toks[i]) && isRealHamza(toks[i + 1])) {
        otherBadges.push({ label: 'الهمزتان في كلمة', tone: 'mint', note: NOTE_WARSH_HAMZATAIN });
        break;
      }
    }

    // ٤) تقليل ذوات الياء: كل ألفٍ انقلبت عن ياء أو رُسمت بها (هُدَى، مُوسَى، تَقْوَى، ٱشْتَرَى)
    const lastW = toks[n - 1];
    if (!!lastW && lastW.ch === 'ى' && lastW.h === '' && !WARSH_FATH_ONLY.has(stripped)) {
      otherBadges.push({ label: 'تقليل ذوات الياء', tone: 'slate', note: NOTE_WARSH_IMALA_YA });
    }

    // ٥) تقليل ذوات الراء: الألف التي قبل راءٍ مكسورة (ٱلنَّارِ، ٱلدَّارِ، ٱلْأَبْرَارِ، أَبْصَارِهِمْ)
    for (let i = 0; i + 1 < n; i++) {
      if (toks[i].ch === 'ا' && toks[i + 1].ch === 'ر' && toks[i + 1].h === KASRA) {
        otherBadges.push({ label: 'تقليل ذوات الراء', tone: 'slate', note: NOTE_WARSH_IMALA_RA });
        break;
      }
    }
  }

  /* ==================== النتيجة ==================== */
  // الترتيب مقصود: أحكامُ النون والميم والقلقلة واللام أوّلًا، ثم الغنن، ثم المدود.
  // الواجهة تقتصر على أول ثلاثة شارات (RuleBadges max=3 وجدول النتائج rules.slice(0, 3))،
  // فلو تأخّر حكمُ التجويد لابتلعته المدودُ الطويلةُ — وهو أصل شكوى «الحكم لا يظهر في الأحكام».
  // وتُزال الشارات المتطابقة بالاسم: للكلمة أحيانًا موضعان بالحكم نفسه (ميمٌ ساكنةٌ أوّلية
  // وأخرى ختامية مثلًا) فلا يُعرض الحكم مرّتين — والزمن محسوبٌ في مadds/ghunnas لا هنا.
  const ruleSeen = new Set<string>();
  const rules = [...otherBadges, ...ghunnaBadges, ...maddBadges].filter((b) =>
    ruleSeen.has(b.label) ? false : (ruleSeen.add(b.label), true),
  );
  const isMadd = madds.length > 0;
  const maddType = isMadd ? madds[0].label : null;
  const isGhunna = ghunnas.length > 0;
  const ghunnaType = isGhunna ? ghunnas[0].label : null;

  /**
   * لامُ التعريف الشمسية: لا تُنطق، بل تُدغم في الحرف المشدَّد بعدها فتسقط
   * من الزمن (ٱلرَّحۡمَـٰنِ ← أرۡرَّحۡمَـٰن، ٱلنَّاس ← أنۡنَاس). والقمرية تُنطق ساكنة.
   */
  const isAbsorbedLam = (i: number): boolean => {
    const t0 = toks[i];
    if (!t0 || t0.ch !== 'ل' || t0.sh || !isSukun(t0)) return false;
    const prev = toks[i - 1];
    if (!prev || (prev.ch !== '\u0671' && prev.ch !== 'ا') || !isSukun(prev)) return false;
    const alPos = i - 1;
    if (alPos !== 0 && !(alPos === 1 && ALLAH_PREFIXES.includes(toks[0].ch))) return false;
    return !!toks[i + 1]?.sh;
  };

  /* ==================== الزمن: عدُّ الحركات على المحارف ==================== */
  // لا يُجمع مدٌّ إلى مدٍّ على الحرف نفسه (وكان العارض يُضاف فوق الطبيعي)، ولا
  // تُحسب حركةُ المقطع ثم حركتا المدّ فوقها (وكانت «مَا» تُطلب بأربع حركات
  // وحقيقُها حركتان). بل يُسار على المحارف: لكل محرفٍ زمنُه، والمدُّ يمدّ
  // مقطعَه إلى عدد أوجهه، والغنّةُ تحلّ محلّ زمن الحرف الساكن المغنَّن.
  const spotAt = new Map<number, (typeof maddSpots)[number]>();
  for (const sp of maddSpots) if (!spotAt.has(sp.i)) spotAt.set(sp.i, sp);

  let hMid = 0;
  let hLo = 0;
  let hHi = 0;
  /** حركات المدّ اللازم، والمدود الطويلة الأخرى (متصل/منفصل/صلة كبرى) */
  let hLazim = 0;
  let hLong = 0;
  const EMPTY_TOK: Tok = { ch: '', h: '', sh: false, hz: false, hm: false, qb: false, sl: false, kh: false };
  let t0: Tok = toks[0] ?? EMPTY_TOK;
  const addH = (c: number, lo = c, hi = c, why?: string) => {
    hMid += c;
    hLo += lo;
    hHi += hi;
    if (TRACE && c > 0) TRACE.push({ tok: tokLabel(t0), h: c, lo, hi, why: why ?? '' });
  };

  for (let i = 0; i < n; i++) {
    const t = toks[i];
    t0 = t;
    const sp = spotAt.get(i);
    const gh = ghunnaSpots.has(i);
    const isLast = i === n - 1;
    /** حركةُ آخر كلمةٍ في الوقف تُسكَّن، فلا تُحسب حركةً كاملة */
    const tail = atWaqf && isLast ? WAQF_TAIL_HARAKAT : 1;

    // الألف الفارقة بعد واو الجماعة (ءَامَنُوا۟): لا تُنطق
    if (isSilentFinalAlef(t, toks[i - 1])) continue;

    // ألفُ التنوين المفتوح (كِتَـٰبࣰا · قُرۡءَـٰنࣰا): رسمٌ لحملة الفتحتين لا مقطعَ له،
    // فلا يُحسب ساكنًا — إلا وقفًا إذ تصير مدَّ العِوَض (وموضعُها محسوبٌ هناك).
    if (
      isLast &&
      iwadAt !== i &&
      !sp &&
      !t.sh &&
      !t.kh &&
      t.h === '' &&
      (t.ch === 'ا' || t.ch === 'ى') &&
      toks[i - 1]?.h === TANF
    ) continue;

    // لامُ التعريف الشمسية: تسقط في الحرف المشدَّد بعدها (ٱلرَّحۡمَـٰنِ ← أرۡرَّحۡمَـٰن)
    if (isAbsorbedLam(i)) continue;

    // همزة الوصل: تُنطق مبتدأً بها (حركة) وتسقط وصلًا (صفر).
    // وإن لحقها حرفٌ سابق (وَٱللَّهُ · بِٱلۡحَقِّ · لِّلَّهِ) فهي لا تُنطق البتة،
    // فلا تُحسب ساكنًا — وهذا كان يزيد ٢٧١٠ كلمات نصفَ حركة.
    if (t.ch === '\u0671' || (i === 0 && t.ch === 'ا' && isSukun(t))) {
      if (i === 0 && atStart) addH(WASL_HARAKAT, WASL_HARAKAT, WASL_HARAKAT, 'همزة وصل تُنطق مبتدأً بها');
      continue;
    }

    if (sp) {
      // صلةُ الهاء الصغرى وصليةٌ: تسقط عند الوقف (فللقارئ أن يقصر الهاء)
      const f =
        sp.kind === 'silaSughra' && atWaqf ? [1, 1, 2] : (faces[sp.kind] ?? [2, 2, 2]);
      // نصيب المدود الطويلة من زمن الكلمة: منه وزنُها في تقدير سرعة القارئ ومَطُّ اللازم
      if (sp.kind === 'lazim' || sp.kind === 'lazimAyn') hLazim += f[0];
      else if (sp.kind === 'muttasil' || sp.kind === 'munfasil' || sp.kind === 'silaKubra') hLong += f[0];
      if (sp.mode === 'segment') {
        // حرفُ اللين عند الوقف: أوجهه زمنُ الحرف نفسه
        addH(f[0], f[1], f[2], `مَدُّ اللين عند الوقف (${f[0]} حركات)`);
      } else if (sp.sameToken) {
        // الألف الخنجرية: المقطع كلُّه مدّ (حركتُه الأولى حركةُ حرفه نفسه)
        addH(f[0], f[1], f[2], `${MADD_NAMES[sp.kind] ?? sp.kind} بالألف الخنجرية (${f[0]} حركات)`);
        if (t.sh) addH(SUKUN_HARAKAT, SUKUN_HARAKAT, SUKUN_HARAKAT, 'شدّة على حرف المدّ');
      } else {
        // حرف مدٍّ مستقلّ أو صلةٌ مقدَّرة: حركةُ ما قبله أولى حركات المدّ،
        // فلا يُزاد إلا ما فوقها (وهذا هو ميزان «قَا = قَ قَ»)
        const e0 = f[0] - 1;
        const eLo = Math.max(0, f[1] - 1);
        const eHi = Math.max(0, f[2] - 1);
        if (sp.virtual) addH(tail, tail, tail, 'هاء الضمير مقطعٌ متحرك'); // هاءُ الضمير نفسها مقطعٌ قبل الصلة
        addH(e0, eLo, eHi, `${MADD_NAMES[sp.kind] ?? sp.kind}: ${f[0]} حركات منها حركةُ ما قبله`);
        if (t.sh) addH(SUKUN_HARAKAT, SUKUN_HARAKAT, SUKUN_HARAKAT, 'شدّة');
      }
      continue;
    }

    if (gh) {
      // الحرف المغنَّن يشغل مقدار الغنّة (حركتان) بدل زمن سكونه،
      // فإن كان مشدَّدًا أو منوَّنًا فحركتُه مقطعٌ مستقلّ بعدها
      addH(GHUNNA_HARAKAT, GHUNNA_HARAKAT, GHUNNA_HARAKAT, 'غُنّة حركتان (تحلّ محلّ زمن السكون)');
      if (SHORT.has(t.h) || TANWEE.has(t.h)) addH(tail, tail, tail, 'حركة الحرف المغنَّن');
      else if (t.sh) addH(SUKUN_HARAKAT, SUKUN_HARAKAT, SUKUN_HARAKAT, 'شدّة = ساكن + متحرك');
      continue;
    }

    if (SHORT.has(t.h)) {
      addH(tail, tail, tail, atWaqf && isLast ? 'حركة آخر الكلمة سُكِّنت وقفًا (بقية مقطع)' : 'حرف متحرك = حركة');
      if (t.sh) addH(SUKUN_HARAKAT, SUKUN_HARAKAT, SUKUN_HARAKAT, 'شدّة = ساكن + متحرك'); // الشدّة = ساكن + متحرك
    } else if (TANWEE.has(t.h)) {
      addH(tail, tail, tail, atWaqf && isLast ? 'تنوين وقفًا: حركة مُبدَلة أو مُسكَّنة' : 'حرف منوَّن = حركة');
      // غُنّة التنوين الخفيفة عند الإظهار — وتسقط وقفًا (أو تُعوَّض ألفًا في مدّ العِوَض)
      if (!(atWaqf && isLast) && iwadAt !== i + 1)
        addH(TANWEEN_NASAL_HARAKAT, TANWEEN_NASAL_HARAKAT, TANWEEN_NASAL_HARAKAT, 'غُنّة التنوين الخفيفة');
    } else {
      addH(SUKUN_HARAKAT, SUKUN_HARAKAT, SUKUN_HARAKAT, 'حرف ساكن (بعض مقطع)'); // حرفٌ ساكن ليس مدًّا ولا مغنَّنًا
    }
  }

  const scale = TEMPO_SCALE[tempo] ?? 1;
  const msOf = (h: number) => Math.round((WORD_FIXED_MS + Math.max(1, h) * HARAKA_MS + qalqalaMs) * scale);
  const floorMs = Math.round(MIN_WORD_MS * scale);
  const expectedMs = Math.max(floorMs, msOf(hMid));
  // نافذة الأوجه الجائزة: من قرأ بالقصر أو التوسط أو الإشباع حيث يجوز لم يُخطَّأ
  const minMs = Math.max(floorMs, msOf(hLo));
  const maxMs = Math.max(expectedMs, msOf(hHi));
  const harakat = Math.round(hMid * 100) / 100;
  const lazimShare = hMid > 0 ? clamp(hLazim / hMid, 0, 1) : 0;
  const longShare = hMid > 0 ? clamp(hLong / hMid, 0, 1) : 0;

  return {
    word,
    syllables,
    isMadd,
    maddType,
    isGhunna,
    ghunnaType,
    rules,
    expectedMs,
    minMs,
    maxMs,
    stretchMs: lazimShare > 0 ? Math.round(maxMs * (1 + LAZIM_STRETCH * lazimShare)) : undefined,
    rulerWeight: rulerWeightOf(lazimShare, longShare, maxMs / Math.max(1, minMs), atWaqf),
    harakat,
    atWaqf,
  };
}

/**
 * وزنُ الكلمة «مسطرةً» لسرعة القارئ (٠..١): سرعة القارئ تُقدَّر من الكلمات التي
 * لا اختيار فيها ولا مدَّ طويلًا — فالمدّ اللازم والفواتح هي **موضع الامتحان** لا
 * أداةُ القياس: لو قيست السرعة منها لصار من قصّر «الٓمٓ» كمن قرأها بسرعته فلا يُخطَّأ
 * (وهو أصل شكوى «الٓمٓ السريعة تُحكم متقنة»). وكذلك ما فيه أوجهٌ واسعة (العارض واللين)
 * أو وقفٌ يُمطّ فيه الصوت.
 */
function rulerWeightOf(lazimShare: number, longShare: number, faceSpan: number, atWaqf: boolean): number {
  let w = 1 - 1.3 * lazimShare - 0.6 * longShare;
  if (faceSpan > 1.25) w *= 0.7;
  if (atWaqf) w *= 0.6;
  return Math.round(clamp(w, 0.05, 1) * 100) / 100;
}

/**
 * محلّل فواتح السور: يُهجّي الكلمة بأسماء حروفها (الٓمٓ ← أَلِفْ لَامْ مِيمْ) ويبني
 * على الأسماء أحكامَها وأزمنتَها:
 *   الٓمٓ = أَلِفْ (٢٫٥) + لَا (٦ لازم مثقّل) + مْ مدغمةٌ في ميم «مِيمْ» بغنّة (٢)
 *          + مِي (٦ لازم مخفّف) + مْ ساكنة (٠٫٥) = ١٧ حركة.
 * والشارات مرتّبة بالأهمية: المدود اللازمة أولًا، ثم أحكام ما بين الأسماء، ثم
 * الطبيعي الحرفي والغنن والقلقلة والتفخيم.
 */
function analyzeFatihaWord(
  word: string,
  toks: Tok[],
  nextWord: string,
  riwayah: Riwayah,
  tempo: Tempo,
  atWaqf: boolean,
  syllables: number,
): WordTajweed {
  const faces = MADD_FACES[riwayah];
  const letters = toks.map((t) => FATIHA_LETTERS[t.ch]).filter(Boolean);
  const nextToks = tokenize(nextWord);
  // أول حرفٍ منطوق بعد الكلمة (وصلًا داخل الآية)؛ ولا حكمَ عند الوقف أو قبل همزة وصل
  const afterWord = atWaqf || !nextToks.length || nextToks[0].ch === '\u0671' ? '' : ruleLetterOfNext(nextWord);

  const lazimBadges: RuleBadge[] = [];
  const joinBadges: RuleBadge[] = [];
  const tabeeBadges: RuleBadge[] = [];
  const ghunnaBadges: RuleBadge[] = [];
  const otherBadges: RuleBadge[] = [];
  const who: Record<string, string[]> = {};
  const noteFor = (label: string, detail: string) => {
    (who[label] ??= []).push(detail);
  };

  let hMid = 0;
  let hLo = 0;
  let hHi = 0;
  let hLazim = 0;
  let qalqalaMs = 0;
  const add = (tok: string, c: number, lo: number, hi: number, why: string) => {
    hMid += c;
    hLo += lo;
    hHi += hi;
    if (TRACE && c > 0) TRACE.push({ tok, h: c, lo, hi, why });
  };

  letters.forEach((L, k) => {
    const isLastLetter = k === letters.length - 1;
    const nx = isLastLetter ? afterWord : letters[k + 1] === FATIHA_LETTERS['ا'] ? 'ء' : toks[k + 1].ch;
    const join = L.last ? fatihaJoin(L.last, nx, isLastLetter && atWaqf, riwayah) : { merged: false };

    if (L.kind === 'alif') {
      add(L.name, 2.5, 2.5, 2.5, '«أَلِفْ» تُنطق حرفين متحركين وساكنًا — لا مدَّ فيها');
    } else if (L.kind === 'tabee') {
      add(L.name, 2, 2, 2, `«${L.name}»: مدٌّ طبيعيٌّ حرفي — حركتان`);
      noteFor(LABEL_TABEE_HARFI, `«${L.name}»`);
    } else if (L.kind === 'lazim') {
      const label = join.merged ? LABEL_LAZIM_HARFI_MUTHAQQAL : LABEL_LAZIM_HARFI_MUKHAFFAF;
      add(
        L.name,
        6,
        6,
        6,
        `«${L.name}»: ${join.merged ? 'مدٌّ لازمٌ حرفيٌّ مثقَّل (أُدغم آخرُه فيما بعده)' : 'مدٌّ لازمٌ حرفيٌّ مخفَّف'} — ستّ حركات منها حركةُ الحرف`,
      );
      hLazim += 6;
      noteFor(label, `«${L.name}»`);
    } else {
      const f = faces.lazimAyn;
      add(L.name, f[0], f[1], f[2], `«${L.name}»: مدُّ لينٍ لازم — التوسّط ${f[1]} أو الإشباع ${f[2]} (والإشباع مقدَّم)`);
      hLazim += f[0];
      noteFor(LABEL_LEEN_LAZIM, `«${L.name}»`);
    }

    // آخرُ الاسم الساكن: غنّةٌ حركتان إن أُدغم أو أُخفي، وإلا فبعضُ مقطع
    if (L.last && L.kind !== 'alif') {
      if (join.ghunna) add(L.name, GHUNNA_HARAKAT, GHUNNA_HARAKAT, GHUNNA_HARAKAT, `${join.ghunna} في آخر «${L.name}» — حركتان`);
      else add(L.name, SUKUN_HARAKAT, SUKUN_HARAKAT, SUKUN_HARAKAT, `آخر «${L.name}» ساكن (بعض مقطع)`);
    }
    if (join.badge) {
      if (!joinBadges.some((b) => b.label === join.badge!.label)) joinBadges.push(join.badge);
      noteFor(join.badge.label, `«${L.name}»${nx ? ` مع ${isLastLetter ? 'الكلمة بعدها' : `«${FATIHA_LETTERS[toks[k + 1].ch]?.name ?? nx}»`}` : ''}`);
    }
    if (join.ghunna && !ghunnaBadges.some((b) => b.label === join.ghunna)) {
      ghunnaBadges.push({ label: join.ghunna, tone: 'mint', note: GHUNNA_NOTES[join.ghunna] ?? GHUNNA_NOTE });
    }
    if (join.qalqala) {
      qalqalaMs += QALQALA_MS;
      if (!otherBadges.some((b) => b.label === join.qalqala!.label)) otherBadges.push(join.qalqala);
    }
    if ((L.kind === 'lazim' || L.kind === 'tabee') && ISTI_LA.has(toks[k].ch) && !otherBadges.some((b) => b.label === 'حرف استعلاء (تفخيم)')) {
      otherBadges.push({ label: 'حرف استعلاء (تفخيم)', tone: 'slate', note: NOTE_ISTILA });
    }
  });

  // شاراتُ المدود بأسماء حروفها في هذه الكلمة (الشرح يُسمّي الحرف: «لَامْ» مثقَّل و«مِيمْ» مخفَّف)
  const maddBadge = (label: string): RuleBadge => ({
    label,
    tone: 'gold',
    note: `${MADD_NOTES[label] ?? ''}${who[label]?.length ? ` — وهو هنا في ${who[label].join(' و')}.` : ''}`,
  });
  for (const label of [LABEL_LAZIM_HARFI_MUTHAQQAL, LABEL_LAZIM_HARFI_MUKHAFFAF, LABEL_LEEN_LAZIM]) {
    if (who[label]) lazimBadges.push(maddBadge(label));
  }
  if (who[LABEL_TABEE_HARFI]) tabeeBadges.push(maddBadge(LABEL_TABEE_HARFI));
  for (const b of joinBadges) {
    if (who[b.label]?.length) b.note = `${b.note ?? ''} — وهو هنا في ${who[b.label].join(' و')}.`;
  }

  const rules = [...lazimBadges, ...joinBadges, ...tabeeBadges, ...ghunnaBadges, ...otherBadges];
  const maddRules = [...lazimBadges, ...tabeeBadges];

  const scale = TEMPO_SCALE[tempo] ?? 1;
  const msOf = (h: number) => Math.round((WORD_FIXED_MS + Math.max(1, h) * HARAKA_MS + qalqalaMs) * scale);
  const floorMs = Math.round(MIN_WORD_MS * scale);
  const expectedMs = Math.max(floorMs, msOf(hMid));
  const minMs = Math.max(floorMs, msOf(hLo));
  const maxMs = Math.max(expectedMs, msOf(hHi));
  const lazimShare = hMid > 0 ? clamp(hLazim / hMid, 0, 1) : 0;

  return {
    word,
    syllables,
    isMadd: maddRules.length > 0,
    maddType: maddRules[0]?.label ?? null,
    isGhunna: ghunnaBadges.length > 0,
    ghunnaType: ghunnaBadges[0]?.label ?? null,
    rules,
    expectedMs,
    minMs,
    maxMs,
    stretchMs: lazimShare > 0 ? Math.round(maxMs * (1 + LAZIM_STRETCH * lazimShare)) : undefined,
    rulerWeight: rulerWeightOf(lazimShare, 0, maxMs / Math.max(1, minMs), atWaqf),
    harakat: Math.round(hMid * 100) / 100,
    atWaqf,
    fatiha: true,
  };
}

/**
 * حكمُ الساكن في آخر اسم حرفٍ من الفواتح مع ما يليه (اسمِ الحرف التالي أو الكلمةِ بعده وصلًا).
 * @param last  آخر حرف في الاسم (م · ن · د · ف)
 * @param next  أول حرفٍ منطوق بعده ('' عند الوقف)
 * @param atEnd آخر الكلمة في موضع وقف
 */
function fatihaJoin(
  last: string,
  next: string,
  atEnd: boolean,
  riwayah: Riwayah,
): { merged: boolean; ghunna?: string; badge?: RuleBadge; qalqala?: RuleBadge } {
  if (last === 'د') {
    // دالُ «صَادْ» ساكنةٌ سكونًا أصليًّا: قلقلةٌ صغرى وصلًا، وكبرى وقفًا
    return {
      merged: false,
      qalqala:
        atEnd || !next
          ? { label: 'قَلْقَلَة كبرى (عند الوقف)', tone: 'gold', note: NOTE_QALQALA_KUBRA }
          : { label: 'قَلْقَلَة صغرى', tone: 'gold', note: NOTE_QALQALA_SUGHRA },
    };
  }
  if (!next) return { merged: false };
  if (last === 'م') {
    if (next === 'م')
      return {
        merged: true,
        ghunna: 'غُنَّة الإدغام',
        badge: { label: 'إدغام متماثل صغير', tone: 'mint', note: NOTE_IDGHAM_MITHLAYN },
      };
    if (next === 'ب')
      return {
        merged: false,
        ghunna: 'غُنَّة الإخفاء الشفوي',
        badge: { label: 'إخفاء شفوي', tone: 'mint', note: NOTE_IKHFA_SHAFAWI },
      };
    return { merged: false, badge: { label: 'إظهار شفوي', tone: 'mint', note: NOTE_IZHAAR_SHAFAWI } };
  }
  if (last === 'ن') {
    if (next === 'و' || next === 'ي') {
      // «يسٓ ۝ وَٱلۡقُرۡءَانِ» و«نٓۚ وَٱلۡقَلَمِ»: حفصٌ يُظهر النون (الشاطبية)، وورشٌ يُدغمها
      if (riwayah === 'warsh')
        return {
          merged: true,
          ghunna: 'غُنَّة الإدغام',
          badge: { label: 'إدغام بغُنّة', tone: 'mint', note: NOTE_WARSH_YASIN_NUN },
        };
      return { merged: false, badge: { label: LABEL_IZHAR_YASIN_NUN, tone: 'mint', note: NOTE_IZHAR_YASIN_NUN } };
    }
    if (next === 'م' || next === 'ن')
      return {
        merged: true,
        ghunna: 'غُنَّة الإدغام',
        badge: { label: 'إدغام بغُنّة', tone: 'mint', note: NOTE_IDGHAM_GHUNNA },
      };
    if (IDGHAM_LA_RA.has(next))
      return { merged: true, badge: { label: 'إدغام بغير غُنّة', tone: 'mint', note: NOTE_IDGHAM_BILA } };
    if (next === 'ب')
      return { merged: false, ghunna: 'غُنَّة الإقلاب', badge: { label: 'إقلاب', tone: 'mint', note: NOTE_IQLAB } };
    if (IKHFA.has(next))
      return { merged: false, ghunna: 'غُنَّة الإخفاء', badge: { label: 'إخفاء', tone: 'mint', note: NOTE_IKHFA } };
    if (IZHAAR_HALQI.has(next)) return { merged: false, badge: { label: 'إظهار حلقي', tone: 'mint', note: NOTE_IZHAAR } };
  }
  return { merged: false };
}

/* ------------------------------------------------------------------ */
/* تشريح زمن الكلمة: أثرُ عدّ الحركات (يُملأ عند الطلب فقط)             */
/* ------------------------------------------------------------------ */

/** خطوة من خطوات عدّ الحركات: أيّ محرفٍ أُضيف، وكم، ولماذا */
export interface HarakaStep {
  tok: string;
  h: number;
  lo: number;
  hi: number;
  why: string;
}

let TRACE: HarakaStep[] | null = null;

const MADD_NAMES: Partial<Record<MaddKind, string>> = {
  tabee: 'مَدّ طبيعي',
  badal: 'مَدّ بدل',
  muttasil: 'مَدّ واجب متصل',
  munfasil: 'مَدّ جائز منفصل',
  lazim: 'مَدّ لازم كلمي مثقّل',
  lazimAyn: LABEL_LEEN_LAZIM,
  silaSughra: 'صلة صغرى',
  silaKubra: 'صلة كبرى',
  leen: 'مدّ لين',
  arid: 'عارض للسكون',
  iwad: 'مدّ عوض',
};


/** أثرُ عدٍّ تامّ: خطواتُه، وحصيلةُ حركاته، والأزمنةُ المبنيةُ عليها */
export interface TimingTrace {
  steps: HarakaStep[];
  harakat: number;
  expectedMs: number;
  minMs: number;
  maxMs: number;
}

/**
 * يُعيد أثر عدّ حركات كلمةٍ حرفًا حرفًا — للمتعلِّم («لماذا هذا الزمن؟»)
 * وللمعايرة والاختبار. لا أثرَ له في أداء بقية المسالك (يُملأ عند الطلب).
 */
export function timingTraceOf(
  word: string,
  nextWord = '',
  prevWord = '',
  riwayah: Riwayah = 'hafs',
  tempo: Tempo = 'tartil',
  mark?: { atEnd: boolean; atStart: boolean },
): TimingTrace {
  TRACE = [];
  try {
    const r = analyzeWord(word, nextWord, prevWord, riwayah, tempo, mark);
    return { steps: TRACE, harakat: r.harakat, expectedMs: r.expectedMs, minMs: r.minMs, maxMs: r.maxMs };
  } finally {
    TRACE = null;
  }
}

/**
 * أثرُ كلمةٍ من قائمة هدفٍ — بنفس السياق وشارات الوقف التي بُني بها زمنُها
 * المعروض في التطبيق (waqfMarksOf)، فلا يختلف الشرحُ عن الحكم المعروض.
 */
export function timingTraceAt(
  words: { word: string; ayah: number }[],
  i: number,
  riwayah: Riwayah = 'hafs',
  tempo: Tempo = 'tartil',
): TimingTrace {
  const marks = waqfMarksOf(words);
  return timingTraceOf(
    words[i].word,
    i + 1 < words.length ? words[i + 1].word : '',
    i > 0 ? words[i - 1].word : '',
    riwayah,
    tempo,
    marks[i],
  );
}

/* ------------------------------------------------------------------ */
/* الأزمنة والتصنيف                                                    */
/* ------------------------------------------------------------------ */

/** نافذة السماح: τ=0 → ±60% (مُيسَّر) · τ=1 → ±15% (صارم) */
export function tauTolerance(tau: number): number {
  return 0.6 - 0.45 * clamp(tau, 0, 1);
}

/** نافذة الأوجه الجائزة للكلمة (تُضرب بعدلة سرعة القارئ حيث تُستعمل) */
export interface TimingWindow {
  minMs: number;
  maxMs: number;
  /** مَطُّ المدّ اللازم المتسامَح فيه فوق أعلى الأوجه (انظر WordTajweed.stretchMs) */
  stretchMs?: number;
}

/** نافذة الحكم: المدى المقبول بين أدنى الأوجه الجائزة وأعلاها بعد سماح τ */
export function acceptWindow(expectedMs: number, tau: number, win?: TimingWindow | null): [number, number] {
  const tol = tauTolerance(tau);
  const lo = Math.max(60, (win?.minMs ?? expectedMs) * (1 - tol));
  const top = Math.max(win?.maxMs ?? expectedMs, win?.stretchMs ?? 0);
  const hi = Math.max(lo, top * (1 + tol));
  return [lo, hi];
}

/** نافذة الأوجه بعدلة سرعةٍ (تُضرب الحدود كلها فيها) */
export function scaledWindow(t: WordTajweed, scale: number): TimingWindow {
  return {
    minMs: Math.max(60, Math.min(t.minMs ?? t.expectedMs, t.expectedMs) * scale),
    maxMs: Math.max(60, Math.max(t.maxMs ?? t.expectedMs, t.expectedMs) * scale),
    ...(t.stretchMs ? { stretchMs: Math.max(60, t.stretchMs * scale) } : {}),
  };
}

/**
 * حكم الكلمة على زمنها المقاس.
 *
 * يُقاس إلى **نافذة** لا إلى نقطة: فلكثيرٍ من المواضع أوجهٌ جائزة (العارض
 * للسكون ٢/٤/٦، وبدلُ ورش كذلك، والمنفصل ٤/٥) فمن قرأ بوجهٍ منها لم يُخطَّأ —
 * وإنما يُخطَّأ من نقص عن أدنى الأوجه أو جاوز أعلاها. و«الإتقان» قربُ المركز.
 */
export function classifyWord(
  measuredMs: number,
  expectedMs: number,
  tau: number,
  win?: TimingWindow | null,
): WordStatus {
  if (measuredMs < 70) return 'silent';
  const [lo, hi] = acceptWindow(expectedMs, tau, win);
  if (measuredMs < lo) return 'short';
  if (measuredMs > hi) return 'long';
  const tol = tauTolerance(tau);
  const mid = Math.max(60, expectedMs);
  const excellentBand = mid * 0.35 * tol;
  const inFaces = !win || (measuredMs >= win.minMs && measuredMs <= win.maxMs);
  if (inFaces && Math.abs(measuredMs - mid) <= excellentBand) return 'excellent';
  return 'ok';
}

export function tajweedScore(
  measuredMs: number,
  expectedMs: number,
  tau: number,
  win?: TimingWindow | null,
): number {
  if (measuredMs < 70) return 0.1;
  const [lo, hi] = acceptWindow(expectedMs, tau, win);
  if (measuredMs >= lo && measuredMs <= hi) {
    // داخل النافذة: درجةٌ كاملة، ويُخصم قليلٌ جدًّا لبُعدٍ كبير عن المركز
    const mid = Math.max(60, expectedMs);
    const dev = Math.abs(measuredMs - mid) / Math.max(1, hi - lo + 1e-6);
    return clamp(1 - 0.12 * clamp(dev, 0, 1), 0, 1);
  }
  // خارج النافذة: هبوطٌ بخطٍّ ميله ميلُ الدالة القديمة (صفرٌ عند ضعف السماح)،
  // فيبقى الحكم صارمًا على من جاوز الأوجه الجائزة — وتبقى النافذة سعةً لمن
  // قرأ بوجهٍ منها.
  const dist = measuredMs < lo ? lo - measuredMs : measuredMs - hi;
  const span = Math.max(50, tauTolerance(tau) * Math.max(60, expectedMs));
  return clamp(1 - dist / span, 0, 1);
}

/**
 * حكمُ التلاوة في سطر.
 *
 * واللحنُ الجليّ يتقدّم الدرجةَ كلَّها: فقد كان العنوان يقول «مقبول» لتلاوةٍ
 * قُرئ فيها ﴿ٱلصِّرَٰطَ﴾ بالزاي، لأن الدرجةَ متوسِّطٌ وهذا تغييرُ حرف.
 */
export function verdictFor(score: number, lahnJaliy = 0): string {
  if (lahnJaliy) return lahnJaliy === 1 ? 'لحنٌ جليّ — أصلِحه وأعِد' : `${lahnJaliy} مواضعِ لحنٍ جليّ — أصلِحها وأعِد`;
  if (score >= 85) return 'مُتقَن — أداء ممتاز';
  if (score >= 70) return 'جيد — مطابقة قوية';
  if (score >= 50) return 'مقبول — يحتاج مراجعة';
  return 'يحتاج إتقانًا أكبر';
}

/* ------------------------------------------------------------------ */
/* شروح موجزة موثوقة لكل حكم (تظهر للمتعلِّم في «دليل الأحكام»)       */
/* ------------------------------------------------------------------ */

const NOTE_IQLAB =
  'إذا جاء بعد النون الساكنة أو التنوين حرفُ باء قُلبت ميمًا مخفاةً بغُنّة (مِنۢ بَعۡدِ، عَلِيمُۢ بِمَا) — ويعلِّمها المصحف بميم صغيرة ۢ.';
const NOTE_IQLAB_INNER = 'قُلبت النون الساكنة ميمًا قبل الباء داخل الكلمة وخُفيت بغُنّة (أُنۢبِئُهُمۡ)، كما علَّمه المصحف بالميم الصغيرة.';
const NOTE_IZHAAR =
  'إذا جاء بعد النون الساكنة أو التنوين أحدُ حروف الحلق الستة (ء هـ ع ح غ خ) ظُهِّرت النونُ جهرًا بلا غُنّة.';
const NOTE_IDGHAM_GHUNNA =
  'إذا جاء بعد النون الساكنة أو التنوين أحدُ حروف (ي ن م و) أُدغمت فيه بحرف واحد مشدَّد مع غُنّة بمقدار حركتين.';
const NOTE_IDGHAM_BILA =
  'إذا جاء بعد النون الساكنة أو التنوين لامٌ أو راءٌ أُدغمت فيه كاملًا بلا غُنّة؛ ويُعرف في رسم المصحف بأن تُكتب النون بلا حركة ويُشدَّد الحرفُ بعدها: «مِّن لَّدُنۡهُ».';
const NOTE_IKHFA =
  'إذا جاء بعد النون الساكنة أو التنوين أحدُ الحروف الخمسة عشر الباقية خُفيت بين الإظهار والإدغام مع غُنّة بحركتين.';
const NOTE_IKHFA_SHAFAWI =
  'الميم الساكنة إذا جاء بعدها باء خُفيت خفاءً شفويًّا مع غُنّة بحركتين — داخل الكلمة وبين كلمتين (تَرۡمِيهِم بِحِجَارَةٍ · ٱرۡكَب مَّعَنَا).';
const NOTE_IDGHAM_MITHLAYN =
  'الميم الساكنة إذا جاء بعدها ميم أُدغمت فيها إدغامَ متماثلين صغيرًا مع غُنّة (لَهُم مَّا يَشَآءُ · لَهُم مِّنۡهُ).';
const NOTE_IZHAAR_SHAFAWI =
  'الميم الساكنة تُظهر عند جميع الحروف عدا الباء والميم — داخل الكلمة وبين كلمتين (ٱلۡحَمۡدُ · أَمۡوَٰلُهُمۡ · عَلَيۡهِمۡ وَلِيࣲّ).';
const NOTE_IKHFA_INNER =
  'إذا جاء بعد النون الساكنة داخل الكلمة الواحدة حرفٌ من حروف الإخفاء الخمسة عشر (ت ث ج د ذ ز س ش ص ض ط ظ ف ق ك) خُفيت بغُنّة بحركتين، نحو: أَنتُم · مِنكُم · يُنفِقُونَ · أُنزِلَ · يَنظُرُونَ · عَنكَبُوتٍ.';
const NOTE_IKHFA_INNER_ONE =
  'في (ٱلدُّنۡیَا · بُنۡيَان · صِنۡوَان · قِنۡوَان) لا يُدغم لحفص نونٌ في الواو ولا في الياء؛ إذ لا إدغام لنونٍ ساكنة في كلمةٍ واحدة، فتُخفى النونُ بغُنّةٍ بحركتين.';
const NOTE_IZHAAR_INNER =
  'النون الساكنة داخل الكلمة تُظهر إذا جاء بعدها حرفٌ من حروف الحلق (ء هـ ع ح غ خ)، نحو: مِنۡهَا · أَنۡعَمۡتَ · تَنۡحِتُونَ · وَٱلۡمُنۡخَنِقَة · فَسَيُنۡغِضُونَ.';
const NOTE_QALQALA_KUBRA = 'إذا وقف على حرف قلقلة (قطب جدَّ) قُلقل قويةً ظاهرة؛ وتزداد ظهورًا في المشدَّد (ٱلۡفَلَقِ، جَدࣲّ).';
const NOTE_QALQALA_SUGHRA = 'حرف قلقلة ساكن سكونًا أصليًّا في وسط الكلمة؛ يُقلقل برفق أثناء الوصل (ٱجۡعَلۡ).';
const NOTE_RA_MUFAKHKHAMA = 'الراء تُفخَّم إذا كانت مفتوحة أو مضمومة، أو ساكنة مسبوقة بفتح أو ضم — ومرتبة الفتح أعلاها.';
const NOTE_RA_MURAQQA = 'الراء تُرقَّق إذا كانت مكسورة، أو ساكنة مسبوقة بكسرة أصلية لم يفصل عنها حرف استعلاء.';
const NOTE_RA_WAJHAN =
  'يجوز فيها التفخيم والترقيق وصلًا (فِرۡقٍ، خَيۡرࣱ، مِصۡرَۢ): فمَن فخَّم اعتدَّ بحرف الاستعلاء أو الياء المفتوح ما قبلها، ومَن رقَّق اعتبر الكسرة — والترقيق أولى عند حفص، ووقفًا بالسكون فَالتفخيم.';
const NOTE_LAM_ALLAH_TAFKHIM = 'لام لفظ الجلالة تُفخَّم إذا كان ما قبلها مفتوحًا أو مضمومًا (قَالُواْ ٱللَّهَ، عَبۡدُ ٱللَّهِ).';
const NOTE_LAM_ALLAH_TARQIQ = 'لام لفظ الجلالة تُرقَّق إذا كان ما قبلها مكسورًا (بِسۡمِ ٱللَّهِ) أو سبِق بياء ساكنة (خَيۡرُ ٱللَّهِ).';
const NOTE_LAM_QAMAR = 'لام التعريف قبل حرف قمري (أ ب ج ح خ ع غ ف ق ك م هـ و ي): تُقرأ ساكنة ظاهرة.';
const NOTE_LAM_SHAMS =
  'لام التعريف قبل حرف شمسي (ت ث د ذ ر ز س ش ص ض ط ظ ل ن) تُدغم فيه ويُشدَّد الحرف (ٱلشَّهۡر، ٱلنَّاس). والغُنّة بعد إدغام اللام في النون هي غُنّة النون المشدَّدة، لا إدغام نونٍ ساكنة في ما بعدها.';
const NOTE_ISTILA = 'حروف الاستعلاء (خُصَّ ضَغْطٍ قِظْ) مفخَّمة دائمًا: يُرفع بها أقصى اللسان عند النطق.';
const GHUNNA_NOTE =
  'الغُنّة صوت يخرج من الخيشوم مقداره حركتان، وهي في هذا الموضع لازمة عند جميع القرّاء بلا خلاف بين الروايات (تحفة الأطفال والمقدمة الجزرية).';
const GHUNNA_NOTES: Record<string, string> = {
  'غُنّة مَدِّية':
    'كل نون أو ميم مشدَّدة في القرآن تُغَنّ أكملَ ما تكون الغنّة بمقدار حركتين، عند جميع القرّاء بلا استثناء. قال الجمزوري في التحفة: «وغُنَّ ميمًا ثم نونًا شُدِّدا / وسمِّ كلاً حرفَ غنّةٍ بدا»، وقال ابن الجزري: «وأظهِرِ الغنّةَ من نونٍ ومن / ميمٍ إذا ما شُدِّدا». والحكم عام في نحو إِنَّ وثُمَّ والنَّاس والجَنَّة، لا يختصّ برواية ولا بكلمة. والنون هنا متحرّكة مشدَّدة وليست ساكنة، فلا إدغام لها ولا إخفاء في الحرف بعدها (والفاء حرف إخفاء للنون الساكنة لا حرف إدغام).',
};

/* ------------------------------------------------------------------ */
/* فروق رواية ورش: شروح موجزة                                          */
/* ------------------------------------------------------------------ */

const NOTE_WARSH_NAQL =
  'النَّقْل من خصائص ورش: ينقل حركة الهمزة إلى الساكن الصحيح المنفصل قبلها ثم تسقط الهمزة، نحو «مِنْ آمَنَ» تُقرأ «مِنَامَن» — ولا يُنقل إلى حرف مدٍّ أو لين.';
const NOTE_WARSH_IBDAL =
  'يُبدل ورش الهمزة الساكنة حرفَ مدٍّ من جنس حركة ما قبلها: يَأْكُلُ ← يَاكُلُ، يُؤْمِنُ ← يُومِنُ، ٱلذِّئْبُ ← ٱلذِّيبُ — وحفص يحقّق الهمزة.';
const NOTE_WARSH_HAMZATAIN =
  'الهمزتان في كلمة (ءَأَنذَرْتَهُم): يُحقّق ورش الأولى ويسهّل الثانية بين بين، أو يُبدلها حرف مدٍّ من طريق الأزرق — وحفص يحقّقهما معًا.';
const NOTE_WARSH_IMALA_YA =
  'لورش في الألف المنقلبة عن ياء — أو المرسومة بها — وجهان: الفتح والتقليل، والتقليل مقدَّم أداءً (ٱلْهُدَى، مُوسَى، تَقْوَى، ٱشْتَرَى)، ويُفتح ما كان من نحو: إِلَى، عَلَى، حَتَّى، لَدَى، ٱلرِّبَا.';
const NOTE_WARSH_IMALA_RA =
  'الألف الواقعة قبل راءٍ مكسورة يُقلّلها ورش قولًا واحدًا (ٱلنَّارِ، ٱلدَّارِ، ٱلْأَبْرَارِ، أَبْصَارِهِمْ)، وفي (ٱلْجَارِ، ٱلْجَبَّارِينَ) له الفتح والتقليل مع تغليظ اللام.';

const NOTE_IZHAR_YASIN_NUN =
  'نونُ «يسٓ» و«نٓ» إذا وُصلت بالواو بعدها (يسٓ ۝ وَٱلۡقُرۡءَانِ · نٓۚ وَٱلۡقَلَمِ): لحفصٍ الإظهارُ من طريق الشاطبية — استثناءً من إدغام النون الساكنة في الواو — فتُنطق النون ظاهرةً بلا غنّةٍ زائدة.';
const NOTE_WARSH_YASIN_NUN =
  'نونُ «يسٓ» و«نٓ» عند وصلها بالواو بعدها: يُدغمها ورشٌ بغنّة في «يسٓ ۝ وَٱلۡقُرۡءَانِ»، وله في «نٓۚ وَٱلۡقَلَمِ» الوجهان (الإدغام والإظهار) — وحفصٌ يُظهر فيهما.';

/** أحكام لا تظهر إلا في رواية ورش (تُوسَم في الواجهة «خاصة بورش») */
export const WARSH_ONLY_RULES = [
  'نَقْل حركة الهمزة',
  'إبدال الهمز الساكن',
  'الهمزتان في كلمة',
  'تقليل ذوات الياء',
  'تقليل ذوات الراء',
];

const WARSH_MADD_NOTES: Record<string, string> = {
  'مَدُّ الْبَدَل':
    'جاء حرف المد بعد همزة (ءَامَنُواْ، إِيمَٰنࣱ)؛ ولورش فيه ثلاثة أوجه: حركتان أو أربع أو ستّ، وحفص يقصره حركتين.',
  'مَدٌّ وَاجِبٌ مُتَّصِل': 'همزٌ بعد حرف المد في الكلمة نفسها (جَاۤءَ)؛ يمدّه ورش ستّ حركات مشبعةً، وحفص أربعًا أو خمسًا.',
  'مَدٌّ جَائِزٌ مُنْفَصِل': 'انتهت الكلمة بمدٍّ وجاء همزٌ في أول التي بعدها (هُوَ أَكۡرَمَ)؛ يمدّه ورش ستًّا، ولحفصٍ القصرُ حركتان أو المدُّ أربعًا أو خمسًا.',
  'مَدُّ الصِّلَة الْكُبْرَى': 'هاء ضمير جاء بعدها همز قطع (عَهۡدَهُۥۤ أَمۡ)؛ يمدّها ورش ستًّا، وحفص أربعًا أو خمسًا.',
};

/** شرح المدّ بحسب الرواية (الفروق في البدل والمتصل والمنفصل والصلة الكبرى) */
function maddNote(label: string, riwayah: Riwayah): string | undefined {
  if (riwayah === 'warsh') {
    const w = WARSH_MADD_NOTES[label];
    if (w) return w;
  }
  return MADD_NOTES[label];
}

const MADD_NOTES: Record<string, string> = {
  'مَدٌّ طَبِيعِي': 'يُمدّ بمقدار حركتين عند خلوّه من الهمز والسكون بعده (قَالَ، ٱلۡعَـٰلَمِينَ).',
  'مَدٌّ وَاجِبٌ مُتَّصِل': 'جاء بعد حرف المد همزٌ في الكلمة نفسها (جَاۤءَ، ٱلسَّمَاۤءِ)؛ يُمدّ أربع أو خمس حركات وجوبًا.',
  'مَدٌّ جَائِزٌ مُنْفَصِل': 'انتهت الكلمة بمد وجاء همز في أول التي بعدها (هُوَ أَكۡرَمَ)؛ لحفص يجوز قصره حركتين أو مده أربع أو خمس حركات.',
  'مَدُّ الْبَدَل': 'جاء حرف المد بعد همزة (ءَامَنُواْ، إِيمَٰنࣱ)؛ يُقصر عند حفص حركتين.',
  'مَدٌّ لَازِمٌ كَلِمِيٌّ مُثَقَّل': 'بعد حرف المد سكون أصلي مع شِدَّة في كلمة (ٱلضَّاۤلِّينَ، ٱلۡحَاۤقَّةُ)؛ يُمدّ ست حركات لزومًا.',
  'مَدٌّ لَازِمٌ كَلِمِيٌّ مُخَفَّف': 'بعد حرف المد سكون أصلي غير مشدَّد في كلمة (ءَالۡـَٰنَ)؛ يُمدّ ست حركات لزومًا.',
  [LABEL_LAZIM_HARFI_MUTHAQQAL]:
    'حرفٌ من فواتح السور يُهجّى باسمه، وهجاؤه ثلاثةُ أحرفٍ أوسطُها حرفُ مدّ، وأُدغم آخرُه فيما بعده (لَامْ مِيمْ ← لَامِّيمْ في الٓمٓ، وسِينْ مِيمْ في طسٓمٓ)؛ يُمدّ ستّ حركات لزومًا، ويُنطق الحرف المدغم مشدَّدًا بغنّة.',
  [LABEL_LAZIM_HARFI_MUKHAFFAF]:
    'حرفٌ من فواتح السور يُهجّى باسمه، وهجاؤه ثلاثةُ أحرفٍ أوسطُها حرفُ مدّ، ولم يُدغم آخرُه فيما بعده (مِيمْ آخرَ الٓمٓ، قٓ، نٓ، صٓ)؛ يُمدّ ستّ حركات لزومًا ثم يُسكَّن آخرُه.',
  [LABEL_LEEN_LAZIM]:
    'عينُ «كٓهيعٓصٓ» و«عٓسٓقٓ» تُهجّى «عَيْنْ»: ياءٌ لينة بعدها سكونٌ أصلي؛ فيها التوسّط (٤ حركات) والإشباع (٦) — «وعينُ ذو وجهين والطولُ أخصّ».',
  [LABEL_TABEE_HARFI]:
    'حروف «حَيٌّ طَهُرَ» في فواتح السور (حَا، يَا، طَا، هَا، رَا) هجاؤها حرفان ثانيهما حرفُ مدّ، فتُمدّ حركتين فقط — ولا يُزاد عليهما.',
  'مَدُّ الصِّلَة الصُّغْرَى': 'هاء ضمير بين متحركين لم يلها همز؛ تُمدّ حركتين وصلًا (بِهِۦ مِنَ) — وتعلِّمها المصحف بـ ۥ واوًا للضمة و ۦ ياءً للكسرة.',
  'مَدُّ الصِّلَة الْكُبْرَى': 'هاء ضمير جاء بعدها همز قطع (عَهۡدَهُۥۤ أَمۡ)؛ تُمدّ أربع أو خمس حركات.',
  'مَدُّ اللِّين (عند الوقف)': 'واو أو ياء ساكنة قبلها فتحة إذا وقف عليها (خَوۡفٍ، بَيۡتٍ)؛ يجوز قصره وتوسطه وإشباعه.',
  'مَدٌّ عَارِضٌ لِلسُّكُون (عند الوقف)':
    'وقفٌ على كلمة سُكِّن آخرها عارضًا وقبله مد أصلي (ٱلۡمُسۡتَقِيمَ، ٱلۡعَـٰلَمِينَ)؛ يجوز مدّه اثنتين أو أربعًا أو ستًّا.',
  'مَدُّ الْعِوَض (عند الوقف على التنوين)': 'إذا وقف على اسم منوَّن بالفتح عوِّض عن التنوين ألف تُمدّ حركتين (عَلِيمًا، فِرَارࣰا).',
};

/** فهرس شرح كل حكم — يُستخدم في «دليل الأحكام» بشاشة النتيجة */
export const RULE_GLOSSARY: Record<string, string> = {
  ...MADD_NOTES,
  'غُنّة مَدِّية': GHUNNA_NOTES['غُنّة مَدِّية'],
  'غُنَّة الإخفاء': GHUNNA_NOTE,
  'غُنَّة الإدغام': GHUNNA_NOTE,
  'غُنَّة الإقلاب': GHUNNA_NOTE,
  'غُنَّة الإخفاء الشفوي': GHUNNA_NOTE,
  إقلاب: NOTE_IQLAB,
  'إقلاب (داخل الكلمة)': NOTE_IQLAB_INNER,
  'إظهار حلقي': NOTE_IZHAAR,
  'إدغام بغُنّة': NOTE_IDGHAM_GHUNNA,
  'إدغام بغير غُنّة': NOTE_IDGHAM_BILA,
  إخفاء: NOTE_IKHFA,
  'إخفاء شفوي': NOTE_IKHFA_SHAFAWI,
  'إدغام متماثل صغير': NOTE_IDGHAM_MITHLAYN,
  'إظهار شفوي': NOTE_IZHAAR_SHAFAWI,
  [LABEL_IZHAR_YASIN_NUN]: NOTE_IZHAR_YASIN_NUN,
  'إظهار داخل الكلمة': NOTE_IZHAAR_INNER,
  'إخفاء داخل الكلمة': NOTE_IKHFA_INNER,
  'قَلْقَلَة كبرى (عند الوقف)': NOTE_QALQALA_KUBRA,
  'قَلْقَلَة صغرى': NOTE_QALQALA_SUGHRA,
  'راء مفخَّمة': NOTE_RA_MUFAKHKHAMA,
  'راء مرقَّقة': NOTE_RA_MURAQQA,
  'راء يجوز فيها الوجهان': NOTE_RA_WAJHAN,
  'لاَم قَمَريّة': NOTE_LAM_QAMAR,
  'لاَم شمسيّة': NOTE_LAM_SHAMS,
  'لام الجلالة مفخَّمة': NOTE_LAM_ALLAH_TAFKHIM,
  'لام الجلالة مرقَّقة': NOTE_LAM_ALLAH_TARQIQ,
  'حرف استعلاء (تفخيم)': NOTE_ISTILA,
  'نَقْل حركة الهمزة': NOTE_WARSH_NAQL,
  'إبدال الهمز الساكن': NOTE_WARSH_IBDAL,
  'الهمزتان في كلمة': NOTE_WARSH_HAMZATAIN,
  'تقليل ذوات الياء': NOTE_WARSH_IMALA_YA,
  'تقليل ذوات الراء': NOTE_WARSH_IMALA_RA,
};

/* ------------------------------------------------------------------ */
/* المصادر المعتمدة في الأحكام والمقادير                               */
/* ------------------------------------------------------------------ */

/**
 * المراجع التي بُني عليها هذا المحرّك — أحكامًا ومقاديرَ وضبطًا.
 *
 * والأمانةُ العلمية تقتضي التمييز بين ما هو **نصٌّ منقولات**:
 *   • مقاديرُ المدود بالحركات، وأقسامها، وأحكام النون والميم واللام والراء
 *     والقلقلة — منصوصةٌ في المتون وشروحها.
 *   • مواضعُ كلٍّ منها في المصحف — منضبطةٌ بالرسم العثماني وعلاماته (الشدة،
 *     الخنجرية ٰ، واو الصلة ۥ، ياء الصلة ۦ، الميم الصغيرة ۢ، علامات الوقف).
 * وبين ما هو **معايرةٌ هندسية** لا نصّ فيها:
 *   • قيمة الحركة بالملي ثانية (HARAKA_MS) — وهي تقريبٌ لقياس المرتّلِين في
 *     مرتبة الترتيل، داخلَ ما ذكره أهل الأداء من «ربع ثانية إلى ثلثها».
 *   • زمن القلقلة والفاصل الثابت بين الكلمات — من طبيعة الصوت البشري.
 * فالحكمُ الشرعيُّ منقولاتٌ لا يُتجاوَز، والزمنُ بالملي ثانية قياسٌ تقريبيّ.
 */
export const TAJWEED_SOURCES: { title: string; author: string; used: string }[] = [
  {
    title: 'تحفة الأطفال والغلمان في تجويد القرآن',
    author: 'الشيخ سليمان بن حسين الجمزوري',
    used: 'متنٌ ناظمٌ لأقسام المدود ومقاديرها بالحركات (طبيعي حركتان، متصل ومنفصل أربع أو خمس، لازم ستّ)، وأحكام النون الساكنة والتنوين الأربعة، والميم الساكنة، واللام الشمسية والقمرية — وعليه بُنيت مقادير هذا المحرّك.',
  },
  {
    title: 'المقدّمة الجزرية فيما يجب على قارئ القرآن أن يعلمه',
    author: 'الحافظ محمد بن الجزري (ت ٨٣٣هـ)',
    used: 'مخارج الحروف وصفاتها، وحروف القلقلة (قُطْبُ جَدٍّ)، والمدّ والقصر، والرعاية في الغُنّة، ومراتب الأداء — وهي عمدةُ ما يُعتمد في ضبط الأحكام.',
  },
  {
    title: 'النشر في القراءات العشر وطَيِّبة النشر',
    author: 'الحافظ ابن الجزري',
    used: 'أوجه المدّ عند حفصٍ وورش (توسطُ المنفصل وإشباعُه، وبدلُ ورش)، وتغليبُ سببِ المدّ على السكون العارض عند الوقف، فلا يُجمع مدّان على حرفٍ واحد.',
  },
  {
    title: 'نهاية القول المفيد في علم التجويد',
    author: 'محمد مكي نصر',
    used: 'تعريف الحركة والحركتين بزمن النطق (أن زمن «قا» = زمن «قَ قَ») ومراتب الوقف على العارض للسكون: القصر والتوسط والإشباع.',
  },
  {
    title: 'المصحف الشريف بالرسم العثماني وضبطه (مصحف المدينة النبوية)',
    author: 'مجمع الملك فهد لطباعة المصحف الشريف',
    used: 'المرجع في **مواضع** الأحكام لا مقاديرها: الألف الخنجرية ٰ، وعلامتا الصلة ۥ وۦ، والميم الصغيرة ۢ، والشدة، وعلامات الوقف والسكت — فالتطبيق لا يحكم بمدٍّ أو صلةٍ أو سكتٍ إلا حيث رسمه المصحف.',
  },
  {
    title: 'غيث النفع في القراءات السبع',
    author: 'الإمام الصفاقسي',
    used: 'أصول رواية ورشٍ من طريق الأزرق عن نافع: البدل وأوجهه، وتفخيم الراءات، وتقليل ذوات الياء، ونقل حركة الهمزة.',
  },
];
