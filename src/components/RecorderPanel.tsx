'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { engineAlign, engineTranscribe } from '@/lib/engine';
import { feedFollow, followRequestFor, harakatStatus, loadHarakat, startFollow, stopFollow } from '@/lib/harakat';
import { Recorder, decodeBlobTo16k, makeDemoSamples } from '@/lib/audio';
import { browserSpeechAvailable, startBrowserSpeech } from '@/lib/browser-speech';
import { MasterRecorder, masterSupported, removeLastTake, requestPersist, scanLastTake, type TakeReport, type TakeStats } from '@/lib/master-recorder';
import { arabicDigits, ayahLabel, classifyUtterance, loadCorpus, utteranceTokens } from '@/lib/corpus';
import { LiveTajweedTracker } from '@/lib/live';
import { liveTextStep } from '@/lib/live-check';
import { FOLLOW_SHIFT_MARGIN, FOLLOW_WINDOW_WORDS, cropTarget, needsWindow, readToAyah, sliceFollowRequest, type FollowRequest } from '@/lib/follow-window';
import { scoreTranscriptMatch } from '@/lib/match';
import { BASMALA_WORDS, buildTarget, targetTextOf, wordTarget } from '@/lib/quran';
import { TEMPO_META, TEMPO_SCALE, analyzeTargetWords, analyzeWords } from '@/lib/tajweed';
import { priorCenter } from '@/lib/tempo';
import type { LiveSnapshot, LiveTextCheck, ModelEvent, SurahData, TargetSpec } from '@/lib/types';
import { fmtTime, plainSurahName } from '@/lib/util';
import { wordViolation } from '@/lib/haptics';
import { useTahqiq } from '@/store';
import LiveCoach, { isAyahEnd } from './LiveCoach';
import ReaderIdentity from './ReaderIdentity';
import { commitReaderGhunna, readerSnapshot } from '@/lib/ghunna-selfref';
import { AyahMarker } from './ornaments';
import { MasterMeter, MasterTakeCard } from './MasterTake';
import { useAyahAudio } from './ReciterListen';
import { IconMic, IconPause, IconRefresh, IconWand } from './ui';

/* ---------- موجةُ الصوت: ٢٨ عمودًا كما في لوحة «التلاوة» ---------- */

const BAR_COUNT = 28;
/** ارتفاعُ العمود في السكون (٪ من ٥٦ بكسل) */
const BAR_IDLE = 12;

/** يرسم الأعمدةَ من إطار الموجة مباشرةً في الـDOM — بلا إعادة رسمٍ لـReact كلّ إطار */
function paintBars(bars: (HTMLSpanElement | null)[], td: Float32Array | null) {
  const per = td ? Math.max(1, Math.floor(td.length / BAR_COUNT)) : 1;
  for (let i = 0; i < BAR_COUNT; i++) {
    const el = bars[i];
    if (!el) continue;
    let h = BAR_IDLE;
    if (td) {
      let peak = 0;
      const from = i * per;
      for (let j = from; j < Math.min(td.length, from + per); j++) peak = Math.max(peak, Math.abs(td[j]));
      h = Math.max(BAR_IDLE, Math.min(100, Math.round(BAR_IDLE + peak * 260)));
    }
    el.style.height = `${h}%`;
  }
}

/* ---------- component ---------- */

/**
 * مهلة الإيقاف: يبقى الميكروفون يُغذّي المرافقة الحية والتسجيلَ هذه المدة بعد ضغط
 * «إيقاف» ثم يُختمان. فبين النطق ووصول الصوت إلى حلقة المستوى زمنٌ (مخزن الميكروفون
 * ومعالج الصوت، ويطول في الجوّال) — وكان الإيقاف الفوري يُسقط ذيل الكلمة الأخيرة
 * فيُقاس مدُّها ناقصًا («الكلمة الأخيرة قصيرةٌ دائمًا»)، ومن يضغط مع آخر حرفٍ يُتمّه فيها.
 */
const STOP_FLUSH_MS = 450;
/** متابعةُ القارئ بنموذج التلاوة: كلَّ نصف ثانية، بنافذة ثلاث ثوانٍ، وتُترك آخرُ خُمس ثانيةٍ للنافذة التالية (لا سياقَ بعدها) */
const FOLLOW_STEP_S = 0.5;
const FOLLOW_WIN_S = 3;
const FOLLOW_HOLD_S = 0.2;
const FOLLOW_MAX_S = 10;

/** `readTo`: آخرُ آيةٍ بلغها القارئ في تسميع السورة — يُحكم على ما قرأه وحده */
type AnalysisInput = { samples: Float32Array; url: string | null; demo: boolean; browserTranscript?: string; readTo?: number | null };
type LastInput = AnalysisInput | null;

/**
 * آخرُ تسجيلٍ قُيّم — في نطاق الوحدة لا في `ref`.
 *
 * فاللوحةُ تُفكَّك متى انتقل القارئ إلى تبويب النتيجة، ولو كان المُدخَلُ في
 * `ref` لمات معها — فكان زرُّ «قيّم بمرتبة الحدر» في صفحة النتيجة يُبدّل
 * المرتبة ثم لا يجد تسجيلًا يُعيد تقييمه، فتذهب النتيجةُ ولا تعود.
 */
let lastInput: LastInput = null;

/**
 * آخرُ تسجيلٍ أصليّ (WAV في تخزين الهاتف) — في نطاق الوحدة كـ`lastInput`، فاللوحةُ
 * تُفكَّك عند الانتقال إلى النتيجة.
 */
let lastTake: TakeReport | null = null;
/** آخرُ حذفٍ لتسجيلٍ متروك: لا يُفحص التخزين بعده مباشرةً فيُحسب الملفُّ الجاري حذفُه «غير مكتمل» */
let lastDiscardAt = 0;

/**
 * التوقّف التلقائي (اختيارك يوم ١٥ ديسمبر: يستمرّ التسجيل مع قفل الشاشة بحدٍّ زمني):
 * - الشاشة مفتوحة: بعد `silenceVisibleS` بلا صوت يظهر عدٌّ تنازلي `countdownS` ثم يُختم ويُحلَّل.
 * - الشاشة مقفلة أو التطبيق في الخلفية: يُختم بعد `silenceHiddenS` بلا صوت، أو بعد `hiddenMaxS` مقفلًا.
 * - أطول تسجيل `maxS` حمايةً لذاكرة الهاتف.
 * كلّ ختمٍ تلقائيّ يُحلَّل كالإيقاف العادي، ويُذكر سببه في تقرير التسجيل.
 * الصمتُ يُقاس في عامل الكتابة على العيّنات نفسها، لا بالساعة، ولا يدخل في أي حكم.
 */
const REC_LIMITS = { silenceVisibleS: 90, countdownS: 15, silenceHiddenS: 60, hiddenMaxS: 600, maxS: 1800 };
type RecLimits = typeof REC_LIMITS;
/** للاختبار الآلي فقط: مفتاحٌ محلّي يقصّر الحدود (بين ١ و٧٢٠٠ ث)، ولا أثر له إن غاب */
function recLimits(): RecLimits {
  try {
    const raw = localStorage.getItem('tahqiq-rec-limits-test');
    if (!raw) return REC_LIMITS;
    const o = JSON.parse(raw) as Partial<Record<keyof RecLimits, unknown>>;
    const out = { ...REC_LIMITS };
    for (const k of Object.keys(REC_LIMITS) as (keyof RecLimits)[]) {
      const v = o[k];
      if (typeof v === 'number' && Number.isFinite(v) && v >= 1 && v <= 7200) out[k] = v;
    }
    return out;
  } catch {
    return REC_LIMITS;
  }
}

/** الهدف: الآيةُ أو السورة، أو كلمةٌ واحدةٌ من الآية حين يُطلب تسميعُها وحدها */
function targetOf(data: SurahData, scope: 'ayah' | 'surah', ayah: number, drillWord: number | null, drillTo: number | null = null): TargetSpec {
  const t = buildTarget(data, scope, ayah);
  if (scope !== 'ayah' || drillWord == null) return t;
  return wordTarget(t, drillWord, drillTo ?? drillWord) ?? wordTarget(t, drillWord) ?? t;
}

/**
 * نصُّ الهدف قبل التسجيل، وبعد آخر كلمةٍ من كلّ آيةٍ رقمُها كما في المصحف.
 * لا يُرقَّم تسميعُ كلمةٍ من الآية: آخرُ كلماته ليس آخرَ الآية.
 */
function withAyahMarkers(words: TargetSpec['words'], marks: boolean, fontScale: number) {
  const out: ReactNode[] = [];
  words.forEach((w, i) => {
    out.push(w.word, ' ');
    if (marks && isAyahEnd(words, i)) out.push(<AyahMarker key={`a${i}`} n={w.ayah} size={Math.round(34 * fontScale)} />, ' ');
  });
  return out;
}

export default function RecorderPanel() {
  const data = useTahqiq((s) => s.surahCache[s.selectedSurahId] ?? null);
  const scope = useTahqiq((s) => s.scope);
  const selectedAyah = useTahqiq((s) => s.selectedAyah);
  /** تسميعُ كلمةٍ واحدةٍ من الآية (من شاشة تصحيح الأخطاء) */
  const drillWord = useTahqiq((s) => s.drillWord);
  const drillTo = useTahqiq((s) => s.drillTo);
  const riwayah = useTahqiq((s) => s.riwayah);
  const tempo = useTahqiq((s) => s.tempo);
  const modelSize = useTahqiq((s) => s.modelSize);
  const tau = useTahqiq((s) => s.tau);
  const recording = useTahqiq((s) => s.recording);
  const micError = useTahqiq((s) => s.micError);
  const setRecording = useTahqiq((s) => s.setRecording);
  const processing = useTahqiq((s) => s.processing);
  const setProcessing = useTahqiq((s) => s.setProcessing);
  const setResult = useTahqiq((s) => s.setResult);
  const alertOn = useTahqiq((s) => s.alertOn);
  const setAlertOn = useTahqiq((s) => s.setAlertOn);
  const instantEval = useTahqiq((s) => s.instantEval);
  const preciseTiming = useTahqiq((s) => s.preciseTiming);
  const harakatCheck = useTahqiq((s) => s.harakatCheck);
  const referenceOf = useTahqiq((s) => s.referenceOf);
  /** الإيقاف جارٍ (مهلة ختم الصوت) — يمنع بدء تسجيلٍ جديد قبل أن يُختم السابق */
  const stoppingRef = useRef(false);
  const [stopping, setStopping] = useState(false);
  /** البدء جارٍ (انتظار إذن المايك وتهيئة الالتقاط) — ضغطةٌ ثانية لا تفتح مايكًا ثانيًا */
  const startingRef = useRef(false);

  const recRef = useRef<Recorder | null>(null);
  /** التسجيل الأصلي (WAV): مستهلكٌ ثالثٌ من المايك نفسه، لا يمسّ التحليل ولا المرافقة */
  const masterRef = useRef<MasterRecorder | null>(null);
  const [masterStats, setMasterStats] = useState<TakeStats | null>(null);
  const [masterOff, setMasterOff] = useState<string | null>(null);
  const [take, setTake] = useState<TakeReport | null>(lastTake);
  const [countdown, setCountdown] = useState<number | null>(null);
  const statsPaintRef = useRef(0);
  const countdownMarkedRef = useRef(false);
  const countdownShownRef = useRef<number | null>(null);
  const wakeRef = useRef<{ released: boolean; release: () => Promise<void> } | null>(null);
  const hiddenSinceRef = useRef<number | null>(null);
  const stopReasonRef = useRef('stop');
  const limitsRef = useRef<RecLimits>(REC_LIMITS);
  /** أحدثُ نسخةٍ من onToggleRecord (للتوقّف التلقائي من أحداثٍ خارج دورة الرسم) */
  const toggleRef = useRef<() => Promise<void>>(async () => {});
  const browserSpeechRef = useRef<{ stop: () => void; abort: () => void; text: () => string } | null>(null);
  const barsRef = useRef<(HTMLSpanElement | null)[]>([]);
  const lastInputRef = { get current() { return lastInput; }, set current(v: LastInput) { lastInput = v; } };
  /** ما طبّقه المتصفّحُ على المايك في آخر تسجيل (للتشخيص في النتيجة) */
  const micSettingsRef = useRef<Recorder['micSettings']>(null);
  const busyRef = useRef(false);
  const trackerRef = useRef<LiveTajweedTracker | null>(null);
  /**
   * متابعةُ القارئ بنموذج التلاوة أثناء التسجيل (انظر startFollow): كلَّ نصف
   * ثانيةٍ تُسمَع الثواني الثلاث الأخيرة ويُعرف منها موضعُه في النصّ.
   */
  const followRef = useRef<{
    tracker: LiveTajweedTracker;
    ready: boolean;
    busy: boolean;
    fedTo: number;
    optional: number;
    sawBasmala: boolean;
    fails: number;
    dead: boolean;
    /** بعد تعثّرٍ متكرّر: لا يُعاد السماعُ قبل هذا الزمن (ث) */
    retryAt: number;
    /** طلبُ المقطع كلّه حين يُتابَع بالنوافذ (السور الطويلة)، وإلا null */
    full: FollowRequest | null;
    /** أوّلُ كلمات النافذة الجارية وآخرُها (بفهرس كلمات الهدف) */
    base: number;
    winEnd: number;
    total: number;
  } | null>(null);
  /** أبعدُ كلمةٍ من الهدف ثبت سماعُها (بالنموذج أو بالسماع اللحظي) — منها يُعرف أين وقف القارئ */
  const reachedRef = useRef(-1);
  const livePushRef = useRef(0);
  /** هل حلقة المستوى اللحظية (١٠ م.ث) هي التي تُغذّي المتتبّع؟ */
  const levelLoopRef = useRef(false);
  /** رقم الجلسة: يُبطل تحسينًا خلفيًا قديمًا إن بدأ القارئ تسجيلًا جديدًا */
  const sessionRef = useRef(0);
  const [elapsed, setElapsed] = useState(0);
  const [hasLastInput, setHasLastInput] = useState(!!lastInput);
  const [live, setLive] = useState<LiveSnapshot | null>(null);
  const liveWords = live ? live : null;
  /** التحقّق اللحظي من النصّ أثناء المرافقة الحية (بالسماع الذكي في العامل) */
  const [liveText, setLiveText] = useState<LiveTextCheck | null>(null);
  const liveTextRef = useRef<{
    busy: boolean;
    lastVoiced: number;
    lastEnd: number;
    heard: string[];
    strikes: number;
    fails: number;
    done: boolean;
    rebased: boolean;
  }>({ busy: false, lastVoiced: 0, lastEnd: 0, heard: [], strikes: 0, fails: 0, done: false, rebased: false });
  /** بداية جلسة المرافقة الحية (لربط نتيجة التحليل الكامل بها) ونصّ آيتها للمطابقة */
  const [liveStartedAt, setLiveStartedAt] = useState(0);
  /** بيانات جلسة المرافقة: نصّ المقطع المستهدف ومرجعه (لمطابقة المصحف كلّه) */
  const liveSessionRef = useRef<{ text: string; surahId: number; scope: 'ayah' | 'surah'; ayah: number; drill?: boolean }>({
    text: '',
    surahId: 0,
    scope: 'ayah',
    ayah: 1,
  });
  const result = useTahqiq((s) => s.result);
  const refining = useTahqiq((s) => s.refining);
  const modelStatus = useTahqiq((s) => s.modelStatus);

  useEffect(() => {
    if (!recording) paintBars(barsRef.current, null);
  }, [recording]);

  useEffect(() => {
    if (!recording) return;
    setElapsed(0);
    const t0 = performance.now();
    const id = window.setInterval(() => setElapsed(performance.now() - t0), 100);
    return () => window.clearInterval(id);
  }, [recording]);

  /** إبقاء الشاشة مضاءة أثناء التسجيل (القفل التلقائي بلا لمس أكثرُ ما يقطع السورة الطويلة) */
  async function acquireWake() {
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ released: boolean; release: () => Promise<void> }> } };
    if (!nav.wakeLock || document.visibilityState !== 'visible') return;
    if (wakeRef.current && !wakeRef.current.released) return;
    try {
      const w = await nav.wakeLock.request('screen');
      if (!useTahqiq.getState().recording) {
        void w.release().catch(() => {});
        return;
      }
      wakeRef.current = w;
      masterRef.current?.mark('wake-lock', 'on');
    } catch (e: any) {
      masterRef.current?.mark('wake-lock', `refused ${String(e?.name ?? '')}`);
    }
  }
  function releaseWake() {
    const w = wakeRef.current;
    wakeRef.current = null;
    if (w && !w.released) void w.release().catch(() => {});
  }

  /** ختمٌ تلقائيّ: يمرّ بطريق «إيقاف» نفسه (مهلة الختم، ثم الختم، ثم التحليل) */
  function autoStop(reason: string) {
    if (!useTahqiq.getState().recording || stoppingRef.current || startingRef.current) return;
    stopReasonRef.current = reason;
    void toggleRef.current();
  }

  function onMasterStats(st: TakeStats) {
    const L = limitsRef.current;
    if (st.samples / st.sampleRate >= L.maxS) return autoStop('max-length');
    let cd: number | null = null;
    if (document.visibilityState === 'hidden') {
      if (st.silentSec >= L.silenceHiddenS) return autoStop('silence-locked');
      const hs = hiddenSinceRef.current;
      if (hs != null && performance.now() - hs >= L.hiddenMaxS * 1000) return autoStop('locked-max');
    } else {
      if (st.silentSec >= L.silenceVisibleS + L.countdownS) return autoStop('silence');
      if (st.silentSec >= L.silenceVisibleS) {
        cd = L.silenceVisibleS + L.countdownS - st.silentSec;
        if (!countdownMarkedRef.current) {
          countdownMarkedRef.current = true;
          masterRef.current?.mark('silence-countdown');
        }
      } else countdownMarkedRef.current = false;
    }
    const now = performance.now();
    const cdShown = cd == null ? null : Math.ceil(cd);
    if (now - statsPaintRef.current > 100 || cdShown !== countdownShownRef.current) {
      statsPaintRef.current = now;
      countdownShownRef.current = cdShown;
      setMasterStats(st);
      setCountdown(cdShown);
    }
  }

  useEffect(() => {
    if (!recording) return;
    const L = recLimits();
    limitsRef.current = L;
    const t0 = performance.now();
    void acquireWake();
    hiddenSinceRef.current = document.visibilityState === 'hidden' ? performance.now() : null;
    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        hiddenSinceRef.current = performance.now();
        masterRef.current?.mark('hidden');
      } else {
        hiddenSinceRef.current = null;
        masterRef.current?.mark('visible');
        void acquireWake();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    // احتياطٌ بالساعة: مدة القفل، وأطول تسجيلٍ إن لم يعمل التسجيل الأصلي
    const tick = window.setInterval(() => {
      const now = performance.now();
      const hs = hiddenSinceRef.current;
      if (hs != null && now - hs >= L.hiddenMaxS * 1000) autoStop('locked-max');
      else if (!masterRef.current?.active && now - t0 >= L.maxS * 1000) autoStop('max-length');
    }, 1000);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.clearInterval(tick);
      hiddenSinceRef.current = null;
      releaseWake();
      setCountdown(null);
      countdownShownRef.current = null;
      countdownMarkedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recording]);

  // آخر تسجيلٍ أصليّ من جلسةٍ سابقة (ومنه ما لم يُختم لإغلاق التطبيق أثناءه)
  useEffect(() => {
    if (lastTake || Date.now() - lastDiscardAt < 5000) return;
    let alive = true;
    void scanLastTake().then((t) => {
      if (!alive || !t || t.state === 'recording' || masterRef.current || useTahqiq.getState().recording) return;
      lastTake = t;
      setTake(t);
    });
    return () => {
      alive = false;
    };
  }, []);

  async function onRemoveTake() {
    await removeLastTake();
    lastTake = null;
    setTake(null);
  }

  /** غادر القارئُ الشاشة: لا يُكمَل بدءٌ معلّق، ولا يُترك المايك مفتوحًا */
  const unmountedRef = useRef(false);
  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      const r = recRef.current;
      r?.stopWaveLoop();
      r?.stopLevelLoop();
      // الإيقاف العادي جارٍ (مهلة الختم): هو يُغلق المايك بنفسه ويُكمل التحليل كما كان
      if (stoppingRef.current || !r) return;
      abandonRecording(r);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * تسجيلٌ تُرك دون إيقاف (مغادرة الشاشة أثناء التسجيل أو أثناء طلب الإذن):
   * يُغلق كلَّ ما فُتح (التعرّف في المتصفّح، والمتابعة، والمايك وMediaRecorder
   * والسياق الصوتي) ولا يُحلَّل شيء، كما كان سلوكُ المغادرة من قبل.
   */
  function abandonRecording(r: Recorder) {
    // abort لا stop: يُطفأ مايكُ التعرّف فورًا ولا يُنتظر نصٌّ لن يُستعمل
    browserSpeechRef.current?.abort();
    browserSpeechRef.current = null;
    followRef.current = null;
    stopFollow();
    trackerRef.current = null;
    levelLoopRef.current = false;
    if (recRef.current === r) recRef.current = null;
    r.stopWaveLoop();
    r.stopLevelLoop();
    // التسجيل الأصلي المتروك يُحذف ولا يُحفظ، كما لا يُحلَّل
    if (masterRef.current) {
      masterRef.current.discard();
      masterRef.current = null;
      lastDiscardAt = Date.now();
    }
    releaseWake();
    // يُغلق المايكَ وMediaRecorder والسياقَ الصوتي في الحال؛ والتسجيلُ المتروك لا يُحلَّل
    r.discard();
    if (useTahqiq.getState().recording) useTahqiq.getState().setRecording(false, null);
  }

  /**
   * بدءٌ معلّق اكتمل بعد مغادرة الشاشة: الجلسةُ أُغلقت عند المغادرة، فلا يُغلق هنا
   * إلا هذا المسجّل. لا تُمسّ الحالةُ العامّة ولا المتابعة، فقد يكون القارئ عاد
   * وبدأ تسجيلًا جديدًا في شاشةٍ أخرى.
   */
  function closeLateRecorder(r: Recorder) {
    if (recRef.current === r) recRef.current = null;
    r.stopWaveLoop();
    r.stopLevelLoop();
    r.discard();
  }

  // تغيير المقاطع أثناء التسجيل → تُبنى جلسة المرافقة الحية للمقاطع الجديدة
  const targetKey = `${data?.id ?? 0}:${scope}:${selectedAyah}:${drillWord ?? '-'}-${drillTo ?? '-'}:${riwayah}:${tempo}`;
  useEffect(() => {
    if (recording) startLiveSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetKey]);

  const modelHook = (e: ModelEvent) => {
    if (e.status === 'loading') useTahqiq.setState({ modelStatus: 'loading', modelProgress: e.progress ?? 0 });
    else if (e.status === 'ready') useTahqiq.setState({ modelStatus: 'ready', modelProgress: 1, modelMessage: null });
    else if (e.status === 'error') useTahqiq.setState({ modelStatus: 'error', modelMessage: e.message ?? null });
  };

  /** بدء جلسة المرافقة الحية: متتبِّع يحكم كل كلمة لحظة انتهائها */
  function startLiveSession() {
    if (!data) return;
    const target = targetOf(data, scope, selectedAyah, drillWord, drillTo);
    if (!target.words.length) return;
    const tjs = analyzeTargetWords(target.words, riwayah, tempo);
    livePushRef.current = 0;
    reachedRef.current = -1;
    setLive(null);
    liveTextRef.current = { busy: false, lastVoiced: 0, lastEnd: 0, heard: [], strikes: 0, fails: 0, done: false, rebased: false };
    liveSessionRef.current = { text: targetTextOf(target), surahId: data.id, scope, ayah: selectedAyah, drill: drillWord != null };
    const ready = useTahqiq.getState().modelStatus === 'ready';
    setLiveText({ status: ready ? 'checking' : 'off', heard: 0, precision: 0, text: '' });
    // تهيئة فهرس المصحف للتحقّق اللحظي (هل المقروء هذه الآية أم غيرها أم كلامٌ عادي)
    if (ready) void loadCorpus().catch(() => {});
    setLiveStartedAt(Date.now());
    // مسطرة السرعة: سرعة القارئ المرجعي (المختار أو التلقائي بحسب المرتبة ونوع التلاوة)
    const { reciter } = referenceOf();
    trackerRef.current = new LiveTajweedTracker(
      tjs,
      target.words,
      tau,
      (e) => {
        const { alertOn: alerts } = useTahqiq.getState();
        // الأحكام الختامية (عند الإيقاف) تُعرض ولا تُهزّ: القارئ ضغط الإيقاف لتوّه — وكذلك البسملة قبل الآية
        // وأثناء التلاوة لا يُنبَّه بالاهتزاز إلا على كلمةٍ لم تُسمع: فمقدارُ المدّ
        // يُعلَّم بخطٍّ تحت كلمته ولا يقطع التلاوة (والحكمُ الأدقّ بعد الإيقاف)
        if (!e.final && !e.prefix && alerts && e.status === 'silent') {
          wordViolation(e.status);
        }
        const t = trackerRef.current;
        if (t) setLive(t.snapshot()); // تحديث فوري عند إقفال كلمة
      },
      { center: priorCenter(reciter.pace, TEMPO_SCALE[tempo] ?? 1) },
    );
    followRef.current = null;
    if (useTahqiq.getState().harakatCheck && trackerRef.current) void beginFollow(trackerRef.current, target);
  }

  /** تهيئةُ المتابعة بنموذج التلاوة: إن لم يجهز النموذج بقيت المرافقةُ بالطاقة وحدها */
  async function beginFollow(tracker: LiveTajweedTracker, target: ReturnType<typeof buildTarget>) {
    const total = target.words.length;
    const st = {
      tracker, ready: false, busy: false, fedTo: 0, optional: 0, sawBasmala: false, fails: 0, dead: false, retryAt: 0,
      full: null as FollowRequest | null, base: 0, winEnd: total, total,
    };
    followRef.current = st;
    try {
      const ok = harakatStatus() === 'ready' || (await loadHarakat());
      if (!ok || followRef.current !== st) return;
      const whole = await followRequestFor(target);
      if (!whole || followRef.current !== st) return;
      let req: FollowRequest | null = whole;
      // السورةُ الطويلة (البقرة ٦١١٧ كلمة) لا تسعها المتابعةُ مرّةً واحدة: تُتابَع بنافذةٍ تمضي مع القارئ
      if (needsWindow(whole)) {
        st.full = whole;
        req = sliceFollowRequest(whole, 0, FOLLOW_WINDOW_WORDS);
        st.winEnd = Math.min(total, FOLLOW_WINDOW_WORDS);
      }
      if (!req) return;
      if (!(await startFollow(req)) || followRef.current !== st || trackerRef.current !== tracker) return;
      st.optional = req.optional;
      st.ready = true;
      tracker.noteFollow(0);
    } catch {
      /* تبقى المرافقةُ بالطاقة */
    }
  }

  /** نصفُ ثانيةٍ استجدّت: تُسمَع الثواني الأخيرة ويُضاء ما بلغه القارئ */
  function maybeFollow(tracker: LiveTajweedTracker, rec: Recorder) {
    const st = followRef.current;
    if (!st || !st.ready || st.busy || st.dead || st.tracker !== tracker) return;
    const SR = 16000;
    const now = rec.pcmSamples / SR;
    const upto = now - FOLLOW_HOLD_S;
    if (upto - st.fedTo < FOLLOW_STEP_S || now < st.retryAt) return;
    // نافذةٌ فيها ما لم يُسمَع بعدُ وثانيةٌ قبله على الأقلّ (سياقٌ للنموذج)، ولا تتجاوز حدّها
    let start = Math.max(0, Math.min(now - FOLLOW_WIN_S, st.fedTo - 1));
    if (now - start > FOLLOW_MAX_S) start = now - FOLLOW_MAX_S;
    const samples = rec.pcm16k(Math.floor(start * SR));
    if (samples.length < SR / 5) return;
    st.busy = true;
    void feedFollow(samples, start, upto).then((r) => {
      st.busy = false;
      if (followRef.current !== st || trackerRef.current !== tracker) return;
      if (!r) {
        // تعثّر النموذج ثلاثًا: تعود المرافقةُ إلى الطاقة مؤقّتًا، ويُعاد المحاولة
        // بعد ثانيتين — لا تموت المتابعةُ لبقية الجلسة بعطلٍ عارض.
        if (++st.fails >= 3) {
          st.fails = 0;
          st.retryAt = now + 2;
          tracker.unfollow();
        }
        return;
      }
      st.fails = 0;
      st.fedTo = upto;
      const w = r.word;
      if (w < 0) return;
      const P = st.optional;
      if (P && w < P) {
        // يقرأ البسملةَ قبل الآية: تُقدَّم على كلمات المرافقة (لا تُعرض ولا تُحسب)
        st.sawBasmala = true;
        if (!tracker.prefixWords) {
          const prefixWords = BASMALA_WORDS.map((x) => ({ word: x, ayah: selectedAyah }));
          tracker.rebase(analyzeTargetWords(prefixWords, riwayah, tempo), prefixWords);
        }
        tracker.noteFollow(w);
      } else {
        // ابتدأ بالآية نفسها: بسملةٌ افتُرضت قبلها تُحذف
        if (P && !st.sawBasmala && tracker.prefixWords) tracker.dropPrefix();
        const t = st.base + (w - P);
        if (t > reachedRef.current) reachedRef.current = t;
        tracker.noteFollow(tracker.prefixWords + t);
        // قارب القارئُ آخرَ النافذة: تُنقل لتبدأ من كلمته الجارية
        if (st.full && st.winEnd < st.total && t >= st.winEnd - FOLLOW_SHIFT_MARGIN) void shiftFollow(st, t);
      }
      setLive(tracker.snapshot());
    });
  }

  /** نقلُ نافذة المتابعة إلى موضع القارئ: يُعاد بدءُ المتابعة من كلمته الجارية */
  async function shiftFollow(st: NonNullable<typeof followRef.current>, from: number) {
    if (!st.full || !st.ready) return;
    const req = sliceFollowRequest(st.full, from, FOLLOW_WINDOW_WORDS);
    if (!req) return;
    st.ready = false;
    const ok = await startFollow(req);
    if (followRef.current !== st) return;
    if (!ok) {
      // تعذّر النقل: تبقى المرافقةُ بالطاقة لبقية الجلسة
      st.dead = true;
      st.tracker.unfollow();
      return;
    }
    st.base = from;
    st.winEnd = Math.min(st.total, from + FOLLOW_WINDOW_WORDS);
    st.optional = 0;
    st.fails = 0;
    st.ready = true;
  }

  /**
   * التحقّق اللحظي من النصّ أثناء التسجيل: كل نحو ثانيةٍ ونصف من الصوت يُفرَّغ
   * ما استجدّ منه (مع تداخلٍ يسير) في العامل، ويُضمّ إلى ما سُمع قبله، ثم يُقاس
   * المسموع إلى الآية المختارة وإلى المصحف كلّه (انظر live-check.ts). وهو
   * **يُرشد ولا يُوقف**: لا يُجمِّد المرافقةَ أبدًا أثناء التلاوة — فالخطأ يُعلَّم
   * على كلمته، والحكمُ على النصّ كلّه للتحليل الكامل بعد الإيقاف.
   */
  function maybeLiveCheck(tracker: LiveTajweedTracker, rec: Recorder) {
    const st = liveTextRef.current;
    if (st.done || st.busy) return;
    const { modelStatus: ms, modelSize: size } = useTahqiq.getState();
    if (ms !== 'ready') return;
    const voiced = tracker.voiced;
    if (voiced - st.lastVoiced < 1500) return;
    if (rec.pcmSamples - st.lastEnd < 16000 * 1.2) return;
    const sess = liveSessionRef.current;
    if (!sess.text) return;
    st.busy = true;
    st.lastVoiced = voiced;
    const from = Math.max(0, Math.max(st.lastEnd - 8000, rec.pcmSamples - 16000 * 12));
    const win = rec.pcm16k(from);
    st.lastEnd = rec.pcmSamples;
    engineTranscribe(win, size)
      .then(async (text) => {
        if (trackerRef.current !== tracker || st.done) return;
        let corpus: Awaited<ReturnType<typeof loadCorpus>> | null = null;
        // كلمةٌ واحدة: لا يُسأل «أيُّ آيةٍ هذه؟» — الكلمةُ في آياتٍ كثيرة
        if (!sess.drill)
          try {
            corpus = await loadCorpus();
          } catch {
            /* إن تعذّر فهرس المصحف فالدقّة تكفي */
          }
        if (trackerRef.current !== tracker || st.done) return;
        const step = liveTextStep(st, text, sess.text, {
          corpus,
          isTarget: (s, a) => s === sess.surahId && (sess.scope === 'surah' || a === sess.ayah),
        });
        if (step.upTo) {
          tracker.noteHeard(step.upTo);
          if (step.upTo - 1 > reachedRef.current) reachedRef.current = step.upTo - 1;
        }
        // ابتدأ القارئ بالبسملة وليست من الآية: تُقدَّم على كلمات المرافقة وتُعاد المطابقة
        if (step.basmalaPrefix && !st.rebased && !tracker.following) {
          st.rebased = true;
          const prefixWords = BASMALA_WORDS.map((w) => ({ word: w, ayah: selectedAyah }));
          tracker.rebase(analyzeTargetWords(prefixWords, riwayah, tempo), prefixWords);
          setLive(tracker.snapshot());
        }
        const otherLabel = step.kind === 'quran' && step.best ? ayahLabel(step.best) : undefined;
        setLiveText({ status: step.status, heard: step.heardN, precision: step.precision, text: step.heardText, kind: step.kind, otherLabel });
      })
      .catch((e) => {
        console.warn('[TAHQIQQ] live text check failed:', e);
        if (++st.fails >= 2) {
          st.done = true;
          setLiveText({ status: 'off', heard: 0, precision: 0, text: '' });
        }
      })
      .finally(() => {
        st.busy = false;
      });
  }

  /** التحليل الكامل (بالسماع الذكي إن كان مُجهَّزًا) — يحجز الواجهة حتى ينتهي */
  async function runAnalysis(input: AnalysisInput) {
    if (!data || busyRef.current) return;
    busyRef.current = true;
    const session = ++sessionRef.current;
    lastInputRef.current = input;
    setHasLastInput(true);
    // تسميعُ السورة وقد وقف القارئ بعد آياتٍ منها: يُحكم على ما قرأه وحده
    const readTo = scope === 'surah' ? input.readTo ?? null : null;
    const target = cropTarget(targetOf(data, scope, selectedAyah, drillWord, drillTo), readTo);
    setProcessing(true, input.demo ? 'محاكاة تلاوة للتجربة…' : 'تهيئة الصوت…');
    const { reciter } = referenceOf();
    const t0 = performance.now();
    try {
      const res = await engineAlign(
        input,
        {
          tau,
          modelSize,
          target,
          riwayah,
          tempo,
          browserTranscript: input.browserTranscript,
          precise: preciseTiming,
          harakatCheck,
          mic: micSettingsRef.current ?? undefined,
          // نصُّ الآية بعلامات الوقف: منه تُعرف مواضعُ الوقف الجائز، فلا تُحكم
          // حركةُ آخر كلمةٍ وُقف عليها (الواقفُ يقرأ آخرَها على غير ما كُتب)
          /**
           * نصُّ الهدف لفحص الحروف: آيةٌ واحدةٌ بنصِّها، والسورةُ كاملةً
           * بنصوص آياتها موصولةً — فالفحصُ صار يعمل في الوضعين.
           */
          ayahText:
            scope === 'ayah'
              ? (data.ayahs.find((a) => a.numberInSurah === selectedAyah)?.text ?? '')
              : data.ayahs
                  .filter((a) => readTo == null || a.numberInSurah <= readTo)
                  .map((a) => a.text)
                  .join(' '),
          reference: { id: reciter.id, name: reciter.name, pace: reciter.pace },
          /** مخزنُ غنّات القارئ النشط (لقطةٌ تُرسَل إلى العامل؛ ghunna-selfref.ts) */
          ghunnaReader: input.demo ? null : readerSnapshot(),
        },
        {
          stage: (s) => setProcessing(true, s),
          model: modelHook,
        },
      );
      if (sessionRef.current === session) {
        // يُحفظ في مخزن القارئ الذي أُخذت لقطتُه، وما لم يُعرض على القارئ لا يُحفظ
        commitReaderGhunna(res.ghunnaMemo);
        setResult({ ...res, analysisMs: Math.round(performance.now() - t0), readTo });
      }
    } catch (e: any) {
      console.error('[TAHQIQQ] analysis failed:', e);
      useTahqiq.setState({ modelMessage: e?.message ?? 'حدث خطأ غير متوقع أثناء التحليل' });
    } finally {
      busyRef.current = false;
      if (sessionRef.current === session) setProcessing(false, '');
    }
  }

  /**
   * تقييم التلاوة — **نتيجةٌ واحدة لكل تسجيل**:
   *
   * كان «التقييم اللحظي» يُظهر نتيجةً فور الإيقاف ثم يستبدلها بعد ثوانٍ بنتيجة
   * التحليل الأدقّ — فكان القارئ يرى نتيجتين مختلفتين لا يدري أيّهما تُعتمد.
   * الآن: إن كان السماع الذكي جاهزًا (أو قيد التجهيز) جُلبت النتيجة الكاملة
   * مرةً واحدة؛ وإن لم يكن مُجهَّزًا اكتُفي بالنتيجة اللحظية وحدها (بلا
   * استبدالٍ لاحق) مع التنبيه إلى أنها غير معتمدةٍ حتى يُجهَّز السماع.
   * والمراجعة اليدوية متاحةٌ دائمًا بزرّ «إعادة تقييم آخر تسجيل».
   */
  async function evaluate(input: AnalysisInput) {
    if (!data || busyRef.current) return;
    const { modelStatus } = useTahqiq.getState();
    const fullOnce = !instantEval || input.demo || modelStatus === 'ready' || modelStatus === 'loading';
    if (fullOnce) {
      await runAnalysis(input);
      return;
    }
    // السماع الذكي غير مُجهَّز: نتيجةٌ لحظية واحدة (قياس الأزمنة وحده)
    busyRef.current = true;
    const session = ++sessionRef.current;
    lastInputRef.current = input;
    setHasLastInput(true);
    const readTo = scope === 'surah' ? input.readTo ?? null : null;
    const target = cropTarget(targetOf(data, scope, selectedAyah, drillWord, drillTo), readTo);
    setProcessing(true, 'قياس لحظي للأزمنة…');
    let quick = null;
    const t0 = performance.now();
    try {
      const { reciter } = referenceOf();
      quick = await engineAlign(
        input,
        { tau, modelSize, target, riwayah, tempo, fast: true, reference: { id: reciter.id, name: reciter.name, pace: reciter.pace } },
        { stage: () => {} },
      );
    } catch (e) {
      console.warn('[TAHQIQQ] instant pass failed:', e);
    }
    busyRef.current = false;
    if (sessionRef.current === session) setProcessing(false, '');
    if (!quick || sessionRef.current !== session) return;
    setResult({ ...quick, analysisMs: Math.round(performance.now() - t0), readTo }); // نتيجةٌ واحدة — لا يُستبدل بها شيء بعدها
  }

  async function onToggleRecord() {
    if (processing || stoppingRef.current || startingRef.current) return;
    if (!recording) {
      startingRef.current = true;
      const r = new Recorder();
      recRef.current = r;
      const pushLive = (tracker: LiveTajweedTracker) => {
        const now = performance.now();
        if (now - livePushRef.current > 80) {
          livePushRef.current = now;
          setLive(tracker.snapshot());
        }
      };
      r.onWave = (td) => {
        paintBars(barsRef.current, td);
        // احتياط: إن تعذّرت حلقة المستوى اللحظية غُذّي المتتبّع من إطار الرسم
        const tracker = trackerRef.current;
        if (tracker && !levelLoopRef.current) {
          let s = 0;
          for (let i = 0; i < td.length; i++) s += td[i] * td[i];
          tracker.feed(Math.sqrt(s / td.length), performance.now());
          pushLive(tracker);
        }
      };
      // المرافقة الحية: إطارات ١٠ م.ث متصلة — أدقّ في كشف حدود الكلمات
      r.onLevel = (rms, tMs) => {
        const tracker = trackerRef.current;
        if (!tracker) return;
        tracker.feed(rms, tMs);
        pushLive(tracker);
        maybeLiveCheck(tracker, r);
        maybeFollow(tracker, r);
      };
      try {
        await r.start();
        // غادر القارئُ الشاشة وهو ينتظر إذنَ المايك: يُغلق المايكُ فور وصوله ولا يبدأ شيء
        if (unmountedRef.current) {
          closeLateRecorder(r);
          return;
        }
        // التسجيل الأصلي يبدأ بالتوازي ولا يُنتظر: لا يؤخّر المرافقة ولا التعرّف ولا التحليل
        stopReasonRef.current = 'stop';
        setMasterStats(null);
        setMasterOff(null);
        setCountdown(null);
        countdownShownRef.current = null;
        lastTake = null;
        setTake(null);
        const stream = r.mediaStream;
        if (stream && masterSupported()) {
          const m = new MasterRecorder();
          masterRef.current = m;
          m.onStats = onMasterStats;
          void requestPersist()
            .then((p) => m.start(stream, p))
            .then((ok) => {
              if (!ok && masterRef.current === m) {
                masterRef.current = null;
                setMasterOff(m.error ?? 'unavailable');
              }
            });
        } else {
          masterRef.current = null;
          setMasterOff('unsupported');
        }
        startLiveSession();
        // قناة ثانية اختيارية: تعرّف المتصفح أفضل من Whisper في كثير من
        // الهواتف، خصوصًا فواتح السور. لا تُستعمل إن لم يدعمها المتصفح.
        browserSpeechRef.current = startBrowserSpeech(
          ({ text }) => {
          const tracker = trackerRef.current;
          const sess = liveSessionRef.current;
          if (!tracker || !text || !sess.text) return;
          const sc = scoreTranscriptMatch(text, sess.text);
          let hits = 0;
          let upTo = 0;
          sc.targetHit.forEach((hit, j) => {
            if (hit) hits++;
            if (hit && hits >= 0.6 * (j + 1)) upTo = j + 1;
          });
          if (upTo) {
            tracker.noteHeard(upTo);
            if (upTo - 1 > reachedRef.current) reachedRef.current = upTo - 1;
          }
          // ابتدأ بالبسملة (والمتابعةُ بالنموذج لم تقم): تُقدَّم على كلمات المرافقة
          if (sc.basmalaPrefix && !tracker.following && !liveTextRef.current.rebased) {
            liveTextRef.current.rebased = true;
            const prefixWords = BASMALA_WORDS.map((w) => ({ word: w, ayah: selectedAyah }));
            tracker.rebase(analyzeTargetWords(prefixWords, riwayah, tempo), prefixWords);
          }
          setLiveText({
            // يُرشد ولا يُنذر: ما لا يُشبه الآية قد يكون خطأً في النطق — والحكمُ بعد الإيقاف
            status: sc.precision >= 0.5 ? 'same' : sc.predWords.length ? 'unsure' : 'checking',
            heard: sc.predWords.length,
            precision: sc.precision,
            text,
            kind: sc.precision >= 0.5 ? 'target' : 'unknown',
            source: 'browser',
          });
          setLive(tracker.snapshot());
          // لا نكتفي بنسبة الآية المختارة: افحص المصحف كله حتى نقول بدقة
          // «آية أخرى» أو «كلام عادي»، وهي المشكلة الأهم في الفواتح.
          void loadCorpus().then((corpus) => {
            if (trackerRef.current !== tracker) return;
            const ident = classifyUtterance(corpus, utteranceTokens(text), sess.text, {
              targetMatch: sc.match,
              isTarget: (s, a) => s === sess.surahId && (sess.scope === 'surah' || a === sess.ayah),
            });
            const otherLabel = ident.kind === 'quran' && ident.best ? ayahLabel(ident.best) : undefined;
            const enough = sc.predWords.length >= 1;
            setLiveText({
              status: ident.kind === 'target' ? 'same' : enough ? 'unsure' : 'checking',
              heard: sc.predWords.length,
              precision: sc.precision,
              text,
              kind: ident.kind,
              otherLabel,
              source: 'browser',
            });
          }).catch(() => {});
          },
          (kind, detail) => masterRef.current?.mark(`speech-${kind}`, detail),
        );
        // خيطُ الصوت أوّلًا: لا يسقط منه شيءٌ متى انشغل الخيطُ الرئيس بالرسم
        levelLoopRef.current = (await r.startCapture()) !== null;
        if (unmountedRef.current) {
          closeLateRecorder(r);
          return;
        }
        micSettingsRef.current = r.micSettings;
        r.startWaveLoop();
        setRecording(true, null);
      } catch {
        // تعذّر البدء بعد فتح المايك (السياق أو MediaRecorder مثلًا): لا يبقى مفتوحًا
        if (unmountedRef.current) {
          closeLateRecorder(r);
          return;
        }
        browserSpeechRef.current?.stop();
        browserSpeechRef.current = null;
        masterRef.current?.discard();
        masterRef.current = null;
        void r.stop().catch(() => {});
        setRecording(false, r.micError);
        recRef.current = null;
        trackerRef.current = null;
      } finally {
        startingRef.current = false;
      }
    } else {
      const r = recRef.current;
      if (!r) return;
      // مهلة الختم: يُترك الميكروفون يُغذّي المرافقة والتسجيل قليلًا حتى يصل ذيلُ الصوت
      // (انظر STOP_FLUSH_MS) — ثم تُختم الكلمة الأخيرة بطولها الحقيقي.
      stoppingRef.current = true;
      setStopping(true);
      setRecording(false, null);
      // تنتقل الواجهةُ فورًا إلى «جارٍ التحليل»: لا ينتظر القارئ ختمَ التسجيل على شاشةٍ متوقّفة
      setProcessing(true, 'يُختم التسجيل…');
      await new Promise((res) => setTimeout(res, STOP_FLUSH_MS));
      // الختم في اللحظة نفسها التي يُوقف فيها الباقي (لا يطيل تسجيلَ التحليل)، ويُنتظر قبل التحليل
      const master = masterRef.current;
      masterRef.current = null;
      const sealP = master ? master.seal(stopReasonRef.current) : Promise.resolve(null);
      stoppingRef.current = false;
      setStopping(false);
      const browserTranscript = browserSpeechRef.current?.text() ?? '';
      browserSpeechRef.current?.stop();
      browserSpeechRef.current = null;
      r.stopWaveLoop();
      r.stopLevelLoop();
      levelLoopRef.current = false;
      followRef.current = null;
      stopFollow();
      // أين وقف القارئ في تسميع السورة: يُحكم على ما قرأه وحده
      const readTo = liveTarget && scope === 'surah' ? readToAyah(liveTarget, reachedRef.current) : null;
      trackerRef.current?.finish();
      const snap = trackerRef.current?.snapshot() ?? null;
      if (snap) setLive(snap);
      trackerRef.current = null;
      const blob = await r.stop();
      recRef.current = null;
      const sealed = await sealP;
      if (sealed) {
        lastTake = sealed;
        setTake(sealed);
      } else if (master) setMasterOff(master.error ?? 'لم يُختم التسجيل الأصلي');
      if (!blob || blob.size === 0) {
        setProcessing(false, '');
        return;
      }
      try {
        setProcessing(true, 'قراءة التسجيل…');
        const samples = await decodeBlobTo16k(blob);
        const url = URL.createObjectURL(blob);
        // لا تُطفأ «جارٍ التحليل» قبل أن يبدأ التحليل: كانت تومض بالنتيجة السابقة
        void evaluate({ samples, url, demo: false, browserTranscript, readTo });
      } catch {
        setProcessing(false, '');
        setRecording(false, 'تعذّرت قراءة التسجيل');
      }
    }
  }

  toggleRef.current = onToggleRecord;

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f || processing) return;
    try {
      setProcessing(true, 'قراءة الملف الصوتي…');
      const samples = await decodeBlobTo16k(f);
      const url = URL.createObjectURL(f);
      setProcessing(false, '');
      void evaluate({ samples, url, demo: false });
    } catch {
      setProcessing(false, '');
      setRecording(false, 'تعذّرت قراءة الملف الصوتي');
    }
  }

  function onDemo() {
    if (!data || processing) return;
    const target = targetOf(data, scope, selectedAyah, drillWord, drillTo);
    const tjs = analyzeWords(target.words.map((w) => w.word), riwayah);
    const samples = makeDemoSamples(tjs);
    void runAnalysis({ samples, url: null, demo: true });
  }

  function onRerun() {
    const li = lastInputRef.current;
    if (!li || processing) return;
    void runAnalysis(li);
  }

  /**
   * طلبُ إعادة التقييم من لوحةٍ أخرى (زرُّ «قيّم بمرتبة الحدر» في النتيجة):
   * آخرُ مُدخَلٍ محفوظٌ هنا، فتُرقَب إشارةُ المخزن وتُعاد التلاوةُ نفسُها
   * بالإعدادات الجديدة — بلا أن يُعيد القارئ القراءة.
   */
  const rerunToken = useTahqiq((s) => s.rerunToken);
  const rerunHandled = useTahqiq((s) => s.rerunHandled);
  const markRerunHandled = useTahqiq((s) => s.markRerunHandled);
  useEffect(() => {
    if (rerunToken === rerunHandled || processing) return;
    markRerunHandled(rerunToken);
    // لا تسجيلَ سابق (أُعيد تحميل الصفحة مثلًا): يُعلَّم الطلبُ منفَّذًا ولا شيء
    if (!lastInputRef.current) return;
    onRerun();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rerunToken, rerunHandled, processing]);

  // كلمات الجلسة الحية (تُبنى عند البدء وتُحفظ للعرض بعد الإيقاف)
  const liveTarget = useMemo(
    () => (data ? targetOf(data, scope, selectedAyah, drillWord, drillTo) : null),
    [data, scope, selectedAyah, drillWord, drillTo],
  );
  const hasLive = !!liveWords;
  const liveTjs = useMemo(
    () => (liveTarget && hasLive ? analyzeTargetWords(liveTarget.words, riwayah, tempo) : []),
    [liveTarget, hasLive, riwayah, tempo],
  );

  const go = useTahqiq((s) => s.setActiveTab);
  const fontScale = useTahqiq((s) => s.quranFontScale);
  const setFontScale = useTahqiq((s) => s.setQuranFontScale);
  const audio = useAyahAudio();

  const sessionDone = !!liveWords?.finished && !recording && !stopping;
  const freshResult =
    !!result && !!liveTarget && result.targetKey === liveTarget.key && (result.demo || result.createdAt >= liveStartedAt);
  const showResultBtn = !recording && !stopping && !processing && (sessionDone || freshResult);

  const status = recording
    ? { text: `● يُسجَّل ${arabicDigits(fmtTime(elapsed))}`, cls: 'bg-[#4A1D1D] text-[#FCA5A5]' }
    : stopping
      ? { text: 'يُختم التسجيل…', cls: 'bg-[#0B3A2F] text-[#A7C7BC]' }
      : processing
        ? { text: 'يُحلَّل…', cls: 'bg-[#0B3A2F] text-[#F2C46B]' }
        : sessionDone || freshResult
          ? { text: 'تمّ التسجيل', cls: 'bg-[#0B3A2F] text-[#6EE7B7]' }
          : { text: 'جاهز', cls: 'bg-[#0B3A2F] text-[#A7C7BC]' };

  const title = data
    ? scope === 'surah'
      ? `${plainSurahName(data.meta.name)} · السورة كاملة`
      : drillWord != null
        ? `${plainSurahName(data.meta.name)} · ${drillTo != null ? 'كلماتٌ' : 'كلمةٌ'} من الآية ${arabicDigits(selectedAyah)}`
        : `${plainSurahName(data.meta.name)} · الآية ${arabicDigits(selectedAyah)}`
    : 'اختر سورةً أولًا';
  const setDrillWord = useTahqiq((s) => s.setDrillWord);
  const drilling = drillWord != null && scope === 'ayah' && liveTarget?.key.includes(':w') === true;

  const roundBtn =
    'flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full border-0 bg-[#0B3A2F] text-[#F1F7F4] transition hover:bg-[#0F4A3C] disabled:opacity-40';
  const linkBtn =
    'inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[12px] font-semibold text-[#8FB3A8] transition hover:text-[#F1F7F4] disabled:opacity-40';

  return (
    <div
      className="flex min-h-[100dvh] flex-col gap-[18px] bg-[#062E25] px-5 pt-[52px] text-[#F1F7F4]"
      style={{ paddingBottom: `calc(env(safe-area-inset-bottom, 0px) + ${take && !recording ? 380 : 320}px)` }}
    >
      {/* الترويسة: إغلاق، والسورة والآية، وحالة التسجيل */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => go('mushaf')}
          aria-label="إغلاق"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[#0B3A2F] text-[#F1F7F4]"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[16px] font-semibold">{title}</span>
          <span className="text-[12px] text-[#8FB3A8]">مرتبة {TEMPO_META[tempo]?.label ?? 'ترتيل'} · حفص عن عاصم</span>
        </div>
        <span className={`chip shrink-0 ${status.cls}`} role="status">
          {status.text}
        </span>
      </div>

      {/* الوسط: الآية كبيرةً، تُضاء كلماتها مع صوتك */}
      <div className="mx-auto flex w-full max-w-[640px] flex-1 flex-col justify-center gap-[18px]">
        {liveWords && liveTarget && liveTarget.words.length ? (
          <LiveCoach
            snapshot={liveWords}
            words={liveTarget.words}
            tjs={liveTjs}
            recording={recording}
            alertOn={alertOn}
            onToggleAlerts={() => setAlertOn(!alertOn)}
            textCheck={liveText}
            finalText={
              result && !result.demo && result.targetKey === liveTarget.key && result.createdAt >= liveStartedAt
                ? result.textCheck
                : null
            }
            finalKind={
              result && !result.demo && result.targetKey === liveTarget.key && result.createdAt >= liveStartedAt
                ? result.textKind ?? null
                : null
            }
            finalOther={
              result && !result.demo && result.targetKey === liveTarget.key && result.createdAt >= liveStartedAt && result.heardOf
                ? ayahLabel(result.heardOf)
                : null
            }
            refining={refining}
            modelReady={modelStatus === 'ready'}
            ayahMarks={!liveTarget.key.includes(':w')}
            className=""
          />
        ) : liveTarget && liveTarget.words.length ? (
          <>
            <p
              className="m-0 max-h-[46vh] overflow-y-auto text-center font-quran text-[#F1F7F4]"
              style={{ fontSize: `${Math.round((drilling ? 52 : 30) * fontScale)}px`, lineHeight: 2.25 }}
            >
              {withAyahMarkers(liveTarget.words, !liveTarget.key.includes(':w'), fontScale)}
            </p>
            {drilling ? (
              <p className="m-0 text-center text-[13px] leading-relaxed text-[#A7C7BC]">
                اقرأ هذه الكلمة وحدها وقِف عليها، ويُحكم على حروفها وحركاتها كما في الآية.
              </p>
            ) : null}
            <div className="flex justify-center gap-2">
              {drilling ? (
                <button
                  type="button"
                  disabled={recording || stopping || processing}
                  onClick={() => setDrillWord(null)}
                  className="chip bg-[#0B3A2F] text-[#F1F7F4] disabled:opacity-40"
                >
                  اقرأ الآية كاملة
                </button>
              ) : (
                <span className="chip bg-[#0B3A2F] text-[#A7C7BC]">
                  {arabicDigits(liveTarget.words.length)} {liveTarget.words.length > 10 ? 'كلمة' : 'كلمات'}
                </span>
              )}
              {audio.state === 'playing' ? <span className="chip bg-[#0B3A2F] text-[#6EE7B7]">يُتلى الآن · {audio.reciterName}</span> : null}
            </div>
          </>
        ) : (
          <p className="m-0 text-center text-[14px] text-[#8FB3A8]">اختر سورةً وآيةً من المصحف ثم عُد إلى هنا.</p>
        )}
      </div>

      {/*
        * لوحةُ التحكّم عائمةٌ في أسفل الشاشة: الموجةُ والأزرار والتلميح تبقى
        * ظاهرةً مهما طال النصّ وتمرّر — فلا يخرج زرُّ التسميع من الشاشة أثناء القراءة.
        */}
      <div
        className="fixed inset-x-0 bottom-0 z-30 flex flex-col gap-3 px-5 pt-8"
        style={{
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 18px)',
          background: 'linear-gradient(to top, #062E25 78%, rgba(6, 46, 37, 0))',
        }}
      >
      {/* موجةُ صوتك من الميكروفون */}
      <div className="flex h-12 items-center justify-center gap-1" aria-hidden="true">
        {Array.from({ length: BAR_COUNT }, (_, i) => (
          <span
            key={i}
            ref={(el) => {
              barsRef.current[i] = el;
            }}
            className="w-1 rounded-[4px] bg-[#34D399] transition-[height] duration-75"
            style={{ height: `${BAR_IDLE}%` }}
          />
        ))}
      </div>

      {/* التسجيل الأصلي: مستواه أثناء التسجيل، وتقريره وحفظه بعده */}
      {recording ? (
        <MasterMeter stats={masterStats} unavailable={masterOff} countdown={countdown} />
      ) : take && !stopping && !processing ? (
        <MasterTakeCard take={take} onRemove={() => void onRemoveTake()} />
      ) : null}

      {/* الأزرار: اسمع القارئ · سجّل · ارفع ملفًّا */}
      <div className="mx-auto flex w-full max-w-[420px] items-center justify-between px-2">
        <button
          type="button"
          onClick={() => (audio.state === 'playing' || audio.state === 'loading' ? audio.stop() : audio.play())}
          disabled={!audio.available || recording || processing}
          aria-label={audio.state === 'playing' ? 'أوقف صوت القارئ' : 'استمع للقارئ'}
          title={audio.reciterName}
          className={roundBtn}
        >
          {audio.state === 'playing' ? (
            <IconPause className="h-[22px] w-[22px]" />
          ) : (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
            </svg>
          )}
        </button>

        <button
          type="button"
          onClick={() => void onToggleRecord()}
          disabled={processing || stopping || !data}
          aria-label={recording ? 'إيقاف التسجيل' : sessionDone ? 'تسجيل من جديد' : 'بدء التسجيل'}
          className={`flex h-[88px] w-[88px] items-center justify-center rounded-full border-0 transition disabled:opacity-50 ${
            recording ? 'rec-pulse bg-[#DC2626]' : 'bg-[#0B5D47] hover:bg-[#0E6E55]'
          }`}
        >
          {recording ? <span className="h-7 w-7 rounded-lg bg-white" /> : <IconMic className="h-[34px] w-[34px] text-white" />}
        </button>

        <label
          aria-label="رفع ملفّ صوتي"
          title="رفع ملفّ صوتي"
          className={`${roundBtn} cursor-pointer ${processing || recording ? 'pointer-events-none opacity-40' : ''}`}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M12 15V4M7 9l5-5 5 5M5 20h14" />
          </svg>
          <input type="file" accept="audio/*" className="hidden" onChange={(e) => void onFile(e)} disabled={processing || recording} />
        </label>
      </div>

      {/* هويّةُ القارئ: مرجعُ الغنّة لكلّ قارئ، لا للتبويب */}
      {!recording && !stopping ? <ReaderIdentity disabled={processing} /> : null}

      {micError ? (
        <p className="m-0 text-center text-[13px] text-[#FCA5A5]" role="alert">
          {micError}
        </p>
      ) : recording ? (
        <p className="m-0 text-center text-[13px] text-[#8FB3A8]">اقرأ بهدوء، والكلمات تُضاء مع صوتك. اضغط للإيقاف.</p>
      ) : stopping ? (
        <p className="m-0 text-center text-[13px] text-[#8FB3A8]">يُلتقط ذيلُ الكلمة الأخيرة…</p>
      ) : showResultBtn ? (
        <button type="button" onClick={() => go('result')} className="btn mx-auto w-full max-w-[420px] bg-[#F2C46B] text-[#062E25]">
          اعرض النتيجة
        </button>
      ) : (
        <p className="m-0 text-center text-[13px] text-[#8FB3A8]">اضغط الزرّ لتبدأ التلاوة، أو استمع للقارئ أوّلًا.</p>
      )}

      {/* أدواتٌ ثانويّة: حجمُ الخطّ، والتجربة، وإعادة التقييم */}
      {!recording ? (
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1">
            <button
              type="button"
              className={linkBtn}
              onClick={() => setFontScale(Math.round((fontScale - 0.1) * 100) / 100)}
              disabled={fontScale <= 0.8}
              aria-label="صغّر خطّ المصحف"
            >
              −
            </button>
            <span className="text-[12px] text-[#8FB3A8]">الخطّ</span>
            <button
              type="button"
              className={linkBtn}
              onClick={() => setFontScale(Math.round((fontScale + 0.1) * 100) / 100)}
              disabled={fontScale >= 1.6}
              aria-label="كبّر خطّ المصحف"
            >
              +
            </button>
          </span>
          <button type="button" onClick={onDemo} disabled={processing || !data} className={linkBtn}>
            <IconWand className="h-3.5 w-3.5" /> تجربة سريعة
          </button>
          <button type="button" onClick={onRerun} disabled={processing || !hasLastInput} className={linkBtn}>
            <IconRefresh className="h-3.5 w-3.5" /> إعادة تقييم آخر تسجيل
          </button>
        </div>
      ) : null}
      </div>
    </div>
  );
}
