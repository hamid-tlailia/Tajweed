// TAHQĪQ — خلاصة تعليمية بعد كل تلاوة: أين أخطأ القارئ وماذا يفعل
//
// لا يكفي وسم «أقصر من المطلوب»؛ المتعلّم يحتاج جملةً واحدةً لكل مخالفة
// تربط الحكم (مد/غنة/قلقلة…) بفعلٍ واضح.

import { ayahLabel } from './corpus';
import { stripTashkeel } from './tajweed';
import type { CoachTip, Tempo, TextCheck, WordAlignment, WordStatus } from './types';
import { PASS_SCORE } from './types';
import type { WordTajweed } from './types';

function displayWord(w: string): string {
  return stripTashkeel(w) || w;
}

/**
 * نصيحة موجزة لكلمة بحكمها — تُستخدم في خلاصة التحليل الكامل وفي التنبيه
 * اللحظي أثناء القراءة الحية (بلا اعتماد على نتيجة محاذاة كاملة).
 */
export function liveTip(rawWord: string, tj: WordTajweed, status: WordStatus, index = 0): CoachTip | null {
  const word = displayWord(rawWord);
  const madd = tj.rules.find((x) => x.label.includes('مَدّ') || x.label.startsWith('مَدُّ'))?.label ?? tj.maddType;
  const ghunna = tj.rules.find((x) => x.label.includes('غُن'))?.label ?? tj.ghunnaType;
  const qalqala = tj.rules.find((x) => x.label.includes('قَلْقَل'))?.label;

  if (status === 'excellent' || status === 'ok') return null;

  if (status === 'silent') {
    return {
      index,
      word,
      status,
      title: 'لم تُسمع',
      action: `كلمة «${word}» لم يصل صوتها. قرِّب الميكروفون وأعد قراءتها بوضوح دون إسقاط حروف.`,
    };
  }

  if (status === 'short') {
    if (madd) {
      return {
        index,
        word,
        status,
        title: 'قصّرت المد',
        action: `قصّرت «${madd}» في «${word}». أطلِ حرف المد بمقدار حركاته ولا تقطعه مع نفسك.`,
      };
    }
    if (ghunna) {
      return {
        index,
        word,
        status,
        title: 'قصّرت الغنّة',
        action: `الغنّة في «${word}» أقصر من حركتين. أبقِ صوت الخيشوم واضحًا مقدار حركتين قبل أن تنتقل.`,
      };
    }
    if (qalqala) {
      return {
        index,
        word,
        status,
        title: 'خفّت القلقلة',
        action: `قلقلة «${word}» لم تظهر. أظهر قلقلة الحرف (قُطْبُ جَدٍّ) بانفراجٍ صوتيّ بعد سكونه، ولا تبتلعه.`,
      };
    }
    return {
      index,
      word,
      status,
      title: 'أسرع من المقدار',
      action: `«${word}» أسرع من مرتبة قراءتك. تمهّل على الحركات ولا تبلع الحرف.`,
    };
  }

  // long
  if (madd) {
    return {
      index,
      word,
      status,
      title: 'أطلت المد',
      action: `أطلت «${madd}» في «${word}» فوق مقداره. خفّف المد والتزم عدد حركاته.`,
    };
  }
  if (ghunna) {
    return {
      index,
      word,
      status,
      title: 'أطلت الغنّة',
      action: `غنّة «${word}» أطول من حركتين. اقطع الغنّة بعد حركتين وانتقل.`,
    };
  }
  return {
    index,
    word,
    status,
    title: 'أطول من المقدار',
    action: `«${word}» أُطيلت فوق مرتبة قراءتك. خفّف التمطيط قليلًا.`,
  };
}

function tipFor(w: WordAlignment): CoachTip | null {
  return liveTip(w.word, w.tajweed, w.status, w.index);
}

/** بوّابة النصّ كما تصل من التحليل (انظر AlignmentResult.textCheck) */
export interface TextGateInfo {
  textCheck: TextCheck;
  recall?: number;
  precision?: number;
  /** كلمات الآية التي لم تتبيّن في المسموع ولا ما يشبهها (مع ما سُمع بدلها إن سُمع) */
  missing?: { word: string; heard?: string }[];
  /** ماذا يشبه المسموع بمطابقة المصحف كلّه: الآية / آية أخرى / كلام عادي */
  kind?: 'target' | 'quran' | 'speech' | 'unknown';
  /** أقرب آيةٍ أخرى إن كان المسموع آيةً غيرها */
  heardOf?: { surahId: number; surahName: string; ayah: number; match: number };
  /** أخفق السماع الذكي: صوتٌ بيّن ولم يُخرج لفظًا عربيًّا واحدًا */
  textUnavailable?: boolean;
  /** صوتٌ مسموعٌ خارج كلمات الآية (م.ث) — يُنبَّه إليه في النتيجة اللحظية */
  extraVoiceMs?: number;
  /**
   * حكمُ الحروف والحركات (انظر harakat.ts):
   *   jaliySure لحنٌ جليٌّ مقطوعٌ به — أحالَ حرفًا أو بنيةَ الكلمة
   *   vowels    مواضعُ الحركات المُنبَّه عليها (لا تُسقط الاجتياز وحدها)
   *   first     أوّلُ ما عُلِّم، بلفظه، ليُقال للقارئ
   */
  lahn?: { jaliySure: number; vowels: number; first?: string };
  /** لم يجرِ فحصُ الحروف والحركات، ومعه سببُه — فلا يُقال «حروفُك سليمة» */
  lahnSkipped?: string;
  /**
   * المرتبةُ التي تُناسب سرعتَك المقيسة إن كانت غيرَ المختارة (انظر
   * AlignmentResult.suggestedTempo): فمن قرأ بالحدر والمرتبةُ ترتيلٌ تُقاس كلُّ
   * كلمةٍ منه «أقصر»، وليس ذلك خطأً في تجويده بل في المسطرة.
   */
  pace?: { suggested: Tempo; ofTartil: number };
  /**
   * الدرجةُ من الأبواب المقيسة (انظر score.ts): لا يُحتسب فيها زمنُ الكلمة
   * كلِّها، ولا يُسقط الاجتيازَ، فهو الطبقةُ الخشنة. و`judged` أن يكون النطقُ
   * أو التجويد قد قِيس — فلا اجتيازَ بالحفظ وحده. و`unmeasured` جملةُ ما لم يُقَس.
   */
  sections?: { judged: boolean; unmeasured: string; confirmed?: number; none?: boolean };
}

/** «الفلق» (سُمع بدلها «الناس») */
function missingList(missing: { word: string; heard?: string }[], max = 3): string {
  return missing
    .slice(0, max)
    .map((m) => `«${displayWord(m.word)}»${m.heard ? ` (سُمع بدلها «${m.heard}»)` : ''}`)
    .join('، ');
}

/**
 * جملة بوّابة النصّ للخلاصة — لماذا لم يُعتمد النصّ، وماذا يفعل القارئ.
 * تُميّز بين: كلامٍ آخر، وآيةٍ أخرى/زيادةٍ عليها، وبعض الآية، وسماعٍ لم يجرِ.
 * وبمطابقة المصحف كلّه تُسمّى الآيةُ الأخرى إن كان المسموع إيّاها، ويُقال
 * صراحةً إن كان المسموع كلامًا عاديًّا ليس من القرآن.
 */
export function textGateMessage(info: TextGateInfo, transcriptMatch: number, n: number): string | null {
  const pct = Math.round(transcriptMatch * 100);
  const recall = info.recall ?? 0;
  const precision = info.precision ?? 0;
  const heard = Math.round(recall * n);
  const missing = info.missing ?? [];
  // المقروء آيةٌ أخرى سمّاها السماع — لا حاجة إلى التفصيل العام
  if ((info.textCheck === 'mismatch' || info.textCheck === 'weak') && info.kind === 'quran' && info.heardOf) {
    const m = Math.round(info.heardOf.match * 100);
    return (
      `المقروء ليس نصَّ هذه الآية — بل يُشبه ${ayahLabel(info.heardOf)} (تشابهٌ ${m}٪). ` +
      'إن كنت تقرؤها فاخترها من تبويب التمرين، وإلا فاقرأ الآية المختارة كما في المصحف.'
    );
  }
  if (info.textCheck === 'nospeech') {
    return (
      'لم يُسمع في هذا التسجيل كلامٌ أصلًا — لا تلاوةَ ولا حديثًا، بل صمتٌ أو ضجيجُ محيط. ' +
      'تأكّد من إذن الميكروفون، وابدأ التسجيل ثم اقرأ الآية بصوتٍ واضح قريبٍ من الميكروفون، ' +
      'وأبعده عن ضجيج المروحة والشارع.'
    );
  }
  if (info.textUnavailable) {
    return (
      'لم يتمكّن السماع الذكي من تمييز الألفاظ في هذا التسجيل — فأزمنتك مقيسةٌ كما تراها، ' +
      'لكن الاجتياز لا يُعتمد حتى يتبيّن أن المقروء هو الآية. أعد التسجيل بصوتٍ أوضح وأقربَ من ' +
      'الميكروفون بعيدًا عن الضجيج، وجرّب النموذج «الأدقّ» من الإعدادات.'
    );
  }
  if (info.textCheck === 'mismatch' && info.kind === 'speech') {
    return (
      `ما سُمع كلامٌ عاديٌّ ليس من القرآن (تطابق ${pct}٪) — والأزمنة لا تُحتسب لغير تلاوة. ` +
      'اقرأ الآية المختارة كما في المصحف بصوتٍ واضح.'
    );
  }
  switch (info.textCheck) {
    case 'ok':
    case 'demo':
      return null;
    case 'unverified':
      return (
        'لم يُتحقَّق من نصّ التلاوة بعد (قِيست الأزمنة وحدها) — الاجتياز لا يُعتمد إلا بعد السماع الذكي: ' +
        'جهّزه من «الإعدادات» أو اضغط «إعادة تقييم».'
      );
    case 'weak':
      if (precision >= 0.6 && missing.length > Math.max(2, n / 3)) {
        return `سُمع بعضُ الآية فقط (${Math.max(0, n - missing.length)} من ${n} كلمة، تطابق ${pct}٪) — أكمل الآية كلَّها ليُعتمد الاجتياز.`;
      }
      if (transcriptMatch >= 0.5 && missing.length) {
        const subs = missing.filter((m) => m.heard).length;
        return (
          `${missing.length === 1 ? 'كلمةٌ من الآية لم تُسمع في موضعها' : `${missing.length} كلمات من الآية لم تُسمع في موضعها`}: ${missingList(missing)} — ` +
          (subs
            ? 'فما قُرئ ليس الآية بنصّها. اقرأ الآية كما في المصحف ليُعتمد الاجتياز.'
            : 'أعد التلاوة بنطقٍ أوضح لكل كلمة (وإن تكرّر ذلك فجرّب النموذج «الأدقّ»).')
        );
      }
      if (precision >= 0.6 && recall < 0.6) {
        return `سُمع بعضُ الآية فقط (${heard} من ${n} كلمة، تطابق ${pct}٪) — أكمل الآية كلَّها ليُعتمد الاجتياز.`;
      }
      return (
        `تبيّن بعضُ نصّ الآية فقط (تطابق ${pct}٪) — اقرأ الآية كاملةً بوضوحٍ وقربٍ من الميكروفون، ` +
        'وإن تكرّر ذلك فجرّب النموذج «الأدقّ» من الإعدادات.'
      );
    case 'mismatch':
    default:
      if (recall >= 0.6 && precision < 0.4) {
        return `سُمع نصُّ الآية ومعه زيادةٌ كثيرة عليه (تطابق ${pct}٪) — اقرأ الآية المختارة وحدها.`;
      }
      return (
        `ما سُمع من الألفاظ ليس نصَّ هذه الآية (تطابق ${pct}٪) — لعلّك قرأت آيةً غيرها أو كلامًا آخر. ` +
        'اقرأ الآية المختارة كما هي؛ فالأزمنة لا تُحتسب لنصٍّ غيرها.'
      );
  }
}

export function buildCoach(
  words: WordAlignment[],
  score: number,
  transcriptMatch: number,
  matchSource: 'transcript' | 'coverage' | 'demo',
  tempoScale = 1,
  text: TextGateInfo = { textCheck: matchSource === 'demo' ? 'demo' : matchSource === 'coverage' ? 'unverified' : 'ok' },
  /** سرعة القارئ نسبةً إلى القارئ المرجعي (انظر tempo.ts) — إن لم تُمرَّر عُدّت tempoScale نفسها */
  pace?: { relative: number; anchored: boolean; refName?: string },
): { tips: CoachTip[]; summary: string; passed: boolean } {
  // لا نصيحة في زمن كلمةٍ لم يُسمع لفظُها — فليس زمنُها زمنَها
  const tips = words.filter((w) => w.textHeard !== false).map(tipFor).filter((x): x is CoachTip => !!x);
  const n = words.length || 1;
  const silent = words.filter((w) => w.status === 'silent').length;
  const short = words.filter((w) => w.status === 'short').length;
  const long = words.filter((w) => w.status === 'long').length;
  const good = words.filter((w) => w.status === 'excellent' || w.status === 'ok').length;
  const textOk = text.textCheck === 'ok' || text.textCheck === 'demo';

  /**
   * بابٌ ثانٍ للاجتياز غير الدرجة: فالدرجةُ متوسِّطٌ، ومتوسِّطٌ قد يرتفع
   * بكلماتٍ صحيحةٍ كثيرة وإن خرجت كلماتٌ أخرى خروجًا بيّنًا عن الأوجه الجائزة
   * (كأن يقرأ الآية كلّها بإيقاعٍ واحد فلا يُميّز مدًّا من غيره). فلا تجتاز
   * تلاوةٌ كان ثلثُ كلماتها أو أكثر خارج المقدار — والكلمة المتروكة تُعدّ
   * بأكثر من خارجة، لأن إسقاط الكلمة أفحش من تطويلها أو تقصيرها.
   */
  const fault = short + long + Math.round(2.5 * silent);
  const allowedFault = Math.max(1, Math.round(n / 3));
  const withinFault = fault <= allowedFault;
  const bySections = !!text.sections;
  const sureErrs = text.sections?.confirmed ?? 0;
  const timingPassed = bySections
    ? score >= PASS_SCORE && !!text.sections?.judged && sureErrs === 0
    : score >= PASS_SCORE && withinFault;
  /**
   * والبابُ الأول قبل ذلك كلِّه: أن يكون المقروءُ هو الآية. فلا تُجاز تلاوةٌ
   * لم يُسمع نصُّها أو سُمع فخالف — مهما حسُنت أزمنتُها. وحتى إذا أخفق
   * السماع الذكي ولم يُخرج لفظًا (`textUnavailable`) تبقى النتيجة تدريبيةً
   * غير معتمدة؛ لأن الأزمنة وحدها لا تميّز الآية من كلامٍ عاديّ.
   */
  /**
   * والبابُ الثالث: اللحنُ الجليّ. فالحرفُ إذا أُحيل إلى غيره أو حُذف أو تُركت
   * شدّتُه أو قُصر مدُّه فقد تغيّر المبنى — ولا يُتجاوز عنه مهما حسُنت الأزمنةُ
   * وصحّ النصّ (وهو تقسيم «تدبّر» نفسُه: LAHN_JALIY). وأمّا الحركاتُ فيُنبَّه
   * عليها ولا تُسقط الاجتياز وحدها، لأن النموذج يحتمل فيها أكثر.
   */
  const lahnJaliy = text.lahn?.jaliySure ?? 0;
  const lahnVowels = text.lahn?.vowels ?? 0;
  const lahnOk = lahnJaliy === 0;
  const passed = timingPassed && textOk && lahnOk;

  const parts: string[] = [];
  /** «يبدو أنك تقرأ بالحدر» — تُقال أوّلًا، فهي سببُ ما بعدها لا ملاحظةٌ معه */
  const TEMPO_AR: Record<Tempo, string> = { hadr: 'الحَدْر', tadwir: 'التدوير', tartil: 'الترتيل' };
  const paceMsg =
    text.pace && (short + long > 0)
      ? `سرعتك تُوافق مرتبة ${TEMPO_AR[text.pace.suggested]} لا المرتبة المختارة — ` +
        `وبمسطرة المختارة تظهر كلماتُك «أقصر» أو «أطول» وإن صحّ تجويدُك. بدّل المرتبة ثم أعد التقييم ليصفو الحكم.`
      : '';
  const gateMsg = textGateMessage(text, transcriptMatch, n);
  if (!textOk) {
    if (gateMsg) parts.push(gateMsg);
    if (text.textCheck === 'nospeech') {
      // لا كلام في التسجيل: لا تُساق أحكامُ الكلمات (فهي لم تُقرأ) ولا تُعرض درجةُ أزمنةٍ مُختلقة
      parts.push(`كلُّ كلمات الآية (${n}) لم يُسمع لها صوت.`);
      return { tips, summary: parts.join(' '), passed };
    }
    if (text.textCheck === 'unverified') {
      if (text.textUnavailable) {
        parts.push(
          bySections && text.sections?.none
            ? 'ولم يُقَس من تلاوتك شيءٌ بعد، فلا درجة.'
            : bySections
            ? `ودرجتُك فيما قِيس ${score}% — للتمرين فقط حتى يتبيّن أن المقروء هو الآية.`
            : timingPassed
              ? `وأزمنتك حسنة (${score}%، ${good} من ${n} كلمة في المقدار) — لكنها غير معتمدة للاجتياز حتى يتبيّن أن المقروء هو الآية.`
              : `وأزمنتك ${score}%: ${good} من ${n} كلمة في المقدار — وهي للتمرين فقط حتى يتبيّن اللفظ.`,
        );
        if (tips[0]) parts.push(`ابدأ بإصلاح: ${tips[0].action}`);
        return { tips, summary: parts.join(' '), passed };
      }
      if (text.extraVoiceMs) {
        parts.push(
          `وسُمع صوتٌ زائدٌ على كلمات الآية (نحو ${(text.extraVoiceMs / 1000).toFixed(1)} ث) — لعلّك قرأت غيرها أو تكلّمت؛ ` +
            'ولا يُعرف لفظُه إلا بالسماع الذكي.',
        );
      }
      parts.push(
        bySections && text.sections?.none
          ? 'ولم يُقَس من تلاوتك شيءٌ بعد، فلا درجة حتى يُتحقَّق من النصّ.'
          : bySections
          ? `ودرجتُك لحظيًّا فيما قِيس ${score}% — ولا تُعتمد إلا بعد التحقّق من النصّ.`
          : timingPassed
            ? `أزمنتك لحظيًّا حسنة (${score}%، ${good} من ${n} كلمة في المقدار) — ولا تُعتمد إلا بعد التحقّق من النصّ.`
            : `وأزمنتك لحظيًّا ${score}%: ${good} من ${n} كلمة في المقدار.`,
      );
      if (tips[0]) parts.push(`ابدأ بإصلاح: ${tips[0].action}`);
    } else if (text.textCheck === 'weak' && tips[0]) {
      parts.push(`ومن جهة الأزمنة ابدأ بإصلاح: ${tips[0].action}`);
    }
  } else if (textOk && !lahnOk) {
    parts.push(
      `الدرجة ${score}% — غير أنّ في تلاوتك ` +
        (lahnJaliy === 1 ? 'لحنًا جليًّا' : `${lahnJaliy} مواضعَ لحنٍ جليّ`) +
        (text.lahn?.first ? `: ${text.lahn.first}.` : '.'),
    );
    parts.push('واللحنُ الجليّ يُحيل الحرفَ أو بنيةَ الكلمة، فلا يُتجاوز عنه — أصلحه ثم أعد الآية.');
    if (tips[0]) parts.push(`ومن جهة الأزمنة: ${tips[0].action}`);
  } else if (passed) {
    parts.push(bySections ? `أحسنت — ${score}% درجة جيدة.` : `أحسنت — ${score}% درجة جيدة. ${good} من ${n} كلمة في المقدار.`);
    if (text.sections?.unmeasured) parts.push(text.sections.unmeasured);
    if (text.lahnSkipped && bySections) {
      parts.push(
        `ولم تُفحص حروفك وحركاتك في هذه التلاوة (${text.lahnSkipped}) — فلا تعني الدرجةُ أنّ حروفك سليمة.`,
      );
    } else if (text.lahnSkipped) {
      parts.push(
        `غير أنّ حروفك وحركاتك **لم تُفحص** في هذه التلاوة (${text.lahnSkipped}) — فالدرجةُ على الأزمنة وحدها، ` +
          'ولا تعني أنّ حروفك سليمة.',
      );
    } else if (lahnVowels) {
      parts.push(
        `ولا لحنَ جليًّا في حروفك، وبقي ${lahnVowels === 1 ? 'موضعٌ واحد' : `${lahnVowels} مواضع`} فيها نظر (حركةٌ أو تفخيمٌ أو مدّ) — ` +
          'راجعها في جدول الكلمات (ولا تُسقط الاجتياز).',
      );
    }
    if (text.missing?.length) {
      parts.push(
        `غير أن ${text.missing.length === 1 ? 'كلمة' : 'كلمات'} ${missingList(text.missing)} لم تتبيّن في المسموع كما في المصحف — تحقّق من نطقها.`,
      );
    }
    if (paceMsg) parts.push(paceMsg);
    if (bySections) parts.push('انتقل للآية التالية متى شئت.');
    else if (tips.length) parts.push(`بقيَت ${tips.length} ملاحظة خفيفة راجعها قبل الآية التالية.`);
    else parts.push('لا ملاحظات على الأزمنة. انتقل للآية التالية متى شئت.');
  } else if (bySections) {
    /*
     * الدرجةُ هنا من الأبواب المقيسة، فلا يُقال إنّ المسطرةَ أسقطته: زمنُ
     * الكلمة كلِّها لا يدخلها. والسببُ أحدُ اثنين: لم يُقَس إلا الحفظ، أو
     * المقيسُ دون الحدّ.
     */
    if (score >= PASS_SCORE && text.sections?.judged && sureErrs) {
      parts.push(
        `الدرجة ${score}%، ولا تُجاز وفيها ${sureErrs === 1 ? 'خطأٌ مؤكَّد' : `${sureErrs} أخطاءٍ مؤكَّدة`} في النطق أو التجويد. ابدأ بالكلمات الحمراء.`,
      );
      if (text.sections?.unmeasured) parts.push(text.sections.unmeasured);
    } else if (score >= PASS_SCORE && !text.sections?.judged) {
      parts.push('قِيس حفظُك وحده: لم يُقَس النطقُ ولا التجويد في هذه التلاوة، ولا يُجاز بالحفظ وحده.');
      parts.push('أعد الآيةَ في مكانٍ أهدأ وأقرب من الميكروفون ليُقاس نطقُك وتجويدك.');
    } else {
      parts.push(`الدرجة ${score}% — لم تبلغ حدّ الاجتياز (${PASS_SCORE}%). ابدأ بالكلمات الملوّنة.`);
      if (text.sections?.unmeasured) parts.push(text.sections.unmeasured);
    }
    if (paceMsg) parts.push(paceMsg);
  } else if (paceMsg) {
    // الأزمنةُ وحدها هي التي أسقطته، والسببُ المسطرةُ لا التجويد
    parts.push(`الدرجة ${score}% بمسطرة المرتبة المختارة. ${paceMsg}`);
    if (tips[0]) parts.push(`وإن بقيت بعد التبديل ملاحظة فابدأ بـ: ${tips[0].action}`);
  } else if (score >= PASS_SCORE) {
    parts.push(
      `الدرجة ${score}% بلغت حدّ الاجتياز، غير أن ${fault > n ? n : short + long + silent} من ${n} كلمة ` +
        `خرجت عن المقدار الجائز — والحدّ ثلثُ الكلمات (${allowedFault}).`,
    );
    if (silent) parts.push(`منها ${silent} كلمة لم تُسمع.`);
    if (short) parts.push(`و${short} كلمة أقصر من أدنى الأوجه (غالبًا مدّ أو غنّة ناقصة).`);
    if (long) parts.push(`و${long} كلمة أطول من أعلاها.`);
    if (tips[0]) parts.push(`ابدأ بإصلاح: ${tips[0].action}`);
  } else {
    parts.push(`الدرجة ${score}% — لم تبلغ حدّ الاجتياز (${PASS_SCORE}%).`);
    if (silent) parts.push(`${silent} كلمة لم تُسمع.`);
    if (short) parts.push(`${short} كلمة أقصر من المطلوب (غالبًا مدّ أو غنّة ناقصة).`);
    if (long) parts.push(`${long} كلمة أطول من المطلوب.`);
    if (tips[0]) parts.push(`ابدأ بإصلاح: ${tips[0].action}`);
    else parts.push('أعد التلاوة أوضح وأقرب من الميكروفون، وراجع مرتبة القراءة (حدر/تدوير/ترتيل).');
  }

  // ملاحظة السرعة لا معنى لها إن لم يكن المقروء هو الآية
  const rel = pace ? pace.relative : tempoScale;
  if (textOk && rel && Number.isFinite(rel) && (rel < 0.8 || rel > 1.25)) {
    const dir = rel < 1 ? 'أسرع' : 'أبطأ';
    const who = pace?.refName ? `من القارئ المرجعي (${pace.refName})` : 'من مرتبتك المختارة';
    parts.push(
      pace?.anchored
        ? `قراءتك ${dir} ${who} بنحو ${rel.toFixed(2)}× — والآية قصيرةٌ أو كلماتُها مدودٌ لازمة، فلا تُقاس ` +
            `بسرعتك أنت بل بسرعته: ${rel < 1 ? 'أتمم المدود بمقاديرها كاملةً' : 'لا تُجاوز مقادير المدود'}.`
        : `قراءتك ${dir} ${who} بنحو ${rel.toFixed(2)}× — قِيسَتْ أحكامُك بعدلة سرعتك في حدود مرتبته،` +
            ` فما جاوز الحدود ظهر في كلماته. قرِّب سرعتك من سرعته ليصفو القياس.`,
    );
  }

  return { tips, summary: parts.join(' '), passed };
}
