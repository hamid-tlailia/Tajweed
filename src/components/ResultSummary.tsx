'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { addFeedback, hasFeedback, loadFeedback, type FeedbackRecord } from '@/lib/feedback';
import { CONFIDENCE_AR, type WordFinding } from '@/lib/findings';
import { PASS_SCORE } from '@/lib/types';
import type { AlignmentResult } from '@/lib/types';
import { drillWordOf } from '@/lib/quran';

/**
 * رأسُ نتيجة التلاوة — على هيئة صفحة «أخطائي» في «تدبّر»:
 * شريطُ الموضع، وجملةُ الآية، وبطاقةُ الدرجة، وثلاثُ بطاقاتٍ للأبواب
 * (الحفظ · النطق والتشكيل · التجويد)، ومرشِّحاتُ الأبواب، ونصُّ الآية وقد
 * لُوِّنت كلماتُه، وبطاقةُ سببٍ لكلِّ كلمة، وزرُّ «التالي» ثابتٌ في الأسفل.
 *
 * عرضٌ محض: لا يُنشئ حكمًا ولا يُلغيه، إنّما يرتّب ما حكم به المحرّك.
 */

export type ResultCat = 'hifz' | 'letters' | 'tashkeel' | 'tajweed';

export const CAT: Record<ResultCat, { label: string; color: string; group: 'hifz' | 'pron' | 'tajweed' }> = {
  hifz: { label: 'الحفظ', color: '#6B4FA0', group: 'hifz' },
  letters: { label: 'الحروف', color: '#B7791F', group: 'pron' },
  tashkeel: { label: 'التشكيل', color: '#B7791F', group: 'pron' },
  tajweed: { label: 'التجويد', color: '#2B6F8F', group: 'tajweed' },
};

/** بابُ الكلمة في الصفحة: من خطئها الأصليّ */
export function catOf(f: WordFinding): ResultCat {
  const p = f.primary;
  if (p.label === 'كلمة ناقصة' || p.label === 'كلمة زائدة') return 'hifz';
  if (p.kind === 'letter') return 'letters';
  if (p.kind === 'harakah') return 'tashkeel';
  return 'tajweed';
}

/** عنوانُ بطاقة السبب: «حركة في «نَعْبُدُ»» */
function cardTitle(f: WordFinding, cat: ResultCat): { lead: string; sep: string } {
  if (cat === 'hifz') return { lead: f.primary.label, sep: ': ' };
  if (cat === 'tashkeel') return { lead: 'حركة', sep: ' في ' };
  if (cat === 'letters') return { lead: /الشدّة/.test(f.primary.label) ? 'شدّة' : 'حرف', sep: ' في ' };
  return { lead: f.primary.label, sep: ' في ' };
}

/** ما في الكلمة سوى خطئها الأصليّ: يُذكر في بطاقتها فلا يُحتاج إلى «تفصيل التلاوة» */
function alsoOf(f: WordFinding): string[] {
  const out: string[] = [];
  for (const x of f.secondary) {
    if (x.state === 'correct') continue;
    // «لم يتبيّن قياسُه» ليس خطأً؛ وأمّا زمنُ الكلمة كلِّها فيُذكر تقريبيًّا
    if (x.state === 'insufficient' && !/من المقدار/.test(x.label)) continue;
    const l = x.state === 'insufficient' ? `${x.label} (تقريبيّ)` : x.label;
    if (l !== f.primary.label && !out.includes(l)) out.push(l);
  }
  return out;
}

const pct = (x: number) => Math.max(0, Math.min(100, Math.round(x * 100)));

function noteCount(n: number): string {
  if (n === 0) return 'ولا ملاحظة في النطق والتجويد.';
  if (n === 1) return 'وملاحظة واحدة في النطق والتجويد.';
  if (n === 2) return 'وملاحظتان في النطق والتجويد.';
  return n <= 10 ? `و${n} ملاحظات في النطق والتجويد.` : `و${n} ملاحظةً في النطق والتجويد.`;
}

export interface ResultSummaryProps {
  result: AlignmentResult;
  surahId: number;
  surahName: string;
  ayah: number;
  lastAyah: number;
  scope: 'ayah' | 'surah';
  textCheck: string;
  textWhole: boolean;
  gapNote: string;
  missingCount: number;
  extraCount: number;
  matchPct: number;
  /** سببُ عدم قبول النصّ، جملةً قصيرة */
  textReason: string;
  /** شرحُ حال النصّ في سطر (آيةٌ أخرى، لم يُتحقَّق …) */
  textSub: string;
  errorFindings: WordFinding[];
  activeWord: number;
  nextLabel: string;
  onBack: () => void;
  onNext: () => void;
  onOpenError: (index: number) => void;
  /** ما يُعرض بين بطاقات الأبواب ونصّ الآية (الامتناع، سببُ عدم الاجتياز) */
  children?: ReactNode;
}

export default function ResultSummary(p: ResultSummaryProps) {
  const { result, errorFindings } = p;
  const n = result.words.length;
  const [filter, setFilter] = useState<ResultCat | 'all'>('all');
  const [selected, setSelected] = useState<number | null>(errorFindings[0]?.index ?? null);
  const cardRefs = useRef(new Map<number, HTMLButtonElement>());

  useEffect(() => {
    setFilter('all');
    setSelected(errorFindings[0]?.index ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result.createdAt]);

  const cats = useMemo(() => {
    const m = new Map<number, ResultCat>();
    for (const f of errorFindings) m.set(f.index, catOf(f));
    return m;
  }, [errorFindings]);

  const counts = useMemo(() => {
    const c: Partial<Record<ResultCat, number>> = {};
    for (const k of cats.values()) c[k] = (c[k] ?? 0) + 1;
    return c;
  }, [cats]);

  const shown = errorFindings.filter((f) => filter === 'all' || cats.get(f.index) === filter);
  const shownSet = new Set(shown.map((f) => f.index));
  const byIndex = new Map(errorFindings.map((f) => [f.index, f]));

  /* ---- الأبوابُ الثلاثة ---- */
  const pronErr = errorFindings.filter((f) => CAT[catOf(f)].group === 'pron').length;
  const tajErr = errorFindings.filter((f) => catOf(f) === 'tajweed').length;
  const hifzPct: number | null = result.abstained
    ? null
    : p.textCheck === 'unverified'
      ? null
      : p.textCheck === 'ok'
        ? pct(n ? (n - p.missingCount - p.extraCount) / n : 0)
        : p.matchPct;
  const judgedPron = result.harakat?.judged ?? 0;
  const pronPct: number | null = result.abstained || !judgedPron ? null : pct((judgedPron - pronErr) / judgedPron);
  const tajJudged = useMemo(() => {
    const s = new Set<number>((result.ruleChecks ?? []).map((r) => r.index));
    for (const w of result.words) {
      if (w.textHeard !== false && w.status !== 'silent' && (w.tajweed?.isMadd || w.tajweed?.isGhunna)) s.add(w.index);
    }
    return s.size;
  }, [result]);
  const tajPct: number | null = result.abstained || !tajJudged ? null : pct((tajJudged - tajErr) / tajJudged);

  /* ---- العنوانُ وسطرُه ---- */
  const title = result.abstained
    ? 'لم يُحكم على هذه التلاوة'
    : p.textWhole
      ? 'حفظك صحيح'
      : p.textCheck === 'ok' && p.gapNote
        ? `في حفظك ${p.gapNote}`
        : p.textCheck === 'demo'
          ? 'تجربة بلا ميكروفون'
          : p.textReason;
  const others = errorFindings.filter((f) => catOf(f) !== 'hifz').length;
  const textAccepted = p.textCheck === 'ok' || p.textCheck === 'demo';
  const sub = result.abstained
    ? 'التسجيلُ لا يصلح للحكم، فأعده في مكانٍ أهدأ.'
    : textAccepted
      ? `${noteCount(others)}${
          result.passed
            ? ''
            : result.overallScore < PASS_SCORE
              ? ` والدرجة دون حدّ الاجتياز (${PASS_SCORE}%).`
              : ' ولم تُجَز التلاوة، والسببُ في الخلاصة.'
        }`
      : p.textSub;
  const tapHint = errorFindings.length ? 'اضغط أي كلمة ملوّنة لتعرف السبب.' : '';

  /* ---- جملةُ الرأس ---- */
  const firstErr = errorFindings[0];
  const readTo = p.scope === 'surah' ? result.readTo ?? null : null;
  const drill = drillWordOf(result.targetKey) != null;
  const where =
    drill && result.words[0]
      ? result.words.length > 1
        ? `قرأتَ «${result.words.map((w) => w.word).join(' ')}» من الآية ${p.ayah} من سورة ${p.surahName}`
        : `قرأتَ كلمة «${result.words[0].word}» من الآية ${p.ayah} من سورة ${p.surahName}`
      : p.scope === 'ayah'
      ? `قرأتَ الآية ${p.ayah} من سورة ${p.surahName}`
      : readTo == null
        ? `قرأتَ سورة ${p.surahName} كاملة`
        : readTo === 1
          ? `قرأتَ الآية 1 من سورة ${p.surahName}`
          : `قرأتَ الآيات 1–${readTo} من سورة ${p.surahName}`;
  const progress = p.lastAyah > 0 ? (p.scope === 'ayah' ? p.ayah / p.lastAyah : readTo != null ? readTo / p.lastAyah : 1) : 1;

  const pick = (i: number) => {
    setSelected(i);
    if (filter !== 'all' && cats.get(i) !== filter) setFilter('all');
    requestAnimationFrame(() => cardRefs.current.get(i)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  };

  /** زمنُ الكلمة كلِّها خارجَ مقداره ولم يُتَّهم به (قام القياسُ على الحرف) — لا يُخفى */
  const approx = result.abstained
    ? []
    : result.words.filter(
        (w) => (w.status === 'short' || w.status === 'long') && w.textHeard !== false && !w.timingUnmeasured && !byIndex.has(w.index),
      );

  /**
   * غنّةٌ قِيست دون حدّها وحكمُها موقوف (alignment.ts: «حكمُ الغنّة موقوف»):
   * لا تُعدّ خطأً ولا تدخل الدرجة، ولا تُخفى — تُعرض تنبيهًا بقياسها.
   */
  const ghunnaAlerts = result.abstained
    ? []
    : (result.ruleChecks ?? []).filter(
        (r) => r.rule === 'ghunna' && r.state === 'insufficient' && (r.verdict === 'short' || r.verdict === 'missing'),
      );
  /**
   * مواضعُ وقفٍ محتملة (الحالةُ المشتركة للحدود، `boundary.ts`): بعدها علامةُ وقفٍ ولم
   * يُسمع سكوت، فلم يُحكم على ما يتوقّف عليها. تُقال عند الكلمة، لا صمتًا.
   */
  const boundaryAbstained = result.abstained
    ? []
    : (result.ruleChecks ?? []).filter((r) => r.boundary === 'undecided' && r.state === 'insufficient');

  const hasPossible = shown.some((f) => f.confidence === 'possible');
  const hasConfirmed = shown.some((f) => f.confidence === 'confirmed');
  const secs = result.analysisMs != null ? (result.analysisMs / 1000).toFixed(1) : null;

  return (
    <div className="result-page mx-auto flex max-w-[640px] flex-col pb-4">
      {/* الرأس: سهمُ الرجوع وعنوانٌ في الوسط */}
      <div className="relative flex h-12 items-center justify-center">
        <button
          type="button"
          onClick={p.onBack}
          aria-label="رجوع"
          className="absolute start-0 flex h-11 w-11 items-center justify-center text-slate-100 transition active:scale-95"
        >
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="ltr:-scale-x-100">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
        <h1 className="m-0 text-[18px] font-bold text-slate-100">نتيجة التلاوة</h1>
      </div>

      {/* شريطُ الموضع في السورة */}
      <div className="mt-2 h-[5px] overflow-hidden rounded-full bg-brand-500/15" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct(progress)}>
        <div className="h-full rounded-full bg-brand-600 transition-[width] duration-500" style={{ width: `${pct(progress)}%` }} />
      </div>

      <h2 className="m-0 mt-3 text-[19px] font-bold leading-[1.5] text-slate-100">
        {where}
        {firstErr ? (
          <>
            {' '}وانتبه لنطق «<span className="font-quran">{firstErr.word}</span>»
          </>
        ) : null}
      </h2>

      {/* بطاقةُ الدرجة */}
      <div className="card mt-3 flex items-center gap-3.5 !rounded-[24px] p-3.5">
        <BigRing value={result.abstained ? null : result.overallScore} passed={result.passed} />
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="text-[17px] font-bold leading-snug text-slate-100">{title}</span>
          <span className="text-[13px] leading-relaxed text-slate-500">
            {sub}
            {tapHint ? (
              <>
                <br />
                {tapHint}
              </>
            ) : null}
          </span>
        </div>
      </div>

      {/* الأبوابُ الثلاثة */}
      <div className="mt-2.5 grid grid-cols-3 gap-2">
        <Metric label="الحفظ" value={hifzPct} color={CAT.hifz.color} />
        <Metric label="النطق والتشكيل" value={pronPct} color={CAT.tashkeel.color} />
        <Metric label="التجويد" value={tajPct} color={CAT.tajweed.color} />
      </div>

      {p.children ? <div className="mt-3 flex flex-col gap-3">{p.children}</div> : null}

      {/* مرشِّحاتُ الأبواب */}
      {errorFindings.length ? (
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
          <Chip label="الكل" count={errorFindings.length} on={filter === 'all'} onClick={() => setFilter('all')} />
          {(Object.keys(CAT) as ResultCat[])
            .filter((k) => counts[k])
            .map((k) => (
              <Chip key={k} label={CAT[k].label} count={counts[k]!} color={CAT[k].color} on={filter === k} onClick={() => setFilter(k)} />
            ))}
        </div>
      ) : null}

      {/* نصُّ الآية: الكلمةُ الملوّنة تفتح سببَها */}
      <p className="m-0 mt-3 font-quran text-[24px] leading-[2.1] text-slate-100" dir="rtl">
        {result.words.map((w, i) => {
          const f = byIndex.get(i);
          const on = f && shownSet.has(i);
          if (!on) {
            return (
              <span key={i}>
                <span className={w.textHeard === false ? 'text-slate-500' : p.activeWord === i ? 'rounded bg-brand-500/10' : ''}>{w.word}</span>{' '}
              </span>
            );
          }
          const color = CAT[cats.get(i)!].color;
          const possible = f.confidence === 'possible';
          return (
            <span key={i}>
              <button
                type="button"
                onClick={() => pick(i)}
                aria-label={`سببُ الملاحظة في ${w.word}`}
                aria-pressed={selected === i}
                className="rounded-t-md px-1 transition"
                style={{
                  backgroundColor: `${color}${selected === i ? '2E' : '1C'}`,
                  borderBottom: `3px ${possible ? 'dashed' : 'solid'} ${color}`,
                  color,
                }}
              >
                {w.word}
              </button>{' '}
            </span>
          );
        })}
      </p>

      {hasConfirmed || hasPossible ? (
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-slate-500">
          {hasConfirmed ? (
            <span className="flex items-center gap-2">
              <span className="inline-block h-2.5 w-[26px] border-b-[3px] border-[#C2414B] bg-[#C2414B]/15" aria-hidden />
              ملوّن: خطأ مؤكد يُحتسب
            </span>
          ) : null}
          {hasPossible ? (
            <span className="flex items-center gap-2">
              <span className="inline-block h-2.5 w-[26px] border-b-[3px] border-dashed border-slate-500 bg-slate-500/10" aria-hidden />
              منقّط: {CONFIDENCE_AR.possible}
            </span>
          ) : null}
        </div>
      ) : null}

      {/* بطاقاتُ السبب */}
      {shown.length ? (
        <div className="mt-3 flex flex-col gap-2">
          {shown.map((f) => {
            const cat = cats.get(f.index)!;
            const color = CAT[cat].color;
            const t = cardTitle(f, cat);
            const pr = f.primary;
            const on = selected === f.index;
            return (
              <button
                key={f.index}
                ref={(el) => {
                  if (el) cardRefs.current.set(f.index, el);
                  else cardRefs.current.delete(f.index);
                }}
                type="button"
                onClick={() => p.onOpenError(f.index)}
                className="flex items-center gap-3 rounded-[18px] px-3.5 py-3 text-start transition"
                style={{
                  backgroundColor: `${color}${on ? '24' : '17'}`,
                  borderInlineStart: `4px solid ${color}`,
                  boxShadow: on ? `0 0 0 1.5px ${color}55` : undefined,
                }}
              >
                <CatIcon cat={cat} color={color} />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-[15.5px] font-bold leading-snug text-slate-100">
                    {t.lead}
                    {t.sep}«<span className="font-quran">{f.word}</span>»
                  </span>
                  {pr.want && pr.said ? (
                    <span className="flex flex-wrap items-baseline gap-x-5 text-[13.5px] text-slate-300">
                      <span>
                        الصواب: <span className="font-quran text-[18px] text-slate-100">{pr.want}</span>
                      </span>
                      <span>
                        سمعت: <span className="font-quran text-[18px]" style={{ color }}>{pr.said}</span>
                      </span>
                    </span>
                  ) : (
                    <span className="text-[12.5px] leading-relaxed text-slate-300">{pr.what}</span>
                  )}
                  {alsoOf(f).length ? (
                    <span className="text-[12.5px] leading-relaxed text-slate-400">وفيها أيضًا: {alsoOf(f).join('، ')}</span>
                  ) : null}
                  {f.confidence === 'possible' ? <span className="text-[12px] font-semibold text-slate-500">{CONFIDENCE_AR.possible}</span> : null}
                </span>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden className="flex-none text-slate-500 ltr:-scale-x-100">
                  <path d="m15 6-6 6 6 6" />
                </svg>
              </button>
            );
          })}
        </div>
      ) : null}

      {/*
        * زمنُ الكلمة كلِّها خارجَ مقداره، وقد قام القياسُ على الحرف فلم يُتَّهم به:
        * كان يُرى في «تفصيل التلاوة» وحده («أطول من المطلوب») ولا يُرى هنا.
        * فيُعرض هنا كلُّه، موسومًا بأنّه تقريبيّ: يدخل في الدرجة اليوم ولا يمنع الاجتياز وحده.
        */}
      {approx.length && filter === 'all' ? (
        <div className="mt-3 rounded-[18px] border border-line px-3.5 py-3">
          <p className="text-[14px] font-bold text-slate-200">زمنُ {approx.length === 1 ? 'كلمةٍ' : 'كلماتٍ'} خارجَ مقداره · قياسٌ تقريبيّ</p>
          <p className="mt-0.5 text-[12px] leading-relaxed text-slate-500">
            يُقاس على الكلمة كلِّها لا على حروفها، فهو تقريبيّ: يدخل في الدرجة ولا يمنع الاجتياز وحده، ولا تتقدّم نصيحتُه على خطأٍ قِيس على الحرف. وما قِيس على الحرف نفسِه في البطاقات أعلاه.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {approx.map((w) => (
              <span key={w.index} className="chip tone-gray gap-1.5">
                <span className="font-quran text-[17px]">{w.word}</span>
                <span className="text-[12px]">{w.status === 'short' ? 'أقصر' : 'أطول'}</span>
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {ghunnaAlerts.length && (filter === 'all' || filter === 'tajweed') ? (
        <div className="mt-3 rounded-[18px] border border-line px-3.5 py-3">
          <p className="text-[14px] font-bold text-slate-200">
            {ghunnaAlerts.length === 1 ? 'غنّةٌ' : 'غنّاتٌ'} أقصرُ من حدّها · تنبيهٌ لا يُحتسب
          </p>
          <p className="mt-0.5 text-[12px] leading-relaxed text-slate-500">
            غنّةُ الإقلاب والمشدَّد والشفويّ لم يُقَس عليها المرجعُ الذاتيّ بعد، فحدُّها موقوفٌ: لا يُعدّ هذا خطأً ولا يُنقص درجتك. استمع لغنّتك فيها.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {ghunnaAlerts.map((r) => (
              <span key={`${r.index}-${r.label}`} className="chip tone-gray gap-1.5">
                <span className="font-quran text-[17px]">{r.word}</span>
                <span className="text-[12px]">{r.verdict === 'missing' ? 'لم تظهر' : 'أقصر'}</span>
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {boundaryAbstained.length && (filter === 'all' || filter === 'tajweed') ? (
        <div className="mt-3 rounded-[18px] border border-line px-3.5 py-3">
          <p className="text-[14px] font-bold text-slate-200">لم يُحكم عليها · موضعُ وقفٍ محتمل</p>
          <p className="mt-0.5 text-[12px] leading-relaxed text-slate-500">
            بعد هذه الكلمات علامةُ وقفٍ ولم يُسمع سكوت، فقد تكون وقفتَ وقد تكون وصلت، وحكمُها يختلف بينهما.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {boundaryAbstained.map((r) => (
              <span key={`b-${r.index}-${r.label}`} className="chip tone-gray gap-1.5">
                <span className="font-quran text-[17px]">{r.word}</span>
                <span className="text-[12px]">{(r.note.split(':')[0] ?? '').trim()}</span>
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {errorFindings.length && !result.abstained ? <Dispute result={result} surahId={p.surahId} ayah={p.ayah} findings={errorFindings} /> : null}

      <p className="m-0 mt-3 text-[13px] leading-[1.8] text-slate-500">
        ملاحظات النطق والتجويد آلية وقد تخطئ، ولا تغني عن المعلّم.
        {secs ? (
          <>
            <br />
            استغرق الحكم بعد انتهائك {secs} ثانية
          </>
        ) : null}
      </p>

      {/* «التالي»: ثابتٌ في الأسفل */}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pt-7"
        style={{
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 14px)',
          // أرضيّةٌ تتلاشى خلف الزرّ: يطفو فوق المحتوى ولا يلتصق بما تحته
          background: 'linear-gradient(to top, var(--page-bg) 58%, transparent)',
        }}
      >
        <button
          type="button"
          onClick={p.onNext}
          className="pointer-events-auto mx-auto flex h-[50px] w-full max-w-[640px] items-center justify-center rounded-full bg-brand-600 text-[17px] font-bold text-white shadow-dock transition active:scale-[0.99] [.theme-night_&]:bg-brand-700"
        >
          {p.nextLabel}
        </button>
      </div>
    </div>
  );
}

/** «قراءتي كلها صحيحة»: يُسجَّل اعتراضًا على كلِّ ملاحظةٍ في الآية — على الجهاز وحده، ولا يُغيّر الحكم */
function Dispute({ result, surahId, ayah, findings }: { result: AlignmentResult; surahId: number; ayah: number; findings: WordFinding[] }) {
  const [list, setList] = useState<FeedbackRecord[]>([]);
  useEffect(() => setList(loadFeedback()), []);
  const done = findings.every((f) => hasFeedback(list, surahId, ayah, f.index, 'false-positive'));
  const send = () => {
    let next = list;
    for (const f of findings) {
      if (hasFeedback(next, surahId, ayah, f.index, 'false-positive')) continue;
      next = addFeedback({
        at: Date.now(),
        kind: 'false-positive',
        surahId,
        ayah,
        wordIndex: f.index,
        word: f.word,
        verdict: f.primary.label,
        engine: result.engine ?? 'unknown',
        shareConsent: false,
      });
    }
    setList(next);
  };
  if (done) {
    return (
      <p className="m-0 mt-4 flex items-center justify-center gap-2 text-center text-[13px] text-slate-500">
        <CheckCircle className="text-brand-600" />
        سُجّل اعتراضك على جهازك، ليُراجَع به الحكم
      </p>
    );
  }
  return (
    <button type="button" onClick={send} className="mt-4 flex items-center justify-center gap-2 self-center py-2 text-[15.5px] font-bold text-brand-600">
      <CheckCircle />
      قراءتي كلها صحيحة
    </button>
  );
}

function CheckCircle({ className = '' }: { className?: string }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`flex-none ${className}`}>
      <circle cx="12" cy="12" r="9.5" />
      <path d="m8 12.3 2.6 2.6L16 9.5" />
    </svg>
  );
}

function CatIcon({ cat, color }: { cat: ResultCat; color: string }) {
  if (cat === 'tashkeel') {
    return (
      <span className="font-en flex-none text-[21px] font-bold leading-none" style={{ color }} aria-hidden>
        T<span className="text-[15px]">т</span>
      </span>
    );
  }
  if (cat === 'letters') {
    return (
      <span className="flex-none font-quran text-[21px] font-bold leading-none" style={{ color }} aria-hidden>
        أ
      </span>
    );
  }
  if (cat === 'hifz') {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="flex-none">
        <path d="M4 19.5V5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2Zm0 0A2 2 0 0 0 6 22h13" />
      </svg>
    );
  }
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" aria-hidden className="flex-none">
      <path d="M3 12h2M7 8v8M11 5v14M15 9v6M19 11v2M21 12h0" />
    </svg>
  );
}

function Metric({ label, value, color }: { label: string; value: number | null; color: string }) {
  return (
    <div className="card flex flex-col gap-2 !rounded-[18px] px-3 py-3">
      <span className="text-[12px] leading-tight text-slate-400">{label}</span>
      <span className="font-en text-[19px] font-bold leading-none" style={{ color }} dir="ltr">
        {value == null ? '—' : `${value}%`}
      </span>
      <span className="h-[5px] overflow-hidden rounded-full bg-slate-500/15">
        <span className="block h-full rounded-full" style={{ width: `${value ?? 0}%`, backgroundColor: color }} />
      </span>
    </div>
  );
}

function Chip({ label, count, on, onClick, color }: { label: string; count: number; on: boolean; onClick: () => void; color?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`flex h-[40px] flex-none items-center gap-2 rounded-full px-1.5 pe-4 text-[15px] font-bold transition ${
        on ? 'bg-[#1F1F1F] text-white [.theme-night_&]:bg-slate-100 [.theme-night_&]:text-ink-950' : 'card !rounded-full text-slate-100'
      }`}
    >
      <span
        className="font-en flex h-7 w-7 items-center justify-center rounded-full text-[13.5px]"
        style={on ? { backgroundColor: 'rgba(255,255,255,0.18)' } : { backgroundColor: `${color ?? '#888888'}1F`, color: color ?? undefined }}
      >
        {count}
      </span>
      {label}
    </button>
  );
}

/** حلقةُ الدرجة الكبيرة: خضراءُ للمجاز، وذهبيّةٌ لما دون الحدّ */
function BigRing({ value, passed }: { value: number | null; passed: boolean }) {
  const size = 88;
  const sw = 11;
  const r = (size - sw) / 2;
  const c = 2 * Math.PI * r;
  const v = value == null ? 0 : Math.max(0, Math.min(100, value));
  const stroke = passed ? 'rgb(var(--c-brand-600))' : '#B7791F';
  return (
    <div className="relative flex-none" style={{ width: size, height: size }} role="img" aria-label={value == null ? 'بلا درجة' : `الدرجة ${Math.round(v)} من 100`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--c-brand-500) / 0.14)" strokeWidth={sw} />
        {value == null ? null : (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={stroke}
            strokeWidth={sw}
            strokeLinecap="round"
            strokeDasharray={`${((v / 100) * c).toFixed(1)} ${c.toFixed(1)}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )}
      </svg>
      <span
        className="font-en absolute inset-0 flex items-center justify-center text-[21px] font-bold"
        style={{ color: passed ? 'rgb(var(--c-brand-600))' : '#B7791F' }}
        dir="ltr"
      >
        {value == null ? '—' : `${Math.round(v)}%`}
      </span>
    </div>
  );
}
