// TAHQĪQ — واجهة محرّك السماع (quran-asr-tiny) وإسنادُ كلماته إلى كلمات الآية
//
// العاملُ نفسه (public/quran-asr-worker.js) منقولٌ من «تدبّر» بلا تغيير: نموذج
// Conformer-CTC مدرَّبٌ على القرآن وحده، ١٩ م.ب، يُخرج حروفَ ما تُلي وأزمنتَها.
// وفائدتُه على Whisper ثلاثةُ أوجه:
//   ١) لا يهذي: مفرداتُه ٢٩ حرفًا لا كلماتٍ، فلا يخترع كلامًا عربيًّا سليم
//      المبنى فاسد المعنى كما كان يفعل في ﴿الٓمٓ﴾ والبقرة ٢.
//   ٢) يُسأل سؤالًا مغلقًا: حيث خالف المسموعُ الآيةَ يُقاس احتمالُ كلمات الآية
//      نفسِها على تلك الإطارات (regions)، فيُفرَّق بين خطأ القارئ وخطأ النموذج.
//   ٣) أزمنةُ الكلمات من المحاذاة القسرية لا من قياس الطاقة، و١٩ م.ب بدل ٢٤١.
//
// وهذه الواجهة تُشغّله من الخيط الرئيس (عاملٌ كلاسيكيّ لا عاملٌ داخل عامل)، ثم
// تُسنِد كلماته المسموعة إلى كلمات الآية بمحاذاةٍ على مستوى الكلمة، فتخرج لكل
// كلمةٍ من الآية حدودُها في الصوت — أو لا شيء إن لم تُتل.

import { recitationPieces } from './audio';
import { HEARD, answerMatchesQuranWord } from './rasm';

/** كلمةٌ كما سمعها النموذج — start/end بعيّنات الصوت الذي أُعطيَه */
export interface AsrWord {
  text: string;
  start: number;
  end: number;
  conf?: number;
}

/** موضعٌ خالف فيه المسموعُ الآية، وجوابُ النموذج عنه */
export interface AsrRegion {
  /** كلمات الآية في هذا الموضع */
  expected: string;
  /** ما سُمع مكانها */
  heard: string;
  /** بعدُ كلمات الآية عن أفضل ما وجده النموذج، لكل إطار (باللوغاريتم) */
  gap: number;
  /** قَبِلَ النموذج أن كلمات الآية هي ما في الصوت (خطأُ قراءةٍ منه لا من القارئ) */
  accepted: boolean;
}

/** كلماتٌ زائدة قيلت بين كلمتين من الآية، سُمعت كلٌّ منهما لفظَها */
export interface AsrExtra {
  /** موضعُها: بعد كلمة الآية رقم (بترتيب النصّ المُعطى) */
  after: number;
  words: AsrWord[];
}

export interface AsrResult {
  /** المسموع موجَّهًا بالآية: كلماتُها حيث دلّ الصوتُ عليها، وما سُمع حيث خالف */
  text: string;
  /** المسموع كما كتبه النموذج بلا توجيه — به يُعرَف أهو هذه الآية أم غيرُها أم كلامٌ عاديّ */
  raw: string;
  words: AsrWord[];
  regions: AsrRegion[];
  extras: AsrExtra[];
  /** متوسّط ثقة النموذج في الحروف التي كتبها (٠–١) */
  confidence: number;
  frames: number;
  ms?: { feat: number; infer: number };
}

/* ───────────────────────── الجزء الخالص: نصُّ النموذج ───────────────────────── */

const SPACE = 30;
const TOKENS = ['', 'ء', 'ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي', ' '];
const TOKEN_SET = new Set(TOKENS.slice(1, SPACE));
const FOLD: Record<string, string> = {
  'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ٲ': 'ا', 'ٳ': 'ا',
  'ى': 'ي', 'ئ': 'ي', 'ے': 'ي', 'ی': 'ي',
  'ؤ': 'و', 'ة': 'ه', 'ک': 'ك',
};

/** علامةٌ لا حرف: حركة، أو تطويل، أو رمزُ وقف، أو رقمُ آية */
function isMark(c: string): boolean {
  const o = c.codePointAt(0) ?? 0;
  return (
    (o >= 0x064b && o <= 0x065f) ||
    o === 0x0670 ||
    (o >= 0x06d6 && o <= 0x06ed) ||
    o === 0x0640 ||
    o === 0x200f ||
    o === 0x06de ||
    (o >= 0x0660 && o <= 0x0669)
  );
}

/**
 * كلماتُ النصّ كما عُلِّم النموذجُ أن يكتبها (code/quran_asr/text.py): حروفٌ
 * مجرَّدة، وتُوحَّد صورُ الهمزة والألف والياء. وما جاء منها حرفًا واحدًا («ا»
 * أو «ي» مفصولًا في الرسم) يُضمّ إلى ما قبله — فهو من كلمته لا كلمةً.
 *
 * `src[k]` موضعُ الكلمة الناتجة في النصّ الأصل، فتُردّ الحدودُ إلى كلمة الآية.
 */
export function modelWords(text: string, src?: number[]): string[] {
  const out: string[] = [];
  let i = -1;
  for (const w of String(text ?? '').replace(/ /g, ' ').split(/\s+/)) {
    i++;
    let n = '';
    for (const c of w) {
      if (isMark(c)) continue;
      const f = FOLD[c] ?? c;
      if (TOKEN_SET.has(f)) n += f;
    }
    if ((n === 'ا' || n === 'ي') && out.length) out[out.length - 1] += n;
    else if (n) {
      out.push(n);
      if (src) src.push(i);
    }
  }
  return out;
}

export interface AsrSpan {
  startMs: number;
  endMs: number;
}

/** تقاربُ كلمتين حرفًا بحرف (٠–١) — مسافةُ التحرير مقسومةً على الأطول */
function letterSimilarity(a: string, b: string): number {
  const n = a.length;
  const m = b.length;
  if (!n || !m) return 0;
  let prev = Array.from({ length: m + 1 }, (_, j) => j);
  let cur = new Array<number>(m + 1);
  for (let i = 1; i <= n; i++) {
    cur[0] = i;
    for (let j = 1; j <= m; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    [prev, cur] = [cur, prev];
  }
  return 1 - prev[m] / Math.max(n, m);
}

/**
 * أدنى تقاربٍ تُسنَد به كلمةٌ مسموعة إلى كلمةٍ من الآية لم تُطابقها.
 *
 * فالمحاذاةُ وحدها تُقابل أيَّ كلمةٍ بأيّ كلمة — فكانت ﴿ذَٰلِكَ ٱلۡكِتَٰبُ…﴾ تأخذ
 * حدودَها من «سلام عليكم كيف حالكم»! فلا يُسنَد إلا ما قارب لفظَها: «فيها» في
 * موضع ﴿فِيهِ﴾ خطأُ تلاوةٍ يُقاس زمنُه ويُشخَّص، و«سلام» في موضع ﴿ذَٰلِكَ﴾ ليس
 * منها، فتعود الأزمنةُ إلى قياس الصوت ويُحكم بالنصّ أنها لم تُقرأ.
 */
const MAP_SIMILARITY = 0.6;

/**
 * إسنادُ كلمات المسموع إلى كلمات الآية.
 *
 * محاذاةٌ على مستوى الكلمة كالتي في العامل: كلماتُ الآية قبل ما سُمع وبعده لا
 * تُحسب خطأً (المتعلّم قد يقرأ بعضَ الآية)، وكلُّ زوجٍ قابلَ صاحبَه — تطابقًا أو
 * إبدالًا — تأخذ فيه كلمةُ الآية حدودَ الصوت الذي قيلت فيه. وما لم يُقابله شيءٌ
 * فلا حدَّ له: لم يُتلَ، فيُعرَف أنه «لم يُسمع» بدل أن يُخترع له زمن.
 */
export function mapAsrToTarget(
  targetWords: string[],
  heard: AsrWord[],
  sampleRate: number,
  durationMs: number,
): { spans: (AsrSpan | null)[]; confs: (number | null)[]; matched: number } {
  const spans: (AsrSpan | null)[] = targetWords.map(() => null);
  /** ثقةُ النموذج في حروف الكلمة حيث كتبها — لا تقديرٌ من الطاقة */
  const confs: (number | null)[] = targetWords.map(() => null);
  const src: number[] = [];
  const norm = modelWords(targetWords.join(' '), src);
  const n = norm.length;
  const m = heard.length;
  if (!n || !m) return { spans, confs, matched: 0 };

  const D: Float64Array[] = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  for (let j = 1; j <= m; j++) D[0][j] = j;
  for (let i = 1; i <= n; i++) {
    D[i][0] = 0; // كلماتُ الآية قبل ما سُمع: بلا ثمن
    for (let j = 1; j <= m; j++) {
      const same = norm[i - 1] === heard[j - 1].text;
      D[i][j] = Math.min(D[i - 1][j - 1] + (same ? 0 : 1), D[i - 1][j] + 1, D[i][j - 1] + 1);
    }
  }
  let i = 0;
  let best = Infinity;
  for (let k = 0; k <= n; k++) if (D[k][m] < best || (D[k][m] === best && k > i)) { best = D[k][m]; i = k; }

  const toMs = (s: number) => Math.max(0, Math.min(durationMs, (s / sampleRate) * 1000));
  const pairs: [number, AsrWord][] = [];
  let j = m;
  while (j > 0) {
    const same = i > 0 && norm[i - 1] === heard[j - 1].text;
    if (i > 0 && D[i][j] === D[i - 1][j - 1] + (same ? 0 : 1)) {
      if (same || letterSimilarity(norm[i - 1], heard[j - 1].text) >= MAP_SIMILARITY) {
        pairs.push([src[i - 1], heard[j - 1]]);
      }
      i--;
      j--;
    } else if (i > 0 && D[i][j] === D[i - 1][j] + 1) i--; // كلمةٌ من الآية لم تُسمع
    else j--; // كلمةٌ زائدة في المسموع
  }

  let matched = 0;
  for (const [t, w] of pairs) {
    if (t == null || t < 0 || t >= spans.length) continue;
    const startMs = toMs(w.start);
    const endMs = Math.max(startMs, toMs(w.end));
    const cur = spans[t];
    // قد تُسنَد كلمتان من المسموع إلى كلمةٍ واحدة من الآية: تُجمع حدودُهما
    spans[t] = cur ? { startMs: Math.min(cur.startMs, startMs), endMs: Math.max(cur.endMs, endMs) } : { startMs, endMs };
    if (typeof w.conf === 'number' && Number.isFinite(w.conf)) {
      const c = confs[t];
      confs[t] = c == null ? w.conf : Math.min(c, w.conf);
    }
    if (!cur) matched++;
  }
  return { spans, confs, matched };
}

/* ───────────────────────── العامل: التحميل والتفريغ ───────────────────────── */

export type AsrStatus = 'idle' | 'loading' | 'ready' | 'error';

type Pending = {
  resolve: (r: AsrResult) => void;
  reject: (e: Error) => void;
};

let worker: Worker | null = null;
let readiness: Promise<boolean> | null = null;
let status: AsrStatus = 'idle';
let seq = 0;
const pending = new Map<number, Pending>();
let onProgress: ((p: { loaded: number; total: number }) => void) | null = null;

/** هل محرّك السماع جاهزٌ في هذه الجلسة؟ */
export function quranAsrStatus(): AsrStatus {
  return status;
}

function failAll(message: string): void {
  for (const [, p] of pending) p.reject(new Error(message));
  pending.clear();
}

/**
 * تنزيلُ النموذج وتهيئتُه (مرّةً واحدة، ثم من مخزن المتصفّح فيعمل بلا إنترنت).
 * يُرجع false إن تعذّر — فيعود التطبيق إلى Whisper كما كان.
 */
export function loadQuranAsr(progress?: (p: { loaded: number; total: number }) => void): Promise<boolean> {
  if (progress) onProgress = progress;
  if (readiness) return readiness;
  readiness = new Promise<boolean>((resolve) => {
    if (typeof window === 'undefined' || typeof Worker === 'undefined') {
      status = 'error';
      resolve(false);
      return;
    }
    let w: Worker;
    try {
      w = new Worker('/quran-asr-worker.js'); // كلاسيكيّ: فيه importScripts
    } catch (e) {
      console.warn('[TAHQIQQ] quran-asr worker unavailable:', e);
      status = 'error';
      resolve(false);
      return;
    }
    status = 'loading';
    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      status = 'error';
      try {
        w.terminate();
      } catch {
        /* noop */
      }
      worker = null;
      readiness = null;
      resolve(false);
    }, 180_000); // تنزيلُ ١٩ م.ب على شبكةٍ بطيئة

    w.onmessage = (ev: MessageEvent<any>) => {
      const msg = ev.data;
      if (!msg) return;
      if (msg.type === 'progress') {
        onProgress?.({ loaded: msg.loaded ?? 0, total: msg.total ?? 0 });
        return;
      }
      if (msg.type === 'ready') {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        worker = w;
        status = 'ready';
        resolve(true);
        return;
      }
      if (msg.type === 'result') {
        const p = pending.get(msg.id);
        if (!p) return;
        pending.delete(msg.id);
        p.resolve({
          text: String(msg.text ?? ''),
          raw: String(msg.raw ?? msg.text ?? ''),
          words: Array.isArray(msg.words) ? msg.words : [],
          regions: Array.isArray(msg.regions) ? msg.regions : [],
          extras: Array.isArray(msg.extras) ? msg.extras : [],
          confidence: Number(msg.confidence ?? 0),
          frames: Number(msg.frames ?? 0),
          ms: msg.ms,
        });
        return;
      }
      if (msg.type === 'error') {
        const p = msg.id != null ? pending.get(msg.id) : undefined;
        if (p) {
          pending.delete(msg.id);
          p.reject(new Error(String(msg.message ?? 'asr error')));
          return;
        }
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          status = 'error';
          console.warn('[TAHQIQQ] quran-asr load failed:', msg.message);
          worker = null;
          readiness = null;
          resolve(false);
        }
      }
    };
    w.onerror = (e) => {
      console.warn('[TAHQIQQ] quran-asr worker error:', e?.message ?? e);
      failAll(e?.message ?? 'worker error');
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        status = 'error';
        try {
          w.terminate();
        } catch {
          /* noop */
        }
        worker = null;
        readiness = null;
        resolve(false);
      }
    };
    w.postMessage({ type: 'load' });
  });
  return readiness;
}

/**
 * تفريغُ تسجيلٍ طويل قطعةً قطعة — منقولٌ عن `quranModelDecodeLong` في «تدبّر».
 *
 * وهذا ما كان ناقصًا: كنتُ أُرسل التسجيل كلَّه دفعةً واحدة، فيفقد النموذجُ
 * كلماتٍ في الطويل. مقيسٌ على تلاوة صاحب التطبيق للفاتحة (٣٥ ث) في متصفّحٍ
 * حقيقيّ: ١٩ كلمةً من ٢٩ بلا تقطيع — و﴿مَٰلِكِ يَوْمِ ٱلدِّينِ﴾ تسقط كلُّها،
 * و﴿إِيَّاكَ نَعْبُدُ﴾ تنضمّ إلى ما قبلها «الرحيمكاياك». ثم يُحسب ذلك على
 * القارئ «كلماتٌ لم تُسمع»! فيُقطَّع عند سكتاته، ويُعطى كلُّ قطعةٍ نصفَ ثانية
 * من جارتيها سياقًا، وتُؤخذ الكلماتُ التي **وسطُها** داخل القطعة — فتُسمع
 * الكلمةُ عند الحدّ كاملةً مرّةً واحدة.
 */
export async function quranAsrDecodeLong(
  samples: Float32Array,
  expected?: string,
  live?: boolean,
): Promise<AsrResult | null> {
  const cuts = recitationPieces(samples);
  if (cuts.length <= 2) {
    const one = await quranAsrDecode(samples, expected, live);
    return one && !live ? relistenGaps(samples, one, expected) : one;
  }
  const pad = Math.round(0.5 * 16000);
  const words: AsrWord[] = [];
  const raws: string[] = [];
  const regions: AsrRegion[] = [];
  const extras: AsrExtra[] = [];
  let sure = 0;
  let n = 0;
  let frames = 0;
  const firsts: number[] = [];
  for (let j = 0; j + 1 < cuts.length; j++) {
    if (j) firsts.push(words.length);
    const a = cuts[j];
    const z = cuts[j + 1];
    const a0 = Math.max(0, a - pad);
    const z0 = Math.min(samples.length, z + pad);
    const r = await quranAsrDecode(samples.slice(a0, z0), expected, live);
    if (!r) return null;
    for (const w of r.words) {
      const mid = a0 + (w.start + w.end) / 2;
      if (mid >= a && mid < z) words.push({ ...w, start: a0 + w.start, end: a0 + w.end });
    }
    if (r.raw) raws.push(r.raw);
    regions.push(...r.regions);
    // «تدبّر» لا يجمع extras في الطويل؛ وتُجمع هنا لأنها تُعرَض للقارئ، وموضعُها
    // (`after`) بفهرس النصّ المُعطى وهو واحدٌ لكل قطعة، فالجمعُ متّسق.
    extras.push(...r.extras);
    if (r.confidence) {
      sure += r.confidence;
      n++;
    }
    frames += r.frames;
  }
  joinSplitWords(words, firsts, expected);
  const joined: AsrResult = {
    text: words.map((w) => w.text).join(' '),
    raw: raws.join(' '),
    words,
    regions,
    extras,
    confidence: n ? sure / n : 0,
    frames,
  };
  return live ? joined : relistenGaps(samples, joined, expected);
}

/**
 * كلمةٌ قطعها حدُّ القطعة نصفين.
 *
 * مقيسٌ على تلاوة صاحب التطبيق للفاتحة بلا ﴿ٱلصِّرَٰطَ﴾ في الآية السادسة: وقع
 * حدُّ القطعة في ﴿صِرَٰطَ﴾ الآية السابعة عند سكون الطاء، فكُتبت «صر» في قطعةٍ
 * و«ط» في التي بعدها — فلم تُطابَق كلمةً من الآية، وقِيل للقارئ إنه تركها
 * «كلمةً ناقصة» وقد قرأها.
 *
 * فتُوصَل الكلمتان عند الحدّ إذا تقاربتا، ولم تكن واحدةٌ منهما وحدها كلمةً من
 * الآية، وكانتا معًا كلمةً منها. ولا يُوصَل غيرُ ذلك، فلا تُخفى كلمةٌ زائدة.
 */
const SPLIT_GAP_S = 0.6;
export function joinSplitWords(words: AsrWord[], firsts: number[], expected?: string): void {
  if (!expected) return;
  const ayah = expected.replace(/[\u200A\u2060\u200C\uFEFF]/g, "").split(/\s+/).filter(Boolean);
  const isWord = (t: string) => ayah.some((q) => answerMatchesQuranWord(q, t, HEARD));
  for (let k = firsts.length - 1; k >= 0; k--) {
    const b = firsts[k];
    if (b <= 0 || b >= words.length) continue;
    const L = words[b - 1];
    const R = words[b];
    if (R.start - L.end > SPLIT_GAP_S * 16000) continue;
    if (isWord(L.text) || isWord(R.text) || !isWord(L.text + R.text)) continue;
    const conf = L.conf != null && R.conf != null ? Math.min(L.conf, R.conf) : L.conf ?? R.conf;
    words.splice(b - 1, 2, { ...L, text: L.text + R.text, end: R.end, ...(conf != null ? { conf } : {}) });
  }
}

/**
 * إعادةُ السماع حيث سكت النموذجُ عن كلامٍ مسموع.
 *
 * مقيسٌ على تلاوة صاحب التطبيق للفاتحة (٣٥ ث، فيها زيادةُ مدّ): وقعت
 * ﴿ٱلرَّحۡمَـٰنِ ٱلرَّحِیمِ﴾ و﴿مَـٰلِكِ یَوۡمِ ٱلدِّینِ﴾ في قطعةٍ واحدة، فلم يكتب
 * النموذجُ منها إلا «ملك يوم الدين» — وأُسمِع الثوانيَ ٨ إلى ١١٫٧ وحدها فكتب
 * «الرحمن الرحيم» بثقة ٠٫٩٢. فقِيل للقارئ «كلمةٌ ناقصة» وقد قرأها، وأكّد ذلك.
 *
 * فبين كلّ كلمتين مسموعتين بينهما فجوةٌ طويلة **فيها صوتُ كلامٍ** يُعاد السماعُ
 * إلى تلك الفجوة وحدها، وتُضاف الكلماتُ التي يكتبها النموذجُ فيها. وهذا لا يخترع
 * شيئًا: إن لم يكتب النموذجُ شيئًا بقيت الفجوةُ كما هي، والموجِّهُ لا يضع كلمةً
 * من الآية إلا بين كلمتين سمعهما. وأمّا الكلمةُ التي تركها القارئ حقًّا فلا صوتَ
 * في موضعها، فلا يُعاد السماعُ إليه أصلًا، وتبقى «ناقصة».
 */
const GAP_MIN_S = 1.0;
const GAP_VOICED_S = 0.5;
const GAP_PAD_S = 0.3;
export async function relistenGaps(samples: Float32Array, r: AsrResult, expected?: string): Promise<AsrResult> {
  if (r.words.length < 2) return r;
  const sr = 16000;
  const voiced = voicedFrames(samples);
  const per = sr / VOICE_FRAME;
  const added: AsrWord[] = [];
  for (let k = 0; k + 1 < r.words.length; k++) {
    const a = r.words[k].end;
    const z = r.words[k + 1].start;
    if (z - a < GAP_MIN_S * sr) continue;
    let v = 0;
    for (let f = Math.floor(a / VOICE_FRAME); f < Math.min(voiced.length, Math.floor(z / VOICE_FRAME)); f++) if (voiced[f]) v++;
    if (v / per < GAP_VOICED_S) continue;
    // الفجوةُ وحدها: مقيسٌ أنّ ضمّ الكلمتين المسموعتين إليها يُسقط ما بينهما
    // مرّةً أخرى (﴿صِرَٰطَ﴾ في الفاتحة بلا ﴿ٱلصِّرَٰطَ﴾ قبلها)
    const a0 = Math.max(0, Math.round(a - GAP_PAD_S * sr));
    const z0 = Math.min(samples.length, Math.round(z + GAP_PAD_S * sr));
    const again = await quranAsrDecode(samples.slice(a0, z0), expected, false);
    if (!again) continue;
    const here: AsrWord[] = [];
    for (const w of again.words) {
      if (!w.text.trim()) continue;
      const mid = a0 + (w.start + w.end) / 2;
      if (mid > a && mid < z) here.push({ ...w, start: a0 + w.start, end: a0 + w.end });
    }
    // ويكتب ﴿صِرَٰطَ﴾ «صر ط» حين يمدّ القارئ ألفها: تُوصَل كما عند حدّ القطعة
    joinSplitWords(here, here.map((_, i) => i).slice(1), expected);
    added.push(...here);
  }
  if (!added.length) return r;
  const words = [...r.words, ...added].sort((x, y) => x.start - y.start);
  return { ...r, words, text: words.map((w) => w.text).join(' ') };
}

/** إطاراتُ الكلام (١٠ م.ث): فوق ربعِ المسافة بين أهدأ التسجيل وأعلاه — كعتبة التقطيع */
const VOICE_FRAME = 160;
export function voicedFrames(x: Float32Array): Uint8Array {
  const nf = Math.floor(x.length / VOICE_FRAME);
  const out = new Uint8Array(nf);
  if (nf < 4) return out;
  const le = new Float32Array(nf);
  for (let i = 0; i < nf; i++) {
    let e = 0;
    for (let k = 0; k < VOICE_FRAME; k++) e += x[i * VOICE_FRAME + k] * x[i * VOICE_FRAME + k];
    le[i] = Math.log(e / VOICE_FRAME + 1e-10);
  }
  const sorted = Array.from(le).sort((p, q) => p - q);
  const lo = sorted[Math.floor(nf * 0.1)];
  const hi = sorted[Math.floor(nf * 0.95)];
  const th = lo + 0.25 * (hi - lo);
  for (let i = 0; i < nf; i++) out[i] = le[i] > th ? 1 : 0;
  return out;
}

/**
 * إسقاطُ ضجيج الذيل — منقولٌ عن `dropTrailingNoise` في «تدبّر».
 *
 * بعد آخرِ كلمةٍ من الآية قد يكتب النموذجُ كلمةً ليست منها حيث لا يكاد يكون
 * صوت: نفَسٌ، أو نقرةٌ، أو ضجيجُ الغرفة. فلا تُحسب على القارئ «كلمةً زائدة».
 * وشرطُه: أن تكون آخرُ كلمات الآية قد سُمعت قبلها، وأن تكون الكلمةُ خافتةً
 * (ربعَ مستوى الكلام) أو النموذجُ غيرَ واثقٍ منها.
 */
export function dropTrailingNoise(r: AsrResult, samples: Float32Array, expectedWords: string[]): AsrResult {
  if (!r.words.length || !expectedWords.length) return r;
  const last = expectedWords[expectedWords.length - 1];
  const rms = (w: AsrWord) => {
    const a = Math.max(0, w.start);
    const z = Math.min(samples.length, w.end);
    let e = 0;
    for (let i = a; i < z; i++) e += samples[i] * samples[i];
    return Math.sqrt(e / Math.max(1, z - a));
  };
  const levels = r.words.map(rms).sort((x, y) => x - y);
  const speech = levels[levels.length >> 1] ?? 0;
  let end = r.words.length;
  while (end > 1) {
    const w = r.words[end - 1];
    if (answerMatchesQuranWord(last, w.text, HEARD)) break;
    if (expectedWords.some((a) => answerMatchesQuranWord(a, w.text, HEARD))) break;
    // ولا يُسقط شيءٌ حتى تُسمع آخرُ كلمات الآية
    if (!r.words.slice(0, end - 1).some((p) => answerMatchesQuranWord(last, p.text, HEARD))) break;
    if (!(rms(w) < 0.25 * speech || (w.conf != null && w.conf < 0.6))) break;
    end--;
  }
  if (end === r.words.length) return r;
  const words = r.words.slice(0, end);
  return { ...r, words, text: words.map((w) => w.text).join(' ') };
}

/**
 * تفريغُ مقطعٍ (١٦ ك.هرتز) موجَّهًا بنصّ الآية إن أُعطي.
 * `live`: مقطعٌ لم تنته تلاوتُه — فلا يُسأل النموذجُ عن كلمةٍ على طرفه.
 */
export async function quranAsrDecode(
  samples: Float32Array,
  expected?: string,
  live?: boolean,
): Promise<AsrResult | null> {
  if (!(await loadQuranAsr())) return null;
  const w = worker;
  if (!w) return null;
  const id = ++seq;
  const copy = samples.slice();
  return new Promise<AsrResult>((resolve, reject) => {
    pending.set(id, { resolve, reject });
    w.postMessage({ type: 'decode', id, samples: copy, expected, live }, [copy.buffer]);
  });
}
