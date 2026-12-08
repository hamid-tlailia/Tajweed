/**
 * بلاغاتُ المستعمل عن حكم المحرّك — الطبقةُ السادسة (التغذية الراجعة).
 *
 * غرضُها بناءُ مجموعةِ تقييمٍ مُراجَعة، لا تصحيحُ الحكم تلقائيًّا: بلاغُ
 * المستعمل رأيٌ يُسجَّل، ولا يُعدّ حقيقةً مُثبتة حتى يُراجَع.
 *
 * الخصوصية: لا يُحفظ صوتٌ ولا يُرفع شيءٌ إلى الشبكة. المحفوظُ وصفٌ مجرَّدٌ
 * للموضع (السورة والآية والكلمة والحكم) وزمنُ البلاغ، على الجهاز وحده. وأيُّ
 * مشاركةٍ لاحقةٍ لا تكون إلا بإذنٍ صريحٍ من المستعمل.
 */

export type FeedbackKind =
  | 'false-positive' // حُكم عليّ بخطأٍ ولم أُخطئ
  | 'false-negative' // أخطأتُ ولم يُنبّهني
  | 'wrong-category'; // الخطأُ موجودٌ لكنّ تصنيفَه غيرُ صحيح

export interface FeedbackRecord {
  at: number;
  kind: FeedbackKind;
  surahId: number;
  ayah: number;
  wordIndex: number;
  word: string;
  /** ما قاله المحرّك في هذا الموضع (عنوانُ الحكم) — فارغٌ في «فاتَه خطأ» */
  verdict: string;
  /** محرّكُ الحكم وطريقتُه، ليُعرف من أيّ طبقةٍ جاء البلاغ */
  engine: string;
  /** ملاحظةُ المستعمل بلفظه (اختيارية) */
  note?: string;
  /** هل أذِن المستعمل صراحةً بمشاركة هذا البلاغ للتحسين؟ */
  shareConsent: boolean;
}

const KEY = 'tahqiq-feedback-v1';
const MAX = 500;

export function loadFeedback(): FeedbackRecord[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(raw) ? (raw as FeedbackRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveFeedback(list: FeedbackRecord[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX)));
  } catch {
    /* quota */
  }
}

export function addFeedback(rec: FeedbackRecord): FeedbackRecord[] {
  const list = [...loadFeedback(), rec];
  saveFeedback(list);
  return list;
}

/** هل بُلِّغ عن هذا الموضع من قبل؟ (فلا يُكرَّر الزرُّ ولا يُحسب البلاغُ مرّتين) */
export function hasFeedback(list: FeedbackRecord[], surahId: number, ayah: number, wordIndex: number, kind: FeedbackKind): boolean {
  return list.some((f) => f.surahId === surahId && f.ayah === ayah && f.wordIndex === wordIndex && f.kind === kind);
}

/**
 * ملخَّصٌ مجرَّدٌ يصلح للمراجعة أو للتصدير بإذن: بلا نصِّ ملاحظاتٍ شخصية،
 * وبلا أيّ ارتباطٍ بهويّة المستعمل.
 */
export function feedbackSummary(list: FeedbackRecord[]): {
  total: number;
  falsePositive: number;
  falseNegative: number;
  wrongCategory: number;
  shareable: number;
} {
  return {
    total: list.length,
    falsePositive: list.filter((f) => f.kind === 'false-positive').length,
    falseNegative: list.filter((f) => f.kind === 'false-negative').length,
    wrongCategory: list.filter((f) => f.kind === 'wrong-category').length,
    shareable: list.filter((f) => f.shareConsent).length,
  };
}
