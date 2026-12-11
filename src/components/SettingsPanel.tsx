'use client';

import { useState } from 'react';
import ModelPanel, { SIZES, TAUS, tauBand, type TauBand } from './ModelPanel';
import { arabicDigits } from '@/lib/corpus';
import type { Tempo } from '@/lib/types';
import { useTahqiq } from '@/store';
import { ScreenHeader, Segmented, Toggle } from './ui';

/**
 * ٠٩ — الإعدادات، كما رُسمت في «نور».
 *
 * كلُّ مفتاحٍ هنا يغيّر سلوكًا حقيقيًّا ويُحفظ على الجهاز: مرتبة القراءة، ودقّة السماع،
 * وصرامة التقييم، وحجم خطّ المصحف، ووضع عدم الاتصال، وحذف البيانات.
 * والمظهرُ واللغة في «المزيد»، وما وراء التصميم من إعدادات السماع مطويٌّ أسفل الشاشة.
 */

const TEMPO_OPTS: { id: Tempo; label: string }[] = [
  { id: 'hadr', label: 'الحَدْر' },
  { id: 'tadwir', label: 'التدوير' },
  { id: 'tartil', label: 'الترتيل' },
];

const STRICT_HINT: Record<TauBand, string> = {
  lenient: 'متساهل: في أوّل التعلّم، يتجاوز عن القصور اليسير.',
  balanced: 'متوازن: يذكّر ولا يُثقل.',
  strict: 'صارم: يطالب بالمقدار التامّ للمدود والغنن.',
};

/** حجمُ خطّ المصحف في شاشة التلاوة = ٣٠ × المعامل */
const BASE_PX = 30;

const STORAGE_KEYS = ['tahqiq-progress-v1', 'tahqiq-sessions-v1', 'tahqiq-settings-v1'];

function Label({ children }: { children: string }) {
  return <span className="mt-1.5 text-[13px] font-bold text-slate-300">{children}</span>;
}

export default function SettingsPanel() {
  const go = useTahqiq((s) => s.setActiveTab);
  const tempo = useTahqiq((s) => s.tempo);
  const setTempo = useTahqiq((s) => s.setTempo);
  const modelSize = useTahqiq((s) => s.modelSize);
  const setModelSize = useTahqiq((s) => s.setModelSize);
  const tau = useTahqiq((s) => s.tau);
  const setTau = useTahqiq((s) => s.setTau);
  const fontScale = useTahqiq((s) => s.quranFontScale);
  const setFontScale = useTahqiq((s) => s.setQuranFontScale);
  const offline = useTahqiq((s) => s.offlineMode);
  const setOffline = useTahqiq((s) => s.setOfflineMode);
  const sessions = useTahqiq((s) => s.sessions);
  const referenceOf = useTahqiq((s) => s.referenceOf);
  const [wipe, setWipe] = useState(false);

  const band = tauBand(tau);
  const px = Math.round(BASE_PX * fontScale);
  const reciterName = referenceOf().reciter.name;

  return (
    <div className="fade-up">
      <ScreenHeader title="الإعدادات" onBack={() => go('more')} />

      <div className="mx-auto flex max-w-[640px] flex-col gap-3">
        {/* القراءة */}
        <Label>القراءة</Label>
        <div className="card flex flex-col gap-3.5 p-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[15px] font-semibold text-slate-100">الرواية</span>
            <span className="text-[14px] text-slate-300">حفص عن عاصم</span>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-[15px] font-semibold text-slate-100">مرتبة القراءة</span>
            <Segmented value={tempo} onChange={setTempo} options={TEMPO_OPTS} />
            <span className="text-[12px] text-slate-500">عددُ الحركات لا يتغيّر، وتتغيّر مدّةُ الحركة بحسب المرتبة.</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[15px] font-semibold text-slate-100">القارئ المرجعي</span>
            <span className="text-[14px] font-semibold text-brand-500">{reciterName}</span>
          </div>
        </div>

        {/* السماع والتحليل */}
        <Label>السماع والتحليل · على جهازك</Label>
        <div className="card flex flex-col gap-3.5 p-4">
          <span className="text-[15px] font-semibold text-slate-100">دقّة السماع</span>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="دقّة السماع">
            {SIZES.map((m) => {
              const on = modelSize === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setModelSize(m.id)}
                  className={`flex flex-col items-start gap-1 rounded-2xl bg-ink-900 p-3 text-start text-slate-100 ${
                    on ? 'border-2 border-brand-500' : 'border border-slate-600'
                  }`}
                >
                  <span className="text-[15px] font-bold">{m.label}</span>
                  <span className="text-[12px] text-slate-500">
                    {m.size} · {m.id === 'tiny' ? 'للتدريب اليومي' : 'يُوصى بها'}
                  </span>
                </button>
              );
            })}
          </div>
          <span className="text-[15px] font-semibold text-slate-100">صرامة التقييم</span>
          <Segmented
            value={band}
            onChange={(id) => setTau(TAUS.find((t) => t.id === id)?.value ?? 0.5)}
            options={TAUS.map((t) => ({ id: t.id, label: t.label }))}
          />
          <span className="text-[12px] text-slate-500">{STRICT_HINT[band]}</span>
        </div>

        {/* العرض */}
        <Label>العرض</Label>
        <div className="card flex flex-col gap-3 p-4">
          <div className="flex justify-between">
            <label htmlFor="quran-size" className="text-[15px] font-semibold text-slate-100">
              حجم خطّ المصحف
            </label>
            <span className="font-en text-[13px] text-slate-500" dir="ltr">
              {px}px
            </span>
          </div>
          <input
            id="quran-size"
            type="range"
            min={24}
            max={48}
            step={1}
            value={px}
            onChange={(e) => setFontScale(Number(e.target.value) / BASE_PX)}
            className="w-full accent-[#0B5D47]"
          />
          <p className="verse-tint m-0 rounded-2xl text-center font-quran text-slate-100" style={{ fontSize: `${px}px`, lineHeight: 2 }}>
            بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ
          </p>
        </div>

        {/* الخصوصية والبيانات */}
        <Label>الخصوصية والبيانات</Label>
        <div className="card px-4 py-1.5">
          <div className="flex min-h-[60px] items-center justify-between gap-3 border-b border-ink-950">
            <span className="flex flex-col">
              <span className="text-[15px] font-semibold text-slate-100">وضع عدم الاتصال</span>
              <span className="text-[12px] text-slate-500">لا يُجلب صوت القارئ، والتحليل يعمل كما هو</span>
            </span>
            <Toggle on={offline} onChange={setOffline} label="وضع عدم الاتصال" />
          </div>
          <div className="flex min-h-[56px] items-center justify-between gap-3">
            <span className="text-[15px] font-semibold text-slate-100">جلساتٌ محفوظة على هذا الجهاز</span>
            <span className="text-[14px] text-slate-300">{arabicDigits(sessions.length)}</span>
          </div>
        </div>

        {wipe ? (
          <div className="danger-btn flex flex-col gap-2.5 rounded-2xl border p-4" role="alertdialog" aria-label="تأكيد حذف البيانات">
            <p className="m-0 text-[13px] leading-relaxed">
              سيُمسح تقدّمُك وجلساتُك وإعداداتُك من هذا الجهاز، ولا يمكن التراجع عنه. أتؤكّد الحذف؟
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  try {
                    STORAGE_KEYS.forEach((k) => localStorage.removeItem(k));
                  } catch {
                    /* التخزين غير متاح: لا شيء يُحذف */
                  }
                  location.reload();
                }}
                className="min-h-[44px] flex-1 rounded-xl bg-[#B42318] px-3 text-[14px] font-semibold text-white"
              >
                نعم، احذف
              </button>
              <button
                type="button"
                onClick={() => setWipe(false)}
                className="min-h-[44px] flex-1 rounded-xl bg-ink-900 px-3 text-[14px] font-semibold text-slate-100"
              >
                تراجع
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setWipe(true)} className="danger-btn min-h-[52px] rounded-2xl border text-[15px] font-semibold">
            احذف كلَّ بياناتي من هذا الجهاز
          </button>
        )}
        <span className="text-center text-[12px] leading-relaxed text-slate-500">يُطلب تأكيدٌ قبل الحذف، ولا يمكن التراجع عنه.</span>

        {/* ما وراء التصميم: إعداداتُ السماع المتقدّمة، مطويّة */}
        <details className="mt-2">
          <summary className="cursor-pointer list-none text-center text-[12px] text-slate-500 underline underline-offset-4 [&::-webkit-details-marker]:hidden">
            إعداداتُ السماع المتقدّمة
          </summary>
          <div className="card mt-3 p-4">
            <ModelPanel />
            <p className="mt-3 text-[11.5px] leading-relaxed text-slate-500">
              للحكم الأدقّ على الحروف: سجّل من مايك الجهاز في موضعٍ هادئ. وسمّاعةُ البلوتوث تقطع ما فوق ٤ ك.هرتز،
              فيُرفع حدُّ الحكم ويُقال لك ذلك في النتيجة.
            </p>
          </div>
        </details>
      </div>
    </div>
  );
}
