'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { engineAlign, engineTranscribe } from '@/lib/engine';
import { feedFollow, harakatRequestFor, harakatStatus, loadHarakat, startFollow, stopFollow } from '@/lib/harakat';
import { Recorder, decodeBlobTo16k, makeDemoSamples } from '@/lib/audio';
import { browserSpeechAvailable, startBrowserSpeech } from '@/lib/browser-speech';
import { arabicDigits, ayahLabel, classifyUtterance, loadCorpus, utteranceTokens } from '@/lib/corpus';
import { LiveTajweedTracker } from '@/lib/live';
import { editClose, matchTokens, scoreTranscriptMatch } from '@/lib/match';
import { BASMALA_WORDS, buildTarget, targetTextOf } from '@/lib/quran';
import { TEMPO_META, TEMPO_SCALE, analyzeTargetWords, analyzeWords } from '@/lib/tajweed';
import { priorCenter } from '@/lib/tempo';
import type { LiveSnapshot, LiveTextCheck, ModelEvent } from '@/lib/types';
import { fmtTime, plainSurahName } from '@/lib/util';
import { wordViolation } from '@/lib/haptics';
import { useTahqiq } from '@/store';
import LiveCoach from './LiveCoach';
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

type LastInput = { samples: Float32Array; url: string | null; demo: boolean; browserTranscript?: string } | null;

/**
 * آخرُ تسجيلٍ قُيّم — في نطاق الوحدة لا في `ref`.
 *
 * فاللوحةُ تُفكَّك متى انتقل القارئ إلى تبويب النتيجة، ولو كان المُدخَلُ في
 * `ref` لمات معها — فكان زرُّ «قيّم بمرتبة الحدر» في صفحة النتيجة يُبدّل
 * المرتبة ثم لا يجد تسجيلًا يُعيد تقييمه، فتذهب النتيجةُ ولا تعود.
 */
let lastInput: LastInput = null;

export default function RecorderPanel() {
  const data = useTahqiq((s) => s.surahCache[s.selectedSurahId] ?? null);
  const scope = useTahqiq((s) => s.scope);
  const selectedAyah = useTahqiq((s) => s.selectedAyah);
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

  const recRef = useRef<Recorder | null>(null);
  const browserSpeechRef = useRef<{ stop: () => void; text: () => string } | null>(null);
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
  } | null>(null);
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
  const liveSessionRef = useRef<{ text: string; surahId: number; scope: 'ayah' | 'surah'; ayah: number }>({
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

  useEffect(
    () => () => {
      recRef.current?.stopWaveLoop();
      recRef.current?.stopLevelLoop();
    },
    [],
  );

  // تغيير المقاطع أثناء التسجيل → تُبنى جلسة المرافقة الحية للمقاطع الجديدة
  const targetKey = `${data?.id ?? 0}:${scope}:${selectedAyah}:${riwayah}:${tempo}`;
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
    const target = buildTarget(data, scope, selectedAyah);
    if (!target.words.length) return;
    const tjs = analyzeTargetWords(target.words, riwayah, tempo);
    livePushRef.current = 0;
    setLive(null);
    liveTextRef.current = { busy: false, lastVoiced: 0, lastEnd: 0, heard: [], strikes: 0, fails: 0, done: false, rebased: false };
    liveSessionRef.current = { text: targetTextOf(target), surahId: data.id, scope, ayah: selectedAyah };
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
        if (!e.final && !e.prefix && alerts && (e.status === 'short' || e.status === 'long' || e.status === 'silent')) {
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
    const st = { tracker, ready: false, busy: false, fedTo: 0, optional: 0, sawBasmala: false, fails: 0, dead: false };
    followRef.current = st;
    try {
      const ok = harakatStatus() === 'ready' || (await loadHarakat());
      if (!ok || followRef.current !== st) return;
      const req = await harakatRequestFor(target, '');
      if (!req || followRef.current !== st) return;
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
    if (upto - st.fedTo < FOLLOW_STEP_S) return;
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
        if (++st.fails >= 3) {
          st.dead = true;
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
        tracker.noteFollow(tracker.prefixWords + (w - P));
      }
      setLive(tracker.snapshot());
    });
  }

  /**
   * التحقّق اللحظي من النصّ أثناء التسجيل: كل نحو ثانيةٍ ونصف من الصوت يُفرَّغ
   * ما استجدّ منه (مع تداخلٍ يسير) في العامل، ويُضمّ إلى ما سُمع قبله، ثم يُقاس
   * المسموع إلى الآية المختارة **وإلى المصحف كلّه**: فيُعلم هل المقروء هذه
   * الآية، أم آيةٌ أخرى (وتُسمّى)، أم كلامٌ عادي. إن تبيّن مرتين متتاليتين
   * أن المسموع ليس من الآية جُمّدت المرافقة: فهي إنما تُرافق هذه الآية، ولا
   * «تمرّ» تلاوةُ غيرها فيها — ولو كلمةً واحدة بدل كلمة (كـ«تفاحة» بدل «الم»).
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
        const toks = matchTokens(text);
        // تداخل النافذتين: قد تتكرّر آخر كلمةٍ مسموعة في أول النافذة التالية
        const last = st.heard[st.heard.length - 1];
        if (last && toks.length && (toks[0] === last || editClose(toks[0], last))) toks.shift();
        st.heard.push(...toks);
        const heardText = st.heard.join(' ');
        const sc = scoreTranscriptMatch(heardText, sess.text);
        const heardN = sc.predWords.filter((w) => !w.prefix).length;
        // الضوء لا يتخلّف عمّا أثبت السماعُ أنه قُرئ: آخرُ كلمةٍ من الآية سُمعت
        // (بالترتيب) وقد سُمع قبلها معظمُ ما قبلها — فلا تقفز به كلمةٌ مكرَّرة شاردة
        {
          let hits = 0;
          let upTo = 0;
          sc.targetHit.forEach((hit, j) => {
            if (!hit) return;
            hits++;
            if (hits >= 0.6 * (j + 1)) upTo = j + 1;
          });
          if (upTo) tracker.noteHeard(upTo);
        }
        // ابتدأ القارئ بالبسملة وليست من الآية: تُقدَّم على كلمات المرافقة وتُعاد المطابقة
        if (sc.basmalaPrefix && !st.rebased && !tracker.following) {
          st.rebased = true;
          const prefixWords = BASMALA_WORDS.map((w) => ({ word: w, ayah: selectedAyah }));
          tracker.rebase(analyzeTargetWords(prefixWords, riwayah, tempo), prefixWords);
          setLive(tracker.snapshot());
        }
        // تمييز المسموع بمطابقة المصحف كلّه: الآية / آية أخرى / كلام عادي
        let kind: LiveTextCheck['kind'] | undefined;
        let otherLabel: string | undefined;
        try {
          const corpus = await loadCorpus();
          if (trackerRef.current !== tracker || st.done) return;
          const ident = classifyUtterance(corpus, utteranceTokens(heardText), sess.text, {
            targetMatch: sc.match,
            isTarget: (s, a) => s === sess.surahId && (sess.scope === 'surah' || a === sess.ayah),
          });
          kind = ident.kind;
          if (ident.kind === 'quran' && ident.best) otherLabel = ayahLabel(ident.best);
        } catch {
          /* إن تعذّر فهرس المصحف فالقاعدة القديمة (الدقّة) تكفي */
        }
        // عدد كلمات الآية المستهدفة: في القصار (١–٣) يكفي إنذارٌ واحد للتجميد
        // (فـ«تفاحة» بدل «الم» لا تنتظر ضربتين).
        const targetN = sess.text.split(/\s+/).filter(Boolean).length || 1;
        const freezeAfter = targetN <= 3 ? 1 : 2;
        let status: LiveTextCheck['status'];
        if (!heardN) {
          status = 'checking';
        } else if (kind === 'quran') {
          // المقروء آيةٌ أخرى — إنذارٌ ثم تجميد
          st.strikes++;
          status = st.strikes >= freezeAfter ? 'other' : 'warn';
        } else if (kind === 'speech' && (heardN >= 1 || sc.match < 0.15)) {
          // كلامٌ عاديٌّ ليس من القرآن — ولو كلمةً واحدة بدل كلمة من الآية
          st.strikes++;
          status = st.strikes >= freezeAfter ? 'other' : 'warn';
        } else if (kind === 'target' || sc.precision >= 0.5) {
          st.strikes = 0;
          status = heardN >= Math.min(2, targetN) ? 'same' : 'checking';
        } else if (sc.precision < 0.34 && heardN >= 1) {
          st.strikes++;
          status = st.strikes >= freezeAfter ? 'other' : 'warn';
        } else if (heardN < Math.min(2, targetN)) {
          status = 'checking';
        } else {
          status = 'unsure';
        }
        if (status === 'other') {
          st.done = true;
          tracker.freeze();
          if (useTahqiq.getState().alertOn) wordViolation('silent');
          setLive(tracker.snapshot());
        }
        setLiveText({ status, heard: heardN, precision: sc.precision, text: heardText, kind, otherLabel });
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
  async function runAnalysis(input: { samples: Float32Array; url: string | null; demo: boolean; browserTranscript?: string }) {
    if (!data || busyRef.current) return;
    busyRef.current = true;
    const session = ++sessionRef.current;
    lastInputRef.current = input;
    setHasLastInput(true);
    const target = buildTarget(data, scope, selectedAyah);
    setProcessing(true, input.demo ? 'محاكاة تلاوة للتجربة…' : 'تهيئة الصوت…');
    const { reciter } = referenceOf();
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
              : data.ayahs.map((a) => a.text).join(' '),
          reference: { id: reciter.id, name: reciter.name, pace: reciter.pace },
        },
        {
          stage: (s) => setProcessing(true, s),
          model: modelHook,
        },
      );
      if (sessionRef.current === session) setResult(res);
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
  async function evaluate(input: { samples: Float32Array; url: string | null; demo: boolean; browserTranscript?: string }) {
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
    const target = buildTarget(data, scope, selectedAyah);
    setProcessing(true, 'قياس لحظي للأزمنة…');
    let quick = null;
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
    setResult(quick); // نتيجةٌ واحدة — لا يُستبدل بها شيء بعدها
  }

  async function onToggleRecord() {
    if (processing || stoppingRef.current) return;
    if (!recording) {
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
        startLiveSession();
        // قناة ثانية اختيارية: تعرّف المتصفح أفضل من Whisper في كثير من
        // الهواتف، خصوصًا فواتح السور. لا تُستعمل إن لم يدعمها المتصفح.
        browserSpeechRef.current = startBrowserSpeech(({ text }) => {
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
          if (upTo) tracker.noteHeard(upTo);
          // ابتدأ بالبسملة (والمتابعةُ بالنموذج لم تقم): تُقدَّم على كلمات المرافقة
          if (sc.basmalaPrefix && !tracker.following && !liveTextRef.current.rebased) {
            liveTextRef.current.rebased = true;
            const prefixWords = BASMALA_WORDS.map((w) => ({ word: w, ayah: selectedAyah }));
            tracker.rebase(analyzeTargetWords(prefixWords, riwayah, tempo), prefixWords);
          }
          setLiveText({
            status: sc.precision >= 0.5 ? 'same' : sc.predWords.length ? 'warn' : 'checking',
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
              status: ident.kind === 'target' ? 'same' : enough && (ident.kind === 'quran' || ident.kind === 'speech') ? 'warn' : 'checking',
              heard: sc.predWords.length,
              precision: sc.precision,
              text,
              kind: ident.kind,
              otherLabel,
              source: 'browser',
            });
          }).catch(() => {});
        });
        // خيطُ الصوت أوّلًا: لا يسقط منه شيءٌ متى انشغل الخيطُ الرئيس بالرسم
        levelLoopRef.current = (await r.startCapture()) !== null;
        micSettingsRef.current = r.micSettings;
        r.startWaveLoop();
        setRecording(true, null);
      } catch {
        setRecording(false, r.micError);
        recRef.current = null;
        trackerRef.current = null;
      }
    } else {
      const r = recRef.current;
      if (!r) return;
      // مهلة الختم: يُترك الميكروفون يُغذّي المرافقة والتسجيل قليلًا حتى يصل ذيلُ الصوت
      // (انظر STOP_FLUSH_MS) — ثم تُختم الكلمة الأخيرة بطولها الحقيقي.
      stoppingRef.current = true;
      setStopping(true);
      setRecording(false, null);
      await new Promise((res) => setTimeout(res, STOP_FLUSH_MS));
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
      trackerRef.current?.finish();
      const snap = trackerRef.current?.snapshot() ?? null;
      if (snap) setLive(snap);
      trackerRef.current = null;
      const blob = await r.stop();
      recRef.current = null;
      if (!blob || blob.size === 0) return;
      try {
        setProcessing(true, 'قراءة التسجيل…');
        const samples = await decodeBlobTo16k(blob);
        const url = URL.createObjectURL(blob);
        setProcessing(false, '');
        void evaluate({ samples, url, demo: false, browserTranscript });
      } catch {
        setProcessing(false, '');
        setRecording(false, 'تعذّرت قراءة التسجيل');
      }
    }
  }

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
    const target = buildTarget(data, scope, selectedAyah);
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
    () => (data ? buildTarget(data, scope, selectedAyah) : null),
    [data, scope, selectedAyah],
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
      : `${plainSurahName(data.meta.name)} · الآية ${arabicDigits(selectedAyah)}`
    : 'اختر سورةً أولًا';

  const roundBtn =
    'flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full border-0 bg-[#0B3A2F] text-[#F1F7F4] transition hover:bg-[#0F4A3C] disabled:opacity-40';
  const linkBtn =
    'inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[12px] font-semibold text-[#8FB3A8] transition hover:text-[#F1F7F4] disabled:opacity-40';

  return (
    <div className="flex min-h-[100dvh] flex-col gap-[18px] bg-[#062E25] px-5 pb-9 pt-[52px] text-[#F1F7F4]">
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
            className=""
          />
        ) : liveTarget && liveTarget.words.length ? (
          <>
            <p
              className="m-0 max-h-[46vh] overflow-y-auto text-center font-quran text-[#F1F7F4]"
              style={{ fontSize: `${Math.round(30 * fontScale)}px`, lineHeight: 2.25 }}
            >
              {liveTarget.words.map((w) => w.word).join(' ')}
            </p>
            <div className="flex justify-center gap-2">
              <span className="chip bg-[#0B3A2F] text-[#A7C7BC]">
                {arabicDigits(liveTarget.words.length)} {liveTarget.words.length > 10 ? 'كلمة' : 'كلمات'}
              </span>
              {audio.state === 'playing' ? <span className="chip bg-[#0B3A2F] text-[#6EE7B7]">يُتلى الآن · {audio.reciterName}</span> : null}
            </div>
          </>
        ) : (
          <p className="m-0 text-center text-[14px] text-[#8FB3A8]">اختر سورةً وآيةً من المصحف ثم عُد إلى هنا.</p>
        )}
      </div>

      {/* موجةُ صوتك من الميكروفون */}
      <div className="flex h-14 items-center justify-center gap-1" aria-hidden="true">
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
  );
}
