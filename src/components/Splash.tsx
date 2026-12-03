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
      className={`fixed inset-0 z-[200] flex flex-col items-center justify-center bg-gradient-to-b from-brand-700 to-brand-600 transition-opacity duration-500 ${
        fade ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <svg viewBox="0 0 48 48" className="h-24 w-24 text-sand" role="img" aria-label="شعار تَحَقُّق">
        <defs>
          <linearGradient id="splash-gld" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="rgb(var(--c-gold-500))" />
            <stop offset="1" stopColor="rgb(var(--c-gold-700))" />
          </linearGradient>
        </defs>
        <rect x="7" y="7" width="34" height="34" rx="8" transform="rotate(45 24 24)" fill="none" stroke="url(#splash-gld)" strokeWidth="2.5" />
        <rect x="11.5" y="11.5" width="25" height="25" rx="6" transform="rotate(45 24 24)" fill="rgb(var(--c-gold-500) / 0.16)" />
        <text x="24" y="31.5" textAnchor="middle" fontSize="18" fill="currentColor" fontFamily="TahqiqQuran, Amiri, serif">
          ت
        </text>
      </svg>
      <p className="mt-4 font-quran text-[34px] leading-none text-sand">تَحَقُّق</p>
      <p className="mt-2 text-[12px] tracking-wide text-sand-dim">تجويدٌ أذكى .. لتلاوةٍ أجمل</p>
      <span aria-hidden className="mt-6 h-px w-28 bg-gradient-to-l from-transparent via-gold-500/70 to-transparent" />
    </div>
  );
}
