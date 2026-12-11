'use client';

import { useState } from 'react';
import { TAJWEED_SOURCES } from '@/lib/tajweed';
import { arabicDigits } from '@/lib/corpus';
import { useTahqiq } from '@/store';
import { ScreenHeader } from './ui';

/** المساعدة والتعريف، كما رُسمت في «نور»: الخطوات، وما يفعله وما لا يفعله، والأسئلة. */

const STEPS: [string, string][] = [
  ['اختر السورة والآية', 'التمرين آيةً آيةً أدقّ من السورة كاملة.'],
  ['اسمعها من قارئٍ متقن', 'فترى أين يمدّ وأين يصل قبل أن تقرأ.'],
  ['اضغط الميكروفون واقرأ', 'تُضاء كلماتك مع قراءتك، ثم أوقف التسجيل.'],
  ['اقرأ النتيجة كلمةً كلمة', 'زمن كلّ كلمة وأحكامها، وما ينبغي إصلاحه.'],
];

const FAQ: [string, string][] = [
  ['كلُّ كلماتي «أقصر من المطلوب»', 'سرعتُك لا توافق المرتبة المختارة. تعرض عليك النتيجةُ المرتبةَ الموافقة بزرٍّ يعيد التقييم على التسجيل نفسه.'],
  ['قيل «لم يُسمع كلام» وقد قرأت', 'سجّل في موضعٍ هادئ وقرّب الهاتف. سمّاعة البلوتوث نطاقُها ضيّق، ويُقال لك ذلك في النتيجة.'],
  ['لم يُحكم على حروفي', 'السورة كاملةً لا تُفحص حروفها، وثمانيُ آياتٍ لم يُبنَ لها مرجعٌ صوتيٌّ بعد. سمِّع آيةً آيةً.'],
];

export default function HelpPanel() {
  const go = useTahqiq((s) => s.setActiveTab);
  const [open, setOpen] = useState(0);

  return (
    <div className="fade-up">
      <ScreenHeader title="كيف تسمّع" onBack={() => go('more')} />

      <div className="mx-auto flex max-w-[640px] flex-col gap-3">
        <ol className="card m-0 flex list-none flex-col gap-3 p-4">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="flex items-start gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-500 text-[13px] font-bold text-white">
                {arabicDigits(i + 1)}
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="text-[14px] font-bold text-slate-100">{t}</span>
                <span className="text-[12px] leading-relaxed text-slate-300">{d}</span>
              </span>
            </li>
          ))}
        </ol>

        <div className="grid grid-cols-2 gap-2">
          <div className="note-do flex flex-col gap-1.5 rounded-[20px] p-3.5 text-[12px] leading-relaxed">
            <b className="text-[14px]">يفعل</b>
            <span>يعرف أقرأتَ الآية أم غيرها</span>
            <span>يُعلِّم إبدال الحرف وترك الشدّة</span>
            <span>يقيس المدّ والغنّة بمرتبتك</span>
          </div>
          <div className="note-dont flex flex-col gap-1.5 rounded-[20px] p-3.5 text-[12px] leading-relaxed">
            <b className="text-[14px]">لا يفعل</b>
            <span>لا يُغني عن المُقرئ</span>
            <span>يحكم على المقدار لا على الكيفيّة</span>
            <span>رواية حفص وحدها الآن</span>
          </div>
        </div>

        <span className="text-[15px] font-bold text-slate-100">إذا أشكل عليك شيء</span>
        <div className="card overflow-hidden">
          {FAQ.map(([q, a], i) => {
            const isOpen = open === i;
            return (
              <div key={q} className="border-b border-ink-950 last:border-b-0">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? -1 : i)}
                  className="flex min-h-[48px] w-full items-center justify-between gap-2.5 px-4 py-3.5 text-start text-[14px] font-semibold text-slate-100"
                >
                  {q}
                  <span className="text-slate-500" aria-hidden="true">
                    {isOpen ? '−' : '+'}
                  </span>
                </button>
                {isOpen ? <p className="m-0 px-4 pb-3.5 text-[13px] leading-[1.7] text-slate-300">{a}</p> : null}
              </div>
            );
          })}
        </div>

        {/* ما وراء التصميم: مصادرُ الأحكام والخصوصية، مطويّة */}
        <details className="mt-1 pb-4">
          <summary className="cursor-pointer list-none text-center text-[12px] text-slate-500 underline underline-offset-4 [&::-webkit-details-marker]:hidden">
            مصادر الأحكام ({arabicDigits(TAJWEED_SOURCES.length)}) والخصوصية
          </summary>
          <div className="mt-3 flex flex-col gap-2">
            {TAJWEED_SOURCES.map((s) => (
              <div key={s.title} className="card p-3.5">
                <p className="m-0 text-[13px] font-semibold text-slate-100">{s.title}</p>
                <p className="m-0 mt-0.5 text-[11.5px] text-slate-500">{s.author}</p>
                <p className="m-0 mt-1 text-[12px] leading-relaxed text-slate-300">{s.used}</p>
              </div>
            ))}
            <p className="m-0 rounded-2xl bg-brand-50 p-3.5 text-[12px] leading-relaxed text-slate-300">
              يعمل التحليلُ كلُّه على جهازك، ولا يُرفع صوتُك إلى الإنترنت. ونصُّ المصحف بالرسم العثماني من AlQuran Cloud،
              ونسخةٌ منه محفوظةٌ في التطبيق ليعمل دون إنترنت.
            </p>
          </div>
        </details>
      </div>
    </div>
  );
}
