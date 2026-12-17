// TAHQĪQ — واجهة محرّك السماع الذكي من الخيط الرئيس
//
// تُشغِّل التحليلَ الكامل وتنزيلَ النموذج والتفريغَ اللحظي في عاملٍ (Web Worker)
// إن أمكن — فلا يتجمّد الخيط الرئيس أثناء التعرّف على الكلام، ويمكن الاستماع
// أثناء التسجيل نفسه. وإن تعذّر العامل (متصفّح قديم، أو فشل التحميل) عادت إلى
// التشغيل في الخيط نفسه كما كان — الوظيفة واحدة، والعامل تحسينٌ لا شرط.
//
// التقييم اللحظي (fast) والعرض التجريبي لا يحتاجان النموذج فيُنفَّذان في الخيط
// مباشرةً (عشرات الملّي ثانية) ولا ينتظران طابور العامل.

import type { AlignHooks, AlignInput, AlignOpts } from './alignment';
import { ctcForcedAlign } from './char-align';
import {
  checkHarakat,
  harakatLogprobs,
  harakatPieces,
  harakatRequestFor,
  harakatSkipReason,
  harakatStatus,
  HARAKAT_LEAD_MS,
  loadHarakat,
  type HarakatOutcome,
  type HarakatResult,
} from './harakat';
import { findRuleSites, measureSites, type SiteMeasure } from './rule-measure';
import { boundaryStates, emphasisAbstainAtUndecided } from './boundary';
import { findRaaSites, measureEmphasis, type EmphasisMeasure } from './emphasis';
import { raaExpectOf } from './tajweed';
import { dropTrailingNoise, loadQuranAsr, quranAsrDecode, quranAsrDecodeLong, quranAsrStatus, type AsrResult } from './quran-asr';
import type { AlignmentResult, ModelSize } from './types';
import type { EngineRequest, EngineResponse } from './engine.worker';

type Pending = {
  resolve: (v: any) => void;
  reject: (e: Error) => void;
  hooks?: AlignHooks;
  onProgress?: (p: { file: string; progress: number }) => void;
};

let worker: Worker | null | undefined; // undefined = لم يُجرَّب بعد
let ready: Promise<boolean> | null = null;
let seq = 0;
const pending = new Map<number, Pending>();

function failAll(message: string): void {
  for (const [, p] of pending) p.reject(new Error(message));
  pending.clear();
}

/** إنشاء العامل مع مصافحةٍ قصيرة: إن لم يُجب في مهلته عُدّ متعذّرًا */
function ensureWorker(): Promise<boolean> {
  if (ready) return ready;
  ready = new Promise<boolean>((resolve) => {
    if (typeof window === 'undefined' || typeof Worker === 'undefined') {
      worker = null;
      resolve(false);
      return;
    }
    let w: Worker;
    try {
      w = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' });
    } catch (e) {
      console.warn('[TAHQIQQ] engine worker unavailable → in-thread:', e);
      worker = null;
      resolve(false);
      return;
    }
    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      window.clearInterval(pinger);
      console.warn('[TAHQIQQ] engine worker did not answer → in-thread');
      try {
        w.terminate();
      } catch {
        /* noop */
      }
      worker = null;
      resolve(false);
    }, 8000);
    // تُعاد المصافحة حتى يُجيب (الرسالة الأولى قد تسبق تهيئة العامل في بعض المتصفحات)
    const pinger = window.setInterval(() => {
      if (settled) {
        window.clearInterval(pinger);
        return;
      }
      w.postMessage({ type: 'ping', id: 0 } satisfies EngineRequest);
    }, 400);
    w.onmessage = (ev: MessageEvent<EngineResponse>) => {
      const m = ev.data;
      if (!m) return;
      if (m.type === 'pong') {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          window.clearInterval(pinger);
          worker = w;
          resolve(true);
        }
        return;
      }
      const p = pending.get(m.id);
      if (!p) return;
      switch (m.type) {
        case 'progress':
          p.onProgress?.({ file: m.file, progress: m.progress });
          break;
        case 'stage':
          p.hooks?.stage(m.text);
          break;
        case 'model':
          p.hooks?.model?.({ status: m.status, progress: m.progress, message: m.message });
          break;
        case 'done':
          pending.delete(m.id);
          p.resolve(m.result ?? m.text ?? undefined);
          break;
        case 'error':
          pending.delete(m.id);
          p.reject(new Error(m.message));
          break;
      }
    };
    w.onerror = (e) => {
      console.warn('[TAHQIQQ] engine worker error:', e?.message ?? e);
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        window.clearInterval(pinger);
        worker = null;
        resolve(false);
      }
      // عاملٌ معطوب: تُرفض طلباته المعلَّقة ويُعاد المحاولة في الخيط لاحقًا
      failAll(e?.message ?? 'worker error');
      try {
        w.terminate();
      } catch {
        /* noop */
      }
      worker = null;
      ready = null;
    };
    w.postMessage({ type: 'ping', id: 0 } satisfies EngineRequest);
  });
  return ready;
}

function send<T>(req: EngineRequest, p: Omit<Pending, 'resolve' | 'reject'>, transfer?: Transferable[]): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const w = worker;
    if (!w) {
      reject(new Error('no worker'));
      return;
    }
    pending.set(req.id, { ...p, resolve, reject });
    if (transfer?.length) w.postMessage(req, transfer);
    else w.postMessage(req);
  });
}

/**
 * محرّك السماع (quran-asr-tiny) — يُشغَّل **من الخيط الرئيس** في عاملٍ خاصّ به.
 *
 * ولم يُجعل داخل عامل التحليل لأنه عاملٌ كلاسيكيّ (فيه importScripts) وإنشاءُ
 * عاملٍ داخل عاملٍ لا يُعتمد عليه في كلّ المتصفّحات (ولا سيّما على الهاتف).
 * فيُستمع هنا أولًا، ثم تُمرَّر نتيجةُ السماع بياناتٍ جاهزة إلى عامل التحليل.
 */
async function listen(
  samples: Float32Array,
  expected: string,
  hooks: AlignHooks,
): Promise<AsrResult | null> {
  try {
    if (quranAsrStatus() !== 'ready') {
      hooks.stage('تهيئة محرّك السماع (١٩ م.ب، مرّةً واحدة)…');
      hooks.model?.({ status: 'loading', progress: 0 });
      const ok = await loadQuranAsr((p) =>
        hooks.model?.({ status: 'loading', progress: p.total ? p.loaded / p.total : 0 }),
      );
      if (!ok) {
        hooks.model?.({ status: 'error', message: 'تعذّر محرّك السماع' });
        return null;
      }
      hooks.model?.({ status: 'ready', progress: 1 });
    }
    hooks.stage('الاستماع إلى التلاوة…');
    // قطعةً قطعة: التسجيلُ الطويل تسقط منه كلماتٌ لو أُرسل دفعةً واحدة
    const r = await quranAsrDecodeLong(samples, expected);
    // ثم لا يُحسب نفَسٌ ولا نقرةٌ بعد آخر كلمةٍ «كلمةً زائدة»
    return r ? dropTrailingNoise(r, samples, expected.split(/\s+/).filter(Boolean)) : null;
  } catch (e: any) {
    console.warn('[TAHQIQQ] quran-asr listen failed → Whisper:', e);
    return null;
  }
}

/**
 * حكمُ الحروف والحركات (tajweed-v2) — في عاملٍ خاصٍّ من الخيط الرئيس كذلك.
 *
 * ولا يُطلب إلا على آيةٍ واحدة بعينها ولها مرجعٌ صوتيّ: فالسورةُ كلُّها تسجيلٌ
 * واحدٌ لا يُقابَل بنصٍّ صوتيّ واحد، وثمانيُ آياتٍ من المصحف لا مرجعَ لها بعد.
 */
async function judgeLetters(
  samples: Float32Array,
  opts: AlignOpts,
  hooks: AlignHooks,
): Promise<HarakatOutcome> {
  /**
   * كلُّ إخفاقٍ هنا يُرجع **سببَه**، ولا يُرجع null صامتًا.
   *
   * كان يُرجع null في ستّة مواضع، فتصل النتيجةُ بلا حقل `harakat` فلا تُعرض
   * لوحةُ الحروف أصلًا — فتمرّ التلاوةُ وفيها لحنٌ جليّ ويُقال للقارئ إنها
   * صحيحة، ولا يدري أنّ الفحص لم يجرِ. وهذا أسوأُ من ألّا يكون الفحصُ موجودًا.
   */
  const pre = harakatSkipReason({
    harakatCheck: opts.harakatCheck,
    ayahText: opts.ayahText,
    riwayah: opts.riwayah,
    scope: opts.target.key.split(':')[1],
  });
  if (pre) return pre;
  try {
    const req = await harakatRequestFor(opts.target, opts.ayahText ?? '');
    if (!req) return { skipped: 'noref', reason: 'لم يُبنَ لهذه الآية مرجعٌ صوتيٌّ بعد.' };
    if (harakatStatus() !== 'ready') {
      hooks.stage('تهيئة محرّك الحروف والحركات (٢٣ م.ب، مرّةً واحدة)…');
      hooks.model?.({ status: 'loading', progress: 0 });
      const ok = await loadHarakat((p) => hooks.model?.({ status: 'loading', progress: p.total ? p.loaded / p.total : 0 }));
      if (!ok) {
        return {
          skipped: 'failed',
          reason: 'تعذّر تنزيلُ نموذج الحروف (٢٣ م.ب) أو تشغيلُه على هذا الجهاز — فلم تُفحص حروفُك ولا حركاتُك.',
        };
      }
    }
    hooks.stage('فحصُ الحروف والحركات…');
    const r = await checkHarakat(samples, req, harakatPieces(samples));
    if (!r) return { skipped: 'failed', reason: 'لم يُجب محرّكُ الحروف — فلم تُفحص حروفُك ولا حركاتُك.' };

    /**
     * قياسُ أحكام الأداء على رموزها: تُطلب احتمالاتُ النموذج لكلّ إطار، ثم
     * تُحاذى رموزُ النصّ الصوتيّ على الصوت (CTC Viterbi)، فيصير لكلّ غُنّةٍ
     * ومدٍّ وقلقلةٍ حدٌّ زمنيٌّ خاصٌّ به. ولا يُقاس إن كان المسموعُ ليس هذا
     * النصَّ (`skipped`) أو كان التسجيل أطولَ ممّا يسع النموذج.
     */
    let sites: SiteMeasure[] | undefined;
    let madd2Ms: number | undefined;
    let rulerAMs: number | undefined;
    /**
     * **الحالةُ المشتركة للحدود** (`boundary.ts`): تُبنى مرّةً هنا من علامات الوقف
     * في الطلب (`req.ends`) ومن سكتات محرّك الحروف المسموعة (`r.pauses`) ومن أواخر
     * الآيات، وتقرؤها الأحكامُ كلُّها بعدها. ولا تقرّر طبقةٌ الحدَّ بنفسها.
     */
    const nAyahWords = Math.max(0, req.words.length - req.optional);
    const tw = opts.target.words as { ayah?: number }[];
    const ayahEnds: number[] = [];
    for (let i = 0; i + 1 < nAyahWords; i++) {
      if (tw[i]?.ayah != null && tw[i + 1]?.ayah != null && tw[i].ayah !== tw[i + 1].ayah) ayahEnds.push(i);
    }
    const boundary = boundaryStates({
      nWords: nAyahWords,
      marks: req.ends.map((e) => e - req.optional).filter((i) => !ayahEnds.includes(i)),
      heard: (Array.isArray(r.pauses) ? r.pauses : []).map((p) => p - req.optional),
      ayahEnds,
    });
    /**
     * طبقةُ التفخيم والترقيق في العامل تقرأ الحالةَ هنا وتمتنع عند الحدّ غير المحسوم
     * (`emphasisAbstainAtUndecided`): العاملُ يحكم بصورة الوصل عند علامةٍ بلا سكوت.
     */
    const emph = emphasisAbstainAtUndecided(Array.isArray(r.flags) ? r.flags : [], {
      states: boundary,
      optional: req.optional,
      words: req.words,
      taf: req.rules?.taf,
    });
    /**
     * **لا يبقى حكمٌ صامت** (أمرُ صاحب المستودع ١٧/١٢ ٢٠:١٦): ما امتُنع عنه عند الحدّ
     * غير المحسوم لا يُرمى، بل يُعرض بصورة الوصل شرطًا («إن وصلتَ هنا…») كهرمانيًّا.
     */
    const flags = [...emph.kept, ...emph.abstained.map((f) => ({ ...f, undecided: true, sure: false }))];
    const emphasisAbstained = emph.abstained.length || undefined;
    let emphasis: EmphasisMeasure[] | undefined;
    /**
     * سقوطُ مسار الحروف: لم تُقَس أحكامُ الأداء على رموزها، ويُحفظ سببُه
     * ليُقال للقارئ. كان يسقط صامتًا فتتكلّم طبقةُ زمن الكلمة وحدها،
     * وهي غيرُ معايَرة. ولا يُعدّ سقوطًا ألّا يكون في الآية موضعٌ يُقاس.
     */
    let charFell: HarakatResult['charFell'];
    let noRuleSites = false;
    if (r.skipped) charFell = 'skipped';
    if (!r.skipped) {
      try {
        hooks.stage('قياسُ الغُنّة والمدّ على حروفها…');
        const lp = await harakatLogprobs(samples);
        if (!lp) charFell = 'error';
        if (lp) {
          /**
           * البسملةُ في أوّل الآية الأولى جائزةُ الترك (`req.optional`): فحصُ
           * الحروف في العامل يحترم ذلك، وكانت هذه المحاذاةُ تُجبَر عليها دائمًا،
           * فإذا لم يقرأها القارئ تجاوزت جودتُها الحدَّ وسقط قياسُ الغنّة والمدّ
           * والراء كلُّه بصمت (١٣١ من ١٥٤ تسجيلًا للآية الأولى في المدوّنة).
           * فتُحاذى الآيةُ بها وبدونها، ويُؤخذ الأحسنُ مطابقةً للصوت.
           */
          const opts0 = { stepMs: lp.stepMs, startMs: -HARAKAT_LEAD_MS };
          let align = ctcForcedAlign(lp.lp, lp.T, lp.V, req.script, opts0);
          let script = req.script;
          let words = req.words;
          let optional = req.optional;
          if (req.optional > 0 && req.words[req.optional]) {
            const off = req.words[req.optional][0];
            const bare = req.script.slice(off);
            const alt = ctcForcedAlign(lp.lp, lp.T, lp.V, bare, opts0);
            if (alt && (!align || alt.fit < align.fit)) {
              align = alt;
              script = bare;
              words = req.words.slice(req.optional).map(([a, b]) => [a - off, b - off] as [number, number]);
              optional = 0;
            }
          }
          if (!align || align.fit > 0.35) charFell = 'fit';
          if (align && align.fit <= 0.35) {
            const ruleSites = findRuleSites(script, words, optional);
            /** آيةٌ لا موضعَ فيها لغنّةٍ ولا مدٍّ ولا قلقلة: ليس سقوطًا، ولا عيبَ في أحد. */
            if (!ruleSites.length) noRuleSites = true;
            const m = measureSites(align, ruleSites, { samples, words, script, boundary });
            if (m) {
              sites = m.measures;
              madd2Ms = m.madd2Ms;
              rulerAMs = m.rulerAMs;
            } else if (ruleSites.length) charFell = 'pace';
            /**
             * التفخيمُ والترقيق: حكمُ الراء من رسم الكلمة (`raRule` في
             * `tajweed.ts`)، وقياسُه من الصيغة الثانية في الحركة المجاورة
             * منسوبةً إلى مسطرة تلك الحركة عند هذا القارئ. تأكيدٌ أو امتناع.
             */
            emphasis = measureEmphasis(
              align,
              findRaaSites(script, words, optional, (wi) => raaExpectOf(opts.target.words[wi]?.word ?? '')),
              script,
              samples,
            );
          }
        }
      } catch (e) {
        console.warn('[TAHQIQQ] char alignment unavailable:', e);
        charFell = 'error';
      }
    }
    return { ...r, flags, emphasisAbstained, sites, madd2Ms, rulerAMs, boundary, emphasis, charFell, noRuleSites: noRuleSites || undefined, offset: req.optional };
  } catch (e: any) {
    console.warn('[TAHQIQQ] harakat check unavailable:', e);
    return { skipped: 'failed', reason: `تعذّر فحصُ الحروف: ${e?.message ?? e}` };
  }
}

/** هل يعمل السماع الذكي في عاملٍ منفصل؟ (يُعرف بعد أول استعمال) */
export function engineInWorker(): boolean {
  return !!worker;
}

/** تنزيل/تهيئة النموذج (في العامل إن أمكن) */
export async function engineLoadModel(
  size: ModelSize,
  onProgress?: (p: { file: string; progress: number }) => void,
): Promise<void> {
  // محرّك السماع أولًا: ١٩ م.ب يكفي التطبيقَ كلَّه، فلا يُنزَّل Whisper إلا إن تعذّر
  if (await loadQuranAsr((p) => onProgress?.({ file: 'quran-asr-tiny', progress: p.total ? p.loaded / p.total : 0 }))) {
    onProgress?.({ file: 'quran-asr-tiny', progress: 1 });
    return;
  }
  if (await ensureWorker()) {
    await send<void>({ type: 'load', id: ++seq, size }, { onProgress });
    return;
  }
  const { loadWhisper } = await import('./whisper');
  await loadWhisper(size, onProgress);
}

/**
 * التحليل الكامل. يعمل في العامل إلا في اللحظي والتجريبي (لا نموذج فيهما).
 * العيّنات تُنقل إلى العامل نقلًا (transfer) وتعود مع النتيجة، فلا تُنسخ.
 */
export async function engineAlign(input: AlignInput, opts: AlignOpts, hooks: AlignHooks): Promise<AlignmentResult> {
  const inThread = async (withAsr?: AlignInput) => {
    const { runAlignment } = await import('./alignment');
    return runAlignment(withAsr ?? input, opts, hooks);
  };
  if (opts.fast || input.demo) return inThread();
  const expected = opts.target.words.map((w) => w.word).join(' ');
  /**
   * المحرّكان معًا لا بالتتابع.
   *
   * كلٌّ منهما في عامله، ولا يحتاج أحدُهما نتيجةَ الآخر — وكان يُنتظر السماعُ
   * حتى يفرغ ثم يبدأ فحصُ الحروف، فيُجمع الزمنان. وبتشغيلهما معًا يصير الانتظارُ
   * أطولَهما لا مجموعَهما.
   */
  const [asr, harakat] = await Promise.all([
    input.asr !== undefined ? Promise.resolve(input.asr) : listen(input.samples, expected, hooks),
    input.harakat !== undefined ? Promise.resolve(input.harakat) : judgeLetters(input.samples, opts, hooks),
  ]);
  if (!(await ensureWorker())) return inThread({ ...input, asr, harakat });
  // نسخةٌ للنقل: الأصل قد يُحتاج إليه في الخيط (إعادة التقييم)
  const samples = input.samples.slice();
  try {
    const res = await send<AlignmentResult>(
      { type: 'align', id: ++seq, samples, demo: !!input.demo, opts, asr, harakat },
      { hooks },
      [samples.buffer],
    );
    return { ...res, audioUrl: input.url ?? null };
  } catch (e) {
    if (!worker) return inThread({ ...input, asr, harakat }); // انهار العامل → الخيط
    throw e;
  }
}

/** تفريغ مقطعٍ إلى نصّ فحسب (للتحقّق اللحظي أثناء التسجيل) */
export async function engineTranscribe(samples: Float32Array, size: ModelSize): Promise<string> {
  // أثناء التسجيل: المقطعُ لم تنته تلاوتُه (live) فلا يُسأل النموذجُ عن كلمةٍ على طرفه
  if (quranAsrStatus() === 'ready') {
    try {
      const r = await quranAsrDecode(samples, undefined, true);
      if (r) return r.raw;
    } catch (e) {
      console.warn('[TAHQIQQ] live asr failed → Whisper:', e);
    }
  }
  if (await ensureWorker()) {
    const copy = samples.slice();
    return send<string>({ type: 'transcribe', id: ++seq, size, samples: copy }, {}, [copy.buffer]);
  }
  const { loadWhisper, whisperTranscribeChunked } = await import('./whisper');
  const b = await loadWhisper(size);
  return (await whisperTranscribeChunked(b, samples, 2)).text;
}
