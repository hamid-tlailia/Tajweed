'use client';

// TAHQĪQ — the original recording on the recitation screen: a quiet live meter while recording,
// and after it the safety report with «احفظ التسجيل». Nothing here touches the audio.

import { useState } from 'react';
import { arabicDigits } from '@/lib/corpus';
import { fmtTime } from '@/lib/util';
import { lastTakeFile, type TakeReport, type TakeStats } from '@/lib/master-recorder';

const MARK_LABEL: Record<string, string> = {
  'speech-start': 'بدأ التعرّف في المتصفّح',
  'speech-audiostart': 'بدأ التعرّف في المتصفّح يسمع الصوت',
  'speech-end': 'انتهت جلسة التعرّف في المتصفّح',
  'speech-restart': 'أُعيد تشغيل التعرّف في المتصفّح',
  'speech-error': 'خطأ في التعرّف في المتصفّح',
  hidden: 'قُفلت الشاشة أو انتقل التطبيق إلى الخلفية',
  visible: 'عاد التطبيق إلى الشاشة',
  'track-mute': 'كتم النظام المايك',
  'track-unmute': 'عاد المايك',
  'track-ended': 'انقطع المايك',
  context: 'تغيّرت حالة الصوت',
  'wake-lock': 'إبقاء الشاشة مضاءة',
  'rate-mismatch': 'معدّل السياق يختلف عن معدّل المايك',
  'writer-error': 'خطأ في الكتابة',
  'silence-countdown': 'بدأ العدّ التنازلي للصمت',
  seal: 'خُتم التسجيل',
  'end-reason': 'سبب الختم',
};

const END_LABEL: Record<string, string> = {
  stop: 'ضغطتَ «إيقاف»',
  silence: 'صمتٌ طويل والشاشة مفتوحة',
  'silence-locked': 'صمتٌ دقيقة والشاشة مقفلة',
  'locked-max': 'عشر دقائق والشاشة مقفلة',
  'max-length': 'بلغ التسجيل أطول مدة',
  'app-closed': 'أُغلق التطبيق أثناء التسجيل',
};

function endLabel(r: string | undefined): string {
  if (!r) return '—';
  const base = r.replace(/-fallback$/, '');
  return END_LABEL[base] ?? base;
}

function mmss(sec: number): string {
  return arabicDigits(fmtTime(Math.max(0, sec) * 1000));
}

function db(x: number): string {
  return x <= -170 ? '—' : `${arabicDigits(x.toFixed(1))} dBFS`;
}

/** شريط المستوى وسطر الحالة أثناء التسجيل */
export function MasterMeter({ stats, unavailable, countdown }: { stats: TakeStats | null; unavailable: string | null; countdown: number | null }) {
  if (unavailable) {
    return <p className="m-0 text-center text-[11px] text-[#8FB3A8]">التسجيل الأصلي غير متاح هنا، والتلاوة والتحليل يعملان كالمعتاد.</p>;
  }
  if (!stats) return null;
  const pct = Math.max(0, Math.min(100, ((stats.peakDb + 60) / 60) * 100));
  const warn = stats.clips > 0 ? `قصٌّ في الصوت (${arabicDigits(stats.clips)})` : stats.lowLevel ? 'صوتك منخفض، اقترب من الهاتف' : stats.gapCount ? `انقطاع في الصوت (${arabicDigits(stats.gapCount)})` : null;
  return (
    <div className="mx-auto flex w-full max-w-[420px] flex-col gap-1" role="status" aria-live="polite">
      <div className="relative h-[4px] w-full overflow-hidden rounded-full bg-[#0B3A2F]" aria-hidden="true">
        <div className={`h-full ${stats.clips ? 'bg-[#F87171]' : 'bg-[#34D399]'}`} style={{ width: `${pct}%` }} />
      </div>
      <p className={`m-0 text-center text-[11px] ${warn || countdown != null ? 'text-[#F2C46B]' : 'text-[#8FB3A8]'}`}>
        {countdown != null
          ? `لا أسمع صوتًا · يُختم التسجيل بعد ${arabicDigits(Math.ceil(countdown))} ث`
          : warn
            ? warn
            : `التسجيل الأصلي · ${arabicDigits(Math.round(stats.sampleRate / 1000))} ك.هرتز · ${mmss(stats.samples / stats.sampleRate)}`}
      </p>
    </div>
  );
}

/** بطاقة آخر تسجيل أصلي: حالته، وحفظه، وتقرير السلامة */
export function MasterTakeCard({ take, onRemove }: { take: TakeReport; onRemove: () => void }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const sec = take.samples / Math.max(1, take.sampleRate);
  const ok = take.state === 'sealed';
  const recovered = take.state === 'recovered';

  async function save() {
    setMsg(null);
    const stamp = new Date(take.startedAt).toISOString().slice(0, 19).replace(/[:T]/g, '-');
    const file = await lastTakeFile(`tahqiq-${stamp}.wav`);
    if (!file) {
      setMsg('تعذّرت قراءة الملف من تخزين الهاتف.');
      return;
    }
    try {
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], title: 'تلاوتي' });
        return;
      }
    } catch (e: any) {
      if (e?.name === 'AbortError') return;
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  const title = ok
    ? 'التسجيل الأصلي محفوظ على هاتفك'
    : recovered
      ? 'تسجيلٌ غير مكتمل من جلسةٍ سابقة'
      : 'لم يُختم التسجيل الأصلي';
  const wall = take.sealedAt ? (take.sealedAt - take.startedAt) / 1000 : null;

  return (
    <div className="mx-auto flex w-full max-w-[420px] flex-col gap-1.5 rounded-[14px] bg-[#0B3A2F] px-3 py-2 text-[12px]">
      <div className="flex items-center gap-2">
        <span className={ok ? 'text-[#6EE7B7]' : 'text-[#F2C46B]'} aria-hidden="true">
          {ok ? '✓' : '!'}
        </span>
        <span className="min-w-0 flex-1 truncate">
          {title} · {mmss(sec)} · {arabicDigits(Math.round(take.sampleRate / 1000))} ك.هرتز
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {take.samples > 0 && take.state !== 'failed' ? (
          <button type="button" onClick={() => void save()} className="chip bg-[#F2C46B] text-[#062E25]">
            احفظ التسجيل
          </button>
        ) : null}
        <button type="button" onClick={() => setOpen(!open)} className="chip bg-[#062E25] text-[#F1F7F4]" aria-expanded={open}>
          تقرير السلامة
        </button>
        {recovered || take.state === 'failed' ? (
          <button type="button" onClick={onRemove} className="chip bg-[#062E25] text-[#FCA5A5]">
            احذفه
          </button>
        ) : null}
      </div>
      {msg ? <p className="m-0 text-[#FCA5A5]">{msg}</p> : null}
      {open ? (
        <div className="max-h-[34vh] overflow-y-auto text-[11px] leading-relaxed text-[#A7C7BC]">
          <p className="m-0">
            الختم:{' '}
            {take.seal
              ? take.seal.headerOk && take.seal.lengthOk && take.seal.tailOk
                ? 'الترويسة قُرئت، والطول يطابق عدد العيّنات، وآخر الصوت يطابق ما كُتب.'
                : `لم يكتمل (${take.seal.reason ?? 'سبب غير معروف'}).`
              : recovered
                ? 'رُمّمت الترويسة من حجم الملف بعد إغلاق التطبيق، فهو غير مختوم.'
                : '—'}
          </p>
          <p className="m-0">
            الصيغة: WAV · {arabicDigits(take.sampleRate)} هرتز · 24-bit · أحادي · {arabicDigits((take.bytes / 1048576).toFixed(1))} م.ب
          </p>
          <p className="m-0">
            المدة من العيّنات: {mmss(sec)}
            {wall != null ? ` · بالساعة: ${mmss(wall)}` : ''}
          </p>
          <p className="m-0">
            الانقطاعات: {arabicDigits(take.gapCount)}
            {take.gapCount ? ` (مجموعها ${arabicDigits(Math.round((take.gapSamples / take.sampleRate) * 1000))} م.ث، ولم تُملأ بصمتٍ مصنوع)` : ''}
          </p>
          <p className="m-0">
            القصّ: {arabicDigits(take.clips)} عيّنة · أعلى قمّة: {db(take.maxPeakDb)}
          </p>
          <p className="m-0">
            التخزين الدائم: {take.persisted === true ? 'ممنوح' : take.persisted === false ? 'لم يمنحه المتصفّح، فقد يحذف الملف عند امتلاء الهاتف' : 'غير معروف'}
          </p>
          <p className="m-0">سبب الختم: {endLabel(take.endReason)}</p>
          {take.writeError ? <p className="m-0 text-[#FCA5A5]">خطأ في الكتابة: {take.writeError}</p> : null}
          {take.marks.length ? (
            <ul className="m-0 mt-1 list-none p-0">
              {take.marks
                .filter((m) => m.kind !== 'end-reason')
                .map((m, i) => (
                  <li key={i}>
                    {mmss(Math.max(0, m.at - take.startedAt) / 1000)} · {MARK_LABEL[m.kind] ?? m.kind}
                    {m.detail ? ` (${m.kind === 'seal' ? endLabel(m.detail) : m.detail})` : ''}
                  </li>
                ))}
            </ul>
          ) : null}
          <p className="m-0 mt-1">التعرّف في المتصفّح يفتح مايكًا مستقلًّا لا يمرّ بهذا التسجيل.</p>
        </div>
      ) : null}
    </div>
  );
}
