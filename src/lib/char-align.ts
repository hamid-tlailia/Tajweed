/**
 * المحاذاةُ على مستوى **الحرف** — أساسُ قياس أحكام التجويد.
 *
 * ============================== لماذا ==============================
 * أحكامُ الأداء (الغُنّة والقلقلة والمدّ والتفخيم) صفاتٌ على حرفٍ بعينه: مقدارُ
 * الغُنّة زمنُ النون أو الميم، والقلقلةُ انفجارُ حرفها، والمدُّ زمنُ حرف المدّ.
 * وكان القياسُ يجري في نافذةٍ بحجم نصف كلمة، فتغرق الصفةُ بين الحركات
 * والمصوّتات — وقد قِيس ذلك على ١١١٢ موضعًا من تلاوات ثلاثةٍ من المتقنين فلم
 * يُفصل بين من أدّى الحكمَ ومن تركه (انظر docs/ENGINE.md).
 *
 * ========================== من أين الحدود ==========================
 * نموذجُ الحروف والحركات (tajweed-v2) يُخرج لكلّ إطارٍ (نحو ٢٠ م.ث) احتمالَ
 * كلِّ رمزٍ من رموز النصّ الصوتيّ. والعاملُ يُرجع هذه الاحتمالات كما هي
 * (`type: 'logprobs'`)، فتُحاذى بها رموزُ النصّ المعلوم على الصوت بخوارزمية
 * Viterbi القياسية لـCTC. فتخرج حدودُ كلِّ رمزٍ من الصوت نفسِه، بلا نموذجٍ
 * جديدٍ يُنزَّل وبلا مسٍّ للعامل المنقول من «تدبّر».
 *
 * ولأنّ النموذج نفسَه هو الذي يُحكَم به على الحروف، فحدودُه هي الحدودُ التي
 * بُني عليها الحكم — لا تقديرٌ من محرّكٍ آخر.
 */

/**
 * رموزُ النصّ الصوتيّ كما في العامل (`PHONEMES` في tajweed-worker.js)،
 * والصفرُ للفراغ (blank). وهذه نسخةٌ **تُطابَق** في الاختبار بقراءة العامل
 * نفسِه، فإن تبدّل هناك سقط الاختبار (test:char-align).
 */
export const PHONEMES = [
  'ء', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف',
  'ق', 'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي', 'ا', 'ۦ', 'ۥ', 'َ', 'ُ', 'ِ', '۪', 'ـ', 'ٲ', 'ڇ', 'ں', '۾', 'ۜ', 'ؙ',
] as const;

export const PHONEME_ID = new Map<string, number>(PHONEMES.map((c, i) => [c, i + 1]));

/** الحروفُ الصامتة في النصّ الصوتيّ */
export const CONSONANTS = new Set([...'ءبتثجحخدذرزسشصضطظعغفقكلمنهوي']);
/** الحركاتُ القصيرة */
export const SHORT_VOWELS = new Set(['َ', 'ُ', 'ِ']);
/** حروفُ المدّ (الألف وواو المدّ وياء المدّ في رسم النصّ الصوتيّ) */
export const LONG_VOWELS = new Set(['ا', 'ۥ', 'ۦ']);

const LOG0 = -1e30;

/** حدُّ رمزٍ واحدٍ من النصّ الصوتيّ في الزمن */
export interface SymbolSpan {
  /** موضعُ الرمز في النصّ الصوتيّ المُرسَل */
  pos: number;
  /** الرمزُ نفسُه */
  ch: string;
  /** أوّلُ إطارٍ نُطق فيه وآخرُه (شاملًا) */
  from: number;
  to: number;
  /** حدُّه بالملي ثانية من أوّل التسجيل */
  startMs: number;
  endMs: number;
  /** متوسّطُ احتمال الرمز في إطاراته (٠..١) — ثقةُ المحاذاة */
  prob: number;
}

export interface CharAlignment {
  spans: SymbolSpan[];
  /** طولُ الإطار بالملي ثانية */
  stepMs: number;
  /** عددُ الإطارات */
  frames: number;
  /** بعدُ المسار عن أفضل ما يراه النموذج بلا نصّ (قريبُ الصفر إن كان النصُّ هو المسموع) */
  fit: number;
  /**
   * بعدُ **كلِّ إطارٍ** عن أحسن ما يسمعه النموذج فيه (≥ ٠). ووسيطُ الفتِّ على
   * التلاوة كلِّها يُخفي الموضعَ الواحدَ المخالف، وهذا يُظهره.
   */
  frameFit?: Float32Array;
  /**
   * أحسنُ رمزٍ يسمعه النموذجُ في كلِّ إطارٍ **بلا إلزامٍ بالنصّ** (٠ فراغ،
   * وما سواه فهرسُ الرمز في `PHONEMES` زائدًا واحدًا). فمنه يُعرف **الصوتُ
   * الزائد**: نونٌ تُسمع حيث لا رمزَ لها في المرجع.
   */
  freeTop?: Int32Array;
}

/**
 * محاذاةٌ قسريّةٌ لرموز النصّ الصوتيّ على إطارات النموذج (CTC Viterbi).
 *
 * `lp` مصفوفةُ الاحتمالات اللوغاريتمية [T × V] كما يُرجعها العامل، و`script`
 * النصُّ الصوتيّ المعلوم. والمسارُ القياسيّ لـCTC: بين كلّ رمزين فراغٌ جائز،
 * والرمزُ يتكرّر ما شاء، ولا يُقفز عن فراغٍ إلا بين رمزين مختلفين.
 */
export function ctcForcedAlign(
  lp: Float32Array,
  T: number,
  V: number,
  script: string,
  opts: { startMs?: number; stepMs: number } = { stepMs: 20 },
): CharAlignment | null {
  const syms = [...script];
  const ids = syms.map((c) => PHONEME_ID.get(c));
  if (!syms.length || ids.some((x) => x == null)) return null;

  // حالاتُ المسار: فراغ، رمز، فراغ، رمز… (2n+1)
  const S = 2 * syms.length + 1;
  if (T < syms.length) return null;
  const stateId = new Int32Array(S);
  for (let i = 0; i < S; i++) stateId[i] = i % 2 === 0 ? 0 : (ids[(i - 1) / 2] as number);

  const at = (t: number, v: number) => lp[t * V + v];
  let prev = new Float64Array(S).fill(LOG0);
  const back = new Uint8Array(S * T); // ٠ بقاء · ١ من السابق · ٢ من الذي قبله
  prev[0] = at(0, 0);
  if (S > 1) prev[1] = at(0, stateId[1]);

  const cur = new Float64Array(S);
  for (let t = 1; t < T; t++) {
    cur.fill(LOG0);
    for (let s = 0; s < S; s++) {
      let best = prev[s];
      let from = 0;
      if (s > 0 && prev[s - 1] > best) {
        best = prev[s - 1];
        from = 1;
      }
      // القفزُ عن فراغٍ جائزٌ بين رمزين مختلفين فقط
      if (s > 1 && s % 2 === 1 && stateId[s] !== stateId[s - 2] && prev[s - 2] > best) {
        best = prev[s - 2];
        from = 2;
      }
      if (best <= LOG0) continue;
      cur[s] = best + at(t, stateId[s]);
      back[s * T + t] = from;
    }
    prev.set(cur);
  }

  // النهايةُ: آخرُ رمزٍ أو الفراغُ بعده
  let s = prev[S - 1] >= prev[S - 2] ? S - 1 : S - 2;
  const score = prev[s];
  const path = new Int32Array(T);
  for (let t = T - 1; t >= 0; t--) {
    path[t] = s;
    if (t > 0) s -= back[s * T + t];
  }

  // أفضلُ ما يراه النموذج بلا نصّ — لقياس البُعد (كما في العامل)، ومعه
  // بعدُ كلِّ إطارٍ على حِدَة وأحسنُ رمزٍ فيه، ليُقاس الفتُّ موضعيًّا.
  let free = 0;
  const frameFit = new Float32Array(T);
  const freeTop = new Int32Array(T);
  for (let t = 0; t < T; t++) {
    let m = LOG0;
    let mNB = LOG0;
    let argNB = 0;
    for (let v = 0; v < V; v++) {
      const x = at(t, v);
      if (x > m) m = x;
      if (v > 0 && x > mNB) {
        mNB = x;
        argNB = v;
      }
    }
    free += m;
    freeTop[t] = argNB;
    /**
     * البُعدُ يُقاس **بأحسن حرفٍ** لا بأحسن خَرجٍ، والفراغُ مستثنًى.
     *
     * فنماذجُ CTC ﻿«ناتئة»: تُخرج الرمزَ في إطارٍ أو اثنين ثمّ تُخرج الفراغَ
     * ما بقي الصوتُ ممتدًّا. فلو قِيس البعدُ بأحسن خَرجٍ لكان كلُّ مدٍّ
     * طويلٍ ﻿«مخالفًا»: المسارُ القسريُّ يلزمه حرفَ المدّ والنموذجُ يُفضِّل
     * الفراغ. وقد رُصد ذلك: ٥٦ من ٥٩ موضعًا مخالفًا عند المتقنين كانت مدَّ
     * آخر الآية (فَرِحُونَ · بَصِیرࣱ · ٱلۡعَـٰلَمِینَ) — وهي أطولُ ما يُمَدّ.
     * وبقياسه بأحسن حرفٍ يزول هذا كلُّه: أحسنُ حرفٍ في أثناء المدِّ هو حرفُ
     * المدِّ نفسُه.
     *
     * ولا يُقاس إلا في إطارٍ أُلزم فيه المسارُ بحرف؛ وأمّا إطاراتُ الفراغ
     * فالزائدُ فيها يُعرف باسمه من `freeTop` لا بمقداره.
     */
    const forced = stateId[path[t]];
    frameFit[t] = forced > 0 ? mNB - at(t, forced) : 0;
  }

  const startMs = opts.startMs ?? 0;
  const spans: SymbolSpan[] = [];
  for (let i = 0; i < syms.length; i++) {
    const st = 2 * i + 1;
    let from = -1;
    let to = -1;
    let sum = 0;
    let n = 0;
    for (let t = 0; t < T; t++) {
      if (path[t] !== st) continue;
      if (from < 0) from = t;
      to = t;
      sum += Math.exp(at(t, stateId[st]));
      n++;
    }
    if (from < 0) continue; // رمزٌ ابتلعه الفراغ: لا حدَّ له
    spans.push({
      pos: i,
      ch: syms[i],
      from,
      to,
      startMs: startMs + from * opts.stepMs,
      endMs: startMs + (to + 1) * opts.stepMs,
      prob: n ? sum / n : 0,
    });
  }
  return { spans, stepMs: opts.stepMs, frames: T, fit: (free - score) / Math.max(1, T), frameFit, freeTop };
}

/**
 * مجموعُ زمن رموزٍ متتابعةٍ في النصّ (م.ث) — تُستعمل لقياس مقدار حكمٍ يقع على
 * أكثر من رمز (الغُنّة على النون المشدَّدة: نون + نون).
 */
export function spanOf(align: CharAlignment, fromPos: number, toPos: number): { startMs: number; endMs: number; ms: number } | null {
  const inRange = align.spans.filter((s) => s.pos >= fromPos && s.pos <= toPos);
  if (!inRange.length) return null;
  const startMs = Math.min(...inRange.map((s) => s.startMs));
  const endMs = Math.max(...inRange.map((s) => s.endMs));
  return { startMs, endMs, ms: endMs - startMs };
}

/** فهرسُ الرموز حسب الكلمة: يُعيد حدَّ كلّ كلمةٍ من حدود رموزها */
export function wordSpans(
  align: CharAlignment,
  words: [number, number][],
): ({ startMs: number; endMs: number } | null)[] {
  return words.map(([a, b]) => (a < 0 ? null : spanOf(align, a, b - 1)));
}
