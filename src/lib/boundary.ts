/**
 * **حالةُ الحدّ المشتركة** بين الكلمات: وقفٌ أو وصلٌ أو غيرُ محسوم.
 *
 * أمرُ صاحب المستودع (١٦ ديسمبر ٢٠٢٦، ٢١:٥٤): كان المحرّكُ يناقض نفسه — طبقةُ
 * الحركات تعدّ موضعَ العلامة وقفًا فتمتنع عن حركته الأخيرة، ومقياسُ الغنّة يعدّه
 * وصلًا فيحكم عليه. «وتناقضُ طبقتين عن موضعٍ واحدٍ عيبٌ بذاته.» ولا يُصلَح بأن
 * تنسخ الغنّةُ طبقةَ الحركات، لأنّ تلك تفترض الوقفَ عند العلامة والقارئُ قد يصل.
 *
 * فالحلّ: حالةٌ واحدةٌ لكلّ حدٍّ تقرؤها الطبقاتُ كلُّها، ولا تقرّر طبقةٌ الحدَّ بنفسها.
 * ملؤها الأوّل:
 *   - سكتةٌ مسموعة (سكتاتُ محرّك الحروف، وهي سكوتٌ في الطاقة) أو آخرُ المقروء
 *     أو آخرُ آية ← **وقف**
 *   - علامةُ وقفٍ وحدها (ۖ ۗ ۘ ۙ ۚ ۛ ۜ، كـ`waqfAfter`) ← **غيرُ محسوم**
 *   - وما سوى ذلك ← **وصل** (كما يفترض التطبيقُ اليوم)
 *
 * و«غيرُ محسوم» يمتنع عن كلّ حكمٍ يتوقّف على الحدّ، في الطبقات كلّها، ويُقال
 * للقارئ عند الكلمة. وثمنُه معلن: كلُّ خطأٍ حقيقيٍّ عند علامةٍ وصلَ القارئُ عندها
 * يُمتنع عنه، حتّى يُثبت الاختبارُ النحويُّ ذو الصورتين الوصلَ.
 *
 * ملفٌّ خارج الملفّات المضمونة: لا يمسّ `public/tajweed-worker.js` ولا غيره.
 */

export type BoundaryState = 'waqf' | 'wasl' | 'undecided';

export interface BoundaryInput {
  /** عددُ كلمات الآية (بلا البسملة) */
  nWords: number;
  /** الكلماتُ التي بعدها علامةُ وقفٍ في الرسم (فهارسُ كلمات الآية) */
  marks?: Iterable<number>;
  /** الكلماتُ التي سُمع بعدها سكوت (سكتاتُ محرّك الحروف، بفهارس الآية) */
  heard?: Iterable<number>;
  /** أواخرُ الآيات داخل المقروء (في قراءة السورة أو المقطع) */
  ayahEnds?: Iterable<number>;
}

const valid = (n: number, i: unknown): i is number => typeof i === 'number' && Number.isInteger(i) && i >= 0 && i < n;

/**
 * حالةُ الحدّ **بعد** كلّ كلمة: `out[i]` حدُّ ما بين الكلمة `i` والتي تليها.
 * والكلمةُ الأخيرةُ وقفٌ بالضرورة (آخرُ المقروء).
 */
export function boundaryStates(inp: BoundaryInput): BoundaryState[] {
  const n = Number.isInteger(inp.nWords) && inp.nWords > 0 ? Math.min(inp.nWords, 100000) : 0;
  const out: BoundaryState[] = new Array(n).fill('wasl');
  for (const i of inp.marks ?? []) if (valid(n, i)) out[i] = 'undecided';
  // السماعُ وآخرُ الآية يحسمان: يغلبان العلامة
  for (const i of inp.ayahEnds ?? []) if (valid(n, i)) out[i] = 'waqf';
  for (const i of inp.heard ?? []) if (valid(n, i)) out[i] = 'waqf';
  if (n) out[n - 1] = 'waqf';
  return out;
}

/** حالةُ الحدّ بعد الكلمة `i`، وما خرج عن الآية فلا حدّ له. */
export function stateAfter(states: readonly BoundaryState[] | undefined, i: number): BoundaryState | undefined {
  if (!states || !Number.isInteger(i) || i < 0 || i >= states.length) return undefined;
  return states[i];
}

/**
 * الحدُّ الذي يتوقّف عليه موضعُ حكم، أو لا شيء إن كان داخلَ الكلمة:
 *   - موضعٌ ينتهي بآخر كلمته (إخفاءُ التنوين والنون الساكنة آخرَ الكلمة، الإظهار،
 *     القلقلةُ والمدُّ آخرَ الكلمة) ← الحدُّ بعد كلمته
 *   - إدغامٌ بغنّةٍ يبدأ بأوّل كلمته (النونُ في آخر ما قبلها) ← الحدُّ بعد الكلمة السابقة
 */
export function siteBoundaryIndex(site: {
  name?: string;
  wordIndex: number;
  atWordEnd?: boolean;
  atWordStart?: boolean;
}): number | null {
  if (site.name === 'idgham-ghunna' && site.atWordStart) return site.wordIndex > 0 ? site.wordIndex - 1 : null;
  if (site.atWordEnd) return site.wordIndex;
  return null;
}

/** ملخّصٌ لصحّة المحرّك: كم حكمًا توقّف على حدّ، وكم منها امتُنع عنه لأنّ الحدّ غيرُ محسوم */
export interface BoundaryHealth {
  /** مواضعُ أحكامٍ تتوقّف على حدّ (غنّة · مدّ · قلقلة · إظهار آخرَ الكلمة) */
  sites: number;
  /** منها عند حدٍّ غيرِ محسوم: لم يُحكم عليها */
  undecided: number;
  /** منها عند وقف: لا حكمَ للوصل فيها */
  waqf: number;
}

/**
 * ما تقرؤه طبقةُ القياس على الحروف من الحالة لموضعٍ يتوقّف على حدّ. لا تقرّر
 * الفجوةُ بين الرموز الحدَّ بعد اليوم: الحالةُ وحدها.
 *   - وقف ← الموضعُ عند وقف (`atPause` و`wordAtPause`)
 *   - وصل ← ليس عند وقف، إلّا أن يكون آخرَ المقروء (لا رمزَ بعده)
 *   - غيرُ محسوم ← لا وقفَ ولا وصل: يُمتنع (`undecided`)
 */
export function siteBoundaryFlags(
  state: BoundaryState | undefined,
  hasNextSymbol: boolean,
): { atPause: boolean; wordAtPause: boolean; undecided: boolean } {
  return {
    atPause: !hasNextSymbol || state === 'waqf',
    wordAtPause: state === 'waqf',
    undecided: state === 'undecided',
  };
}

/** مواضعُ الوقف للطبقة الطيفيّة من الحالة: الوقفُ وحده، وآخرُ المقروء */
export function stopsFromBoundary(states: readonly BoundaryState[], nWords: number): Set<number> {
  const out = new Set<number>();
  states.forEach((b, i) => {
    if (b === 'waqf') out.add(i);
  });
  if (nWords > 0) out.add(nWords - 1);
  return out;
}

/** نصُّ الامتناع عند حدٍّ غيرِ محسوم، يُقال للقارئ عند الكلمة لا صمتًا (أمرُ ٢٢:٠٠) */
export const UNDECIDED_NOTE: Record<string, string> = {
  ghunna: 'لم يُحكم على الغنّة — موضعُ وقفٍ محتمل',
  madd: 'لم يُحكم على المدّ — موضعُ وقفٍ محتمل',
  qalqala: 'لم يُحكم على القلقلة — موضعُ وقفٍ محتمل',
  izhar: 'لم يُحكم على الإظهار — موضعُ وقفٍ محتمل',
};

export const undecidedNote = (rule: string, word: string): string =>
  `${UNDECIDED_NOTE[rule] ?? 'لم يُحكم — موضعُ وقفٍ محتمل'}: «${word}». بعدها علامةُ وقفٍ ولم يُسمع سكوت، فقد تكون وقفتَ وقد تكون وصلت.`;

/**
 * الطبقةُ الطيفيّة (حين لا تحضر المحاذاةُ على الحروف) تمتنع حيث الحدُّ غيرُ محسوم:
 * ما بعده الحدّ، والغنّةُ التي قبلها الحدّ (الإدغامُ بغنّةٍ أوّلَ الكلمة).
 */
export function abstainAtUndecided<
  T extends { index: number; rule: string; word: string; verdict: string; state: string; note: string; boundary?: BoundaryState },
>(checks: T[], states: readonly BoundaryState[]): number {
  let n = 0;
  for (const r of checks) {
    const und = stateAfter(states, r.index) === 'undecided' || (r.rule === 'ghunna' && stateAfter(states, r.index - 1) === 'undecided');
    if (!und) continue;
    r.verdict = 'unknown';
    r.state = 'insufficient';
    r.boundary = 'undecided';
    r.note = undecidedNote(r.rule, r.word);
    n++;
  }
  return n;
}

/**
 * **طبقةُ التفخيم والترقيق في العامل تمتنع عند الحدّ غير المحسوم** (أمرُ صاحب المستودع،
 * ١٧ ديسمبر ٢٠٢٦، ٠٣:٠٥: «امتناعٌ فقط لا عتبةٌ جديدة»).
 *
 * العاملُ (`public/tajweed-worker.js`، تحت ضمان) يحكم على آخر مجموعةٍ صوتيّةٍ في الكلمة
 * بصورة الوصل ما لم يسمع سكتة، فيحكم عند علامة وقفٍ بلا سكوتٍ كأنّه وصل، والحالةُ
 * المشتركة تقول عن الحدّ نفسه: غيرُ محسوم. مثالُه الشاطري ٣٨:٦٥ ﴿مُنذِرٌ﴾: حُكم عليه
 * بالتفخيم، وقد وقف ورقّق، فالحكمُ كاذب بالسماع.
 *
 * والحالةُ تُبنى بعد رجوع العامل (من سكتاته المسموعة)، فلا يقرؤها العاملُ إلّا أن يقرّر
 * الحدَّ بنفسه، وذاك ما مُنع. فتُقرأ هنا، حيث تُبنى، على أحكام العامل بعد رجوعها،
 * ولا يُعدَّل العامل:
 *   - حكمٌ على آخر مجموعةٍ صوتيّةٍ في كلمتها والحدُّ بعدها غيرُ محسوم ← يُمتنع عنه
 *   - حكمٌ على لام اسم الجلالة والحدُّ قبل كلمتها غيرُ محسوم ← يُمتنع عنه
 *     (تفخيمُها بالابتداء بعد الوقف، وترقيقُها بعد كسرٍ في الوصل)
 * ولا يمسّ ما سوى ذلك: لا عتبة، ولا حكمَ جديد، ولا راءَ داخلَ الكلمة.
 *
 * `words` و`pos` بإحداثيّات طلب العامل (البسملةُ الجائزةُ في أوّله، `optional` كلمة)،
 * والحالةُ بفهارس كلمات الآية.
 */
export function emphasisAbstainAtUndecided<F extends { kind: string; word: number; pos?: number; letter?: string }>(
  flags: readonly F[],
  o: { states: readonly BoundaryState[]; optional: number; words: readonly [number, number][]; taf?: string },
): { kept: F[]; abstained: F[] } {
  const kept: F[] = [];
  const abstained: F[] = [];
  const opt = Number.isInteger(o.optional) && o.optional > 0 ? o.optional : 0;
  for (const f of flags) {
    if (f.kind !== 'tafkheem' || !Number.isInteger(f.word) || !o.words[f.word]) {
      kept.push(f);
      continue;
    }
    const wi = f.word - opt;
    const [, end] = o.words[f.word];
    let lastGroup = true;
    if (typeof f.pos === 'number' && Number.isInteger(f.pos) && o.taf) {
      for (let q = f.pos + 1; q < end && q < o.taf.length; q++) if (o.taf[q] !== '.') lastGroup = false;
    }
    const allah = f.letter === 'ل';
    const und = allah
      ? stateAfter(o.states, wi - 1) === 'undecided'
      : lastGroup && stateAfter(o.states, wi) === 'undecided';
    (und ? abstained : kept).push(f);
  }
  return { kept, abstained };
}
