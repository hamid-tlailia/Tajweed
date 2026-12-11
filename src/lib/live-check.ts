/**
 * التحقّق اللحظي من النصّ أثناء التلاوة — منطقٌ خالصٌ قابلٌ للاختبار.
 *
 * كان هذا المنطق داخل شاشة التسجيل، وكان **يُجمِّد المرافقة** بعد إنذارٍ أو
 * إنذارين (إنذارٌ واحد في الآيات القصار): فالسماعُ اللحظي غير موجَّهٍ بنصّ الآية،
 * فإذا أخطأ القارئ في حرفٍ أو قرأ بصوتٍ هادئ أو ابتدأ بالبسملة سمعه النموذجُ
 * «كلامًا عاديًّا» أو «آيةً أخرى»، فتوقّفت المرافقةُ بعد كلمتين وظهرت رسالة
 * «ليس من القرآن» والقارئُ يقرأ الآية نفسها.
 *
 * والقاعدةُ الآن (كما في «تدبّر»: «يُرشد ولا يُحاكم» أثناء التلاوة):
 *   • لا تجميدَ أثناء التلاوة ألبتّة — الخطأ يُعلَّم على كلمته ولا يُنهي الجلسة.
 *   • «كلامٌ عاديّ» لا يُقال لحظيًّا: فالخطأ في النطق والصوتُ الهادئ يُسمعان كذلك.
 *     الحكمُ على النصّ كلّه للتحليل الكامل بعد الإيقاف (وهو موجَّهٌ ويُعيد السماع).
 *   • «آيةٌ أخرى» لا تُقال إلا بعد ثلاث نوافذ متتالية، في كلٍّ منها أربعُ كلماتٍ
 *     مسموعة على الأقلّ ودقّةٌ دون الثلث — وتُعرض تنبيهًا هادئًا لا يُوقف شيئًا.
 */
import { classifyUtterance, utteranceTokens } from './corpus';
import type { CorpusHit, QuranCorpus, SpeechIdentity } from './corpus';
import { editClose, matchTokens, scoreTranscriptMatch } from './match';

/** حالةُ التحقّق اللحظي لجلسةٍ واحدة */
export interface LiveTextState {
  /** ما سُمع من كلماتٍ حتى الآن (بلا تكرار التداخل بين النوافذ) */
  heard: string[];
  /** نوافذُ متتالية بدا فيها المقروءُ موضعًا آخر من المصحف */
  strikes: number;
}

export interface LiveTextStep {
  status: 'checking' | 'same' | 'unsure' | 'warn';
  heardN: number;
  precision: number;
  heardText: string;
  kind?: SpeechIdentity['kind'];
  best?: CorpusHit;
  /** أول كم كلمةً من الآية ثبت سماعُها بالترتيب (0 = لا شيء) */
  upTo: number;
  /** ابتدأ القارئ بالبسملة وليست من الآية */
  basmalaPrefix: boolean;
}

/** نوافذُ متتالية تُثبت «موضعًا آخر» قبل التنبيه */
export const OTHER_PLACE_STRIKES = 3;
/** أدنى كلماتٍ مسموعة في النافذة لتُحسب ضربة */
const OTHER_PLACE_MIN_WORDS = 4;

export function newLiveTextState(): LiveTextState {
  return { heard: [], strikes: 0 };
}

/**
 * خطوةُ تحقّقٍ واحدة: يُضمّ المسموعُ الجديد (`raw`) إلى ما قبله ويُقاس إلى
 * نصّ الآية (وإلى المصحف إن وُجد فهرسُه). لا يُعيد أبدًا حكمًا يوقف المرافقة.
 */
export function liveTextStep(
  st: LiveTextState,
  raw: string,
  targetText: string,
  ctx: { corpus?: QuranCorpus | null; isTarget?: (surahId: number, ayah: number) => boolean } = {},
): LiveTextStep {
  const toks = matchTokens(raw || '');
  // تداخل النافذتين: قد تتكرّر آخر كلمةٍ مسموعة في أول النافذة التالية
  const last = st.heard[st.heard.length - 1];
  if (last && toks.length && (toks[0] === last || editClose(toks[0], last))) toks.shift();
  st.heard.push(...toks);
  // لا يطول المسموعُ بلا حدّ في السور الطويلة
  if (st.heard.length > 400) st.heard.splice(0, st.heard.length - 400);
  const heardText = st.heard.join(' ');
  const sc = scoreTranscriptMatch(heardText, targetText);
  const heardN = sc.predWords.filter((w) => !w.prefix).length;
  // الضوء لا يتخلّف عمّا أثبت السماعُ أنه قُرئ: آخرُ كلمةٍ من الآية سُمعت
  // (بالترتيب) وقد سُمع قبلها معظمُ ما قبلها — فلا تقفز به كلمةٌ مكرَّرة شاردة
  let upTo = 0;
  {
    let hits = 0;
    sc.targetHit.forEach((hit, j) => {
      if (!hit) return;
      hits++;
      if (hits >= 0.6 * (j + 1)) upTo = j + 1;
    });
  }
  let kind: SpeechIdentity['kind'] | undefined;
  let best: CorpusHit | undefined;
  if (ctx.corpus && heardText) {
    try {
      const ident = classifyUtterance(ctx.corpus, utteranceTokens(heardText), targetText, {
        targetMatch: sc.match,
        isTarget: ctx.isTarget,
      });
      kind = ident.kind;
      best = ident.best;
    } catch {
      /* بلا فهرسٍ تكفي الدقّة */
    }
  }
  const targetN = targetText.split(/\s+/).filter(Boolean).length || 1;
  let status: LiveTextStep['status'];
  if (!heardN) {
    status = 'checking';
  } else if (kind === 'target' || sc.precision >= 0.5) {
    st.strikes = 0;
    status = heardN >= Math.min(2, targetN) ? 'same' : 'checking';
  } else if (kind === 'quran' && heardN >= OTHER_PLACE_MIN_WORDS && sc.precision < 0.34) {
    st.strikes++;
    status = st.strikes >= OTHER_PLACE_STRIKES ? 'warn' : 'unsure';
  } else {
    // كلامٌ لا يُشبه الآية: قد يكون خطأً في النطق أو صوتًا هادئًا — لا يُحكم لحظيًّا
    status = heardN < Math.min(2, targetN) ? 'checking' : 'unsure';
  }
  return { status, heardN, precision: sc.precision, heardText, kind, best, upTo, basmalaPrefix: !!sc.basmalaPrefix };
}

/**
 * الخطُّ الذي يُرسم تحت الكلمة أثناء التلاوة — أو لا شيء.
 *
 * زمنُ الكلمة في المرافقة الحيّة يُقاس بحدود الطاقة (سكتةٍ أو انخفاض)، وهي
 * تقريبيّة: على تلاواتٍ صحيحة كاملة كان نحو ثلث الكلمات يُعلَّم «أقصر» أو «أطول»
 * لأن الحدَّ وقع في غير موضعه — لا لأن القارئ أخطأ. والأولويّة ألّا يُظلم القارئ
 * الصحيح، فلا يُعلَّم أثناء التلاوة إلا:
 *   • كلمةٌ فيها مدٌّ أو غنّة (حيث للزمن حكمٌ في التجويد)،
 *   • وانحرافُها بيّنٌ لا يُفسَّر بخطأ الحدّ: دون ٦٠٪ من أدنى أوجهها، أو فوق
 *     ١٦٠٪ من أعلاها،
 *   • أو كلمةٌ لم تُسمع ألبتّة.
 * وما سوى ذلك يُحكم فيه التحليلُ الكامل بعد الإيقاف (وهو أدقّ).
 */
export type LiveMark = 'short' | 'long' | 'silent' | null;
export const LIVE_SHORT_X = 0.6;
export const LIVE_LONG_X = 1.6;
/** دون هذا المستوى (نحو −48 dBFS) حدودُ الطاقة أضعف من أن يُقاس بها مدّ — فلا يُعلَّم أثناء التلاوة */
export const LIVE_MIN_LEVEL = 0.004;
export function liveMark(
  w: { status: string; measuredMs: number; minMs?: number; maxMs?: number },
  tj: { maddType?: string | null; ghunnaType?: string | null } | null | undefined,
  voiceLevel?: number,
): LiveMark {
  if (w.status === 'silent') return 'silent';
  if (w.status !== 'short' && w.status !== 'long') return null;
  if (voiceLevel != null && voiceLevel < LIVE_MIN_LEVEL) return null;
  if (!tj || (!tj.maddType && !tj.ghunnaType)) return null;
  const lo = w.minMs ?? 0;
  const hi = w.maxMs ?? 0;
  if (w.status === 'short' && w.measuredMs > 0 && lo > 0 && w.measuredMs < lo * LIVE_SHORT_X) return 'short';
  if (w.status === 'long' && hi > 0 && w.measuredMs > hi * LIVE_LONG_X) return 'long';
  return null;
}
