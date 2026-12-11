'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { energyEnvelope } from '@/lib/audio';
import { resultPulse, wordViolation } from '@/lib/haptics';
import { HARAKA_MS, TAJWEED_SOURCES, TEMPO_META, timingTraceAt } from '@/lib/tajweed';
import { PASS_SCORE } from '@/lib/types';
import type { AlignmentResult, Tempo } from '@/lib/types';
import { CONFIDENCE_AR, findingTally, wordFindings, wordGaps } from '@/lib/findings';
import { arabicDigits, ayahLabel } from '@/lib/corpus';
import { TEXT_GATE_OK } from '@/lib/match';
import { fmtSec, plainSurahName, waveThemeColors } from '@/lib/util';
import { useTahqiq } from '@/store';
import RuleBadges from './RuleBadges';
import WordFindingCard from './WordFindingCard';
import { LuAlert } from './icons';
import { Badge, IconPause, IconPlay, IconWaveEmpty, Panel, ScreenHeader, StatusBadge } from './ui';

const MAX_ROWS = 500;

const ENGINE_LABEL: Record<string, string> = {
  'whisper-attn': 'سماع ذكي — يتبع كل كلمة من تلاوتك',
  'whisper-ts': 'سماع ذكي — يوقّت كلمات تلاوتك',
  'whisper-energy': 'سماع ذكي مع قياس الصوت',
  'offline-dtw': 'قياس الصوت مباشرة',
};

/** اسم طريقة التقييم كما تُعرض — وتُذكر اللحظية منها صراحةً */
function engineLabel(result: { engine: string; instant?: boolean }): string {
  return result.instant ? 'قياسٌ لحظي للأزمنة (بلا سماع ذكي)' : (ENGINE_LABEL[result.engine] ?? result.engine);
}

/**
 * عرض المرجع الزمنيّ للكلمة: قيمةٌ واحدة إن لم يكن للموضع إلا وجه، ونطاقٌ
 * (أدنى الأوجه ← أعلاها) إن جاز فيه القصرُ والتوسّطُ والإشباع — كالعروض
 * للسكون وبدل ورش والمنفصل، فلا يظنّ القارئ أن ما دون الإشباع خطأ.
 */
function expectedLabel(tj: { expectedMs: number; minMs?: number; maxMs?: number }): string {
  const lo = Math.min(tj.minMs ?? tj.expectedMs, tj.expectedMs);
  const hi = Math.max(tj.maxMs ?? tj.expectedMs, tj.expectedMs);
  return hi > lo * 1.12 ? `${fmtSec(lo)}–${fmtSec(hi)}` : fmtSec(tj.expectedMs);
}

function cardTone(status: string, active: boolean, unheard = false): string {
  const ring = active ? 'ring-2 ring-brand-400 shadow-[0_0_18px_rgba(11,93,71,0.24)]' : '';
  if (unheard) return `border-line bg-ink-850/60 opacity-80 ${ring}`;
  if (status === 'excellent' || status === 'ok') return `border-mint-500/50 bg-mint-500/10 ${ring}`;
  if (status === 'short' || status === 'long') return `border-warn-500/55 bg-warn-500/10 shake-error ${ring}`;
  if (status === 'silent') return `border-danger-500/55 bg-danger-500/10 pulse-miss ${ring}`;
  return `border-line bg-ink-850/60 ${ring}`;
}

const TEMPO_AR: Record<Tempo, string> = { hadr: 'الحَدْر', tadwir: 'التدوير', tartil: 'الترتيل' };

export default function AlignmentConsole() {
  const result = useTahqiq((s) => s.result);
  const processing = useTahqiq((s) => s.processing);
  const stage = useTahqiq((s) => s.stage);
  const activeWord = useTahqiq((s) => s.activeWord);
  const setActiveWord = useTahqiq((s) => s.setActiveWord);
  const alertOn = useTahqiq((s) => s.alertOn);
  const setTempo = useTahqiq((s) => s.setTempo);
  const requestRerun = useTahqiq((s) => s.requestRerun);
  const setActiveTab = useTahqiq((s) => s.setActiveTab);
  const setAlertOn = useTahqiq((s) => s.setAlertOn);
  const setErrorFocus = useTahqiq((s) => s.setErrorFocus);
  const advanceAyah = useTahqiq((s) => s.advanceAyah);
  const selectedAyah = useTahqiq((s) => s.selectedAyah);
  const data = useTahqiq((s) => s.surahCache[s.selectedSurahId] ?? null);
  /**
   * أسماءُ الأحكام التي قِيست من الصوت في كلِّ كلمة — تُوسَم بنقطةٍ في
   * شاراتها، فيُعلم المقيسُ من المعروض تعليمًا.
   */
  const measuredLabels = useMemo(() => {
    const m = new Map<number, Set<string>>();
    for (const r of result?.ruleChecks ?? []) {
      if (!m.has(r.index)) m.set(r.index, new Set());
      m.get(r.index)!.add(r.label);
    }
    return m;
  }, [result]);
  /** نصائحُ المدرّب بعد طرح ما له بطاقةُ نتيجةٍ في الأسفل */
  const coachTips = useMemo(() => {
    if (!result) return [];
    const carded = new Set(wordFindings(result).map((f) => f.index));
    return result.tips.filter((t) => !carded.has(t.index));
  }, [result]);
  const scope = useTahqiq((s) => s.scope);
  const riwayah = useTahqiq((s) => s.riwayah);

  const [playing, setPlaying] = useState(false);
  const [openRow, setOpenRow] = useState<number | null>(null);
  /** نافذةُ «تفصيل التلاوة»: تُفتح بزرّ، وتبقى في الصفحة مخفيّةً ليبقى مشغّلُ التسجيل حاضرًا */
  const [detailsOpen, setDetailsOpen] = useState(false);
  const detailsCloseRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (!detailsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDetailsOpen(false);
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    detailsCloseRef.current?.focus();
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [detailsOpen]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef(0);
  const clockRef = useRef<{ t0: number; offset: number } | null>(null);
  const lastIdxRef = useRef(-1);

  const energy = useMemo(() => (result?.samples ? Array.from(energyEnvelope(result.samples, 40)) : []), [result]);
  const durationMs = result?.durationMs ?? 0;

  /**
   * شرحُ عدّ حركات الكلمة المفتوحة: يُحسب عند الطلب فقط (لا يُثقل العرض)،
   * وبنفس السياق وشارات الوقف التي بُني بها الزمنُ المعروض في الصفّ.
   */
  const openTrace = useMemo(() => {
    if (!result || openRow === null || openRow < 0 || openRow >= result.words.length) return null;
    try {
      return timingTraceAt(
        result.words.map((w) => ({ word: w.word, ayah: w.ayah })),
        openRow,
        riwayah,
        result.tempo,
      );
    } catch {
      return null;
    }
  }, [result, openRow, riwayah]);

  useEffect(() => {
    setPlaying(false);
    clockRef.current = null;
    lastIdxRef.current = -1;
    setOpenRow(null);
    setActiveWord(-1);
    setDetailsOpen(false);
  }, [result, setActiveWord]);

  useEffect(() => {
    if (!result) return;
    resultPulse(result.passed);
  }, [result?.createdAt]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(
    () => () => {
      cancelAnimationFrame(rafRef.current);
      audioRef.current?.pause();
    },
    [],
  );

  const currentT = (): number => {
    if (!result) return 0;
    if (result.audioUrl && audioRef.current) return audioRef.current.currentTime * 1000;
    if (clockRef.current) return clockRef.current.offset + (performance.now() - clockRef.current.t0);
    return 0;
  };

  function indexAt(t: number): number {
    if (!result) return -1;
    if (t < 150) return -1;
    let idx = -1;
    for (let i = 0; i < result.words.length; i++) {
      if (t >= result.words[i].startMs && t <= result.words[i].endMs) {
        idx = i;
        break;
      }
      if (t > result.words[i].endMs) idx = i;
    }
    return idx;
  }

  function drawWave(tMs: number) {
    const c = canvasRef.current;
    if (!c || !energy.length) return;
    const dpr = window.devicePixelRatio || 1;
    const w = c.clientWidth;
    const h = c.clientHeight;
    if (w === 0 || h === 0) return;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const max = Math.max(...energy, 1e-6);
    const n = energy.length;
    const bw = w / n;
    const progress = durationMs > 0 ? tMs / durationMs : 0;
    const wave = waveThemeColors();
    for (let i = 0; i < n; i++) {
      const v = energy[i] / max;
      const bh = Math.max(2, v * (h - 10));
      ctx.fillStyle = i / n <= progress ? wave.done : wave.todo;
      ctx.fillRect(i * bw, (h - bh) / 2, Math.max(1, bw - 0.6), bh);
    }
    ctx.fillStyle = wave.playhead;
    ctx.fillRect(Math.max(0, w * progress - 1), 0, 2, h);
  }

  useEffect(() => {
    if (result) drawWave(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result, energy]);

  function loop() {
    if (!result) return;
    const t = Math.min(currentT(), durationMs);
    drawWave(t);
    const idx = indexAt(t);
    if (idx !== lastIdxRef.current) {
      lastIdxRef.current = idx;
      setActiveWord(idx);
      const w = idx >= 0 ? result.words[idx] : null;
      if (w && alertOn && w.textHeard !== false && (w.status === 'short' || w.status === 'long' || w.status === 'silent')) {
        wordViolation(w.status);
      }
    }
    if (t >= durationMs && durationMs > 0) {
      setPlaying(false);
      setActiveWord(-1);
      return;
    }
    rafRef.current = requestAnimationFrame(loop);
  }

  function togglePlay() {
    if (!result) return;
    if (playing) {
      audioRef.current?.pause();
      if (clockRef.current) clockRef.current = { t0: performance.now(), offset: currentT() };
      setPlaying(false);
      cancelAnimationFrame(rafRef.current);
      return;
    }
    if (result.audioUrl && audioRef.current) {
      audioRef.current.currentTime = 0;
      void audioRef.current.play().catch(() => {});
    } else {
      clockRef.current = { t0: performance.now(), offset: 0 };
    }
    setPlaying(true);
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(loop);
  }

  if (processing) {
    return (
      <div className="fade-up">
        <ScreenHeader title="نتيجة التلاوة" onBack={() => setActiveTab('recite')} />
        <div className="card mx-auto flex max-w-[640px] flex-col items-center gap-3 px-5 py-12 text-center">
          <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-brand-50 border-t-brand-600" />
          <p className="text-[16px] font-bold text-slate-100">جارٍ التحليل…</p>
          <p className="text-[12px] text-slate-500">{stage}</p>
          <div className="seg h-1.5 w-56 overflow-hidden rounded-full">
            <div className="shimmer h-full w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="fade-up">
        <ScreenHeader title="نتيجة التلاوة" onBack={() => setActiveTab('recite')} />
        <div className="card mx-auto flex max-w-[640px] flex-col items-center gap-3 px-5 py-14 text-center">
          <IconWaveEmpty className="h-10 w-28 text-slate-500" />
          <p className="text-[16px] font-bold text-slate-100">لا توجد نتيجة بعد</p>
          <p className="max-w-md text-[13px] leading-relaxed text-slate-500">
            اختر الآية من المصحف واضغط زرّ التسجيل، أو جرّب «تجربة سريعة» لترى مثالًا جاهزًا دون تسجيل.
          </p>
          <button type="button" onClick={() => setActiveTab('recite')} className="btn mt-2 px-6">
            ابدأ التلاوة
          </button>
        </div>
      </div>
    );
  }

  const rows = result.words.slice(0, MAX_ROWS);
  const lastAyah = data?.meta.numberOfAyahs ?? 0;
  const hasNext = scope === 'ayah' && lastAyah > 0 && selectedAyah < lastAyah;
  const surahDone = scope === 'ayah' && lastAyah > 0 && selectedAyah >= lastAyah && result.passed;
  const tipByIndex = new Map(result.tips.map((t) => [t.index, t]));
  const matchPct = Math.round(result.transcriptMatch * 100);
  const textCheck = result.textCheck ?? (result.matchSource === 'demo' ? 'demo' : result.matchSource === 'coverage' ? 'unverified' : 'ok');
  const textOk = textCheck === 'ok' || textCheck === 'demo';
  /** أخفق السماع الذكي: صوتٌ بيّن ولم يُخرج لفظًا عربيًّا واحدًا */
  const textUnavailable = !!result.textUnavailable;
  /** ما ردّه محرّك السماع بعد السؤال المغلق: خطأُ تلاوةٍ لا خطأُ سماع */
  const asrRejected = (result.asrDiffs ?? []).filter((d) => !d.accepted);
  const asrExtras = result.asrExtras ?? [];
  /**
   * كلمةٌ ناقصة أو زائدة (بدليلين — انظر wordGaps): فلا تبقى شارةُ «قرأتَ نصَّ
   * هذه الآية» خضراءَ، فقد قُرئت الآيةُ لا نصُّها كما هو.
   */
  const gaps = wordGaps(result);
  const gapNote = [
    gaps.missing.length ? (gaps.missing.length === 1 ? 'كلمةٌ ناقصة' : `${gaps.missing.length} كلماتٍ ناقصة`) : '',
    gaps.extra.length ? (gaps.extra.length === 1 ? 'كلامٌ زائد' : `كلامٌ زائد في ${gaps.extra.length} مواضع`) : '',
  ].filter(Boolean).join('، و');
  const textWhole = textCheck === 'ok' && !gapNote;
  /** تبديلُ المرتبة ثم إعادةُ تقييم التسجيل نفسه بها — بلا إعادة تلاوة */
  const onUseTempo = (t: Tempo) => {
    setTempo(t); // يمسح النتيجة الحالية (مسطرتُها تغيّرت)
    requestRerun();
    setActiveTab('recite'); // هناك تُركَّب لوحةُ التسجيل فتُنفِّذ الطلب وتُظهر تقدُّمه
  };
  /** اللحنُ الجليُّ المقطوعُ به — يُرفع إلى رأس الصفحة */
  const lahnHead = result.words.flatMap((w) =>
    (w.lahn ?? []).filter((l) => l.jaliy && l.sure).map((l) => ({ word: w.word, note: l.note, at: l.at })),
  );
  /** الكلماتُ التي عُلِّم على حروفها أو حركاتها، باللحن الجليّ أوّلًا */
  const lahnWords = result.words
    .filter((w) => w.lahn?.length)
    .sort((a, b) => Number(b.lahn!.some((l) => l.jaliy && l.sure)) - Number(a.lahn!.some((l) => l.jaliy && l.sure)));
  const matchSub =
    textCheck === 'nospeech'
      ? 'لم يُسمع في التسجيل كلامٌ أصلًا (صمتٌ أو ضجيج)'
      : textCheck === 'unverified'
        ? textUnavailable
          ? 'لم يتمكّن السماع الذكي من تمييز الألفاظ — الأزمنة للعرض فقط ولا تُجيز الآية'
          : 'لم يُتحقَّق من النصّ — هذه تغطية الكلمات المسموعة فقط'
        : textCheck === 'demo'
          ? 'محاكاة للتجربة — بلا ميكروفون'
          : textCheck === 'mismatch'
            ? result.textKind === 'quran' && result.heardOf
              ? `المقروء آيةٌ أخرى: ${ayahLabel(result.heardOf)}`
              : result.textKind === 'speech'
                ? 'ما سُمع كلامٌ عاديٌّ ليس من القرآن'
                : 'ما سُمع ليس نصَّ هذه الآية'
            : textCheck === 'weak'
              ? result.textKind === 'quran' && result.heardOf
                ? `المقروء يُشبه آيةً أخرى: ${ayahLabel(result.heardOf)}`
                : 'تبيّن بعضُ نصّ الآية فقط'
              : 'تبيّن نصّ الآية في تلاوتك';
  const matchTone: 'mint' | 'gold' | 'warn' | 'slate' =
    textCheck === 'unverified' ? 'slate' : textOk ? (matchPct >= 70 ? 'mint' : 'gold') : 'warn';
  /** لم يُسمع كلام: تُعرض النسبة صفرًا لا «—» */
  const matchValue = textCheck === 'unverified' ? '—' : `${matchPct}%`;
  /** عنوان بطاقة الاجتياز: يُصرَّح بسبب عدم الاجتياز إن كان النصّ */
  const textFailTitle =
    textCheck === 'nospeech'
      ? 'لم تُجتز — لم يُسمع في التسجيل كلام'
      : result.textKind === 'speech'
        ? 'لم تُجتز — المقروء كلامٌ عاديٌّ ليس من القرآن'
        : result.textKind === 'quran' && result.heardOf
          ? `لم تُجتز — المقروء آيةٌ أخرى (${ayahLabel(result.heardOf)})`
          : textCheck === 'weak'
            ? 'لم تُجتز — لم يتبيّن نصّ الآية كاملًا'
            : 'لم تُجتز — المقروء ليس نصَّ الآية';
  /** عنوانُ الحكم — من تلاوتك وحدها، لا من مطابقة قارئ */
  const passTitle = result.passed
    ? 'اجتزت الآية'
    : textOk
      ? 'لم تُجتز بعد'
      : textCheck === 'unverified'
        ? textUnavailable
          ? 'لم تُجتز — لم يتبيّن اللفظ (الأزمنة للعرض فقط)'
          : 'نتيجةٌ أوّلية — لم يُتحقَّق من النصّ بعد'
        : textFailTitle;

  const glossary = (() => {
    const seen = new Map<string, { label: string; note: string }>();
    for (const w of result.words) {
      for (const r of w.tajweed.rules) {
        if (r.note && !seen.has(r.label)) seen.set(r.label, { label: r.label, note: r.note });
      }
    }
    return [...seen.values()];
  })();

  /* ---- رأسُ النتيجة كما في التصميم: مكانُ الآية، وجملةٌ واحدة، وما يحتاج إصلاحًا ---- */
  const resultPlace = data
    ? scope === 'ayah'
      ? `${plainSurahName(data.meta.name)} · ${arabicDigits(selectedAyah)}`
      : `${plainSurahName(data.meta.name)} · السورة كاملة`
    : '';
  const errorFindings = wordFindings(result, 'error');
  const errSet = new Set(errorFindings.map((f) => f.index));
  const okWords = result.words.filter((w) => w.textHeard !== false && (w.status === 'excellent' || w.status === 'ok')).length;
  const nErr = errorFindings.length;
  const okPart = okWords === result.words.length ? 'كلُّ الكلمات في مقدارها' : `${arabicDigits(okWords)} ${okWords >= 3 && okWords <= 10 ? 'كلمات' : 'كلمة'} في مقدارها`;
  const errPart =
    nErr === 0
      ? result.passed
        ? 'ولا ملاحظةَ تستحقّ الإصلاح'
        : `والدرجةُ دون حدّ الاجتياز (${arabicDigits(PASS_SCORE)}٪)`
      : nErr === 1
        ? 'وملاحظةٌ واحدة تستحقّ الإصلاح'
        : nErr === 2
          ? 'وملاحظتان تستحقّان الإصلاح'
          : `و${arabicDigits(nErr)} ${nErr <= 10 ? 'ملاحظات' : 'ملاحظةً'} تستحقّ الإصلاح`;
  const nPossible = errorFindings.filter((f) => f.confidence === 'possible').length;
  const reviewPart = nPossible ? `، ${nPossible === nErr ? 'وكلُّها' : `منها ${arabicDigits(nPossible)}`} تحتاج مراجعة` : '';
  const summaryLine = result.abstained
    ? 'التسجيلُ لا يصلح للحكم — أعد التسجيل في مكانٍ أهدأ'
    : textOk
      ? `${okPart}، ${errPart}${nErr ? reviewPart : ''}`
      : textCheck === 'unverified'
        ? passTitle
        : textFailTitle.replace(/^لم تُجتز — /, '');
  const openError = (i: number) => {
    setErrorFocus(i);
    setActiveTab('errors');
  };

  return (
    <div className="fade-up">
      <ScreenHeader
        title="نتيجة التلاوة"
        onBack={() => setActiveTab('recite')}
        action={<span className="text-[13px] text-slate-500">{resultPlace}</span>}
      />

      <div className="mx-auto flex max-w-[640px] flex-col gap-3.5">
        {/* الامتناعُ عن الحكم: التسجيلُ نفسُه لا يصلح — فلا درجةَ ولا اتّهام */}
        {result.abstained ? (
          <div className="tone-warnbox rounded-[24px] p-4">
            <p className="flex items-center gap-2 text-[14px] font-bold">
              <LuAlert className="h-4.5 w-4.5" /> لم يُحكم على هذه التلاوة
            </p>
            <ul className="mt-2 space-y-1.5">
              {(result.audio?.reasons ?? []).map((r, i) => (
                <li key={i} className="text-[13px] leading-relaxed text-slate-300">
                  · {r}
                </li>
              ))}
            </ul>
            {result.audio?.advice ? <p className="mt-2 text-[13px] font-semibold text-slate-100">{result.audio.advice}</p> : null}
            <p className="mt-2 text-[12px] leading-relaxed text-slate-500">
              لم يُنسب إليك خطأٌ ولم تُمنح درجة: الحكمُ على الحروف من تسجيلٍ كهذا رجمٌ بالغيب، وأن نسكت خيرٌ من أن
              نتّهمك بما لم تقع فيه.
            </p>
          </div>
        ) : null}

        {/* بطاقةُ الدرجة: حلقةٌ ٧٦ بكسل، وشارةُ الحكم، وجملةٌ واحدة */}
        <div className="card flex items-center gap-4 p-[18px]">
          <ScoreRing value={result.abstained ? null : result.overallScore} />
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className={`chip self-start ${result.passed ? 'tone-ok' : 'tone-err'}`}>
              {result.passed ? '✓ اجتزت الآية' : textOk || textCheck === 'unverified' ? 'لم تُجتز بعد' : 'لم تُجتز'}
            </span>
            <span className="text-[14px] leading-normal text-slate-300">{summaryLine}</span>
          </div>
        </div>

        {/* لماذا لم تُجتز: السببُ نفسُه في النتيجة، لا في التفصيل وحده */}
        {!result.passed && !result.abstained && textOk ? (
          <div className="tone-warnbox flex flex-col gap-2 rounded-[18px] p-3.5">
            <span className="text-[13px] font-bold">لماذا لم تُجتز</span>
            <span className="text-[13px] leading-relaxed">{result.summary.replace(/\*\*/g, '')}</span>
            {result.suggestedTempo ? (
              <button type="button" onClick={() => onUseTempo(result.suggestedTempo!)} className="btn self-start !h-10 !px-4 !text-[13px]">
                قيّم بمرتبة {TEMPO_AR[result.suggestedTempo]}
              </button>
            ) : null}
          </div>
        ) : null}

        {/* شريطُ التحقّق من النصّ */}
        <div
          className={`flex items-center gap-2 rounded-[14px] px-3 py-2.5 text-[12px] ${
            textWhole ? 'bg-brand-50 text-brand-500' : textCheck === 'demo' || textCheck === 'unverified' ? 'tone-gray' : 'tone-warnbox'
          }`}
        >
          {textWhole ? <IconCheck16 /> : <LuAlert className="h-4 w-4 flex-none" />}
          <span>
            {textWhole
              ? 'تحقّق السماع الذكي: قرأتَ نصَّ هذه الآية'
              : textCheck === 'ok'
                ? `قرأتَ هذه الآية، وفي تلاوتك ${gapNote} — انظر الكلمات المعلَّمة`
                : matchSub}
          </span>
        </div>

        {/* نصُّ الآية: ما فيه خطأٌ مقيسٌ بالبرتقاليّ المموّج، ويفتح تصحيحَه */}
        <div className="card px-4 pb-2.5 pt-4">
          <p className="m-0 text-center font-quran text-[23px] leading-[2.1] text-brand-600" dir="rtl">
            {result.words.map((w, i) => {
              const isErr = errSet.has(i);
              return (
                <span key={i}>
                  {isErr ? (
                    <button
                      type="button"
                      onClick={() => openError(i)}
                      className="text-err underline decoration-wavy underline-offset-[9px]"
                      aria-label={`تصحيح كلمة ${w.word}`}
                    >
                      {w.word}
                    </button>
                  ) : (
                    <span className={w.textHeard === false ? 'text-slate-500' : activeWord === i ? 'rounded bg-brand-50' : ''}>{w.word}</span>
                  )}{' '}
                </span>
              );
            })}
          </p>
        </div>

        {/* ما يحتاج إصلاحًا */}
        {errorFindings.length ? (
          <div className="flex flex-col gap-2">
            <span className="text-[15px] font-bold text-slate-100">ما يحتاج إصلاحًا</span>
            {errorFindings.slice(0, 5).map((f) => (
              <button
                key={f.index}
                type="button"
                onClick={() => openError(f.index)}
                className="card flex items-center gap-3 px-3.5 py-3 text-start text-slate-100"
              >
                <span
                  className={`${f.confidence === 'confirmed' ? 'tone-err' : 'tone-amber'} flex h-10 w-10 flex-none items-center justify-center rounded-xl font-bold`}
                  title={CONFIDENCE_AR[f.confidence]}
                >
                  {f.confidence === 'confirmed' ? '!' : '؟'}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="font-quran text-[20px] leading-[1.3]">{f.word}</span>
                  <span className="text-[12px] text-slate-500">
                    {f.primary.label}: {f.primary.what}
                  </span>
                  {f.confidence === 'possible' ? (
                    <span className="text-[11px] font-semibold text-warn-500">{CONFIDENCE_AR.possible}</span>
                  ) : null}
                </span>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden className="flex-none text-slate-500 ltr:-scale-x-100">
                  <path d="m15 6-6 6 6 6" />
                </svg>
              </button>
            ))}
            {errorFindings.length > 5 ? (
              <button type="button" onClick={() => openError(errorFindings[5].index)} className="self-start text-[13px] font-semibold text-brand-500 underline underline-offset-4">
                و{arabicDigits(errorFindings.length - 5)} غيرها
              </button>
            ) : null}
          </div>
        ) : null}

        <div className="flex gap-2.5">
          <button type="button" onClick={() => setActiveTab('recite')} className="btn flex-1 border border-ink-600 !bg-ink-900 !text-slate-100">
            أعد المحاولة
          </button>
          <button
            type="button"
            onClick={() => {
              // الآية التالية: إلى التلاوة مباشرةً، جاهزةً للتسميع (advanceAyah يفتحها) — بلا شاشةٍ بينهما
              if (!(hasNext && advanceAyah())) setActiveTab('mushaf');
            }}
            className="btn flex-1"
          >
            {hasNext ? 'الآية التالية' : 'إلى المصحف'}
          </button>
        </div>
      </div>

      {/* ما تحت التصميم: التفصيلُ الكامل لمن أراد — لا يُحذف منه شيء */}
      <div className="mx-auto mt-6 max-w-[640px]">
        <SessionTrend />
        <div className="mt-2 flex gap-2.5">
          <button type="button" onClick={() => setActiveTab('reports')} className="btn flex-1 border border-ink-600 !bg-ink-900 !text-[14px] !text-slate-100">
            تقاريرُ أدائك
          </button>
        </div>
      </div>


      {/* التفصيلُ الكامل: زرٌّ يفتح نافذةً تملأ الشاشة، وكلُّ ما كان في التقرير باقٍ فيها */}
      <div className="mx-auto mt-3 max-w-[640px]">
        <button
          type="button"
          onClick={() => setDetailsOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={detailsOpen}
          className="card flex w-full items-center gap-3 px-4 py-3.5 text-start text-[15px] font-semibold text-slate-100"
        >
          <span className="flex-1">تفصيلُ التلاوة كلمةً كلمة</span>
          <span className="text-[12px] font-normal text-slate-500">الأحكامُ والمقادير والتسجيل</span>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden className="flex-none text-slate-500 ltr:-scale-x-100">
            <path d="m15 6-6 6 6 6" />
          </svg>
        </button>
      </div>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="تفصيل التلاوة"
        aria-hidden={!detailsOpen}
        className={detailsOpen ? 'fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-ink-950/95 backdrop-blur-sm' : 'hidden'}
      >
        <div className="sticky top-0 z-10 border-b border-line bg-ink-950/95 backdrop-blur">
          <div className="mx-auto flex max-w-[760px] items-center gap-3 px-4 py-3">
            <span className="flex-1 text-[16px] font-bold text-slate-100">تفصيلُ التلاوة</span>
            <span className="text-[12px] text-slate-500">{resultPlace}</span>
            <button
              ref={detailsCloseRef}
              type="button"
              onClick={() => setDetailsOpen(false)}
              className="btn !h-10 border border-ink-600 !bg-ink-900 !px-4 !text-[13px] !text-slate-100"
            >
              إغلاق
            </button>
          </div>
        </div>
        <div className="mx-auto max-w-[760px] px-3 pb-10 pt-3">
      <Panel title="تفصيل التلاوة" subtitle="كلمةً كلمة، بأحكامها ومقاديرها" className="mt-2">
      {result.audioUrl ? <audio ref={audioRef} src={result.audioUrl} className="hidden" preload="auto" /> : null}

      {/* ١) اللحنُ الجليّ: أوّلُ ما يُرى، لا سطرًا داخل فقرة.
             كان «قرأتَ الزاي مكان الصاد» الجملةَ الثانية في خلاصةٍ من ستة أسطر،
             وتحتها بطاقتا «قصّرت المدّ» أكبرُ منها — وهو أهمُّ ما في الصفحة. */}
      {lahnHead.length ? (
        <div className="mb-3 rounded-2xl border border-danger-500/60 bg-danger-500/[0.12] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-danger-300">
            لحنٌ جليّ — لا تُجاز التلاوةُ عليه
          </p>
          {lahnHead.slice(0, 3).map((h, i) => (
            <div key={i} className="mt-2.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <span className="font-quran text-[26px] leading-tight text-danger-100">{h.word}</span>
              {h.at ? <span className="rounded bg-danger-500/25 px-1.5 py-0.5 text-[10px] text-danger-200">الحرف {h.at}</span> : null}
              <span className="w-full text-[12.5px] leading-relaxed text-slate-200">{h.note}</span>
            </div>
          ))}
          <p className="mt-2.5 text-[10.5px] leading-relaxed text-slate-400">
            اللحنُ الجليُّ يُحيل الحرفَ أو بنيةَ الكلمة فيتغيّر المعنى — أصلِحه ثم أعد الآية. وتفصيلُ ما عُلِّم في
            «الحروف والحركات» أسفل الصفحة.
          </p>
        </div>
      ) : null}

      {/* ٢) المسطرةُ قبل الملاحظات: مرتبةٌ لا تُوافق سرعتك تجعل كلَّ كلمةٍ «أقصر» */}
      {result.suggestedTempo ? (
        <div className="mb-3 rounded-2xl border border-brand-600/50 bg-brand-500/[0.08] p-4">
          <p className="text-[12px] font-semibold text-brand-200">
            سرعتك تُوافق مرتبة {TEMPO_AR[result.suggestedTempo]}، والمختارة {TEMPO_AR[result.tempo]}
          </p>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
            {result.paceOfTartil ? (
              <>
                قِيست سرعتك{' '}
                <b className="font-brand text-brand-200" dir="ltr">
                  {result.paceOfTartil.toFixed(2)}×
                </b>{' '}
                من الترتيل (الحدر عند{' '}
                <span className="font-brand" dir="ltr">
                  0.55
                </span>
                ، والتدوير{' '}
                <span className="font-brand" dir="ltr">
                  0.76
                </span>
                ). و
              </>
            ) : null}
            بمسطرة المرتبة المختارة تظهر كلماتُك «أقصر» أو «أطول» وإن صحّ تجويدُك — فالمقاديرُ نفسُها، والحركةُ
            أقصرُ. بدّل المرتبة ليصفو الحكم، ولا شيءَ في تسجيلك يتغيّر.
          </p>
          <button
            type="button"
            onClick={() => onUseTempo(result.suggestedTempo!)}
            className="mt-3 inline-flex h-10 items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-brand-400 to-brand-600 px-5 text-[12.5px] font-semibold text-ink-900 shadow-raise transition hover:from-brand-500 hover:to-brand-700 active:scale-[0.985]"
          >
            قيّم بمرتبة {TEMPO_AR[result.suggestedTempo]}
          </button>
        </div>
      ) : null}

      {/* خلاصة + اجتياز */}
      <div
        className={`mb-3 rounded-2xl border p-4 ${
          result.passed ? 'border-mint-500/40 bg-mint-500/10 success-burst' : 'border-warn-500/40 bg-warn-500/10'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className={`font-brand text-[17px] font-bold ${result.passed ? 'text-mint-300' : 'text-warn-300'}`}>
              {passTitle}
              <span className="ms-2 font-brand text-base">
                {result.overallScore}%
              </span>
            </p>
            <p className="mt-1.5 text-[12px] leading-relaxed text-slate-300">{result.summary}</p>
            {result.instant ? (
              <p className="mt-2 flex items-center gap-2 rounded-lg border border-brand-500/40 bg-brand-500/10 px-2.5 py-1.5 text-[11px] leading-relaxed text-brand-200">
                <span aria-hidden>⚡</span>
                <span>
                  هذه <b>نتيجةٌ لحظية</b> قِيست من أزمنة صوتك وحده (بلا سماع ذكي) — ولا يُعتمد بها الاجتياز حتى يتحقّق
                  السماع الذكي من أنّ المقروء هو الآية. جهّز السماع من «الإعدادات» ثم اضغط «إعادة تقييم آخر تسجيل»
                  لتحصل على النتيجة المعتمدة (نتيجةٌ واحدة، لا تتبدّل بعدها).
                </span>
              </p>
            ) : null}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <Badge tone={result.passed ? 'mint' : 'warn'}>{TEMPO_META[result.tempo]?.label ?? 'ترتيل'}</Badge>
            {result.reference ? (
              <span className="text-[9.5px] text-slate-400" title="القارئ الذي قِيست إليه سرعة تلاوتك (مسطرة السرعة)">
                المرجع: {result.reference.name}
              </span>
            ) : null}
          </div>
        </div>
        {/*
          * نصائحُ المدرّب: لا تُعاد هنا كلمةٌ لها بطاقةُ نتيجةٍ أسفلَ الصفحة،
          * فبطاقتُها أدقُّ منها وأوفى — وإنّما كانت تُعرَض مرّتين فيظنُّ
          * القارئُ أنّهما ملاحظتان.
          */}
        {coachTips.length ? (
          <ul className="mt-3 space-y-1.5">
            {coachTips.slice(0, 4).map((t) => (
              <li key={t.index} className="rounded-lg border border-line/70 bg-ink-900/50 px-3 py-2 text-[11px] leading-relaxed text-slate-200">
                <span className="font-semibold text-brand-200">{t.title} — «{t.word}»</span>
                <span className="mt-0.5 block text-slate-400">{t.action}</span>
              </li>
            ))}
            {coachTips.length > 4 ? (
              <li className="text-[10px] text-slate-500">و{coachTips.length - 4} ملاحظةً أخرى في بطاقات الكلمات أدناه.</li>
            ) : null}
          </ul>
        ) : (
          <p className="mt-2 text-[11px] text-mint-300">لا مخالفات زمنية ظاهرة في هذه التلاوة.</p>
        )}
        {result.passed && hasNext ? (
          <button
            type="button"
            onClick={() => advanceAyah()}
            className="mt-3 w-full rounded-xl border border-mint-500/50 bg-mint-500/15 py-2.5 text-sm font-semibold text-mint-200 transition hover:bg-mint-500/25"
          >
            الآية التالية ← (الآية {selectedAyah + 1} من {lastAyah})
          </button>
        ) : null}
        {surahDone ? (
          <p className="mt-3 rounded-xl border border-brand-500/40 bg-brand-500/10 px-3 py-2 text-center text-sm text-brand-200">
            هذه آخر آية — راجع تبويب التقدّم لترى إتمام السورة.
          </p>
        ) : null}
        {!result.passed ? (
          <p className="mt-3 text-[11px] text-slate-500">
            {!textOk
              ? textCheck === 'nospeech'
                ? `شرط الاجتياز أولًا: أن يُسمع كلامُك — قرِّب الميكروفون واقرأ الآية، ثم درجة ${PASS_SCORE}٪ فأكثر.`
                : textCheck === 'unverified'
                  ? `شرط الاجتياز: أن يتبيّن نصّ الآية بالسماع الذكي، ثم درجة ${PASS_SCORE}٪ فأكثر.`
                  : `شرط الاجتياز أولًا: أن يكون المقروء هو الآية المختارة (تطابق النصّ ${Math.round(100 * TEXT_GATE_OK)}٪ فأكثر) — ثم الدرجة ${PASS_SCORE}٪.`
              : `حدّ الاجتياز ${PASS_SCORE}٪. أعد التلاوة بعد إصلاح الملاحظات أعلاه.`}
          </p>
        ) : null}
      </div>

      {/* أحكامُ التجويد المقيسة من الصوت، مجموعةً بالكلمة لا مسطَّحة */}
      <RuleFindings result={result} />

      {/* جودةُ التسجيل حين تكون على ضعفٍ: يُقال ما قد يُضعف الحكم */}
      {result.audio && result.audio.verdict === 'fair' && !result.abstained ? (
        <div className="mt-3 rounded-xl border border-gold-500/40 bg-gold-500/[0.08] p-3.5">
          <h4 className="text-[11px] font-semibold text-gold-500">في التسجيل ما قد يُضعف الحكم</h4>
          <ul className="mt-1.5 space-y-1">
            {result.audio.reasons.map((r, i) => (
              <li key={i} className="text-[10.5px] leading-relaxed text-slate-300">
                · {r}
              </li>
            ))}
          </ul>
          <p className="mt-1.5 font-brand text-[9.5px] text-slate-400" dir="ltr">
            SNR {result.audio.snrDb} dB · peak {result.audio.peakDb} dBFS · clip {(result.audio.clipRatio * 100).toFixed(2)}%
          </p>
        </div>
      ) : null}

      {/* جودةُ التسجيل حين تكون على ضعفٍ: يُقال ما قد يُضعف الحكم */}
      {result.audio && result.audio.verdict === 'fair' && !result.abstained ? (
        <div className="mt-3 rounded-xl border border-gold-500/40 bg-gold-500/[0.08] p-3.5">
          <h4 className="text-[11px] font-semibold text-gold-500">في التسجيل ما قد يُضعف الحكم</h4>
          <ul className="mt-1.5 space-y-1">
            {result.audio.reasons.map((r, i) => (
              <li key={i} className="text-[10.5px] leading-relaxed text-slate-300">
                · {r}
              </li>
            ))}
          </ul>
          <p className="mt-1.5 font-brand text-[9.5px] text-slate-400" dir="ltr">
            SNR {result.audio.snrDb} dB · peak {result.audio.peakDb} dBFS · clip {(result.audio.clipRatio * 100).toFixed(2)}%
          </p>
        </div>
      ) : null}

      {/* التوقيت الدقيق: يُقال للقارئ من أين جاءت حدودُ كلماته */}
      {result.preciseTiming ? (
        <div className="mt-3 rounded-xl border border-mint-500/40 bg-mint-500/10 p-3.5">
          <h4 className="text-[11px] font-semibold text-mint-200">توقيتٌ دقيق: حدودُ الكلمات من صوتك</h4>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
            {result.engine === 'quran-asr'
              ? 'كتب محرّكُ السماع حروفَ تلاوتك وأزمنتَها، فحدُّ كل كلمة حيث نُطق أولُ حرفٍ منها وآخرُه — من الصوت نفسه لا من نموذج الأزمنة.'
              : 'حُوذيت حروفُ الآية على تسجيلك حرفًا حرفًا، فحدودُ كل كلمة مأخوذةٌ من الصوت نفسه لا من نموذج الأزمنة.'}
          </p>
        </div>
      ) : null}

      {/* ما خالف فيه المسموعُ الآية: سؤالٌ مغلقٌ عن كل موضع، وجوابُه بلفظه */}
      {asrRejected.length || asrExtras.length ? (
        <div className="mt-3 rounded-xl border border-danger-500/40 bg-danger-500/[0.07] p-3.5">
          <h4 className="text-[11px] font-semibold text-danger-200">مواضعُ خالف فيها المسموعُ نصَّ الآية</h4>
          <p className="mt-1.5 text-[10.5px] leading-relaxed text-slate-400">
            حيث خالف المسموعُ الآيةَ سُئل النموذجُ سؤالًا مغلقًا: أكلماتُ الآية هي ما في هذه الإطارات؟ وهذه
            المواضع ردَّها — فهي خطأٌ في التلاوة لا في السماع.
          </p>
          <ul className="mt-2 space-y-1.5">
            {asrRejected.slice(0, 6).map((d, i) => (
              <li key={`d${i}`} className="flex flex-wrap items-baseline gap-x-2 text-[11.5px] leading-relaxed">
                <span className="font-quran text-[15px] text-mint-200">{d.expected}</span>
                <span className="text-slate-500">←</span>
                <span className="font-quran text-[15px] text-danger-200">{d.heard || 'لم يُنطق'}</span>
                <span className="font-brand text-[9px] text-slate-500" dir="ltr">
                  {Number.isFinite(d.gap) ? d.gap.toFixed(2) : '∞'}
                </span>
              </li>
            ))}
            {asrExtras.slice(0, 4).map((e, i) => (
              <li key={`e${i}`} className="text-[11.5px] leading-relaxed text-amber-200">
                كلامٌ زائد: <span className="font-quran text-[15px]">{e.words.join(' ')}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* ما فعله المتصفّحُ بالمايك — فكتمُ الضجيج يُفسد الحكم على الحروف */}
      {result.mic ? (
        <div
          className={`mt-3 rounded-xl border p-3.5 ${
            result.mic.noiseSuppression || result.mic.echoCancellation
              ? 'border-danger-500/45 bg-danger-500/[0.08]'
              : 'border-line bg-ink-850'
          }`}
        >
          <h4 className="text-[11px] font-semibold text-slate-200">
            المايك
            <span className="ms-1.5 font-brand text-[9px] font-normal text-slate-500" dir="ltr">
              {result.mic.sampleRate ? `${Math.round(result.mic.sampleRate / 1000)}kHz` : ''}
              {result.mic.capture ? ` · ${result.mic.capture}` : ''}
            </span>
          </h4>
          {result.mic.noiseSuppression || result.mic.echoCancellation ? (
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-200">
              جهازك أبقى{' '}
              <b className="text-danger-300">
                {result.mic.noiseSuppression ? 'كتمَ الضجيج' : ''}
                {result.mic.noiseSuppression && result.mic.echoCancellation ? ' وإلغاءَ الصدى' : result.mic.echoCancellation ? 'إلغاءَ الصدى' : ''}
              </b>{' '}
              مشغَّلًا رغم طلب إطفائه. وهاتان صُنعتا للمكالمات: تقطعان ذيلَ المدّ، وأواخرَ الكلمات الخافتة، والهسيسَ
              الذي يُفرّق الصادَ من الزاي والسين — فيصل إلى النموذج صوتٌ مبتور، وقد لا يُعلَّم على خطإٍ هو واقعٌ
              فعلًا. جرّب مايكًا سلكيًّا أو متصفّحًا آخر.
            </p>
          ) : (
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
              بلا كتمِ ضجيجٍ ولا إلغاءِ صدى — وهو المطلوب: فهما يقطعان ذيلَ المدّ والهسيسَ الذي يُفرّق الحروف.
            </p>
          )}
        </div>
      ) : null}

      {/* الحروف والحركات: ما عُلِّم، بلفظه، وعلى أيّ حرفٍ من الكلمة */}
      {result.harakat ? (
        <div
          className={`mt-3 rounded-xl border p-3.5 ${
            lahnWords.some((w) => w.lahn!.some((l) => l.jaliy && l.sure))
              ? 'border-danger-500/40 bg-danger-500/[0.07]'
              : lahnWords.length
                ? 'border-warn-500/40 bg-warn-500/[0.07]'
                : 'border-mint-500/40 bg-mint-500/10'
          }`}
        >
          <h4 className="text-[11px] font-semibold text-slate-200">
            الحروف والحركات
            {result.harakat.skipped == null ? (
              <span className="ms-1.5 font-brand text-[9px] font-normal text-slate-500" dir="ltr">
                {result.harakat.judged} vowels · {result.harakat.letters} letters
                {result.harakat.fit != null ? ` · fit ${result.harakat.fit}` : ''}
              </span>
            ) : null}
          </h4>

          {result.harakat.skipped && result.harakat.reason ? (
            <div className="mt-1.5 rounded-xl border border-warn-500/45 bg-warn-500/[0.09] p-3">
              <p className="text-[11.5px] font-semibold text-warn-300">لم تُفحص حروفُك ولا حركاتُك في هذه التلاوة</p>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-200">{result.harakat.reason}</p>
              <p className="mt-1.5 text-[10.5px] leading-relaxed text-slate-400">
                فالدرجةُ أعلاه على <b className="text-slate-200">الأزمنة وحدها</b> — ولا تعني أنّ حروفك سليمة. ولو كان
                في تلاوتك لحنٌ جليّ لما ظهر هنا.
              </p>
            </div>
          ) : result.harakat.skipped === 'riwayah' ? (
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
              لم يُحكم على الحروف والحركات: مرجعُه الصوتيّ مبنيٌّ برواية <b className="text-slate-200">حفص</b> وحدها،
              وأنت تقرأ بغيرها — فلو قِيست عليه تلاوتُك لعُلِّم على ما هو صحيحٌ في روايتك. وأمّا الأزمنةُ وأحكامُ
              المدّ والغنّة فتُحكم بروايتك كما كانت.
            </p>
          ) : result.harakat.skipped === 'fit' ? (
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
              لم يُحكم على الحروف والحركات: المسموعُ لا يُطابق نصَّ الآية الصوتيّ
              {result.harakat.fit != null ? ` (البعد ${result.harakat.fit})` : ''} — فمن قرأ غيرَها لا تُعدّ حركاتُه
              خطأً فيها.
            </p>
          ) : result.harakat.skipped === 'long' ? (
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
              التسجيلُ أطولُ من حدِّ هذا الفحص — سجّل آيةً آيةً ليُحكم على حروفها.
            </p>
          ) : !lahnWords.length ? (
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
              لم يُعلَّم على حرفٍ ولا حركة: فُحصت {result.harakat.letters} موضعَ حرفٍ و{result.harakat.judged} حركةً،
              فلم يكن غيرُ المكتوب أرجحَ في موضعٍ منها.
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {lahnWords.slice(0, 8).map((w) => (
                <li key={w.index} className="rounded-lg border border-line/70 bg-ink-850/60 p-2.5">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-quran text-[17px] leading-none text-slate-100">{w.word}</span>
                    <span className="text-[9.5px] text-slate-500">الكلمة {w.index + 1}</span>
                    {w.lahn![0].at ? <span className="text-[9.5px] text-slate-500">· الحرف {w.lahn![0].at}</span> : null}
                  </div>
                  <ul className="mt-1.5 space-y-1">
                    {w.lahn!.map((l, i) => (
                      <li key={i} className="text-[11px] leading-relaxed">
                        <span
                          className={`me-1.5 rounded px-1.5 py-0.5 text-[9.5px] font-semibold ${
                            l.jaliy ? 'bg-danger-500/20 text-danger-200' : 'bg-warn-500/20 text-warn-200'
                          }`}
                        >
                          {l.kind}
                          {l.sure ? '' : ' · محتمل'}
                        </span>
                        <span className="text-slate-300">{l.note}</span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}

          {result.harakat.narrow || result.harakat.noisy ? (
            <p className="mt-2 text-[10px] leading-relaxed text-warn-200/90">
              {result.harakat.narrow ? 'التسجيلُ ضيّقُ النطاق (هاتفٌ أو سمّاعة بلوتوث: لا أصواتَ فوق ٤ ك.هرتز)' : ''}
              {result.harakat.narrow && result.harakat.noisy ? ' وفيه ضجيج' : result.harakat.noisy ? 'في التسجيل ضجيج' : ''}
              {' '}— فرُفعت عتباتُ الحكم، ولا يُعلَّم فيه إلا ما بان بيانًا أشدّ. سجّل من مايك الجهاز في موضعٍ هادئ
              ليكون الحكمُ أدقّ.
            </p>
          ) : null}

          {lahnWords.length ? (
            <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
              اللحنُ الجليّ بالأحمر: أحالَ الحرفَ أو بنيةَ الكلمة فلا يُتجاوز عنه. والأصفرُ حركةٌ فيها نظر: يُنبَّه
              عليها ولا تُسقط الاجتياز وحدها. وما كان «محتملًا» لم يبلغ حدَّ القطع.
            </p>
          ) : null}
        </div>
      ) : null}

      {/* المسموع بلا توجيهٍ بالآية — به عُرف أهو هذه الآية أم غيرُها */}
      {result.textRaw && result.engine === 'quran-asr' ? (
        <div className="mt-3 rounded-xl border border-line bg-ink-850/50 p-3.5">
          <h4 className="text-[11px] text-slate-400">
            ما سمعه المحرّك بلا توجيه
            {typeof result.asrConfidence === 'number' ? (
              <span className="ms-1.5 font-brand text-[9px] text-slate-500" dir="ltr">
                conf {Math.round(result.asrConfidence * 100)}%
              </span>
            ) : null}
          </h4>
          <p className="mt-1.5 font-quran text-[15px] leading-loose text-slate-300" dir="rtl">
            {result.textRaw}
          </p>
          <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500">
            حروفٌ مجرَّدة بلا حركات: النموذج لا يعرف إلا ٢٩ حرفًا، فلا يخترع كلامًا — وبهذا النصّ غيرِ
            الموجَّه يُعرَف أقرأتَ هذه الآية أم غيرَها أم كلامًا ليس من القرآن.
          </p>
        </div>
      ) : null}

      {/* تبيّن النصّ بالاحتمال لا بالتفريغ — يُقال للقارئ صراحةً */}
      {result.textVerifiedByLikelihood ? (
        <div className="mt-3 rounded-xl border border-mint-500/40 bg-mint-500/10 p-3.5">
          <h4 className="text-[11px] font-semibold text-mint-200">تحقّق النصّ بمطابقة صوتك للآية</h4>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
            لم يتبيّن نصُّك بتفريغٍ حرّ (والتفريغُ يضلّ في التلاوة المجوَّدة)، فقِيس بدله <b>احتمالُ نصّ الآية
            على صوتك</b> ووُزن بآياتٍ أخرى — فكانت هذه الآية أوفقَها لصوتك.
          </p>
        </div>
      ) : null}

      {/* تشخيصُ إخفاق السماع: ماذا أخرج النموذج فعلًا — ليُعرف موضعُ الخلل */}
      {textUnavailable ? (
        <div className="mt-3 rounded-xl border border-line bg-ink-850/50 p-3.5">
          <h4 className="text-[11px] text-slate-400">تشخيص السماع الذكي</h4>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
            عمل النموذج على صوتك ولم يُخرج لفظًا عربيًّا واحدًا
            {result.transcript ? (
              <>
                {' '}
                — بل أخرج: <span className="font-quran text-slate-200">«{result.transcript}»</span>
              </>
            ) : (
              ' ولا أيَّ نصّ'
            )}
            . المحرّك: <span className="text-slate-200">{ENGINE_LABEL[result.engine] ?? result.engine}</span>.
          </p>
          <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500">
            إن تكرّر هذا في كل تسجيل: بدّل نموذج السماع إلى «الأدقّ» من الإعدادات، وسجّل في مكانٍ هادئ قريبًا من
            الميكروفون. ستبقى الأزمنة معروضةً للتدريب، لكن لا يُعتمد الاجتياز حتى يتبيّن نصّ الآية.
          </p>
        </div>
      ) : null}

      {result.transcript && result.matchSource === 'transcript' ? (
        <div className={`mt-3 rounded-xl border p-3.5 ${textOk ? 'border-line bg-ink-850/50' : 'border-danger-500/40 bg-danger-500/10'}`}>
          <h4 className="text-[11px] text-slate-400">
            {textOk
              ? 'ما سمعه التطبيق من تلاوتك — ما نقص أو اختلف مُظلَّل'
              : `ما سمعه التطبيق من تلاوتك — وهو ${textCheck === 'weak' ? 'لا يوافق الآية إلا بعضَها' : 'ليس نصَّ الآية المختارة'}؛ ما ليس منها مُظلَّل`}
          </h4>
          <p className="mt-2 font-quran text-lg leading-9 text-slate-200">
            {result.predWords.length ? (
              result.predWords.map((w, i) => (
                <span
                  key={i}
                  title={w.prefix ? 'بسملةٌ قبل الآية — لا تُحسب منها' : undefined}
                  className={w.prefix ? 'text-slate-500' : w.ok ? '' : 'rounded bg-danger-500/15 px-1 text-danger-300'}
                >
                  {w.word}{' '}
                </span>
              ))
            ) : (
              <span className="text-slate-500">—</span>
            )}
          </p>
        </div>
      ) : null}

      {/* بطاقات الكلمات — عرض الجوّال */}
      <div className="mt-3 space-y-2 md:hidden">
        {rows.map((w, i) => {
          const newAyah = i === 0 || result.words[i].ayah !== result.words[i - 1].ayah;
          const tip = tipByIndex.get(w.index);
          return (
            <div key={i} className={`rounded-xl border p-3 transition-colors ${cardTone(w.status, activeWord === i, w.textHeard === false)}`}>
              <div className="flex items-start justify-between gap-2">
                <span className="min-w-0">
                  <span className="font-quran text-xl leading-tight text-brand-100">{w.word}</span>
                  {newAyah ? <span className="ms-2 font-brand text-[9px] text-slate-500">آية {w.ayah}</span> : null}
                </span>
                <StatusBadge status={w.status} unheard={w.textHeard === false} unverified={textUnavailable || !!w.timingUnmeasured} />
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-400">
                <span className="font-brand" dir="ltr">
                  {fmtSec(w.startMs)} ← {fmtSec(w.endMs)}
                </span>
                <span className="font-brand" dir="ltr">
                  {fmtSec(w.endMs - w.startMs)} / {expectedLabel(w.tajweed)}
                </span>
                <span>دقة النطق {Math.round(w.confidence * 100)}%</span>
                <span className="text-slate-500">
                  كلمة {i + 1} من {result.words.length}
                </span>
              </div>
              {w.textHeard === false ? (
                <p className="mt-2 text-[10.5px] leading-relaxed text-slate-500">
                  لم يتبيّن لفظُ هذه الكلمة في تلاوتك، فلا يُحكم على زمنها.
                </p>
              ) : null}
              {tip ? <p className="mt-2 rounded-lg bg-ink-950/40 px-2.5 py-1.5 text-[11px] leading-relaxed text-slate-200">{tip.action}</p> : null}
              <div className="mt-2">
                <RuleBadges rules={w.tajweed.rules} max={4} measured={measuredLabels.get(w.index)} />
              </div>
            </div>
          );
        })}
        {result.words.length > MAX_ROWS ? (
          <p className="rounded-lg border border-line bg-ink-850 px-3 py-2 text-center text-[10px] text-slate-500">
            يُعرض أول {MAX_ROWS} كلمة من أصل {result.words.length} — العيّنة طويلة جدًا؛ يُنصح بتسجيل آيات قصيرة.
          </p>
        ) : null}
      </div>

      {/* word table — الشاشات الواسعة */}
      <div className="mt-3 hidden max-h-[430px] overflow-auto rounded-xl border border-line md:block">
        <table className="w-full min-w-[680px] border-collapse text-xs">
          <thead className="sticky top-0 z-10">
            <tr className="bg-ink-800 text-slate-400">
              <th className="px-3 py-2.5 text-start font-medium">#</th>
              <th className="px-3 py-2.5 text-start font-medium">الكلمة</th>
              <th className="px-3 py-2.5 text-start font-medium">البَدء</th>
              <th className="px-3 py-2.5 text-start font-medium">الانتهاء</th>
              <th className="px-3 py-2.5 text-start font-medium">المدة (فعلية / مطلوبة)</th>
              <th className="px-3 py-2.5 text-start font-medium">دقة النطق</th>
              <th className="px-3 py-2.5 text-start font-medium">الحكم على تلاوتك</th>
              <th className="px-3 py-2.5 text-start font-medium">أحكام التجويد</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((w, i) => (
              <tr
                key={i}
                className={`border-t border-line/50 transition-colors ${
                  activeWord === i
                    ? 'bg-brand-500/10'
                    : w.status === 'short' || w.status === 'long'
                      ? 'bg-warn-500/5'
                      : w.status === 'silent'
                        ? 'bg-danger-500/5'
                        : i % 2 === 1
                          ? 'bg-ink-900/40'
                          : ''
                }`}
              >
                <td className="px-3 py-2 font-brand text-slate-500">{i + 1}</td>
                <td className="whitespace-nowrap px-3 py-2">
                  <span className="font-quran text-lg text-brand-100">{w.word}</span>
                  {i === 0 || result.words[i].ayah !== result.words[i - 1].ayah ? (
                    <span className="ms-2 font-brand text-[9px] text-slate-500">آية {w.ayah}</span>
                  ) : null}
                  {tipByIndex.get(w.index) ? (
                    <span className="mt-1 block max-w-[220px] whitespace-normal text-[10px] leading-snug text-slate-400">
                      {tipByIndex.get(w.index)!.action}
                    </span>
                  ) : null}
                </td>
                <td className="px-3 py-2 font-brand text-slate-300" dir="ltr">
                  {fmtSec(w.startMs)}
                </td>
                <td className="px-3 py-2 font-brand text-slate-300" dir="ltr">
                  {fmtSec(w.endMs)}
                </td>
                <td className="px-3 py-2 font-brand text-slate-300" dir="ltr">
                  {fmtSec(w.endMs - w.startMs)} <span className="text-slate-500">/ {expectedLabel(w.tajweed)}</span>
                </td>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 w-16 overflow-hidden rounded-full bg-ink-700">
                      <div
                        className={`h-full rounded-full ${
                          w.confidence >= 0.7 ? 'bg-mint-500' : w.confidence >= 0.45 ? 'bg-warn-500' : 'bg-danger-500'
                        }`}
                        style={{ width: `${Math.round(w.confidence * 100)}%` }}
                      />
                    </div>
                    <span className="font-brand text-[10px] text-slate-400">{Math.round(w.confidence * 100)}%</span>
                  </div>
                </td>
                <td className="px-3 py-2">
                  <StatusBadge status={w.status} unheard={w.textHeard === false} unverified={textUnavailable || !!w.timingUnmeasured} />
                </td>
                <td className="px-3 py-2">
                  {openRow === i ? (
                    <span className="block max-w-[280px] space-y-1.5">
                      {w.tajweed.rules.map((r, k) => (
                        <span key={k} className="block rounded-lg border border-line bg-ink-900/70 p-2">
                          <Badge tone={r.tone}>{r.label}</Badge>
                          {r.note ? <span className="mt-1 block text-[10px] leading-relaxed text-slate-300">{r.note}</span> : null}
                        </span>
                      ))}
                      {openTrace ? (
                        <span className="block rounded-lg border border-line bg-ink-900/70 p-2">
                          <span className="block text-[10px] leading-relaxed text-slate-300">
                            عدُّ الحركات: <span className="text-brand-300">{openTrace.harakat}</span> حركة ≈{' '}
                            {fmtSec(openTrace.expectedMs)}
                            {openTrace.maxMs > openTrace.minMs * 1.12
                              ? ` — والأوجه الجائزة ${fmtSec(openTrace.minMs)}–${fmtSec(openTrace.maxMs)}`
                              : ''}
                          </span>
                          <span className="mt-1.5 block space-y-1">
                            {openTrace.steps.map((s, k) => (
                              <span key={k} className="block text-[10px] leading-snug">
                                <span className="font-quran text-brand-100">{s.tok}</span>
                                <span className="mx-1 font-brand text-slate-500">{s.h}</span>
                                <span className="text-slate-400">{s.why}</span>
                              </span>
                            ))}
                          </span>
                        </span>
                      ) : null}
                      <button type="button" onClick={() => setOpenRow(null)} className="text-[10px] text-slate-400 underline decoration-dotted">
                        إغلاق الشرح
                      </button>
                    </span>
                  ) : (
                    <button type="button" onClick={() => setOpenRow(i)} className="flex flex-wrap items-center gap-1 text-start" aria-label="إظهار شرح الأحكام">
                      {w.tajweed.rules.length ? (
                        w.tajweed.rules.slice(0, 3).map((r, k) => (
                          <Badge key={k} tone={r.tone}>
                            {r.label}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-slate-600">—</span>
                      )}
                      {w.tajweed.rules.length > 3 ? <span className="text-[9px] text-slate-500">+{w.tajweed.rules.length - 3}</span> : null}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {result.words.length > MAX_ROWS ? (
          <div className="border-t border-line bg-ink-850 px-3 py-2 text-center text-[10px] text-slate-500">
            يُعرض أول {MAX_ROWS} كلمة من أصل {result.words.length} — العيّنة طويلة جدًا؛ يُنصح بتسجيل آيات قصيرة.
          </div>
        ) : null}
      </div>

      {glossary.length ? (
        <details className="mt-3 rounded-xl border border-line bg-ink-850/50">
          <summary className="cursor-pointer list-none px-3.5 py-3 text-[11px] font-semibold text-brand-200">
            دليل الأحكام في هذه التلاوة
            <span className="ms-2 text-[10px] font-normal text-slate-500">({glossary.length} حكمًا — اضغط ليُفتح)</span>
          </summary>
          <div className="space-y-2 border-t border-line/60 p-3.5">
            {glossary.map((g) => (
              <div key={g.label} className="rounded-lg border border-line/70 bg-ink-900/60 p-2.5">
                <span className="text-[11px] font-semibold text-brand-200">{g.label}</span>
                <p className="mt-1 text-[10px] leading-relaxed text-slate-300">{g.note}</p>
              </div>
            ))}
          </div>
        </details>
      ) : null}

      {/* المصادر المعتمدة في الأحكام والمقادير */}
      <details className="mt-3 rounded-xl border border-line/70 bg-ink-850/50">
        <summary className="cursor-pointer select-none px-3.5 py-3 text-[12px] font-semibold text-brand-200">
          المصادر المعتمدة في الأحكام ومقادير المدود والغنن
          <span className="ms-2 text-[10px] font-normal text-slate-500">({TAJWEED_SOURCES.length} مرجعًا — اضغط ليُفتح)</span>
        </summary>
        <div className="space-y-2 border-t border-line/60 p-3.5">
          {TAJWEED_SOURCES.map((s) => (
            <div key={s.title} className="rounded-lg border border-line/70 bg-ink-900/60 p-2.5">
              <span className="text-[11px] font-semibold text-brand-200">{s.title}</span>
              <span className="ms-2 text-[10px] text-slate-500">{s.author}</span>
              <p className="mt-1 text-[10px] leading-relaxed text-slate-300">{s.used}</p>
            </div>
          ))}
          <p className="rounded-lg border border-line/60 bg-ink-950/40 p-2.5 text-[10px] leading-relaxed text-slate-500">
            الأحكام ومقاديرُها بالحركات منقولاتٌ من هذه المتون وشروحها ومواضعُها من ضبط المصحف؛ وأما تحويلُ الحركة إلى
            أجزاء الثانية ({HARAKA_MS} م.ث في الترتيل) فمعايرةٌ هندسية لتلاوات المرتّلِين، لا نصٌّ فيها — ولذلك
            يُقاس كل تحليلٍ إلى سرعة قارئٍ معتمدٍ للمرتبة (مقيسةً من تلاواته)، ولا تبعد عدلةُ سرعة القارئ عنها إلا في
            مدًى معقول؛ والآيةُ القصيرة تُقاس إليها لا إلى نفسها.
          </p>
        </div>
      </details>
      </Panel>
        </div>
      </div>
    </div>
  );
}

/**
 * أداءُ الجلسات الأخيرة: خطٌّ من درجاتِ ما حُفظ على الجهاز، لا رسمٌ زخرفيّ.
 * فإن لم تكن إلا جلسةٌ واحدةٌ قيل ذلك ولم يُرسم خطٌّ من نقطةٍ واحدة.
 */
function SessionTrend() {
  const sessions = useTahqiq((s) => s.sessions);
  const last = sessions.slice(-8);
  if (last.length < 2) {
    return (
      <p className="rounded-[14px] bg-ink-900 px-3 py-2.5 text-center text-[12px] text-slate-500">
        يُرسم خطُّ الأداء بعد جلستين فأكثر — ولا نرسم خطًّا من نقطةٍ واحدة.
      </p>
    );
  }
  const w = 280;
  const h = 54;
  const pts = last.map((s, i) => {
    const x = (i / (last.length - 1)) * (w - 10) + 5;
    const y = h - 6 - (Math.max(0, Math.min(100, s.score)) / 100) * (h - 14);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return (
    <div className="card p-4">
      <p className="mb-1.5 text-[12px] text-slate-500">أداءُ آخر {arabicDigits(last.length)} جلسات</p>
      <svg viewBox={`0 0 ${w} ${h}`} className="h-[54px] w-full" aria-hidden>
        <polyline
          points={pts.join(' ')}
          fill="none"
          stroke="rgb(var(--c-brand-600))"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {pts.map((p, i) => {
          const [x, y] = p.split(',').map(Number);
          return <circle key={i} cx={x} cy={y} r="2.6" fill="rgb(var(--c-brand-500))" />;
        })}
      </svg>
    </div>
  );
}

/** حلقةُ الدرجة كما في التصميم: ٧٦ بكسل، مسارُها #E3F2EC وقوسُها #0E7A55 */
function ScoreRing({ value }: { value: number | null }) {
  const r = 31;
  const c = 2 * Math.PI * r;
  const v = value == null ? 0 : Math.max(0, Math.min(100, value));
  return (
    <div className="relative h-[76px] w-[76px] flex-none" role="img" aria-label={value == null ? 'بلا درجة' : `الدرجة ${value} من ١٠٠`}>
      <svg width="76" height="76" viewBox="0 0 76 76" aria-hidden>
        <circle cx="38" cy="38" r={r} fill="none" stroke="rgb(var(--c-brand-50))" strokeWidth="8" />
        {value == null ? null : (
          <circle
            cx="38"
            cy="38"
            r={r}
            fill="none"
            stroke="rgb(var(--c-brand-600))"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${((v / 100) * c).toFixed(1)} ${c.toFixed(1)}`}
            transform="rotate(-90 38 38)"
          />
        )}
      </svg>
      <span className="font-en absolute inset-0 flex items-center justify-center text-[20px] font-bold text-brand-700 [.theme-night_&]:text-slate-100" dir="ltr">
        {value == null ? '—' : Math.round(v)}
      </span>
    </div>
  );
}

function IconCheck16() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden className="flex-none">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

/**
 * أحكامُ الأداء المقيسةُ من الصوت، **كلمةً كلمة**.
 *
 * وكانت تُعرض قائمةً مسطَّحةً فيها كلُّ موضعٍ على حِدَة — فتطول حتّى تبلغ
 * عشراتِ الأسطر في السورة الواحدة، وتظهر الكلمةُ الواحدةُ فيها مرّتين.
 * فصارت الكلمةُ هي الوحدة، ولا يُعرض بادئَ الأمر إلا ما وقعت فيه مخالفة؛
 * وما صحَّ وما امتُنع عنه خلف زرٍّ، لأنّ أكثرَه تأكيدٌ لا يحتاج القارئُ
 * إلى قراءته سطرًا سطرًا.
 */
function RuleFindings({ result }: { result: AlignmentResult }) {
  const [all, setAll] = useState(false);
  const findings = useMemo(() => wordFindings(result), [result]);
  if (!findings.length) return null;
  const tally = findingTally(findings);
  const shown = all ? findings : findings.filter((f) => f.state === 'error');

  return (
    <div className="mt-3 rounded-xl border border-line bg-ink-850/60 p-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="text-[11.5px] font-semibold text-slate-100">أحكامُ التجويد المقيسة من صوتك</h4>
        <span className="text-[10px] text-slate-400">
          <b className="text-danger-400">{tally.confirmed}</b> خطأٌ مؤكَّد ·{' '}
          <b className="text-warn-400">{tally.possible}</b> يحتاج مراجعة ·{' '}
          <b className="text-mint-300">{tally.correct}</b> صحيح ·{' '}
          <b className="text-slate-300">{tally.insufficient}</b> دليلُه غيرُ كافٍ
        </span>
      </div>

      {shown.length ? (
        <div className="mt-2.5 space-y-2">
          {shown.map((f) => (
            <WordFindingCard key={f.index} f={f} compact />
          ))}
        </div>
      ) : (
        <p className="mt-2 text-[11.5px] text-mint-300">لم تقع مخالفةٌ في حكمٍ مقيس.</p>
      )}

      {findings.length > shown.length || all ? (
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          className="mt-2.5 text-[10.5px] text-slate-400 transition hover:text-slate-200"
        >
          {all ? 'الاقتصارُ على المخالفات' : `عرضُ الكلمات كلِّها (${findings.length})`}
        </button>
      ) : null}

      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-400">
        <span className="inline-flex items-center gap-1">
          <span aria-hidden className="inline-block h-1.5 w-1.5 rounded-full bg-mint-400" /> مقيسٌ من صوتك
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="rounded bg-gold-500/15 px-1 text-gold-500">تجريبيّ</span> يُقاس ولم يُقَس كشفُه بعد
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="rounded bg-warn-500 px-1 text-sand">يحتاج مراجعة</span> خطأٌ محتمل لم يجزم به المحرّك
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="rounded bg-ink-800 px-1 text-slate-400">بلا علامة</span> يُعرض تعليمًا ولا يُقاس
        </span>
      </p>
      <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
        تُقاس الغُنّةُ والمدُّ على <b className="text-slate-200">رموزهما في النصّ الصوتيّ</b> بعد محاذاة حروف
        تلاوتك على الصوت، ويُقارَن المقيسُ بمسطرةٍ من تلاوتك نفسِها — فلا تُحاكَم إلى سرعة غيرك. وقد عُويِر ذلك
        على ٧٤٩٠ موضعًا صحيحًا بيقين من ١١٧٠ تلاوةً لثلاثةٍ من المتقنين، فلم يقع اتّهامٌ كاذبٌ في الأحكام
        السبعة المحكومِ بها. وما لم يُقَس كشفُه بعدُ يُعرض موسومًا بـ«تجريبيّ»، وما لا يُقاس أصلًا يُعرض
        تعليمًا لا حكمًا.
      </p>
    </div>
  );
}
