'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { addFeedback, hasFeedback, loadFeedback, type FeedbackRecord } from '@/lib/feedback';
import { useTahqiq } from '@/store';
import { useAyahAudio } from './ReciterListen';
import { LuCheck } from './icons';
import WordFindingCard, { HighlightedWord } from './WordFindingCard';
import { wordFindings, type WordFinding } from '@/lib/findings';
import { arabicDigits } from '@/lib/corpus';
import type { AlignmentResult, SurahData } from '@/lib/types';
import { buildTarget, drillSpanFor, drillSpanOf } from '@/lib/quran';
import { ruleFamily } from './RuleBadges';
import { ScreenHeader } from './ui';

/**
 * ٠٤ — تصحيح الأخطاء.
 *
 * تعرض أخطاءَ آخر تلاوةٍ **كلمةً كلمة**: الكلمةُ بالرسم العثماني وقد أُبرز
 * حرفُها المعنيّ، وما وقع فيها من مخالفةٍ أصليّةٍ وما يتبعها، وسماعُ النطق
 * الصحيح بصوت القارئ المعتمد ونطقِك أنت، ثمّ إعادةُ المحاولة أو تدريبٌ
 * مكثَّفٌ على مخرج الحرف.
 *
 * ولا يُصنَّف خطأٌ إلا بما قاسه المحرّك: الحروفُ والحركات من `words[].lahn`
 * (نموذج tajweed-v2)، والمدودُ والأحكام من حالة الكلمة الزمنيّة وأحكامِ
 * الأداء المقيسة. فإن لم يكن في التلاوة خطأٌ مقيس قيل ذلك — ولا تُختلق
 * أخطاء. وكلُّ ما وقع في كلمةٍ واحدةٍ يُجمع في بطاقةٍ واحدة، فلا تتكرّر
 * الكلمةُ ولا يُظَنُّ تكرارُها خطأً جديدًا.
 */
export default function ErrorsPanel() {
  const result = useTahqiq((s) => s.result);
  const go = useTahqiq((s) => s.setActiveTab);
  const reciteAgain = useTahqiq((s) => s.reciteAgain);
  const surahCache = useTahqiq((s) => s.surahCache);
  const setArticulationLetter = useTahqiq((s) => s.setArticulationLetter);
  const errorFocus = useTahqiq((s) => s.errorFocus);
  const setErrorFocus = useTahqiq((s) => s.setErrorFocus);
  const { play, stop, state, available } = useAyahAudio();
  const [i, setI] = useState(0);

  const errors = useMemo(() => (result ? wordFindings(result, 'error') : []), [result]);

  /** الكلمةُ التي نُقر عليها في شاشة النتيجة تُفتح أوّلًا */
  useEffect(() => {
    if (errorFocus == null) return;
    const at = errors.findIndex((f) => f.index === errorFocus);
    if (at >= 0) setI(at);
    setErrorFocus(null);
  }, [errorFocus, errors, setErrorFocus]);

  if (!result) {
    return (
      <div className="fade-up">
        <ScreenHeader title="تصحيح الأخطاء" onBack={() => go('recite')} />
        <div className="card mx-auto max-w-[640px] px-5 py-14 text-center text-[14px] text-slate-500">سجّل تلاوةً أولًا ليُعرض تصحيحُها.</div>
      </div>
    );
  }

  if (!errors.length) {
    return (
      <div className="fade-up">
        <ScreenHeader title="تصحيح الأخطاء" onBack={() => go('result')} />
        <div className="card mx-auto flex max-w-[640px] flex-col items-center gap-2.5 p-6 text-center">
          <span className="tone-ok flex h-14 w-14 items-center justify-center rounded-full">
            <LuCheck className="h-7 w-7" />
          </span>
          <p className="text-[17px] font-bold text-slate-100">لا خطأَ مقيسًا في هذه التلاوة</p>
          <p className="text-[13px] leading-relaxed text-slate-500">
            {result.harakat?.skipped
              ? 'غير أنّ حروفك لم تُفحص في هذه التلاوة — انظر تفصيلَ ذلك في شاشة النتيجة.'
              : 'فُحصت حروفُك وحركاتُك وأزمنتُك فلم يخرج موضعٌ عن مقداره.'}
          </p>
          <button type="button" className="btn mt-2 px-6" onClick={() => go('result')}>
            إلى النتيجة
          </button>
        </div>
      </div>
    );
  }

  const e = errors[Math.min(i, errors.length - 1)];

  const fam = ruleFamily(e.primary.label) ?? (e.primary.kind === 'madd' ? 'madd' : null);
  const meter = meterOf(result, e);
  const explain = explanationOf(result, e);
  const isLetter = e.primary.kind === 'letter' || e.primary.kind === 'harakah';
  const surahData = surahCache[Number(result.targetKey.split(':')[0])];
  const where = placeOf(result, e, surahData);
  /** ما يُعاد مع الكلمة: ما أُدغم فيها قبلها، وما تتّصل به غنّتُها بعدها */
  const span = where && where.word != null ? spanOf(surahData, where.ayah, where.word, e) : null;
  const lessonLabel =
    fam === 'madd' ? 'درس المدود' : fam === 'ghunna' || fam === 'ikhfa' || fam === 'idgham' ? 'درس الغُنّة والنون' : fam === 'qalqala' ? 'درس القلقلة' : 'أكاديمية التجويد';

  return (
    <div className="fade-up">
      <ScreenHeader
        title="تصحيح الأخطاء"
        onBack={() => go('result')}
        action={<span className="chip tone-gray">{arabicDigits(i + 1)} من {arabicDigits(errors.length)}</span>}
      />

      <div className="mx-auto flex max-w-[640px] flex-col gap-3">
        {/* بطاقةُ الكلمة: اسمُ الحكم، والكلمةُ وقد أُبرز موضعُ الخطأ، ثمّ مقدارُك والمطلوب */}
        <div className="card flex flex-col items-center gap-2.5 p-5">
          <span className={`chip ${fam ? `rule-${fam}` : 'tone-err'}`}>{e.primary.label}</span>
          <span className="font-quran text-[46px] leading-[1.8] text-slate-100">
            <HighlightedWord word={e.word} letter={e.primary.letter} at={e.primary.at ?? null} tone="err" />
          </span>
          {meter ? (
            <div className="flex w-full flex-col gap-2.5">
              <div className="flex justify-between text-[13px]">
                <span className="text-slate-300">{meter.mineLabel}</span>
                <span className="text-err font-bold">{meter.mineText}</span>
              </div>
              <div className="grid grid-cols-6 gap-1.5" aria-hidden>
                {Array.from({ length: 6 }, (_, k) => (
                  <span
                    key={k}
                    className={`h-3 rounded-md ${k < meter.filled ? 'bar-err' : 'bg-ink-900 outline-dashed outline-2 -outline-offset-2 outline-[#C2410C] [.theme-night_&]:outline-[#fb923c]'}`}
                  />
                ))}
              </div>
              <div className="flex justify-between text-[13px]">
                <span className="text-slate-300">المطلوب</span>
                <span className="font-bold text-brand-600">{meter.needText}</span>
              </div>
            </div>
          ) : (
            <p className="text-center text-[13px] leading-relaxed text-slate-300">
              {e.primary.heard ? (
                <>
                  سُمع منك <span className="font-quran text-err text-[20px]">{e.primary.heard}</span>
                </>
              ) : (
                e.primary.what
              )}
            </p>
          )}
        </div>

        {/* النطقُ الصحيح ونطقُك أنت */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={state === 'playing' ? stop : play}
            disabled={!available}
            aria-label="اسمع النطق الصحيح"
            className={`card flex flex-col items-start gap-1.5 p-3.5 text-start text-slate-100 disabled:opacity-50 ${state === 'playing' ? 'outline outline-2 outline-brand-500' : ''}`}
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-700 text-white [.theme-night_&]:bg-brand-500 [.theme-night_&]:text-ink-950">
              <PlayGlyph playing={state === 'playing'} />
            </span>
            <span className="text-[14px] font-semibold">النطق الصحيح</span>
            <span className="text-[12px] text-slate-500">{!available ? 'غيرُ متاح الآن' : state === 'playing' ? 'يُسمَع الآن…' : 'بصوت القارئ المعتمد'}</span>
          </button>
          <SelfClip url={result.audioUrl ?? undefined} startMs={e.startMs} endMs={e.endMs} />
        </div>

        {/* الشرح */}
        <div className="card p-4 text-[14px] leading-[1.8] text-slate-200">
          {explain}
          {e.secondary.length ? (
            <p className="mt-2 text-[12px] text-slate-500">
              وفي الكلمة أيضًا: {e.secondary.map((x) => x.label).join('، ')}
            </p>
          ) : null}
        </div>

        {/* إعادةُ الكلمة وحدها: تُفتح شاشةُ التسميع على هذه الكلمة، فيُحكم عليها وحدها */}
        {where && where.word != null ? (
          <button
            type="button"
            className="btn w-full"
            onClick={() => reciteAgain(where.surahId, where.ayah, span ? span.from : where.word, span ? span.to : null)}
          >
            {span && span.to > span.from ? (
              <span>
                أعد قراءة «<span className="font-quran">{span.words.join(' ')}</span>»
              </span>
            ) : (
              'أعد قراءة هذه الكلمة'
            )}
          </button>
        ) : null}

        <div className="flex gap-2.5">
          <button
            type="button"
            className="btn flex-1 border border-ink-600 !bg-ink-900 !text-slate-100"
            onClick={() => {
              if (isLetter && e.primary.letter) {
                setArticulationLetter(e.primary.letter);
                go('articulation');
              } else go('academy');
            }}
          >
            {isLetter && e.primary.letter ? `مخرج «${e.primary.letter}»` : lessonLabel}
          </button>
          {/* كان يُعيد تقييمَ التسجيل نفسه ثمّ يرجع إلى النتيجة، فلا يُقرأ شيء: الآن يفتح التسميع */}
          <button
            type="button"
            className={`btn flex-1 ${where && where.word != null ? 'border border-ink-600 !bg-ink-900 !text-slate-100' : ''}`}
            disabled={!where}
            onClick={() => where && reciteAgain(where.surahId, where.ayah)}
          >
            أعد الآية
          </button>
        </div>

        {/* التنقّل بين الأخطاء */}
        {errors.length > 1 ? (
          <div className="flex items-center justify-between gap-2">
            <button type="button" className="seg h-10 rounded-[11px] px-4 text-[14px] font-semibold text-slate-300 disabled:opacity-40" onClick={() => setI((v) => Math.max(0, v - 1))} disabled={i === 0}>
              السابق
            </button>
            <button
              type="button"
              className="seg h-10 rounded-[11px] px-4 text-[14px] font-semibold text-slate-300 disabled:opacity-40"
              onClick={() => setI((v) => Math.min(errors.length - 1, v + 1))}
              disabled={i >= errors.length - 1}
            >
              التالي
            </button>
          </div>
        ) : null}

        {/* بلاغُ المستعمل: هذا ليس خطأً — يُحفظ على الجهاز ولا يُغيّر الحكم تلقائيًّا */}
        <FeedbackRow result={result} e={{ index: e.index, word: e.word, title: e.primary.label }} />

        {/* تفصيلُ القياس كاملًا، مطويًّا */}
        <details className="group">
          <summary className="cursor-pointer list-none text-center text-[12px] text-slate-500 underline underline-offset-4 [&::-webkit-details-marker]:hidden">
            تفصيلُ القياس ومصدرُه
          </summary>
          <div className="mt-2">
            <WordFindingCard f={e} compact />
          </div>
        </details>
      </div>
    </div>
  );
}

/**
 * موضعُ الكلمة: سورتُها وآيتُها ورقمُها في الآية — لتُعاد الآيةُ أو الكلمةُ
 * وحدها. فإن كانت التلاوةُ كلمةً واحدة أصلًا فرقمُها في مفتاحها، وإلّا عُرف
 * بمقابلة الكلمة بكلمات الآية (وقد تسبقها بسملةٌ قرأها القارئ): أقربُ كلمةٍ
 * بلفظها إلى موضعها. ولا يُعطى رقمٌ إن لم تُعرف الكلمةُ يقينًا.
 */
function placeOf(
  result: AlignmentResult,
  e: WordFinding,
  data: SurahData | undefined,
): { surahId: number; ayah: number; word: number | null } | null {
  const surahId = Number(result.targetKey.split(':')[0]);
  const aw = result.words[e.index];
  if (!Number.isFinite(surahId) || !aw || !(aw.ayah >= 1)) return null;
  const ayah = aw.ayah;
  const drill = drillSpanOf(result.targetKey);
  if (drill != null) return { surahId, ayah, word: drill.from + Math.min(e.index, drill.to - drill.from) };
  if (!data) return { surahId, ayah, word: null };
  const words = buildTarget(data, 'ayah', ayah).words;
  // موضعُها بين كلمات الآية في النتيجة
  let nth = 0;
  for (let i = 0; i < e.index; i++) if (result.words[i]?.ayah === ayah) nth++;
  const extra = result.words.filter((w) => w.ayah === ayah).length - words.length; // بسملةٌ مقروءةٌ قبلها
  const guess = nth - Math.max(0, extra);
  let best: number | null = null;
  for (let k = 0; k < words.length; k++) {
    if (words[k].word !== aw.word) continue;
    if (best == null || Math.abs(k - guess) < Math.abs(best - guess)) best = k;
  }
  return { surahId, ayah, word: best };
}

/** بابُ الغنّة: الإخفاءُ والإدغامُ والإقلابُ والغنّةُ نفسُها */
const GHUNNA_RE = /غنة|إخفاء|اخفاء|إدغام|ادغام|إقلاب|اقلاب/;
const bare = (t: string) => t.replace(/[\u064B-\u065F\u0670\u0640]/g, '');

function ghunnaFamily(e: WordFinding): boolean {
  return [e.primary, ...e.secondary].some((f) => f.rule === 'ghunna' || GHUNNA_RE.test(bare(`${f.label} ${f.what ?? ''}`)));
}

/**
 * الكلماتُ التي تُعاد معًا: «مِّن» لا تُقرأ وحدها، فأوّلُها ميمٌ مشدّدةٌ من
 * إدغام ما قبلها، فتُعاد مع ما قبلها؛ وغنّةُ نونٍ ساكنةٍ في آخر الكلمة
 * تُخفى أو تُدغم فيما بعدها، فتُعاد معه.
 */
function spanOf(data: SurahData | undefined, ayah: number, k: number, e: WordFinding): { from: number; to: number; words: string[] } | null {
  if (!data) return null;
  const words = buildTarget(data, 'ayah', ayah).words.map((w) => w.word);
  if (!words[k]) return null;
  const { from, to } = drillSpanFor(words, k, ghunnaFamily(e));
  return { from, to, words: words.slice(from, to + 1) };
}

/** زرُّ التشغيل كما في التصميم: مثلّثٌ ممتلئ، أو علامةُ إيقاف */
function PlayGlyph({ playing }: { playing: boolean }) {
  return playing ? (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <rect x="6" y="5" width="4" height="14" rx="1" />
      <rect x="14" y="5" width="4" height="14" rx="1" />
    </svg>
  ) : (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden className="ltr:-scale-x-100">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

const secs = (ms: number) => `${arabicDigits((ms / 1000).toFixed(2)).replace('.', '٫')} ث`;

/**
 * مقدارُك والمطلوب، من القياس نفسِه: الحكمُ المقيسُ على رمزه أوّلًا (مدٌّ
 * أو غُنّة)، وإلّا زمنُ الكلمة مقابلَ نافذة أوجهها. ولا تُعرض حركاتٌ لم
 * تُقَس: المحرّكُ يقيس بالثانية، فيُعرض بالثانية، والخاناتُ الستُّ نسبةٌ
 * إلى المطلوب لا عددُ حركات.
 */
function meterOf(result: AlignmentResult, e: WordFinding) {
  const rc = (result.ruleChecks ?? []).find(
    (r) => r.index === e.index && r.state === 'error' && (r.rule === 'madd' || r.rule === 'ghunna') && r.expected > 0,
  );
  let mine = 0;
  let need = 0;
  if (rc) {
    mine = rc.measured;
    need = rc.expected;
  } else {
    const w = result.words[e.index];
    if (!w || !w.tajweed || (w.status !== 'short' && w.status !== 'long')) return null;
    mine = w.endMs - w.startMs;
    need = w.status === 'short' ? w.tajweed.minMs : w.tajweed.maxMs;
  }
  if (!(need > 0) || !(mine >= 0)) return null;
  const filled = Math.max(0, Math.min(6, Math.round((6 * mine) / need)));
  return {
    mineLabel: rc ? (rc.rule === 'madd' ? 'مقدارُ مدّك' : 'مقدارُ غُنّتك') : 'زمنُ الكلمة منك',
    mineText: secs(mine),
    needText: secs(need),
    filled,
  };
}

/** الشرحُ: شرحُ الحكم الموثَّق على الكلمة إن وُجد، ثمّ ما وقع وكيف يُصحَّح */
function explanationOf(result: AlignmentResult, e: WordFinding): string {
  const w = result.words[e.index];
  const fam = ruleFamily(e.primary.label);
  const note = fam ? w?.tajweed?.rules?.find((r) => r.note && ruleFamily(r.label) === fam)?.note : undefined;
  const parts = [note, e.primary.what, e.primary.fix && e.primary.fix !== e.primary.what ? e.primary.fix : undefined].filter(Boolean);
  return [...new Set(parts)].join(' ');
}

/* ------------------------------------------------------------------ */
/* عناصرُ الشاشة                                                       */
/* ------------------------------------------------------------------ */

/**
 * سماعُ نطقِك أنت لهذه الكلمة — المقطعُ نفسُه من تسجيلك بحدوده المقيسة من
 * المحاذاة (startMs..endMs)، لا من مؤقّت. فإن لم يُحفظ التسجيل قيل ذلك.
 */
function SelfClip({ url, startMs, endMs }: { url?: string; startMs: number; endMs: number }) {
  const ref = useRef<HTMLAudioElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [on, setOn] = useState(false);

  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    ref.current?.pause();
    setOn(false);
  };
  useEffect(() => () => stop(), []);

  const ok = !!url && endMs > startMs;

  const playSlice = () => {
    const el = ref.current;
    if (!el) return;
    el.currentTime = Math.max(0, startMs / 1000 - 0.08);
    void el.play().catch(() => setOn(false));
    setOn(true);
    timer.current = setTimeout(() => stop(), Math.max(250, endMs - startMs + 160));
  };

  return (
    <>
      {ok ? <audio ref={ref} src={url} preload="auto" className="hidden" onEnded={() => setOn(false)} /> : null}
      <button
        type="button"
        onClick={on ? stop : playSlice}
        disabled={!ok}
        aria-label="اسمع نطقك لهذه الكلمة"
        className={`card flex flex-col items-start gap-1.5 p-3.5 text-start text-slate-100 disabled:opacity-50 ${on ? 'outline outline-2 outline-brand-500' : ''}`}
      >
        <span className="bg-err flex h-10 w-10 items-center justify-center rounded-full text-white">
          <PlayGlyph playing={on} />
        </span>
        <span className="text-[14px] font-semibold">نطقُك أنت</span>
        <span className="text-[12px] text-slate-500">{!ok ? 'لم يُحفظ المقطع' : on ? 'يُسمَع الآن…' : 'من تسجيلك'}</span>
      </button>
    </>
  );
}

/**
 * بلاغُ المستعمل: «هذا ليس خطأً» و«تصنيفُه غيرُ صحيح».
 *
 * يُحفظ على الجهاز وحده ولا يُرفع، ولا يُبدّل الحكمَ تلقائيًّا: إنّما يُبنى
 * منه سجلٌّ يُراجَع. والمشاركةُ لا تكون إلا بإذنٍ صريحٍ يُطلب عند التبليغ.
 */
function FeedbackRow({
  result,
  e,
}: {
  result: { targetKey: string; engine?: string };
  e: { index: number; word: string; title: string };
}) {
  // مفتاحُ الهدف: «السورة:النطاق:الآية»
  const [surahId, , ayah] = result.targetKey.split(':').map((x) => Number(x) || 0);
  const [list, setList] = useState<FeedbackRecord[]>([]);
  const [open, setOpen] = useState(false);
  const [consent, setConsent] = useState(false);
  useEffect(() => setList(loadFeedback()), []);

  const already = hasFeedback(list, surahId, ayah, e.index, 'false-positive');

  const send = (kind: FeedbackRecord['kind']) => {
    setList(
      addFeedback({
        at: Date.now(),
        kind,
        surahId,
        ayah,
        wordIndex: e.index,
        word: e.word,
        verdict: e.title,
        engine: result.engine ?? 'unknown',
        shareConsent: consent,
      }),
    );
    setOpen(false);
  };

  if (already) {
    return (
      <p className="flex items-center justify-center gap-2 rounded-[14px] bg-ink-900 px-3 py-2.5 text-[12px] text-slate-500">
        <LuCheck className="h-4 w-4 text-mint-500" /> سُجِّل بلاغُك على هذا الموضع — يُراجَع ولا يُغيّر الحكمَ تلقائيًّا.
      </p>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-11 w-full text-[13px] font-medium text-slate-300 underline underline-offset-4"
      >
        أرى أنّ هذا الحكم غيرُ صحيح
      </button>
    );
  }

  return (
    <div className="card p-4">
      <p className="text-[11.5px] leading-relaxed text-slate-300">
        بلاغُك يُحفظ على جهازك وحده: موضعُ الكلمة وحكمُ المحرّك لا غير — بلا صوتٍ ولا رفعٍ إلى الشبكة. ولا يُعدّ
        تصحيحًا مُثبتًا حتى يُراجَع.
      </p>
      <label className="mt-2.5 flex items-start gap-2 text-[11px] leading-relaxed text-slate-400">
        <input type="checkbox" checked={consent} onChange={(ev) => setConsent(ev.target.checked)} className="mt-0.5" />
        أوافق على مشاركة هذا البلاغ (بلا صوتٍ وبلا هويّة) لتحسين المحرّك.
      </label>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => send('false-positive')}
          className="rounded-xl bg-brand-500 px-3 py-2.5 text-[11.5px] font-semibold text-sand transition hover:bg-brand-600"
        >
          لم أُخطئ هنا
        </button>
        <button
          type="button"
          onClick={() => send('wrong-category')}
          className="rounded-xl border border-line bg-ink-900 px-3 py-2.5 text-[11.5px] font-semibold text-slate-200 transition hover:bg-ink-800"
        >
          التصنيفُ غيرُ صحيح
        </button>
      </div>
      <button type="button" onClick={() => setOpen(false)} className="mt-2 w-full text-[11px] text-slate-400">
        تراجع
      </button>
    </div>
  );
}
