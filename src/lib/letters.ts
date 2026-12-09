// TAHQĪQ — عناقيدُ الحرف: تقسيمُ الكلمة إلى حروفها المنطوقة لتتبّعٍ حرفيّ
//
// الكلمةُ العثمانيّة ليست سلسلةَ محارفَ متساوية: الحرفُ الواحد مكتوبٌ بحرفٍ
// أساس ثم ما يلحقه من حركةٍ وشدّةٍ وسكونٍ وعلامةِ مدّ. فإن أُريد تتبّعُ
// التلاوة **حرفًا حرفًا** وجب أن يُجمع كلُّ حرفٍ بعلاماته في «عنقود» واحد:
// فلا يُضاء التنوينُ وحده، ولا تُقطع الشدّةُ عن حرفها، ويبقى الرسمُ كما هو
// (لا يُحذف منه محرفٌ ولا يُزاد).
//
// ولكلّ عنقودٍ **وزنٌ زمنيّ** تقريبيّ بالحركات: فالحرفُ الساكن أخفُّ من
// المتحرّك، والمشدّد أثقل، وحرفُ المدّ أثقلُ منهما — فلا يُقسَّم زمنُ الكلمة
// على حروفها بالتساوي (وهو ما يجعل الضوء يسبق القارئ في المدّ ويتخلّف عنه
// في السواكن).
//
// ============================== حدُّ هذه الطبقة ==============================
// هذه الأوزانُ **تقديرٌ داخل الكلمة** لا قياسٌ صوتيّ لكلّ حرف: حدودُ الكلمة
// نفسها مقيسةٌ من الصوت (انظر live.ts)، وأما موضعُ الحرف داخلها فمُستنبَطٌ من
// مقادير التجويد. ولذلك يُنحى بها إلى **التأخّر** لا التقدّم: المقامُ مقامُ
// مرافقةٍ لا مقامُ حكم، ولا يُبنى على موضع الحرف هذا حكمُ خطأٍ ألبتّة —
// أحكامُ التجويد كلُّها من المحاذاة الكاملة بعد الإيقاف (alignment.ts).

/** علاماتُ التشكيل والمدّ التي تلحق الحرف ولا تُنطق وحدها */
const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/;

/** الحركاتُ القصار */
const SHORT = /[\u064E\u064F\u0650]/;
/** التنوين (حركتان في الزمن غالبًا: حركةٌ ونون ساكنة) */
const TANWEEN = /[\u064B\u064C\u064D]/;
const SHADDA = '\u0651';
const SUKUN = /[\u0652\u06E1\u06DF]/;
/** علاماتُ المدّ فوق الحرف: المدّة (ـۤ) والألفُ الخنجريّة (ـٰ) */
const MADD_MARK = /[\u0653\u0670]/;
/**
 * علامةُ الغُنّة في الرسم: الميمُ الصغيرة (الإقلاب) والميمُ المطبقة (الإخفاء
 * الشفويّ) — مقدارُها حركتان: أثقلُ من الحرف المتحرّك وأخفُّ من المدّ.
 */
const GHUNNA_MARK = /[\u06E2\u06ED]/;
/** حروفُ المدّ واللين — وألفُ الوصل ليست منها (حركةٌ تُوصَل لا مدّ) */
const MADD_LETTER = /[\u0627\u0648\u064A\u0649\u0622]/;

export interface LetterCluster {
  /** نصُّ العنقود كما هو في الرسم (الحرفُ وعلاماته) — لا يُحرَّف */
  text: string;
  /** الحرفُ الأساس (بلا علامات) */
  letter: string;
  /** فهرسُ أوّل محرفٍ من العنقود في الكلمة */
  from: number;
  /** فهرسُ ما بعد آخر محرفٍ منه (نصفُ مفتوح) */
  to: number;
  /** وزنُه الزمنيّ التقريبيّ (بالحركات) */
  weight: number;
  /** عنقودٌ لا يُنطق وحده (علامةُ وقفٍ أو فاصلة) — لا يُعدّ حرفًا في التتبّع */
  silent?: boolean;
}

/** علاماتُ الوقف والفواصل التي تُرسم كحروفٍ ولا تُنطق */
const WAQF = /[\u06D6-\u06DC\u06DE\u06E9\u06D4\u06DD]/;

/**
 * تقسيمُ الكلمة إلى عناقيدَ حرفيّة بأوزانها الزمنيّة.
 * ومجموعُ المحارف في العناقيد = الكلمةُ نفسها بلا نقصٍ ولا زيادة.
 */
export function letterClusters(word: string): LetterCluster[] {
  const out: LetterCluster[] = [];
  const chars = Array.from(word);
  let i = 0;
  // محارفُ التشكيل في أوّل الكلمة (نادرة) تُضمّ إلى أوّل حرفٍ بعدها
  while (i < chars.length) {
    const ch = chars[i];
    if (MARKS.test(ch) || /\s/.test(ch)) {
      // لا حرفَ أساس قبلها: تُضمّ إلى العنقود السابق إن وُجد، وإلا تُترك مع التالي
      if (out.length) {
        const last = out[out.length - 1];
        last.text += ch;
        last.to = i + 1;
        i++;
        continue;
      }
      i++;
      continue;
    }
    const from = i;
    let text = ch;
    i++;
    while (i < chars.length && MARKS.test(chars[i])) {
      text += chars[i];
      i++;
    }
    out.push({ text, letter: ch, from, to: i, weight: 0, ...(WAQF.test(ch) ? { silent: true } : {}) });
  }
  for (const c of out) c.weight = clusterWeight(c);
  return out;
}

/**
 * وزنُ العنقود بالحركات (تقريبًا):
 *   الحرفُ الساكن ٠٫٥، والمتحرّك ١، والمنوَّن ٢، والمشدّد زائدٌ حركةً،
 *   وحرفُ المدّ ٢ (وما عليه علامةُ مدٍّ ٤ — إذ أدنى المدّ المعلَّم حركتان زائدتان).
 */
function clusterWeight(c: LetterCluster): number {
  if (c.silent) return 0;
  const t = c.text;
  if (WAQF.test(c.letter)) return 0;
  let w = 1;
  const bare = !MARKS.test(t.slice(1)) || !(SHORT.test(t) || TANWEEN.test(t) || SUKUN.test(t) || MADD_MARK.test(t) || GHUNNA_MARK.test(t));
  if (MADD_MARK.test(t)) w = 4;
  else if (GHUNNA_MARK.test(t)) w = 3;
  else if (MADD_LETTER.test(c.letter) && bare) w = 2;
  else if (TANWEEN.test(t)) w = 2;
  else if (SUKUN.test(t)) w = 0.5;
  else if (SHORT.test(t)) w = 1;
  if (t.includes(SHADDA)) w += 1;
  return w;
}

/**
 * موضعُ الحرف الجاري نطقُه: نسبةٌ من زمن الكلمة (٠..١) → فهرسُ العنقود.
 *
 * ولا يُرجَع آخرُ عنقودٍ «تامًّا» أبدًا: فتمامُ الكلمة لا يُعلم إلا بسماع
 * حدِّها (انظر live.ts)، فيبقى الضوءُ على آخر حرفٍ ما دام الصوتُ قائمًا.
 */
export function clusterAt(clusters: LetterCluster[], ratio: number): number {
  const spoken = clusters.filter((c) => !c.silent);
  if (!spoken.length) return -1;
  const total = spoken.reduce((a, c) => a + c.weight, 0);
  if (total <= 0) return 0;
  const want = Math.max(0, Math.min(1, ratio)) * total;
  let acc = 0;
  for (let k = 0; k < clusters.length; k++) {
    if (clusters[k].silent) continue;
    acc += clusters[k].weight;
    if (want < acc) return k;
  }
  // بلغ الصوتُ مقدارَ الكلمة كلَّه: يبقى على آخر حرفٍ منطوق
  for (let k = clusters.length - 1; k >= 0; k--) if (!clusters[k].silent) return k;
  return 0;
}
