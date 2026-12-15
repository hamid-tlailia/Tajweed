/**
 * الطبقة النصّية لحالة الحدّ (وقف / وصل) — المرحلة ١ من مواصفة «محرّك السياق
 * اللغوي والصوتي للوقف والوصل» (١٥ ديسمبر ٢٠٢٦، القسم ٧٫١ الطبقة ١).
 *
 * وضعُ ظلٍّ: تقرأ نصَّ المصحف وحده (public/quran.json) وقوائمَ مغلقة، ولا تقرأ
 * صوتًا ولا نتيجةَ تجويد ولا نحوًا (٧٫٤). لا يستوردها شيءٌ من المحرّك، ولا
 * تغيّر حكمًا معروضًا. تكشف ولا تحكم.
 *
 * لكلّ حدٍّ بين كلمتين (وبين آيتين، وبين سورتين) تُخرج:
 *   - شكلَ آخر الكلمة في الوصل وفي الوقف؛
 *   - صنفَ النهاية (صنفًا أوّلًا بأولويّةٍ ثابتة، ومعه كلُّ الأصناف التي تنطبق)؛
 *   - القرائنَ المتوقَّعة التي تفرّق الوصلَ من الوقف على هذا الحدّ بالذات؛
 *   - مواضعَ «ينتظر المختصّ» (Q1–Q17)، مستثناةً من الحكم، بلا وجهٍ افتراضيّ،
 *     وحقلُ «المرجع المطلوب» فيها فارغٌ للمختصّ.
 *
 * ما لا يُعرف من الرسم يُوسم «غير مصنَّف» مع سببه، ولا يُخمَّن.
 */

// ─────────────────────────── الحروف والعلامات ───────────────────────────

const FATHA = 'َ';
const DAMMA = 'ُ';
const KASRA = 'ِ';
const SHADDA = 'ّ';
const SUKUN = 'ۡ';
const SUPER_ALIF = 'ٰ';
const ALIF_WASLA = 'ٱ';
const SILENT = '۟'; // ۟ لا يُنطق في الحالين
const WAQF_ALIF = '۠'; // ۠ يُنطق وقفًا ويسقط وصلًا
const SMALL_MADDA = 'ۤ'; // ۤ
const SILA_WAW = 'ۥ'; // ۥ
const SILA_YAA = 'ۦ'; // ۦ
const IQLAB_HIGH = 'ۢ'; // ۢ
const IQLAB_LOW = 'ۭ'; // ۭ
const HAMZA_ABOVE = 'ٔ';
const HAMZA_BELOW = 'ٕ';
const TATWEEL = 'ـ';
const FATHATAN = ['ً', 'ࣰ'];
const DAMMATAN = ['ٌ', 'ࣱ'];
const KASRATAN = ['ٍ', 'ࣲ'];
const OPEN_TANWEEN = ['ࣰ', 'ࣱ', 'ࣲ'];
const TANWEEN = [...FATHATAN, ...DAMMATAN, ...KASRATAN];
const SHORT = [FATHA, DAMMA, KASRA];
/** علاماتُ الوقف وما في حكمها ممّا لا يُنطق: ۖ ۗ ۘ ۙ ۚ ۛ ۜ، ۞، ۩ */
const STOP_MARKS = /[ۖ-ۜ۞۩]/g;
/** العلامة ۜ ذاتُ معنيين في المصدر (سكتٌ وقراءةُ الصاد سينًا): لا يُستنبط منها شيء */
const SAKT_SIGN = 'ۜ';

const YAA = 'ی'; // ی (ياء المصدر)
const ALIF_MAQSURA = 'ى'; // ى
const HAMZA_LETTERS = new Set(['ء', 'أ', 'ؤ', 'إ', 'ئ']);
const QALQALA = new Set(['ق', 'ط', 'ب', 'ج', 'د']);
const THROAT = new Set(['ء', 'أ', 'إ', 'ؤ', 'ئ', 'ه', 'ع', 'ح', 'غ', 'خ']);
const YANMU = new Set([YAA, 'ن', 'م', 'و']);
/** الشديدةُ المهموسة (٧٫٥، القرينة ١): الإطباقُ فيها صمتٌ لا يتميّز من الوقف */
const VOICELESS_STOPS = new Set(['ك', 'ت']);

function isBase(ch: string): boolean {
  const c = ch.codePointAt(0)!;
  return (c >= 0x0621 && c <= 0x064a) || ch === ALIF_WASLA || ch === YAA || ch === TATWEEL;
}

export interface Cluster {
  base: string;
  marks: string;
}

/** تقطيعُ الكلمة إلى حروفٍ بعلاماتها (علاماتُ الوقف محذوفة) */
export function clustersOf(word: string): Cluster[] {
  const out: Cluster[] = [];
  for (const ch of word.replace(STOP_MARKS, '')) {
    if (isBase(ch)) out.push({ base: ch, marks: '' });
    else if (out.length) out[out.length - 1].marks += ch;
  }
  return out;
}

const has = (c: Cluster | undefined, ...m: string[]) => !!c && m.some((x) => c.marks.includes(x));
const vowelOf = (c: Cluster | undefined) => (c ? SHORT.find((v) => c.marks.includes(v)) ?? null : null);
/**
 * التنوين: بعلامته، أو حركةٌ قصيرةٌ معها ميمُ الإقلاب الصغيرة (ۢ ۭ) على غير
 * النون — كذا يرسم المصدرُ تنوينَ الإقلاب (عَلِیمُۢ، خَوۡفِۭ، سَمِیعَۢا).
 */
const tanweenOf = (c: Cluster | undefined): 'fath' | 'damm' | 'kasr' | null => {
  if (!c) return null;
  if (has(c, ...FATHATAN)) return 'fath';
  if (has(c, ...DAMMATAN)) return 'damm';
  if (has(c, ...KASRATAN)) return 'kasr';
  if (c.base !== 'ن' && has(c, IQLAB_HIGH, IQLAB_LOW)) return c.marks.includes(FATHA) ? 'fath' : c.marks.includes(DAMMA) ? 'damm' : c.marks.includes(KASRA) ? 'kasr' : null;
  return null;
};
const isHamza = (c: Cluster) =>
  HAMZA_LETTERS.has(c.base) || ((c.base === ALIF_MAQSURA || c.base === YAA || c.base === 'و' || c.base === 'ا') && has(c, HAMZA_ABOVE, HAMZA_BELOW));
/** هيكلُ الكلمة: حروفُها وحدها، لمقارنة الصيغ في المصحف */
export function skeleton(word: string): string {
  return [...word.replace(STOP_MARKS, '')].filter((ch) => isBase(ch) && ch !== TATWEEL).join('');
}

// ─────────────────────────── الأصناف ───────────────────────────

export type EndingClass =
  | 'irab' // حركة إعراب أو بناء
  | 'transient' // حركة عارضة لالتقاء الساكنين
  | 'tanweenFath'
  | 'tanweenDammKasr'
  | 'taaMarbuta'
  | 'taaMaftuha'
  | 'madd'
  | 'alifMaqsura'
  | 'kinaya'
  | 'silent' // ۟
  | 'waqfAlif' // ۠
  | 'qalqala'
  | 'mushaddad'
  | 'hamzFinal'
  | 'sakin'
  | 'unclassified';

/** الأولويّة التي يُختار بها الصنفُ الأوّل حين تنطبق أصنافٌ عدّة (مكتوبةٌ في التقرير) */
export const CLASS_PRECEDENCE: EndingClass[] = [
  'unclassified',
  'silent',
  'waqfAlif',
  'kinaya',
  'taaMarbuta',
  'tanweenFath',
  'tanweenDammKasr',
  'taaMaftuha',
  'alifMaqsura',
  'madd',
  'hamzFinal',
  'mushaddad',
  'qalqala',
  'transient',
  'irab',
  'sakin',
];

export const CLASS_LABEL: Record<EndingClass, string> = {
  irab: 'حركة إعراب أو بناء',
  transient: 'حركة عارضة لالتقاء الساكنين',
  tanweenFath: 'تنوين فتح',
  tanweenDammKasr: 'تنوين ضمّ أو كسر',
  taaMarbuta: 'تاء مربوطة',
  taaMaftuha: 'تاء مفتوحة (مرشّحة بالرسم، ينتظر المختصّ)',
  madd: 'حرف مدّ',
  alifMaqsura: 'ألف مقصورة',
  kinaya: 'هاء كناية',
  silent: 'حرف مرسوم لا يُنطق (۟)',
  waqfAlif: 'ألف تُنطق وقفًا فقط (۠)',
  qalqala: 'حرف قلقلة',
  mushaddad: 'مشدّد',
  hamzFinal: 'همز متطرّف',
  sakin: 'ساكن في الحالين',
  unclassified: 'غير مصنَّف',
};

// ─────────────────────────── القوائم المغلقة ───────────────────────────

/**
 * مواضعُ السكت: قائمةٌ مغلقة بالموضع، لا تُستنبط من ۜ (٢ من ٧ في المصدر ليست
 * سكتًا). مسألة Q3 عند المختصّ؛ الموضعُ يُوسم ولا يُحكم عليه.
 */
export const SAKT_SITES: { surah: number; ayah: number; word: string }[] = [
  { surah: 18, ayah: 1, word: 'عِوَجَاۜ' },
  { surah: 36, ayah: 52, word: 'مَّرۡقَدِنَاۜۗ' },
  { surah: 69, ayah: 28, word: 'مَالِیَهۡۜ' },
  { surah: 75, ayah: 27, word: 'مَنۡۜ' },
  { surah: 83, ayah: 14, word: 'بَلۡۜ' },
];
/** موضعا ۜ اللذان ليسا سكتًا (الصاد تُقرأ سينًا) — يُعدّان في التقرير ولا يُستعملان */
export const SEEN_SAAD_SITES: { surah: number; ayah: number; word: string }[] = [
  { surah: 2, ayah: 245, word: 'وَیَبۡصُۜطُ' },
  { surah: 7, ayah: 69, word: 'بَصۜۡطَةࣰۖ' },
];

/**
 * هاءٌ في آخر الكلمة من أصلها لا ضمير (لفظُ الجلالة، إلـه، وجه، ...).
 * القائمة مستخرجةٌ من المصدر نفسه: كلُّ كلمةٍ تنتهي بهاءٍ مضمومةٍ أو مكسورةٍ بلا
 * صلة فُحصت، وهذه وحدها هاؤها أصلية. لفظُ الجلالة بكلّ سوابقه يُعرف بآخره «لله».
 */
const ROOT_HAA_SKELETONS = new Set(['هـذه', 'وهـذه', 'وجه', 'إلـه', 'وإلـه', 'تنته', 'ینته', 'فوكه', 'نفقه', 'وجوه', 'ٱلوجوه', 'تكره']);
const isRootHaa = (sk: string) => sk.endsWith('لله') || ROOT_HAA_SKELETONS.has(sk);
/** هاءُ كنايةٍ مرسومةٌ ساكنة (أرجهْ، فألقهْ) — من Q1 */
const KINAYA_SAKIN_SKELETONS = new Set(['أرجه', 'فألقه']);

/**
 * مواضعُ Q1 كما في مستند المختصّ (١٥ ديسمبر)، منسوخةً من المصدر. وتُضاف إليها
 * آليًّا كلُّ هاء كنايةٍ يخالف رسمُ صلتها القاعدةَ العامّة (٤ W5).
 */
export const Q1_LISTED: { surah: number; ayah: number; word: string }[] = [
  { surah: 25, ayah: 69, word: 'فِیهِۦ' },
  { surah: 39, ayah: 7, word: 'یَرۡضَهُ' },
  { surah: 7, ayah: 111, word: 'أَرۡجِهۡ' },
  { surah: 26, ayah: 36, word: 'أَرۡجِهۡ' },
  { surah: 27, ayah: 28, word: 'فَأَلۡقِهۡ' },
  { surah: 24, ayah: 52, word: 'وَیَتَّقۡهِ' },
  { surah: 20, ayah: 75, word: 'یَأۡتِهِۦ' },
  { surah: 48, ayah: 10, word: 'عَلَیۡهُ' },
  { surah: 18, ayah: 63, word: 'أَنسَىٰنِیهُ' },
];

/** مواضعُ Q2 خارج ۠: الألفان المرسومتان بـ ۟ اللتان سأل عنهما المستند */
export const Q2_EXTRA: { surah: number; ayah: number; word: string }[] = [
  { surah: 76, ayah: 4, word: 'سَلَـٰسِلَا۟' },
  { surah: 76, ayah: 16, word: 'قَوَارِیرَا۟' },
];

/** الراء ذاتُ الوجهين (Q11): الكلماتُ التي سمّاها صاحبُ التطبيق (المرحلة المستقبلية) بهيكلها */
const Q11_SKELETONS = ['فرق', 'مصر', 'ٱلقطر', 'یسر', 'نذر', 'فأسر'];

export type SpecialistId =
  | 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'Q5' | 'Q6' | 'Q7' | 'Q8' | 'Q9'
  | 'Q10' | 'Q11' | 'Q12' | 'Q13' | 'Q14' | 'Q15' | 'Q16' | 'Q17';

/** سجلُّ المسائل (٨٫٢). لا وجهَ افتراضيّ لأيّ منها، والمرجعُ فارغٌ للمختصّ. */
export const SPECIALIST: Record<SpecialistId, { title: string; excluded: string; stage1Blocker: boolean }> = {
  Q1: { title: 'هاء الكناية لحفص: المواضع الخاصّة', excluded: 'الحكم على الصلة في الموضع', stage1Blocker: true },
  Q2: { title: 'ألفات W7 وسَلَـٰسِلَا۟ وقَوَارِیرَا۟', excluded: 'الحكم على الألف وما يتبعها من مدّ', stage1Blocker: true },
  Q3: { title: 'السكت ومَالِیَهۡۜ', excluded: 'حال الحدّ نفسه', stage1Blocker: true },
  Q4: { title: 'المدّ عند الوقف على الهمز المتطرّف', excluded: 'طول المدّ وقفًا', stage1Blocker: false },
  Q5: { title: 'أوجه العارض للسكون وتسويتها', excluded: 'التسوية بين المواضع', stage1Blocker: false },
  Q6: { title: 'الروم والإشمام', excluded: 'حركة الآخر الخافتة وقفًا', stage1Blocker: false },
  Q7: { title: 'مقدار الروم المسموع', excluded: 'حركة الآخر الخافتة وقفًا', stage1Blocker: false },
  Q8: { title: 'الوقف بالحركة الكاملة', excluded: 'إتمام الحركة وقفًا', stage1Blocker: false },
  Q9: { title: 'نطق همزة الوصل في الدرج', excluded: 'همزة الوصل وصلًا', stage1Blocker: false },
  Q10: { title: 'حركة البدء بهمزة الوصل في غير «ال»', excluded: 'حركة الابتداء', stage1Blocker: false },
  Q11: { title: 'الراء ذات الوجهين', excluded: 'تفخيم الراء وترقيقها وقفًا', stage1Blocker: false },
  Q12: { title: 'الوصل بين السورتين، والأنفال والتوبة', excluded: 'حال الحدّ نفسه', stage1Blocker: false },
  Q13: { title: 'علامات الوقف في المصدر ومعنى ۜ', excluded: 'لا شيء: العلامات خارج القرار أصلًا', stage1Blocker: false },
  Q14: { title: 'التاء المفتوحة: قائمة الكلمات', excluded: 'شكل التاء وقفًا', stage1Blocker: false },
  Q15: { title: 'المنفصل بطرقه', excluded: 'طول المنفصل', stage1Blocker: false },
  Q16: { title: 'المشدّد عند الوقف', excluded: 'التشديد وقفًا', stage1Blocker: false },
  Q17: { title: 'الوقف والابتداء القبيحان', excluded: 'لا يُستخرج من الرسم؛ لا موضع', stage1Blocker: false },
};

export interface SpecialistTag {
  q: SpecialistId;
  status: 'ينتظر المختصّ';
  /** «المرجع المطلوب»: يُترك فارغًا للمختصّ */
  reference: '';
  /** ما الذي يُستثنى من الحكم في هذا الموضع */
  excluded: string;
  note: string;
}

const tag = (q: SpecialistId, note: string): SpecialistTag => ({ q, status: 'ينتظر المختصّ', reference: '', excluded: SPECIALIST[q].excluded, note });

// ─────────────────────────── المعجم (من المصدر نفسه) ───────────────────────────

export interface Lexicon {
  /** هياكلُ الكلمات التي وردت في المصحف ساكنةَ الآخر */
  sakinForms: Set<string>;
  /** هياكلُ الكلمات المنتهية بتاء مربوطة */
  marbutaForms: Set<string>;
}

export interface QuranSource {
  surahs: { id: number; ayahs: { n: number; text: string }[] }[];
}

/** كلماتُ الآية كما يقطّعها التطبيق (`buildTarget` في quran.ts) */
export function ayahWords(text: string): string[] {
  const clean = text.replace(/[ ⁠‌﻿]/g, '');
  return clean.split(/\s+/).filter((w) => /[ء-ي]/.test(w));
}

const BASMALA_SKELETON = ['بسم', 'ٱلله', 'ٱلرحمن', 'ٱلرحیم'];
/** هل أُدرجت البسملة في أوّل الآية الأولى (كلُّ سورةٍ إلا الفاتحة والتوبة)؟ */
export function insertedBasmala(surah: number, ayah: number, words: string[]): boolean {
  if (surah === 1 || surah === 9 || ayah !== 1 || words.length < 4) return false;
  return words.slice(0, 4).every((w, i) => skeleton(w) === BASMALA_SKELETON[i]);
}

export function buildLexicon(q: QuranSource): Lexicon {
  const sakinForms = new Set<string>();
  const marbutaForms = new Set<string>();
  for (const s of q.surahs)
    for (const a of s.ayahs)
      for (const w of ayahWords(a.text)) {
        const cs = clustersOf(w);
        const last = cs[cs.length - 1];
        if (!last) continue;
        if (has(last, SUKUN)) sakinForms.add(skeleton(w));
        if (last.base === 'ة') marbutaForms.add(skeleton(w));
      }
  return { sakinForms, marbutaForms };
}

// ─────────────────────────── بداية الكلمة التالية ───────────────────────────

export interface Onset {
  /** تبدأ بهمزة وصل (ٱ) */
  wasla: boolean;
  /** «ٱل» قبل حرفٍ شمسيّ (اللام مدغمة في الحالين) */
  sunLam: boolean;
  /** لفظ الجلالة بلا سابقة: ٱللَّه، ٱللَّهُمَّ */
  jalala: boolean;
  /** همزة قطع في أوّلها */
  hamzaQat: boolean;
  /** أوّلُ حرفٍ يُنطق في الوصل، وهل عليه شدّة */
  first: string;
  firstShadda: boolean;
}

export function onsetOf(word: string): Onset {
  const cs = clustersOf(word);
  const wasla = cs[0]?.base === ALIF_WASLA;
  let i = wasla ? 1 : 0;
  // «ٱل» + حرف مشدّد: اللامُ شمسيّة لا تُنطق
  const sunLam = wasla && cs[1]?.base === 'ل' && !cs[1].marks && !!cs[2] && has(cs[2], SHADDA);
  if (sunLam) i = 2;
  const jalala = wasla && skeleton(word).startsWith('ٱلله');
  const c = cs[i];
  return {
    wasla,
    sunLam,
    jalala,
    hamzaQat: !wasla && !!cs[0] && isHamza(cs[0]),
    first: c?.base ?? '',
    firstShadda: has(c, SHADDA),
  };
}

// ─────────────────────────── آخر الكلمة ───────────────────────────

export interface WordEnding {
  cls: EndingClass;
  /** كلُّ الأصناف التي تنطبق، بترتيب الأولويّة */
  classes: EndingClass[];
  traits: string[];
  /** سببُ «غير مصنَّف» صراحةً */
  unresolved?: string;
  /** الحرفُ الأخير المنطوق ومعه حركته */
  last: Cluster | null;
  prev: Cluster | null;
  /** حركةُ الآخر في الرسم (أو null) */
  vowel: string | null;
  tanween: 'fath' | 'damm' | 'kasr' | null;
  /** نوعُ النون/الميم الساكنة أو التنوين في الوصل بحسب ما بعدها */
  nasal?: 'izhar' | 'idghamGhunna' | 'idghamNoGhunna' | 'iqlab' | 'ikhfa' | 'ikhfaShafawi' | 'idghamShafawi' | 'izharShafawi' | 'kasrBeforeWasla';
  /** إدغامُ حرفٍ ساكنٍ في مثله أو مجانسه أوّلَ الكلمة التالية */
  assimilates?: boolean;
  /** حرفُ مدٍّ آخرَ الكلمة يسقط لفظًا في الوصل قبل ساكن (W4) */
  maddDrops?: boolean;
  /** مدّ قبل الحرف الأخير (العارض للسكون أو اللين وقفًا) */
  aridBefore?: 'madd' | 'leen' | null;
  /** صلةُ هاء الكناية في الرسم: صغرى أو كبرى أو لا صلة */
  sila?: 'sughra' | 'kubra' | 'none';
  /** تنتهي الكلمة براء */
  raaFinal?: boolean;
  /** آخرُها في الحالين حرف مدّ قبل همزة الكلمة التالية (المنفصل) */
  munfasil?: boolean;
}

function lastPronounced(cs: Cluster[]): { idx: number; silentTail: boolean; waqfAlif: number } {
  let i = cs.length - 1;
  let silentTail = false;
  let waqfAlif = -1;
  while (i >= 0) {
    const c = cs[i];
    if (has(c, SILENT)) {
      silentTail = true;
      i--;
      continue;
    }
    if (c.base === TATWEEL && !has(c, SUPER_ALIF)) {
      i--;
      continue;
    }
    if (has(c, WAQF_ALIF)) {
      waqfAlif = i;
      i--;
      continue;
    }
    break;
  }
  return { idx: i, silentTail, waqfAlif };
}

const isMaddCluster = (c: Cluster, prev: Cluster | undefined) => {
  if (has(c, SUKUN, SHADDA, ...SHORT, ...TANWEEN)) return false;
  if (c.base === TATWEEL && has(c, SUPER_ALIF)) return true;
  if (c.base === 'ا') return true;
  if (c.base === 'و') return vowelOf(prev) === DAMMA;
  if (c.base === YAA) return vowelOf(prev) === KASRA;
  return false;
};

/**
 * صنفُ آخر الكلمة. `next` الكلمةُ التالية في المصحف (أو null في آخره)، و`lex`
 * معجمُ المصدر. لا يُستعمل شيءٌ آخر.
 */
export function wordEnding(word: string, next: string | null, lex: Lexicon, surahEnd = false): WordEnding {
  const cs = clustersOf(word);
  const sk = skeleton(word);
  const traits: string[] = [];
  const classes = new Set<EndingClass>();
  const on = next ? onsetOf(next) : null;
  const base: WordEnding = { cls: 'unclassified', classes: [], traits, last: null, prev: null, vowel: null, tanween: null };

  const marksAll = cs.map((c) => c.marks).join('');
  if (!/[ً-ࣰّۡ-ࣲ]/.test(marksAll)) {
    base.unresolved = 'حروف مقطّعة: تُقرأ بأسمائها، ولا يُعرف شكلُ آخرها وصلًا من الرسم';
    base.classes = ['unclassified'];
    traits.push('muqattaat');
    return base;
  }

  const { idx, silentTail, waqfAlif } = lastPronounced(cs);
  if (idx < 0) {
    base.unresolved = 'لا حرفَ منطوقًا في آخر الكلمة';
    base.classes = ['unclassified'];
    return base;
  }
  let last = cs[idx];
  // الحرفُ المنطوق قبل الأخير (يُتخطّى المرسومُ بـ ۟، كما في وَمَلَإِی۟هِۦ)
  let pi = idx - 1;
  while (pi >= 0 && has(cs[pi], SILENT)) pi--;
  let prev = cs[pi];
  if (silentTail) classes.add('silent');
  if (waqfAlif >= 0) classes.add('waqfAlif');

  // ألفُ تنوين الفتح أو ألفٌ مقصورةٌ بعد فتحتين: التنوين على ما قبلها
  let alifAfterTanween = false;
  if ((last.base === 'ا' || last.base === ALIF_MAQSURA) && !last.marks && prev && tanweenOf(prev) === 'fath') {
    alifAfterTanween = true;
    traits.push(last.base === 'ا' ? 'alifAfterTanween' : 'maqsuraAfterTanween');
    last = prev;
    prev = cs[pi - 1];
  }
  base.last = last;
  base.prev = prev ?? null;
  const tw = tanweenOf(last);
  const v = tw ? null : vowelOf(last);
  base.vowel = v;
  base.tanween = tw;

  // رسمٌ ناقص في المصدر: حرفٌ أخيرٌ بلا علامةٍ وليس ممّا يُدغم أو يُخفى
  const bare = !last.marks;

  // ── الصنف بحسب الحرف الأخير
  if (tw === 'fath') classes.add(last.base === 'ة' ? 'taaMarbuta' : 'tanweenFath');
  if (tw === 'damm' || tw === 'kasr') classes.add(last.base === 'ة' ? 'taaMarbuta' : 'tanweenDammKasr');
  if (last.base === 'ة') classes.add('taaMarbuta');
  if (tw && has(last, IQLAB_HIGH, IQLAB_LOW)) traits.push('iqlabMark');
  if (tw && has(last, ...OPEN_TANWEEN)) traits.push('openTanween');

  // هاء الكناية
  const silaMark = has(last, SILA_WAW, SILA_YAA);
  if (last.base === 'ه' && !tw) {
    const kinayaVowel = (v === DAMMA || v === KASRA || silaMark) && !isRootHaa(sk);
    const kinayaSakin = has(last, SUKUN) && KINAYA_SAKIN_SKELETONS.has(sk);
    if (kinayaVowel || kinayaSakin) {
      classes.add('kinaya');
      base.sila = silaMark ? (has(last, SMALL_MADDA) ? 'kubra' : 'sughra') : 'none';
      traits.push('sila:' + base.sila);
      if (kinayaSakin) traits.push('kinayaSakin');
    } else if (has(last, SUKUN) && !isRootHaa(sk)) traits.push('haaSakt');
    else if (isRootHaa(sk)) traits.push('rootHaa');
  }

  // التاء المفتوحة: تاءٌ متحرّكة آخرَ كلمةٍ وردت في المصحف بالتاء المربوطة
  const afterAlif = !!prev && (prev.base === 'ا' || has(prev, SUPER_ALIF));
  // هيكلُ الكلمة حتّى الحرف الأخير المنطوق (بلا ألف التنوين ولا المرسوم بعده)
  const skLast = [...cs.slice(0, cs.indexOf(last) + 1)].map((c) => c.base).filter((b) => b !== TATWEEL).join('');
  const marbutaTwin = lex.marbutaForms.has(skLast.slice(0, -1) + 'ة');
  if (last.base === 'ت' && (v || tw) && afterAlif && marbutaTwin) traits.push('taaAfterAlif');
  if (last.base === 'ت' && (v || tw) && !afterAlif && marbutaTwin) {
    classes.add('taaMaftuha');
    traits.push('taaMaftuhaByLexicon');
  }

  // حرف مدّ أو ألف مقصورة
  if (!tw && !alifAfterTanween) {
    if (last.base === ALIF_MAQSURA && !has(last, HAMZA_ABOVE, HAMZA_BELOW, SHADDA, SUKUN, ...SHORT)) {
      classes.add('alifMaqsura');
    } else if (isMaddCluster(last, prev)) {
      classes.add('madd');
      if (has(last, SMALL_MADDA)) traits.push('smallMadda');
    } else if (has(last, SUPER_ALIF) && !has(last, SUKUN, SHADDA, ...SHORT)) {
      classes.add('madd');
    }
  }
  const endsMadd = classes.has('madd') || classes.has('alifMaqsura') || (classes.has('kinaya') && base.sila !== 'none' && !!base.sila);

  if (isHamza(last) && !endsMadd) classes.add('hamzFinal');
  if (has(last, SHADDA)) classes.add('mushaddad');
  if (QALQALA.has(last.base) && !endsMadd) classes.add('qalqala');
  if (last.base === 'ر') {
    base.raaFinal = true;
    traits.push('raaFinal');
  }

  // حركة الآخر: عارضةٌ أم إعراب/بناء
  if (v && !tw && !classes.has('kinaya') && !endsMadd && waqfAlif < 0) {
    let transient = false;
    if (on?.wasla) {
      const meemJam =
        last.base === 'م' && v === DAMMA && !!prev && ((prev.base === 'ه' && (vowelOf(prev) === DAMMA || vowelOf(prev) === KASRA)) || ((prev.base === 'ك' || prev.base === 'ت') && vowelOf(prev) === DAMMA));
      if (meemJam) {
        transient = true;
        traits.push('meemJam');
      } else if (sk === 'من' && v === FATHA) {
        transient = true;
        traits.push('minFatha');
      } else if (v === KASRA && lex.sakinForms.has(sk)) {
        transient = true;
        traits.push('transientByLexicon');
      } else {
        traits.push('vowelBeforeWasla');
      }
    }
    classes.add(transient ? 'transient' : 'irab');
  }

  // الساكن في الحالين (ومنه الساكنُ المدغم أو المخفى في الرسم بلا علامة)
  if (!v && !tw && !endsMadd && !classes.has('kinaya')) {
    if (has(last, SUKUN)) classes.add('sakin');
    else if (last.base === 'ن' && has(last, IQLAB_HIGH, IQLAB_LOW)) {
      classes.add('sakin');
      traits.push('iqlabMark');
    } else if (bare && (last.base === 'ن' || last.base === 'م' || (on && on.firstShadda))) {
      classes.add('sakin');
      traits.push('unmarkedAssimilated');
    } else if (has(last, SHADDA) && !v) classes.add('sakin');
    else if (bare && surahEnd) {
      // T8: آخرُ سورةٍ بلا علامة، لأنّ المصدر يرسمه موصولًا بالبسملة المدرجة بعده (فَٱرۡغَب بِسۡمِ)
      classes.add('sakin');
      traits.push('bareBeforeBasmalaT8');
    }
  }
  if (classes.has('sakin')) {
    // اللين: واوٌ أو ياءٌ ساكنة بعد فتح
    if ((last.base === 'و' || last.base === YAA) && vowelOf(prev) === FATHA) traits.push('leenFinal');
  }

  // ── الوصل مع ما بعده
  if (on) {
    const firstLetter = on.wasla ? null : on.first;
    const noonLike = (last.base === 'ن' && !v && !has(last, SHADDA)) || (!!tw && !classes.has('taaMaftuha')) || (tw && last.base === 'ة');
    if ((tw || (last.base === 'ن' && !v && !has(last, SHADDA))) && on.wasla) base.nasal = 'kasrBeforeWasla';
    else if (noonLike && firstLetter) {
      base.nasal = THROAT.has(firstLetter)
        ? 'izhar'
        : firstLetter === 'ل' || firstLetter === 'ر'
          ? 'idghamNoGhunna'
          : YANMU.has(firstLetter)
            ? 'idghamGhunna'
            : firstLetter === 'ب'
              ? 'iqlab'
              : 'ikhfa';
    } else if (last.base === 'م' && !v && !tw && !has(last, SHADDA) && firstLetter) {
      base.nasal = firstLetter === 'ب' ? 'ikhfaShafawi' : firstLetter === 'م' ? 'idghamShafawi' : 'izharShafawi';
    }
    if (bare && !base.nasal && on.firstShadda && !on.wasla && last.base !== 'ن' && last.base !== 'م') base.assimilates = true;
    if (endsMadd && on.wasla) base.maddDrops = true;
    if (endsMadd && on.hamzaQat && waqfAlif < 0) base.munfasil = true;
  }
  if (base.nasal) traits.push('nasal:' + base.nasal);
  if (base.assimilates) traits.push('assimilates');
  if (base.maddDrops) traits.push('maddDropsInWasl');
  if (base.munfasil) traits.push('munfasil');

  // المدّ قبل الحرف الأخير (عارضٌ أو لينٌ عند الوقف)
  if (!endsMadd && prev && !has(last, SHADDA) && tw !== 'fath') {
    if (isMaddCluster(prev, cs[cs.indexOf(prev) - 1])) base.aridBefore = 'madd';
    else if ((prev.base === 'و' || prev.base === YAA) && has(prev, SUKUN) && vowelOf(cs[cs.indexOf(prev) - 1]) === FATHA) base.aridBefore = 'leen';
  }
  if (base.aridBefore === 'madd' && classes.has('hamzFinal')) {
    // همزٌ متطرّف بعد مدّ: متّصلٌ في الحالين، لا عارض (المسألة Q4)
    traits.push('muttasilFinal');
    base.aridBefore = null;
  }
  if (base.aridBefore) traits.push('aridBefore:' + base.aridBefore);

  // رسمٌ ناقص: حرفٌ بلا علامةٍ ولا سببٍ لذلك
  if (!classes.size || (bare && !classes.has('sakin') && !classes.has('madd') && !classes.has('alifMaqsura'))) {
    base.unresolved = bare ? 'الحرف الأخير بلا حركة ولا سكون في المصدر، ولا إدغامَ يفسّر ذلك' : 'لا ينطبق صنفٌ معروف';
    classes.add('unclassified');
  }

  base.classes = CLASS_PRECEDENCE.filter((c) => classes.has(c));
  base.cls = base.classes[0];
  return base;
}

// ─────────────────────────── شكلا الآخر ───────────────────────────

function render(cs: Cluster[]): string {
  return cs.map((c) => c.base + c.marks).join('');
}

/** شكلُ الكلمة في الوقف (W1–W7، W11) — نصٌّ مكتوب، لا نطقٌ صوتيّ */
export function waqfFormOf(word: string, e: WordEnding): { form: string; note: string } {
  const cs = clustersOf(word).map((c) => ({ ...c }));
  if (e.cls === 'unclassified') return { form: render(cs), note: e.unresolved ?? 'غير مصنَّف' };
  const notes: string[] = [];
  const { idx, waqfAlif } = lastPronounced(cs);
  if (waqfAlif >= 0) {
    cs[waqfAlif].marks = cs[waqfAlif].marks.replace(WAQF_ALIF, '');
    notes.push('الألف تُنطق وقفًا');
    return { form: render(cs), note: notes.join('؛ ') };
  }
  let li = idx;
  if (e.traits.includes('alifAfterTanween') || e.traits.includes('maqsuraAfterTanween')) li = idx - 1;
  const L = cs[li];
  const strip = (m: string, ...xs: string[]) => xs.reduce((s, x) => s.split(x).join(''), m);
  if (e.cls === 'taaMarbuta') {
    L.base = 'ه';
    L.marks = strip(L.marks, ...SHORT, ...TANWEEN) + SUKUN;
    notes.push('التاء المربوطة هاءٌ ساكنة');
  } else if (e.tanween === 'fath') {
    L.marks = strip(L.marks, ...FATHATAN, ...SHORT, IQLAB_HIGH, IQLAB_LOW) + FATHA;
    if (!(e.traits.includes('alifAfterTanween') || e.traits.includes('maqsuraAfterTanween'))) cs.splice(li + 1, 0, { base: 'ا', marks: '' });
    notes.push('تنوين الفتح ألفٌ بقدر حركتين');
  } else if (e.tanween) {
    L.marks = strip(L.marks, ...TANWEEN, ...SHORT, IQLAB_HIGH, IQLAB_LOW) + SUKUN;
    notes.push('يُحذف التنوين ويُسكَّن الآخر');
  } else if (e.cls === 'kinaya') {
    L.marks = strip(L.marks, SILA_WAW, SILA_YAA, SMALL_MADDA, ...SHORT);
    if (!L.marks.includes(SUKUN)) L.marks += SUKUN;
    notes.push(e.sila && e.sila !== 'none' ? 'تسقط الصلة وتُسكَّن الهاء' : 'تُسكَّن الهاء');
  } else if (e.vowel) {
    L.marks = strip(L.marks, ...SHORT) + SUKUN;
    notes.push('يُسكَّن الآخر');
  } else if (e.cls === 'madd' || e.cls === 'alifMaqsura' || e.classes.includes('madd') || e.classes.includes('alifMaqsura')) {
    notes.push('حرف المدّ يُمدّ مدًّا طبيعيًّا');
  } else notes.push('لا تغيّر في الآخر');
  if (e.classes.includes('qalqala')) notes.push('قلقلة كبرى');
  if (e.aridBefore === 'madd') notes.push('مدٌّ عارضٌ للسكون');
  if (e.aridBefore === 'leen') notes.push('مدُّ لين');
  if (e.traits.includes('muttasilFinal')) notes.push('مدٌّ متّصل (طوله وقفًا من Q4)');
  if (e.classes.includes('mushaddad')) notes.push('يُحبس الحرف مشدّدًا ساكنًا');
  if (e.classes.includes('silent')) notes.push('المرسوم بـ ۟ لا يُنطق');
  return { form: render(cs.filter((c) => !has(c, SILENT))), note: notes.join('؛ ') };
}

/** شكلُ الكلمة في الوصل بما بعدها */
export function waslFormOf(word: string, e: WordEnding, next: string | null): { form: string; note: string } {
  const cs = clustersOf(word).map((c) => ({ ...c }));
  if (!next) return { form: render(cs), note: 'لا وصل: لا كلمة بعدها' };
  if (e.cls === 'unclassified') return { form: render(cs), note: e.unresolved ?? 'غير مصنَّف' };
  const notes: string[] = [];
  const { idx, waqfAlif } = lastPronounced(cs);
  if (waqfAlif >= 0) {
    cs.splice(waqfAlif, 1);
    notes.push('الألف تسقط وصلًا (فتحةٌ قصيرة)');
  }
  // حروفٌ لا تُنطق في الحالين
  const kept = cs.filter((c) => !has(c, SILENT));
  if (e.maddDrops) {
    const k = kept.indexOf(cs[idx]);
    if (k >= 0) kept.splice(k, 1);
    notes.push('حرف المدّ يسقط لفظًا قبل الساكن');
  }
  if (e.nasal) {
    const n: Record<string, string> = {
      izhar: 'نونٌ مُظهَرة',
      idghamGhunna: 'إدغامٌ بغنّة في الكلمة التالية',
      idghamNoGhunna: 'إدغامٌ بلا غنّة (يُضعَّف الحرف التالي)',
      iqlab: 'إقلابٌ ميمًا مُخفاة بغنّة',
      ikhfa: 'إخفاءٌ بغنّة',
      ikhfaShafawi: 'إخفاءٌ شفويّ بغنّة',
      idghamShafawi: 'إدغامٌ شفويّ بغنّة',
      izharShafawi: 'ميمٌ مُظهَرة',
      kasrBeforeWasla: 'نونٌ مكسورةٌ لالتقاء الساكنين',
    };
    notes.push(n[e.nasal]);
  }
  if (e.assimilates) notes.push('يُدغم في الحرف التالي');
  if (e.sila === 'sughra' && !e.maddDrops) notes.push('صلةٌ صغرى بحركتين');
  if (e.sila === 'kubra') notes.push('صلةٌ كبرى بمدّ المنفصل');
  if (e.munfasil && e.sila !== 'kubra') notes.push('مدٌّ منفصل');
  if (e.vowel && !e.tanween) notes.push(e.cls === 'transient' ? 'حركةٌ عارضة' : 'تُنطق الحركة');
  if (e.tanween && !e.nasal) notes.push('يُنطق التنوين');
  if (!notes.length) notes.push('كما رُسم');
  return { form: render(kept), note: notes.join('؛ ') };
}

// ─────────────────────────── القرائن المتوقّعة ───────────────────────────

export type CueFamily = 'break' | 'finalForm' | 'onset' | 'sequence' | 'performance';

export interface ExpectedCue {
  /** رقمُ القرينة في ٧٫١ */
  cue: number;
  family: CueFamily;
  /** دورُها هنا: صوتٌ في عائلتها، أو نقضٌ فقط، أو لا تحسم */
  role: 'vote' | 'vetoOnly' | 'never';
  wasl: string;
  waqf: string;
  caveat?: string;
}

function cuesFor(e: WordEnding, next: string | null, waqfNote: string, nextIsRepeat: boolean): ExpectedCue[] {
  if (!next) return [];
  const on = onsetOf(next);
  const out: ExpectedCue[] = [];
  const stopNext = !on.wasla && VOICELESS_STOPS.has(on.first);
  out.push({
    cue: 1, family: 'break', role: 'vote', wasl: 'لا انقطاع', waqf: 'انقطاعٌ ليس أثرَ تسجيل',
    caveat: stopNext ? 'الكلمة التالية تبدأ بشديدٍ مهموس: الإطباق صمتٌ لا يحسم وحده' : undefined,
  });
  // شكلُ الآخر: يفرّق حيث يختلف الآخرُ بين الحالين
  const formDiffers = !!(e.vowel || e.tanween || e.cls === 'taaMarbuta' || e.cls === 'waqfAlif' || e.sila === 'sughra' || e.sila === 'kubra' || e.maddDrops || (e.nasal && e.nasal !== 'izhar' && e.nasal !== 'izharShafawi') || e.assimilates);
  if (e.cls !== 'unclassified' && formDiffers) {
    const rawm = (e.vowel === DAMMA || e.vowel === KASRA) && !e.tanween && e.cls !== 'transient' && e.cls !== 'taaMarbuta' && !e.traits.includes('meemJam');
    out.push({
      cue: 2, family: 'finalForm', role: 'vote', wasl: waslDescr(e), waqf: waqfNote,
      caveat: [
        rawm ? 'الرومُ جائزٌ هنا: حركةٌ خافتة قصيرة لا تحسم (W8، Q6)' : '',
        e.classes.includes('qalqala') ? 'انفراجُ القلقلة لا يُعدّ حركة' : '',
        e.cls === 'waqfAlif' ? 'الألف من Q2: ينتظر المختصّ' : '',
      ].filter(Boolean).join('؛ ') || undefined,
    });
  }
  if (on.wasla) out.push({ cue: 5, family: 'onset', role: 'vote', wasl: 'لا همزة', waqf: 'همزةُ وصلٍ مسموعةٌ بعد انقطاع (ابتداء)' });
  out.push({ cue: 6, family: 'break', role: 'vote', wasl: 'لا شهيق', waqf: 'شهيقٌ ممكن', caveat: 'لا تُعدّ خارج عائلة الانقطاع' });
  out.push({ cue: 7, family: 'break', role: 'vote', wasl: 'لا بداية جملة صوتية', waqf: 'إعادةُ ضبط درجة الصوت', caveat: 'أضعف القرائن: لا تُستعمل وحدها' });
  out.push({
    cue: 8, family: 'break', role: 'vote', wasl: 'لا إطالة', waqf: 'إطالةٌ قبل الوقف',
    caveat: e.aridBefore ? 'تُستبعد عند الحكم على العارض أو اللين في هذا الموضع' : undefined,
  });
  if (e.nasal && e.nasal !== 'izhar' && e.nasal !== 'izharShafawi' && e.nasal !== 'kasrBeforeWasla' && e.nasal !== 'idghamNoGhunna')
    out.push({ cue: 3, family: 'performance', role: 'vetoOnly', wasl: 'أنفٌ متّصلٌ عبر الحدّ', waqf: 'لا غنّة عبر الحدّ', caveat: 'تُستبعد عند الحكم على هذه الغنّة نفسها، وتمتنع في الهاتف تحت ٣٠٠ هرتز' });
  if (e.nasal === 'idghamNoGhunna' || e.assimilates || (e.nasal === 'idghamGhunna' && on.firstShadda))
    out.push({
      cue: 4, family: 'performance', role: 'vetoOnly', wasl: 'تضعيفُ الحرف التالي', waqf: 'لا تضعيف',
      caveat: VOICELESS_STOPS.has(on.first) ? 'الحرف التالي شديدٌ مهموس: لا تُستعمل' : 'تُستبعد عند الحكم على هذا الإدغام نفسه',
    });
  if (e.classes.includes('qalqala')) out.push({ cue: 9, family: 'performance', role: 'vetoOnly', wasl: 'لا قلقلة كبرى', waqf: 'انفجارٌ ثم صمت', caveat: 'تُستبعد عند الحكم على القلقلة نفسها' });
  if (e.aridBefore || e.munfasil || e.maddDrops || e.sila === 'kubra' || e.sila === 'sughra')
    out.push({ cue: 10, family: 'performance', role: 'never', wasl: 'طولُ مدّ الوصل', waqf: 'طولُ مدّ الوقف', caveat: 'لا يحسم حدًّا أبدًا' });
  out.push({
    cue: 11, family: 'sequence', role: 'vote', wasl: 'لا إعادة', waqf: 'ابتداءٌ من موضعٍ سابق بعد انقطاع',
    caveat: nextIsRepeat ? 'النصّ نفسه يتكرّر هنا: الإعادة لا تحسم' : undefined,
  });
  return out.sort((a, b) => a.cue - b.cue);
}

function waslDescr(e: WordEnding): string {
  const parts: string[] = [];
  if (e.maddDrops) parts.push('حرف المدّ يسقط قبل الساكن');
  if (e.nasal) parts.push('التنوين/النون: ' + e.nasal);
  if (e.assimilates) parts.push('إدغامٌ في التالي');
  if (e.sila === 'sughra' || e.sila === 'kubra') parts.push('صلةُ الهاء');
  if (e.cls === 'waqfAlif') parts.push('فتحةٌ قصيرة بلا ألف');
  if (e.vowel && !e.tanween) parts.push('حركةٌ كاملة');
  if (e.cls === 'taaMarbuta') parts.push('تاءٌ متحرّكة');
  return parts.join('؛ ') || 'حركةٌ أو نونٌ في الآخر';
}

// ─────────────────────────── الحدود ───────────────────────────

export type BoundaryPosition = 'inAyah' | 'betweenAyahs' | 'betweenSurahs' | 'afterBasmala' | 'mushafEnd';

export const POSITION_LABEL: Record<BoundaryPosition, string> = {
  inAyah: 'داخل الآية',
  betweenAyahs: 'بين آيتين',
  betweenSurahs: 'بين سورتين',
  afterBasmala: 'بين البسملة وأوّل السورة',
  mushafEnd: 'آخر المصحف',
};

export interface Token {
  surah: number;
  ayah: number;
  /** فهرسُ الكلمة في الآية بعد نزع البسملة المدرجة (والبسملة: ٠..٣ و`basmala`) */
  index: number;
  word: string;
  basmala?: boolean;
}

export interface BoundaryText {
  /** هويّةٌ ثابتة: سورة:آية:كلمة (والبسملة: سورة:b:كلمة) */
  id: string;
  surah: number;
  ayah: number;
  index: number;
  word: string;
  next: { surah: number; ayah: number; index: number; word: string } | null;
  position: BoundaryPosition;
  basmala: boolean;
  ending: EndingClass;
  classes: EndingClass[];
  traits: string[];
  unresolved?: string;
  wasl: { form: string; note: string };
  waqf: { form: string; note: string };
  cues: ExpectedCue[];
  /** علاماتُ الوقف في المصدر على هذه الكلمة — للتقرير وحده (T7، Q13) */
  stopMarks: string;
  specialist: SpecialistTag[];
  /** الحدّ نفسه مستثنًى من الحكم (سكت، أو بين سورتين) */
  boundaryExcluded: boolean;
  /** ما يُحتاج إليه في طبقة التبعية */
  ending_: WordEnding;
}

export const tokenId = (t: Pick<Token, 'surah' | 'ayah' | 'index' | 'basmala'>) => `${t.surah}:${t.basmala ? 'b' : t.ayah}:${t.index}`;

/** المطابقة بالموضع وبهيكل الكلمة (ترتيبُ العلامات في المصدر قد يختلف عن نسخها هنا) */
const inList = (t: Token, list: { surah: number; ayah: number; word: string }[]) =>
  !t.basmala && list.some((x) => x.surah === t.surah && x.ayah === t.ayah && skeleton(x.word) === skeleton(t.word));

/** حدٌّ واحد بين كلمتين متتاليتين (أو بعد الكلمة الأخيرة) */
export function boundaryOf(t: Token, nx: Token | null, lex: Lexicon, prevWord: string | null = null): BoundaryText {
  const next = nx?.word ?? null;
  const e = wordEnding(t.word, next, lex, !!nx && !t.basmala && nx.surah !== t.surah);
  const waqf = waqfFormOf(t.word, e);
  const wasl = waslFormOf(t.word, e, next);
  const position: BoundaryPosition = !nx
    ? 'mushafEnd'
    : t.basmala && !nx.basmala
      ? 'afterBasmala'
      : nx.surah !== t.surah
        ? 'betweenSurahs'
        : nx.ayah !== t.ayah && !t.basmala
          ? 'betweenAyahs'
          : 'inAyah';
  const repeat = !!next && skeleton(next) === skeleton(t.word) && !!prevWord;
  const spec: SpecialistTag[] = [];
  const sakt = inList(t, SAKT_SITES);
  if (sakt) spec.push(tag('Q3', t.surah === 69 ? 'سكتٌ أو إدغام (وجهان)' : 'موضع سكت من القائمة المغلقة'));
  if (position === 'betweenSurahs') spec.push(tag('Q12', t.surah === 8 ? 'الأنفال والتوبة' : 'الوصل بين السورتين'));
  if (e.cls === 'kinaya' || e.classes.includes('kinaya')) {
    const listed = inList(t, Q1_LISTED);
    // القاعدة العامّة (W5): صلةٌ إن تحرّك ما قبل الهاء وما بعدها
    const before = e.prev;
    const beforeMoving = !!before && !!vowelOf(before) && !has(before, SUKUN);
    const on = next ? onsetOf(next) : null;
    const afterMoving = !!on && !on.wasla;
    const ruleSila = beforeMoving && afterMoving;
    const textSila = e.sila === 'sughra' || e.sila === 'kubra';
    if (listed) spec.push(tag('Q1', 'من قائمة المستند'));
    else if (next && ruleSila !== textSila && !(e.sila === 'none' && on?.wasla)) spec.push(tag('Q1', textSila ? 'صلةٌ في الرسم مع سكون ما قبل الهاء' : 'لا صلة في الرسم والهاء بين متحرّكين'));
    else if (e.traits.includes('kinayaSakin')) spec.push(tag('Q1', 'هاء كناية مرسومة ساكنة'));
  } else if (inList(t, Q1_LISTED)) spec.push(tag('Q1', 'من قائمة المستند'));
  if (e.cls === 'waqfAlif' || inList(t, Q2_EXTRA)) spec.push(tag('Q2', inList(t, Q2_EXTRA) ? 'ألفٌ مرسومة بـ ۟ سأل عنها المستند' : 'ألفٌ تُنطق وقفًا فقط'));
  if (e.traits.includes('muttasilFinal')) spec.push(tag('Q4', 'متّصلٌ يلتقي بسكون الوقف'));
  if (e.aridBefore) spec.push(tag('Q5', e.aridBefore === 'leen' ? 'لينٌ عند الوقف' : 'عارضٌ للسكون عند الوقف'));
  const rawmable = (e.vowel === DAMMA || e.vowel === KASRA || e.tanween === 'damm' || e.tanween === 'kasr') && e.cls !== 'transient' && e.cls !== 'taaMarbuta' && !e.traits.includes('meemJam');
  if (rawmable) {
    spec.push(tag('Q6', 'الرومُ أو الإشمام جائزٌ في الآخر'));
    spec.push(tag('Q7', 'مقدارُ الروم'));
  }
  if (/۬/.test(t.word)) spec.push(tag('Q6', 'إشمامٌ في الوصل (تأمنّا)'));
  if ((e.vowel || e.tanween) && !e.classes.includes('waqfAlif')) spec.push(tag('Q8', 'الوقف بالحركة الكاملة'));
  if (next && onsetOf(next).wasla) {
    spec.push(tag('Q9', 'همزةُ وصلٍ في أوّل التالية'));
    if (!/^ٱل/.test(skeleton(next))) spec.push(tag('Q10', 'حركةُ الابتداء بهمزة الوصل في غير «ال»'));
  }
  if (e.raaFinal && (Q11_SKELETONS.includes(skeleton(t.word)) || (e.vowel === KASRA && !!e.prev && has(e.prev, SUKUN) && e.prev.base !== YAA)))
    spec.push(tag('Q11', Q11_SKELETONS.includes(skeleton(t.word)) ? 'كلمةٌ ذاتُ وجهين سمّاها صاحب التطبيق' : 'راءٌ مكسورة قبلها ساكن: الوقف من مسائل المختصّ (T6)'));
  const marks = (t.word.match(STOP_MARKS) ?? []).filter((m) => m !== '۞' && m !== '۩').join('');
  if (marks) spec.push(tag('Q13', 'علامةُ وقف في المصدر: للتقرير وحده'));
  if (e.cls === 'taaMaftuha' || e.classes.includes('taaMaftuha')) spec.push(tag('Q14', 'تاءٌ مفتوحة لكلمةٍ وردت بالمربوطة'));
  if (e.munfasil) spec.push(tag('Q15', e.sila === 'kubra' ? 'صلةٌ كبرى' : 'مدٌّ منفصل'));
  if (e.classes.includes('mushaddad')) spec.push(tag('Q16', 'المشدّد عند الوقف'));
  if (t.word.includes(SAKT_SIGN) && !sakt) {
    /* ۜ في غير السكت: لا تُستعمل */
  }
  // لا وجهَ افتراضيّ لمسائل المختصّ: الشكلُ الذي يتوقّف على المسألة يُترك فارغًا
  const pendingForm = (q: SpecialistId) => ({ form: '', note: `ينتظر المختصّ (${q}): لا وجهَ افتراضيّ` });
  let waslOut = wasl;
  let waqfOut = waqf;
  if (spec.some((x) => x.q === 'Q2')) {
    waslOut = pendingForm('Q2');
    waqfOut = pendingForm('Q2');
  }
  if (spec.some((x) => x.q === 'Q1')) waslOut = pendingForm('Q1');
  if (spec.some((x) => x.q === 'Q14')) waqfOut = pendingForm('Q14');
  return {
    id: tokenId(t),
    surah: t.surah,
    ayah: t.ayah,
    index: t.index,
    word: t.word,
    next: nx ? { surah: nx.surah, ayah: nx.ayah, index: nx.index, word: nx.word } : null,
    position,
    basmala: !!t.basmala,
    ending: e.cls,
    classes: e.classes,
    traits: e.traits,
    unresolved: e.unresolved,
    wasl: waslOut,
    waqf: waqfOut,
    cues: cuesFor(e, next, waqfOut.note, repeat),
    stopMarks: marks,
    specialist: spec,
    boundaryExcluded: sakt || position === 'betweenSurahs',
    ending_: e,
  };
}

/** كلُّ كلمات المصحف بترتيبها، بلا البسملة المدرجة (والفاتحة بسملتُها آيتها الأولى) */
export function mushafTokens(q: QuranSource): Token[] {
  const out: Token[] = [];
  for (const s of q.surahs)
    for (const a of s.ayahs) {
      let ws = ayahWords(a.text);
      if (insertedBasmala(s.id, a.n, ws)) ws = ws.slice(4);
      ws.forEach((w, i) => out.push({ surah: s.id, ayah: a.n, index: i, word: w }));
    }
  return out;
}

/** البسملة المدرجة كما في أوّل السورة في المصدر (لتسجيلٍ يبدأ بها) */
export function basmalaTokens(q: QuranSource, surah: number): Token[] {
  const s = q.surahs.find((x) => x.id === surah);
  const a = s?.ayahs.find((x) => x.n === 1);
  if (!a) return [];
  const ws = ayahWords(a.text);
  if (!insertedBasmala(surah, 1, ws)) return [];
  return ws.slice(0, 4).map((w, i) => ({ surah, ayah: 0, index: i, word: w, basmala: true }));
}

/** حدودُ سلسلةٍ من الكلمات (المصحف كلّه، أو مقطعُ تسجيل) */
export function boundariesOf(tokens: Token[], lex: Lexicon): BoundaryText[] {
  return tokens.map((t, i) => boundaryOf(t, tokens[i + 1] ?? null, lex, tokens[i - 1]?.word ?? null));
}

export function mushafBoundaries(q: QuranSource, lex = buildLexicon(q)): BoundaryText[] {
  return boundariesOf(mushafTokens(q), lex);
}
