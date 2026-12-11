/**
 * نافذةُ المتابعة للسور الطويلة، وقصُّ السورة على ما قُرئ منها — منطقٌ خالصٌ قابلٌ للاختبار.
 *
 * المتابعةُ بنموذج التلاوة تُحاذي الصوتَ بالنصّ الصوتيّ للمقطع كلّه، والعاملُ لا
 * يقبل أكثر من ٤٠٠٠ كلمة ولا ٢٠٠٠٠ رمز (وكلُّ إطارٍ يمرّ على كلّ رموز النصّ). فكانت
 * سورةُ البقرة (٦١١٧ كلمة) تُرفض، فتبقى المرافقةُ بتقدير الطاقة وحده — فيتأخّر
 * الضوءُ عن القارئ آياتٍ. والعلاجُ أن يُتابَع القارئُ في نافذةٍ من الكلمات تبدأ من
 * موضعه، وتُنقل النافذةُ معه كلّما قارب آخرها.
 *
 * وإن سمّع القارئُ «السورة كاملة» ثم وقف بعد آياتٍ منها، حُكم على ما قرأه وحده:
 * تُقصّ السورةُ على الآيات التي بلغها، فلا يُتّهم بنقص ما لم يقصد قراءته.
 */
import type { TargetSpec } from './types';

/** ما يحتاجه العاملُ لبدء المتابعة: النصُّ الصوتيّ وحدودُ كلماته فيه، وكلماتُ البسملة الجائزةُ التركِ في أوّله */
export interface FollowRequest {
  script: string;
  words: [number, number][];
  optional: number;
}

/** كلماتُ النافذة الواحدة */
export const FOLLOW_WINDOW_WORDS = 160;
/** تُنقل النافذةُ إذا بقي من آخرها هذا القدرُ أو أقلّ */
export const FOLLOW_SHIFT_MARGIN = 40;
/** حدودُ العامل (انظر followStart في tajweed-worker.js)، بهامشٍ يسير */
const WORKER_MAX_WORDS = 3900;
const WORKER_MAX_SCRIPT = 19500;

/** هل يسع العاملَ الطلبُ كلُّه، أم يُتابَع بالنوافذ؟ */
export function needsWindow(req: FollowRequest): boolean {
  return req.words.length > WORKER_MAX_WORDS || req.script.length > WORKER_MAX_SCRIPT || req.words.length - req.optional > 2 * FOLLOW_WINDOW_WORDS;
}

/**
 * نافذةٌ من الطلب: كلماتُ الهدف من `from` (بفهرس كلمات الهدف، بلا البسملة) بعددِ
 * `count`. النافذةُ الأولى (from = 0) تبقى بسملتُها الاختيارية في أوّلها؛ وما بعدها
 * لا بسملة فيه. يُرجع null إن لم يبقَ في النافذة نصٌّ صوتيّ.
 */
export function sliceFollowRequest(req: FollowRequest, from: number, count: number): FollowRequest | null {
  const P = req.optional;
  const total = req.words.length - P;
  const a = Math.max(0, Math.min(total, Math.floor(from)));
  const b = Math.max(a, Math.min(total, a + Math.max(1, Math.floor(count))));
  if (a >= b) return null;
  const r0 = a === 0 ? 0 : P + a;
  const r1 = P + b;
  const spans = req.words.slice(r0, r1);
  const starts = spans.filter(([s]) => s >= 0).map(([s]) => s);
  if (!starts.length) return null;
  const lo = Math.min(...starts);
  const hi = Math.max(...spans.map(([, e]) => e));
  if (!(hi > lo)) return null;
  return {
    script: req.script.slice(lo, hi),
    words: spans.map(([s, e]) => (s < 0 ? ([-1, -1] as [number, number]) : ([s - lo, e - lo] as [number, number]))),
    optional: a === 0 ? P : 0,
  };
}

/**
 * آخرُ آيةٍ بلغها القارئ في تسميع السورة — من أبعد كلمةٍ ثبت سماعُها (`reached`،
 * بفهرس كلمات الهدف). يُرجع null إذا لم يثبت شيء، أو بلغ آخرَ السورة (فلا قصّ).
 */
export function readToAyah(target: TargetSpec, reached: number): number | null {
  if (!target.words.length || !Number.isInteger(reached) || reached < 0) return null;
  const i = Math.min(reached, target.words.length - 1);
  const ayah = target.words[i].ayah;
  const last = target.words[target.words.length - 1].ayah;
  return ayah >= last ? null : ayah;
}

/** السورةُ مقصوصةً على الآيات حتى `readTo` (والمفتاحُ نفسُه: هي جلسةُ التسميع ذاتها) */
export function cropTarget(target: TargetSpec, readTo: number | null | undefined): TargetSpec {
  if (readTo == null) return target;
  const words = target.words.filter((w) => w.ayah <= readTo);
  return words.length ? { ...target, words } : target;
}
