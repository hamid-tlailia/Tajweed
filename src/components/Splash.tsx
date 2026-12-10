'use client';

import { useEffect, useState } from 'react';

/**
 * شاشةُ البداية — شعارُ «تحقيق» ريثما تُهيَّأ الواجهة.
 *
 * تظهر مرّةً عند فتح التطبيق وتذوب بعد لحظة، ولا تحجب شيئًا بعدها (تُزال من
 * الشجرة). ولا تُؤخّر العمل: المحتوى يُركَّب تحتها في الوقت نفسه.
 */
export default function Splash() {
  const [on, setOn] = useState(true);
  const [fade, setFade] = useState(false);

  useEffect(() => {
    const a = setTimeout(() => setFade(true), 900);
    const b = setTimeout(() => setOn(false), 1500);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, []);

  if (!on) return null;

  return (
    <div
      aria-hidden
      className={`fixed inset-0 z-[200] flex flex-col items-center justify-center bg-brand-700 transition-opacity duration-500 ${
        fade ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/3 h-72 w-72 -translate-x-1/2 rounded-full bg-brand-500/40 blur-3xl" />
      {/* شعارُ «نور»: مربّعٌ زمرّديٌّ بحوافَّ واسعة، وحرفُ التاء أبيض */}
      <span className="relative flex h-28 w-28 items-center justify-center rounded-[32px] bg-brand-500 shadow-raise ring-1 ring-white/10">
        <span className="font-quran text-[64px] leading-none text-white">ت</span>
        <span aria-hidden className="absolute -end-1 -top-1 h-4 w-4 rounded-full bg-gold-500 ring-4 ring-brand-700" />
      </span>
      <p className="relative mt-6 font-quran text-[38px] leading-none text-sand">تَحَقُّق</p>
      <p className="relative mt-3 text-[13px] font-medium text-sand-dim">تجويدٌ أذكى .. لتلاوةٍ أجمل</p>
    </div>
  );
}
