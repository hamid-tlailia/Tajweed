// TAHQĪQ — الفتُّ الموضعيُّ: كشفُ الصوتِ الزائدِ على المرجع
//
// المحاذاةُ القسريّةُ تُلزم النموذجَ بالنصّ الصوتيِّ المعلوم، فتُخرج لكلِّ
// رمزٍ حدَّه. و`fit` على التلاوة كلِّها يقيس بُعدَ هذا الإلزام عن أحسن ما
// يسمعه النموذجُ بلا نصّ — فإن بَعُد فالمقروءُ غيرُ المكتوب. لكنّه **وسيطٌ
// على التلاوة**، فالموضعُ الواحدُ المخالفُ يغرق فيه: تلاوةٌ من ثلاثين كلمةً
// فيها نونٌ زائدةٌ واحدةٌ فتُّها كفتِّ التلاوة الصحيحة.
//
// وهذه الطبقةُ تقيسه **في نافذة الموضع وحدَه**: بعدَ كلِّ إطارٍ عن أحسن ما
// يسمعه النموذجُ فيه (`frameFit`)، وأحسنَ رمزٍ يسمعه بلا إلزام (`freeTop`).
// فيُعرف منها أمران:
//
//   ١) **مقدارُ المخالفة** في الموضع: وسيطُ بُعد إطاراته.
//   ٢) **عينُ الصوت الزائد**: رمزٌ يسمعه النموذجُ في الموضع وليس في المرجع
//      هناك — نونٌ حيث لا نون، وحركةٌ مزيدة، وحرفٌ مُبدَل.
//
// وبها يُطلب بابٌ من اللحن لا تكشفه مقاييسُ الزمن: الإظهارُ مكانَ الإدغام
// (نونٌ تُسمع وقد أُمِرَ بإسقاطها)، وزيادةُ غُنّةٍ في الإظهار، وإبدالُ حرفٍ
// بحرف. فمقاييسُ الزمن تكشف **النقص**، وهذه تكشف **الزيادة**.

import { CONSONANTS, PHONEMES } from './char-align';
import type { CharAlignment } from './char-align';

/**
 * أدنى عددِ إطاراتٍ يُعتدُّ بها رمزًا زائدًا. وإطارٌ واحدٌ (٢٠ م.ث) ضوضاءُ
 * حدود، واثنان أربعون م.ث وهو أقصرُ ما يُسمع حرفًا — وقد رُصد به النونُ
 * الصريحةُ مكانَ الإخفاء (ن×٢ بفتٍّ ١١).
 */
export const INS_MIN_FRAMES = 2;

/** رمزُ فهرسٍ من `freeTop` إلى حرفه (٠ فراغ) */
export function symbolOf(id: number): string | null {
  return id > 0 && id <= PHONEMES.length ? PHONEMES[id - 1] : null;
}

export interface InsertedSymbol {
  ch: string;
  frames: number;
}

export interface LocalFit {
  /** عددُ الإطارات المقيسة */
  frames: number;
  /** وسيطُ بُعد الإطارات عن أحسن ما يسمعه النموذج */
  fit: number;
  /** أقصى بُعدٍ لإطارٍ في النافذة */
  peak: number;
  /** ما يسمعه النموذجُ في النافذة وليس في المرجع هناك، مرتَّبًا بالأكثر */
  inserted: InsertedSymbol[];
}

/**
 * الفتُّ في نافذة إطاراتٍ `[fromFrame..toFrame]` شاملةً.
 *
 * و`pad` سَعةُ الجوار الذي يُعَدُّ رمزُه ﻿«موجودًا في المرجع»: فحدودُ المحاذاة
 * تتزحزح إطارًا أو اثنين، فلا يُحسب رمزُ الجار زائدًا. ويُقاس على الرموز
 * التي يمرُّ بها المسارُ القسريُّ في النافذة وجوارها، لا على النصِّ كلِّه —
 * فالنونُ الزائدةُ في موضعٍ نونٌ زائدةٌ ولو كان في الآية نونٌ أخرى.
 */
export function localFit(
  align: CharAlignment,
  fromFrame: number,
  toFrame: number,
  pad = 4,
): LocalFit | null {
  // النافذةُ **إطاراتُ الموضع وحدَها**: وقد جُرِّب توسيعُها بثلاثة إطاراتٍ من
  // كلِّ جانبٍ فظهر في التلاوة الصحيحة فتٌّ ٥ على حدود الرموز — فحدودُ
  // المحاذاة نفسُها تتزحزح، والتوسيعُ يُدخل زحزحتَها في القياس.
  const { frameFit, freeTop, spans, frames } = align;
  if (!frameFit || !freeTop) return null;
  const a = Math.max(0, Math.min(fromFrame, toFrame));
  const z = Math.min(frames - 1, Math.max(fromFrame, toFrame));
  if (z < a) return null;

  const fits: number[] = [];
  for (let t = a; t <= z; t++) fits.push(frameFit[t]);
  const sorted = [...fits].sort((x, y) => x - y);
  const fit =
    sorted.length % 2
      ? sorted[(sorted.length - 1) / 2]
      : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;

  /** رموزُ المرجع في النافذة وجوارها */
  const near = new Set<string>();
  for (const sp of spans) {
    if (sp.to >= a - pad && sp.from <= z + pad) near.add(sp.ch);
  }

  /**
   * ولا يُسمّى زائدًا إلا **حرفٌ صحيح**: اختلافُ الحركات القصيرة وحروف
   * المدِّ بين ما يسمعه النموذجُ وما في المرجع كثيرٌ ولا يُبنى عليه حكم
   * (رُصد ﻿«ِ×٨» و﻿«ۦ×٣» في موضعٍ واحدٍ لا خطأَ فيه إلا الإخفاء). وأمّا
   * الحرفُ الصحيحُ الذي يُسمع حيث لا رمزَ له فهو الشاهد.
   */
  const tally = new Map<string, number>();
  for (let t = a; t <= z; t++) {
    const ch = symbolOf(freeTop[t]);
    if (!ch || near.has(ch) || !CONSONANTS.has(ch)) continue;
    tally.set(ch, (tally.get(ch) ?? 0) + 1);
  }
  const inserted = [...tally.entries()]
    .filter(([, n]) => n >= INS_MIN_FRAMES)
    .map(([ch, frames_]) => ({ ch, frames: frames_ }))
    .sort((x, y) => y.frames - x.frames);

  return { frames: fits.length, fit: Math.round(fit * 1000) / 1000, peak: Math.round(Math.max(...fits) * 1000) / 1000, inserted };
}

/**
 * الفتُّ على **موضع حكمٍ** بمواضع رموزه في النصّ الصوتيّ — وهذا هو الوجهُ
 * الذي تُنادى به الطبقةُ من المحرّك: فإطاراتُ الرمز معلومةٌ في المحاذاة،
 * فلا حاجةَ إلى تحويلٍ زمنيٍّ يُدخل خطأَ التقريب ويختلف بتصديرِ الصدارة.
 */
export function siteFit(align: CharAlignment, fromPos: number, toPos: number, pad = 4): LocalFit | null {
  const sp = align.spans.filter((x) => x.pos >= fromPos && x.pos <= toPos);
  if (!sp.length) return null;
  return localFit(align, Math.min(...sp.map((x) => x.from)), Math.max(...sp.map((x) => x.to)), pad);
}
