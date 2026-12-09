'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { addFeedback, hasFeedback, loadFeedback, type FeedbackRecord } from '@/lib/feedback';
import { useTahqiq } from '@/store';
import { useAyahAudio } from './ReciterListen';
import { LuAlert, LuCheck, LuInfo, LuPause, LuPlay, LuRefresh, LuTarget, LuThumbDown, LuX } from './icons';
import { Button, Card, ScreenHeader } from './ui';

type Kind = 'letter' | 'harakah' | 'madd' | 'rule';

const KIND_AR: Record<Kind, string> = {
  letter: 'إبدال حرف',
  harakah: 'تغيير حركة',
  madd: 'مدٌّ غيرُ مستوفًى',
  rule: 'حكمُ تجويد',
};
const KIND_TONE: Record<Kind, 'danger' | 'warn'> = { letter: 'danger', harakah: 'warn', madd: 'warn', rule: 'warn' };

/**
 * ٠٤ — تصحيح الأخطاء.
 *
 * تعرض أخطاءَ آخر تلاوةٍ واحدًا واحدًا: الكلمةُ بالرسم العثماني، وموضعُ الحرف،
 * وبابُ الخطأ، وشرحُه، وسماعُ النطق الصحيح بصوت القارئ المعتمد، ثم إعادةُ
 * المحاولة أو تدريبٌ مكثَّف على مخرج الحرف.
 *
 * ولا يُصنَّف خطأٌ إلا بما قاسه المحرّك: الحروفُ والحركات من `words[].lahn`
 * (نموذج tajweed-v2)، والمدودُ والأحكام من حالة الكلمة الزمنيّة. فإن لم يكن
 * في التلاوة خطأٌ مقيس قيل ذلك — ولا تُختلق أخطاء.
 */
export default function ErrorsPanel() {
  const result = useTahqiq((s) => s.result);
  const go = useTahqiq((s) => s.setActiveTab);
  const requestRerun = useTahqiq((s) => s.requestRerun);
  const setArticulationLetter = useTahqiq((s) => s.setArticulationLetter);
  const { play, stop, state, available } = useAyahAudio();
  const [i, setI] = useState(0);

  const errors = useMemo(() => {
    if (!result) return [];
    const out: {
      word: string;
      index: number;
      kind: Kind;
      title: string;
      note: string;
      at: number | null;
      letter?: string;
      /** ما سمعه محرّكُ التلاوة مكانَ الكلمة (إن تبيّن) */
      heard?: string;
      startMs: number;
      endMs: number;
      spanMs: number;
    }[] = [];
    const heardOf = new Map<string, string>();
    for (const d of result.asrDiffs ?? []) if (d.heard) heardOf.set(d.expected, d.heard);
    for (const w of result.words) {
      for (const l of w.lahn ?? []) {
        /** بابُ الخطأ: يُقرأ من عنوان العَلامة بالعربية، أو من اسمها الخام إن جاء كذلك */
        const k = l.kind || '';
        const kind: Kind =
          /حرف|الشدّة|letter|del|shadda/.test(k) ? 'letter' : /مدّ|madd|lengthen/.test(k) ? 'madd' : 'harakah';
        out.push({
          word: w.word,
          index: w.index,
          kind,
          title: l.kind,
          note: l.note,
          at: l.at,
          letter: l.letter,
          heard: heardOf.get(w.word),
          startMs: w.startMs,
          endMs: w.endMs,
          spanMs: Math.max(0, w.endMs - w.startMs),
        });
      }
      if (!(w.lahn ?? []).length && (w.status === 'short' || w.status === 'long' || w.status === 'silent')) {
        const rule = w.tajweed?.rules?.[0]?.label;
        out.push({
          word: w.word,
          index: w.index,
          kind: w.tajweed?.isMadd ? 'madd' : 'rule',
          title: w.status === 'silent' ? 'لم تُسمع' : w.status === 'short' ? 'أقصرُ من المقدار' : 'أطولُ من المقدار',
          note:
            w.status === 'silent'
              ? 'لم يُسمع لهذه الكلمة صوتٌ في تسجيلك.'
              : `${rule ? `${rule}: ` : ''}قِيس زمنُها ${(Math.max(0, w.endMs - w.startMs) / 1000).toFixed(2)} ث، والمقدارُ الجائز ${(w.tajweed.minMs / 1000).toFixed(2)}–${(w.tajweed.maxMs / 1000).toFixed(2)} ث بمرتبتك.`,
          at: null,
          heard: heardOf.get(w.word),
          startMs: w.startMs,
          endMs: w.endMs,
          spanMs: Math.max(0, w.endMs - w.startMs),
        });
      }
    }
    /**
     * مخالفاتُ أحكام الأداء المقيسة على رموزها (الغُنّة والمدّ) — تُعرض
     * كغيرها من المخالفات، ولا يُعرض منها ما تعذّر قياسُه.
     */
    for (const r of result.ruleChecks ?? []) {
      if (r.verdict !== 'missing' && r.verdict !== 'short') continue;
      const w = result.words[r.index];
      out.push({
        word: r.word,
        index: r.index,
        kind: 'rule',
        title: r.label,
        note: r.note,
        at: null,
        startMs: w?.startMs ?? 0,
        endMs: w?.endMs ?? 0,
        spanMs: Math.max(0, (w?.endMs ?? 0) - (w?.startMs ?? 0)),
      });
    }
    return out;
  }, [result]);

  if (!result) {
    return (
      <div className="fade-up">
        <ScreenHeader title="تصحيح الأخطاء" onBack={() => go('recite')} />
        <p className="py-16 text-center text-[13px] text-slate-400">سجّل تلاوةً أولًا ليُعرض تصحيحُها.</p>
      </div>
    );
  }

  if (!errors.length) {
    return (
      <div className="fade-up">
        <ScreenHeader title="تصحيح الأخطاء" sub={result.targetLabel} onBack={() => go('result')} />
        <div className="mx-auto max-w-[640px]">
          <Card tone="mint" className="text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-mint-400 text-sand">
              <LuCheck className="h-7 w-7" />
            </span>
            <p className="mt-3 font-quran text-[20px] text-mint-300">لا خطأَ مقيسًا في هذه التلاوة</p>
            <p className="mt-2 text-[12px] leading-relaxed text-slate-300">
              {result.harakat?.skipped
                ? 'غير أنّ حروفك لم تُفحص في هذه التلاوة — انظر تفصيلَ ذلك في تقرير الجلسة.'
                : 'فُحصت حروفُك وحركاتُك وأزمنتُك فلم يخرج موضعٌ عن مقداره.'}
            </p>
            <Button variant="ghost" size="sm" className="mt-3" onClick={() => go('result')}>
              تقرير الجلسة
            </Button>
          </Card>
        </div>
      </div>
    );
  }

  const e = errors[Math.min(i, errors.length - 1)];
  const tone = KIND_TONE[e.kind];

  return (
    <div className="fade-up">
      <ScreenHeader
        title="تصحيح الأخطاء"
        sub={`${i + 1} من ${errors.length} · ${result.targetLabel}`}
        onBack={() => go('result')}
        action={
          <button type="button" onClick={() => go('result')} aria-label="إغلاق" className="text-sand/80 transition hover:text-sand">
            <LuX className="h-5 w-5" />
          </button>
        }
      />

      <div className="mx-auto max-w-[640px] space-y-3">
        <Card className="relative overflow-visible pt-7 text-center">
          {/* شارةُ باب الخطأ معلّقةٌ على حافّة البطاقة كما في التصميم */}
          <span
            className={`absolute -top-4 right-1/2 inline-flex translate-x-1/2 items-center gap-2 rounded-full px-4 py-2 text-[12px] font-semibold shadow-raise ${
              tone === 'danger' ? 'bg-danger-500 text-sand' : 'bg-warn-500 text-sand'
            }`}
          >
            <LuAlert className="h-4 w-4" /> {e.kind === 'letter' ? 'خطأٌ في النطق' : e.kind === 'harakah' ? 'خطأٌ في الحركة' : 'خطأٌ في المقدار'}
          </span>

          <p className="font-quran text-[40px] leading-tight text-slate-100">{e.word}</p>
          {e.heard ? (
            <p className="mt-1.5 text-[12.5px] text-danger-400">
              الذي سُمع: <span className="font-quran text-[20px]">{e.heard}</span>
            </p>
          ) : null}
          <p className="mt-1.5 text-[11px] text-slate-400">
            الكلمة {e.index + 1}
            {e.at ? ` · الحرف ${e.at}` : ''}
            {e.letter ? ` · «${e.letter}»` : ''}
          </p>

          <div className="mt-4 space-y-2 text-start">
            <Row icon={<LuInfo className="h-4 w-4" />} label="نوعُ الخطأ" value={KIND_AR[e.kind]} />

            {/* النطقُ الصحيح — بصوت القارئ المعتمد */}
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-ink-850 px-3 py-2.5">
              <span className="text-[11.5px] font-semibold text-slate-300">النطقُ الصحيح</span>
              <button
                type="button"
                onClick={state === 'playing' ? stop : play}
                disabled={!available}
                aria-label="اسمع النطق الصحيح"
                className="flex h-9 items-center gap-2 rounded-xl bg-mint-500 px-3 text-[11.5px] font-semibold text-sand transition hover:bg-mint-600 disabled:opacity-45"
              >
                {state === 'playing' ? <LuPause className="h-4 w-4" /> : <LuPlay className="h-4 w-4" />}
                {available ? 'بصوت القارئ' : 'غيرُ متاح'}
              </button>
            </div>

            {/* نطقُك أنت — المقطعُ نفسُه من تسجيلك بحدوده المقيسة */}
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-ink-850 px-3 py-2.5">
              <span className="min-w-0 text-[11.5px] font-semibold text-slate-300">
                نطقُك
                {e.spanMs ? (
                  <span className="ms-1.5 font-brand text-[9.5px] text-slate-400" dir="ltr">
                    {(e.spanMs / 1000).toFixed(2)}s
                  </span>
                ) : null}
              </span>
              <SelfClip url={result.audioUrl ?? undefined} startMs={e.startMs} endMs={e.endMs} />
            </div>

            <div className="rounded-2xl border border-line bg-ink-850 px-3 py-2.5">
              <p className="text-[11.5px] font-semibold text-slate-300">الشرح</p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-slate-200">{e.note}</p>
            </div>
          </div>
        </Card>

        {/* بلاغُ المستعمل: هذا ليس خطأً — يُحفظ على الجهاز ولا يُغيّر الحكم تلقائيًّا */}
        <FeedbackRow result={result} e={e} />

        {/* التنقّل بين الأخطاء */}
        {errors.length > 1 ? (
          <div className="flex items-center justify-between gap-2">
            <Button variant="quiet" size="sm" onClick={() => setI((v) => Math.max(0, v - 1))} disabled={i === 0}>
              السابق
            </Button>
            <span className="font-brand text-[11px] text-slate-400" dir="ltr">
              {i + 1} / {errors.length}
            </span>
            <Button variant="quiet" size="sm" onClick={() => setI((v) => Math.min(errors.length - 1, v + 1))} disabled={i >= errors.length - 1}>
              التالي
            </Button>
          </div>
        ) : null}

        <Button
          size="lg"
          className="w-full"
          onClick={() => {
            requestRerun();
            go('recite');
          }}
        >
          <LuRefresh className="h-[18px] w-[18px]" /> إعادة المحاولة
        </Button>

        {e.letter ? (
          <Button
            variant="ghost"
            size="lg"
            className="w-full"
            onClick={() => {
              setArticulationLetter(e.letter!);
              go('articulation');
            }}
          >
            <LuTarget className="h-[18px] w-[18px]" /> تدريبٌ مكثَّف على «{e.letter}»
          </Button>
        ) : null}

        <p className="on-canvas-dim flex items-start gap-2 px-1 text-[10.5px] leading-relaxed">
          <LuInfo className="mt-0.5 h-4 w-4 shrink-0" />
          كلُّ خطأٍ هنا مقيسٌ في صوتك: الحروفُ والحركات بنموذج التجويد، والمدودُ والأحكام بزمن الكلمة مقابلَ
          أوجهها الجائزة في مرتبتك. ولا يُعرض خطأٌ لم يُقَس.
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* عناصرُ الشاشة                                                       */
/* ------------------------------------------------------------------ */

function Row({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-ink-850 px-3 py-2.5">
      <span className="flex items-center gap-2 text-[11.5px] font-semibold text-slate-300">
        {icon}
        {label}
      </span>
      <span className="text-[12.5px] font-semibold text-slate-100">{value}</span>
    </div>
  );
}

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

  if (!url || endMs <= startMs) {
    return <span className="text-[10.5px] text-slate-400">لم يُحفظ المقطع</span>;
  }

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
      <audio ref={ref} src={url} preload="auto" className="hidden" onEnded={() => setOn(false)} />
      <button
        type="button"
        onClick={on ? stop : playSlice}
        aria-label="اسمع نطقك لهذه الكلمة"
        className="flex h-9 items-center gap-2 rounded-xl border border-brand-500/45 bg-brand-500/[0.08] px-3 text-[11.5px] font-semibold text-brand-500 transition hover:bg-brand-500/[0.16]"
      >
        {on ? <LuPause className="h-4 w-4" /> : <LuPlay className="h-4 w-4" />}
        من تسجيلك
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
      <p className="flex items-center justify-center gap-2 rounded-2xl border border-line bg-ink-850 px-3 py-2.5 text-[11px] text-slate-400">
        <LuCheck className="h-4 w-4 text-mint-500" /> سُجِّل بلاغُك على هذا الموضع — يُراجَع ولا يُغيّر الحكمَ تلقائيًّا.
      </p>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-line bg-ink-850 px-3 py-2.5 text-[11.5px] font-semibold text-slate-300 transition hover:bg-ink-800"
      >
        <LuThumbDown className="h-4 w-4" /> أرى أنّ هذا الحكم غيرُ صحيح
      </button>
    );
  }

  return (
    <div className="rounded-2xl border border-line bg-ink-850 p-3.5">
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
