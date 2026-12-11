'use client';

import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import type { LiveSnapshot, LiveTextCheck, TextCheck, WordTajweed } from '@/lib/types';
import { fmtSec } from '@/lib/util';
import ProgressiveWord from './ProgressiveWord';
import { useTahqiq } from '@/store';

/** أقصى كلمات معروضة دفعةً واحدة (نافذة متحرّكة للمقاطع الطويلة) */
const MAX_CHIPS = 90;

/**
 * حالاتُ الكلمة في «نور»: المقروءةُ صوابًا خضراء، والجاريةُ بإبرازٍ نعناعيّ،
 * والخطأُ بخطٍّ متموّجٍ برتقاليٍّ تحتها، وما لم يُبلغ بعدُ رماديّ. واللونُ لا يحمل
 * المعنى وحده: الخطُّ المتموّج والحركةُ يُكمّلانه لمن لا يميّز الألوان.
 */
function wordClass(status: string): string {
  if (status === 'current') return 'rounded-xl bg-[#F2C46B] px-2 text-[#062E25]';
  if (status === 'excellent' || status === 'ok' || status === 'read') return 'text-[#6EE7B7]';
  if (status === 'short' || status === 'long')
    return 'text-[#FCD34D] underline decoration-[#F2C46B] decoration-wavy decoration-2 underline-offset-[10px] shake-error';
  if (status === 'silent')
    return 'text-[#FCA5A5] underline decoration-[#FB7185] decoration-wavy decoration-2 underline-offset-[10px] pulse-miss';
  // لم يصل إليها القارئ بعد
  return 'text-[#F1F7F4]/45';
}

/**
 * المرافقة الحية — تُعرض أثناء التسجيل: تُضاء الكلمة الجارية مع حكمها المتوقَّع
 * وزمنها، وتُحكم كل كلمة لحظة انتهائها، ويظهر تنبيه فوري عند أي مخالفة
 * (مدّ/غنّة ناقصة أو زائدة أو كلمة لم تُسمع) مع اهتزاز ونغمة خفيفة.
 */
/**
 * شريط التحقّق من النصّ: أثناء التسجيل من السماع اللحظي، وبعد الإيقاف من
 * التحليل الكامل — فالمرافقة الحية لا «تمرّ» إلا إن كان المقروء هذه الآية.
 */
function TextVerdict({
  live,
  finalText,
  finalKind = null,
  finalOther = null,
  finished,
  frozen,
  refining,
  modelReady,
}: {
  live: LiveTextCheck | null;
  finalText: TextCheck | null;
  finalKind?: LiveTextCheck['kind'] | null;
  finalOther?: string | null;
  finished: boolean;
  frozen: boolean;
  refining: boolean;
  modelReady: boolean;
}) {
  let tone: 'ok' | 'warn' | 'bad' | 'muted' = 'muted';
  let text: ReactNode = null;
  const otherRef = live?.kind === 'quran' && live.otherLabel ? ` — بل ${live.otherLabel}` : '';
  if (frozen) {
    tone = 'bad';
    text =
      live?.kind === 'speech'
        ? 'المقروء كلامٌ عاديٌّ ليس من القرآن — جُمِّدت المرافقة. أوقف التسجيل واقرأ الآية المختارة.'
        : `المقروء ليس نصَّ هذه الآية${otherRef} — جُمِّدت المرافقة. أوقف التسجيل، ثم اقرأ الآية المختارة (أو اختر الآية التي تقرؤها).`;
  } else if (finished) {
    if (finalText === 'ok') {
      tone = 'ok';
      text = 'تحقّق السماع الذكي: ما قرأته هو نصّ هذه الآية.';
    } else if (finalText === 'mismatch') {
      tone = 'bad';
      text =
        finalKind === 'speech'
          ? 'لم تُعتمد المرافقة الحية: ما قُرئ كلامٌ عاديٌّ ليس من القرآن (انظر تبويب النتيجة).'
          : finalKind === 'quran' && finalOther
            ? `لم تُعتمد المرافقة الحية: ما قُرئ آيةٌ أخرى (${finalOther}) — انظر تبويب النتيجة.`
            : 'لم تُعتمد المرافقة الحية: ما قُرئ ليس نصَّ هذه الآية (انظر تبويب النتيجة).';
    } else if (finalText === 'weak') {
      tone = 'bad';
      text =
        finalKind === 'quran' && finalOther
          ? `لم تُعتمد المرافقة الحية: المسموع يُشبه آيةً أخرى (${finalOther}) أكثر من الآية المختارة — انظر النتيجة.`
          : 'لم تُعتمد المرافقة الحية: لم يتبيّن نصّ الآية كاملًا في المسموع (كلمةٌ مبدَّلة أو ناقصة — انظر النتيجة).';
    } else if (refining) {
      tone = 'muted';
      text = 'جارٍ التحقّق من النصّ بالسماع الذكي… تُعتمد الجلسة بعده.';
    } else if (finalText === 'unverified' || !modelReady) {
      tone = 'warn';
      text = 'لم يُتحقَّق من النصّ بعد — لا تُعتمد الجلسة حتى يتحقّق السماع الذكي من أنّ المقروء هو الآية.';
    } else {
      tone = 'muted';
      text = 'بانتظار التحليل الكامل…';
    }
  } else if (live) {
    switch (live.status) {
      case 'off':
        tone = 'muted';
        text = modelReady ? 'التحقّق من النصّ بعد الإيقاف.' : 'السماع الذكي غير جاهز بعد — يُتحقَّق من النصّ بعد الإيقاف.';
        break;
      case 'checking':
        tone = 'muted';
        text = 'يُستمع إلى ما تقرأ للتحقّق من أنه نصّ الآية…';
        break;
      case 'same':
        tone = 'ok';
        text = `ما تقرؤه من هذه الآية ✓ (${live.heard} كلمة سُمعت)`;
        break;
      case 'unsure':
        tone = 'muted';
        text = 'السماع غير واضح — اقرأ بوضوحٍ وقربٍ من الميكروفون.';
        break;
      case 'warn':
        tone = 'warn';
        text =
          live.kind === 'quran'
            ? `ما يُسمع يُشبه آيةً أخرى${otherRef} — تأكّد أنك تقرأ الآية المختارة.`
            : live.kind === 'speech'
              ? 'ما يُسمع لا يشبه نصَّ الآية ولا القرآن — تأكّد أنك تقرأ الآية الصحيحة.'
              : 'ما يُسمع لا يشبه نصَّ الآية المختارة — تأكّد أنك تقرأ الآية الصحيحة.';
        break;
      case 'other':
        tone = 'bad';
        text =
          live.kind === 'speech'
            ? 'المقروء كلامٌ عاديٌّ ليس من القرآن — جُمِّدت المرافقة.'
            : `المقروء ليس نصَّ هذه الآية${otherRef} — جُمِّدت المرافقة.`;
        break;
    }
  }
  if (!text) return null;
  // على أرضيّة التلاوة الليليّة الثابتة (#062E25) كما في لوحة «التلاوة»
  const cls =
    tone === 'ok'
      ? 'bg-[#0B3A2F] text-[#6EE7B7]'
      : tone === 'warn'
        ? 'bg-[#3A2E12] text-[#FCD34D]'
        : tone === 'bad'
          ? 'bg-[#3A1D27] text-[#FDA4AF] pulse-miss'
          : 'bg-[#0B3A2F] text-[#A7C7BC]';
  return (
    <div className={`flex items-start gap-2 rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${cls}`} role="status">
      <span aria-hidden className="mt-0.5 shrink-0">
        {tone === 'ok' ? '✓' : tone === 'bad' ? '✗' : tone === 'warn' ? '⚠' : '🎧'}
      </span>
      <span className="min-w-0">
        {text}
        {live?.text && !finished && live.status !== 'off' && live.status !== 'checking' ? (
          <span className="mt-0.5 block truncate font-quran text-[14px] text-[#8FB3A8]" title={live.text}>
            سُمع{live.source === 'browser' ? ' بتعرّف المتصفح' : ''}: {live.text}
          </span>
        ) : null}
      </span>
    </div>
  );
}

export default function LiveCoach({
  snapshot,
  words,
  tjs,
  recording,
  alertOn,
  onToggleAlerts,
  textCheck = null,
  finalText = null,
  finalKind = null,
  finalOther = null,
  refining = false,
  modelReady = false,
  className = 'mt-4',
}: {
  snapshot: LiveSnapshot | null;
  words: { word: string; ayah: number }[];
  tjs: WordTajweed[];
  recording: boolean;
  alertOn: boolean;
  onToggleAlerts: () => void;
  /** التحقّق اللحظي من النصّ أثناء التسجيل */
  textCheck?: LiveTextCheck | null;
  /** حكم النصّ من التحليل الكامل لهذه الجلسة (بعد الإيقاف) */
  finalText?: TextCheck | null;
  finalKind?: LiveTextCheck['kind'] | null;
  finalOther?: string | null;
  refining?: boolean;
  modelReady?: boolean;
  /** هوامش اللوحة — تختلف حين تعلو زرَّ الميكروفون */
  className?: string;
}) {
  const curRef = useRef<HTMLSpanElement | null>(null);
  /** حجمُ خطّ المصحف الذي اختاره القارئ (زرّا − و + في شاشة التسميع) */
  const fontScale = useTahqiq((s) => s.quranFontScale);

  useEffect(() => {
    curRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [snapshot?.cursor]);

  if (!snapshot || !words.length) return null;

  const n = words.length;
  const inWord = snapshot.currentExpectedMs > 0; // كلمة تُقرأ الآن فعلًا
  const cur = snapshot.cursor >= 0 && snapshot.cursor < n ? snapshot.cursor : -1;
  const curTj = cur >= 0 ? tjs[cur] : null;
  // الكلمة «التالية» = الكلمة المنتظرة حين لا تُقرأ كلمةٌ الآن (المؤشّر عليها)
  const upcomingIdx = !inWord && snapshot.started && cur >= 0 && cur < n ? cur : -1;
  const upcomingTj = upcomingIdx >= 0 ? tjs[upcomingIdx] : null;

  const livePct = snapshot.doneCount ? Math.round((100 * snapshot.okCount) / snapshot.doneCount) : null;
  // الشريط يُرسم إلى **نافذة الأوجه الجائزة**: منطقةٌ خضراء بين أدنى وجهٍ
  // جائز (القصر عند ورش مثلًا) وأعلاه (الإشباع)، فيرى القارئ متى يبلغ
  // المقدار ومتى يجاوزه، بدل علامةٍ واحدة لا تُرضي إلا وجهًا واحدًا.
  const expMs = snapshot.currentExpectedMs;
  const minMs = snapshot.currentMinMs || expMs;
  const maxMs = Math.max(snapshot.currentMaxMs || expMs, minMs);
  // المدّ اللازم: يُتسامح في مطّه فوق الستّ (كما يفعل القرّاء المعتمدون) — فلا «تجاوزتَ» قبله
  const stretchMs = Math.max(snapshot.currentStretchMs || 0, maxMs);
  const barEnd = Math.max(stretchMs * 1.1, maxMs * 1.18, expMs * 1.35, 240);
  const barPct = expMs ? Math.min(100, Math.round((100 * snapshot.currentVoicedMs) / barEnd)) : 0;
  const zoneFrom = expMs ? Math.min(99, Math.round((100 * minMs) / barEnd)) : 0;
  const zoneTo = expMs ? Math.min(100, Math.round((100 * maxMs) / barEnd)) : 0;
  const over = expMs > 0 && snapshot.currentVoicedMs > stretchMs * 1.12;
  const ranged = maxMs > minMs * 1.12;

  /**
   * نسبةُ ما قُرئ من الكلمة الجارية — منها موضعُ الحرف في التتبّع الحرفيّ.
   * مصدرُها المتتبِّعُ الحيّ (زمنٌ مصوَّت مقيسٌ إلى أعلى أوجه الكلمة)، فإن لم
   * تصل (لقطةٌ قديمة) حُسبت هنا بالقاعدة نفسها — ولا يُقدَّر بالساعة ألبتّة.
   */
  const letterRatio =
    snapshot.currentLetterRatio ?? (expMs ? Math.min(1, snapshot.currentVoicedMs / Math.max(expMs, maxMs, stretchMs)) : 0);

  const alert = snapshot.lastAlert;
  const alertFresh = !snapshot.finished && alert && Date.now() - alert.at < 4500 ? alert : null;

  const ruleChip = (() => {
    const tj = inWord ? curTj : upcomingTj;
    const label = tj?.maddType ?? tj?.ghunnaType ?? null;
    if (!label) return null;
    return snapshot.currentHarakat && inWord ? `${label} · ${snapshot.currentHarakat} حركات` : label;
  })();
  const focus = inWord || upcomingIdx >= 0 ? Math.max(0, cur) : 0;
  const from = n > MAX_CHIPS ? Math.max(0, Math.min(n - MAX_CHIPS, focus - Math.floor(MAX_CHIPS / 3))) : 0;
  const to = Math.min(n, from + MAX_CHIPS);

  const endNote = snapshot.finished
    ? (() => {
        if (snapshot.frozen) return 'أُوقفت المرافقة الحية: المقروء لم يكن نصَّ هذه الآية — فلا تُحتسب هذه الجلسة.';
        const heard = snapshot.words.filter((w) => w.status !== 'pending' && w.status !== 'silent').length;
        const unheard = snapshot.words.filter((w) => w.status === 'silent').length;
        const timing = snapshot.violations - unheard;
        return `سُمعت ${heard} من ${n} كلمة${unheard ? `، و${unheard} لم تُسمع` : ''}${timing > 0 ? `، و${timing} مخالفة زمنية` : ''}.`;
      })()
    : snapshot.inPrefix
      ? 'تقرأ البسملة (ليست من الآية ولا تُحسب) — ثم تبدأ الآية.'
      : null;

  return (
    <div className={`flex flex-col gap-[18px] ${className}`}>
      {/* الآيةُ كبيرةً في الوسط: المقروءُ أخضر، والجاريةُ مُبرَزةٌ بالكهرمانيّ، وما بعدها خافت */}
      <p
        className="m-0 max-h-[46vh] overflow-y-auto text-center font-quran text-[#F1F7F4]"
        style={{ fontSize: `${Math.round(30 * fontScale)}px`, lineHeight: 2.25 }}
      >
        {(() => {
          const out: ReactNode[] = [];
          for (let i = from; i < to; i++) {
            const sw = snapshot.words[i];
            const st = sw?.status ?? 'pending';
            const isCur = i === cur && inWord;
            out.push(
              <span
                key={i}
                ref={isCur ? curRef : undefined}
                className={`transition-colors duration-[120ms] ${wordClass(isCur ? 'current' : st)}`}
              >
                {isCur ? <ProgressiveWord word={words[i].word} ratio={letterRatio} dimClass="text-[#062E25]/45" fillClass="text-[#062E25]" markClass="bg-[#062E25]/70" /> : words[i].word}
              </span>,
              ' ',
            );
          }
          return out;
        })()}
      </p>

      <div className="flex flex-wrap justify-center gap-2">
        {ruleChip ? <span className="chip bg-[#3A1D27] text-[#FDA4AF]">{ruleChip}</span> : null}
        <span className="chip bg-[#0B3A2F] text-[#A7C7BC]">
          {snapshot.doneCount} من {n} كلمات
        </span>
        {livePct !== null ? (
          <span className={`chip ${livePct >= 70 ? 'bg-[#0B3A2F] text-[#6EE7B7]' : 'bg-[#3A2E12] text-[#FCD34D]'}`}>في المقدار {livePct}%</span>
        ) : null}
        <button
          type="button"
          onClick={onToggleAlerts}
          aria-pressed={alertOn}
          className={`chip border-0 ${alertOn ? 'bg-[#0B3A2F] text-[#F2C46B]' : 'bg-[#0B3A2F] text-[#8FB3A8]/70'}`}
        >
          {alertOn ? 'التنبيه مفعّل' : 'التنبيه متوقّف'}
        </button>
      </div>

      {/* شريطُ زمن الكلمة الجارية: المنطقةُ الجائزة ثم صوتُك */}
      {inWord && expMs ? (
        <div className="mx-auto w-full max-w-[320px]" aria-label="زمن الكلمة الجارية">
          <div className="relative h-1.5 rounded-full bg-[#0B3A2F]">
            <span
              className="absolute inset-y-0 rounded-full bg-[#34D399]/30"
              style={{ insetInlineStart: `${zoneFrom}%`, width: `${Math.max(1.5, zoneTo - zoneFrom)}%` }}
            />
            <div
              className={`relative h-full rounded-full transition-[width] duration-100 ${over ? 'bg-[#F2C46B]' : 'bg-[#34D399]'}`}
              style={{ width: `${barPct}%` }}
            />
          </div>
          <p className="mt-1.5 text-center text-[12px] text-[#8FB3A8]">
            <span dir="ltr">{fmtSec(snapshot.currentVoicedMs)} / {ranged ? `${fmtSec(minMs)}–${fmtSec(maxMs)}` : fmtSec(expMs)}</span>
            {' · '}
            {over ? 'تجاوزتَ المقدار' : snapshot.currentVoicedMs >= minMs ? 'في المقدار' : 'أتمم المدّ'}
          </p>
        </div>
      ) : null}

      <TextVerdict
        live={textCheck}
        finalText={finalText}
        finalKind={finalKind}
        finalOther={finalOther}
        finished={snapshot.finished}
        frozen={snapshot.frozen}
        refining={refining}
        modelReady={modelReady}
      />

      {endNote ? <p className="m-0 text-center text-[13px] text-[#8FB3A8]">{endNote}</p> : null}

      {alertFresh ? (
        <div
          className={`rounded-2xl px-3.5 py-2.5 ${alertFresh.tone === 'danger' ? 'bg-[#3A1D27] pulse-miss' : 'bg-[#3A2E12] shake-error'}`}
          role="alert"
        >
          <p className={`m-0 text-[14px] font-semibold ${alertFresh.tone === 'danger' ? 'text-[#FDA4AF]' : 'text-[#FCD34D]'}`}>
            {alertFresh.title} — «{alertFresh.word}»
          </p>
          <p className="m-0 mt-1 text-[13px] leading-relaxed text-[#F1F7F4]/80">{alertFresh.action}</p>
        </div>
      ) : null}

      {!snapshot.finished && snapshot.started && snapshot.stalledMs > 2600 && !alertFresh ? (
        <p className="m-0 text-center text-[13px] text-[#8FB3A8]">لم يُسمع صوتك منذ لحظة — تابع التلاوة أو أوقف التسجيل.</p>
      ) : null}
    </div>
  );
}
