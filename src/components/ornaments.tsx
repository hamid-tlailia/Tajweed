'use client';

import type { ReactNode } from 'react';

/**
 * زخارفُ المصحف — مكوّناتٌ هندسيّةٌ بـSVG، لا صورًا ولا رموزًا تعبيريّة.
 *
 * كلُّها مرسومةٌ بإحداثيّاتٍ نسبيّة داخل `viewBox`، فتكبر وتصغر مع الشاشة بلا
 * تشوّه، وتعمل مع كلِّ اسم سورةٍ مهما طال (الاسمُ نصُّ HTML فوق اللوح، لا
 * داخل الـSVG، فيُلفّ ويُقصَّر بحسب العرض).
 *
 * الألوان من رموز الهويّة (الأخضر الداكن والذهبيّ العتيق) عبر `currentColor`
 * ومتغيّرات CSS، فتتبدّل مع الوضع الليلي بلا تعديل.
 */

/** تحويلُ الأرقام إلى الأرقام العربية الهندية كما تُكتب في المصحف */
export function arabicDigits(n: number | string): string {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
}

const GOLD = 'rgb(var(--c-gold-500))';
const GOLD_SOFT = 'rgb(var(--c-gold-500) / 0.45)';
const GOLD_FAINT = 'rgb(var(--c-gold-500) / 0.18)';

/* ------------------------------------------------------------------ */
/* عناصرُ الرسم الأساسية                                               */
/* ------------------------------------------------------------------ */

/** نجمةٌ ثمانيّةٌ (طبقُ النجمة) — وحدةُ الزخرفة الإسلامية الأشهر */
function Star8({ cx, cy, r, stroke = GOLD_SOFT, fill = 'none', width = 1 }: { cx: number; cy: number; r: number; stroke?: string; fill?: string; width?: number }) {
  const pts: string[] = [];
  for (let i = 0; i < 16; i++) {
    const rad = (Math.PI / 8) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.54;
    pts.push(`${(cx + rr * Math.cos(rad)).toFixed(2)},${(cy + rr * Math.sin(rad)).toFixed(2)}`);
  }
  return <polygon points={pts.join(' ')} fill={fill} stroke={stroke} strokeWidth={width} strokeLinejoin="round" />;
}

/** وردةُ العشرة — دائرتان وبتلاتٌ بينهما، تُستعمل علامةً لرقم الآية */
function Rosette({ r, stroke = GOLD }: { r: number; stroke?: string }) {
  const petals: ReactNode[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI / 4) * i;
    const x = r * 0.72 * Math.cos(a);
    const y = r * 0.72 * Math.sin(a);
    petals.push(<circle key={i} cx={x} cy={y} r={r * 0.3} fill="none" stroke={stroke} strokeWidth={0.7} opacity={0.75} />);
  }
  return (
    <>
      {petals}
      <circle cx={0} cy={0} r={r * 0.98} fill="none" stroke={stroke} strokeWidth={1.1} />
      <circle cx={0} cy={0} r={r * 0.78} fill="none" stroke={stroke} strokeWidth={0.6} opacity={0.6} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* ١) لوحُ عنوان السورة                                                */
/* ------------------------------------------------------------------ */

/**
 * `SurahOrnament` — لوحُ عنوان السورة المزخرف على هيئة عنوانات المصاحف:
 * إطارٌ ذهبيٌّ متناظر، وأرضيّةٌ خضراءُ داكنةٌ بنقشٍ نجميٍّ خفيف، وجناحان
 * زخرفيّان عن يمين اللوح وشماله، واسمُ السورة في قلبه داخل عقدٍ مفصَّص.
 *
 * الاسمُ والبيانات نصُّ HTML فوق الـSVG: فأيُّ اسمٍ مهما طال يُعرض كاملًا،
 * ويصغر خطُّه على الشاشات الضيّقة بـ`clamp` بلا قصٍّ ولا تشوّه.
 */
export function SurahOrnament({
  name,
  meta,
  className = '',
}: {
  name: string;
  meta?: string;
  className?: string;
}) {
  return (
    <div className={`relative isolate ${className}`} dir="rtl">
      <svg viewBox="0 0 320 96" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden focusable="false">
        <defs>
          <pattern id="tq-stars" width="26" height="26" patternUnits="userSpaceOnUse">
            <g opacity="0.5">
              <Star8 cx={13} cy={13} r={7.5} stroke={GOLD_FAINT} width={0.6} />
            </g>
          </pattern>
          <linearGradient id="tq-plaque" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgb(var(--c-brand-700))" />
            <stop offset="100%" stopColor="rgb(var(--c-brand-900))" />
          </linearGradient>
        </defs>

        {/* أرضيّةُ اللوح ونقشُها */}
        <rect x="0" y="0" width="320" height="96" rx="14" fill="url(#tq-plaque)" />
        <rect x="0" y="0" width="320" height="96" rx="14" fill="url(#tq-stars)" />

        {/* إطارٌ مزدوجٌ ذهبيّ */}
        <rect x="3" y="3" width="314" height="90" rx="12" fill="none" stroke={GOLD} strokeWidth="1.4" />
        <rect x="8" y="8" width="304" height="80" rx="9" fill="none" stroke={GOLD_SOFT} strokeWidth="0.8" />
      </svg>

      {/* الجناحان: زخرفةٌ متناظرةٌ عن جانبي العنوان */}
      <svg viewBox="0 0 60 96" className="absolute inset-y-0 right-0 h-full w-[58px]" aria-hidden focusable="false">
        <g transform="translate(30,48)">
          <Star8 cx={0} cy={0} r={17} stroke={GOLD} width={1} />
          <Star8 cx={0} cy={0} r={10} stroke={GOLD_SOFT} width={0.7} />
          <circle cx={0} cy={0} r={3.2} fill={GOLD} opacity={0.85} />
        </g>
        <path d="M2 48 h8 M2 34 q6 14 0 28" fill="none" stroke={GOLD_SOFT} strokeWidth="1" />
      </svg>
      <svg viewBox="0 0 60 96" className="absolute inset-y-0 left-0 h-full w-[58px]" aria-hidden focusable="false">
        <g transform="translate(30,48)">
          <Star8 cx={0} cy={0} r={17} stroke={GOLD} width={1} />
          <Star8 cx={0} cy={0} r={10} stroke={GOLD_SOFT} width={0.7} />
          <circle cx={0} cy={0} r={3.2} fill={GOLD} opacity={0.85} />
        </g>
        <path d="M58 48 h-8 M58 34 q-6 14 0 28" fill="none" stroke={GOLD_SOFT} strokeWidth="1" />
      </svg>

      {/* العقدُ المفصَّص واسمُ السورة */}
      <div className="relative z-10 mx-auto flex min-h-[96px] w-full max-w-[200px] flex-col items-center justify-center px-2 py-3 text-center">
        {/* اللوحُ الأوسط: عقدٌ مرتفعُ الكتفين كعنوانات المصاحف */}
        <span
          aria-hidden
          className="absolute inset-x-1 inset-y-2 rounded-b-xl rounded-t-[44px] border border-gold-500/45 bg-brand-900/45"
        />
        <span
          className="relative font-quran leading-tight text-sand drop-shadow-[0_1px_0_rgba(0,0,0,0.35)]"
          style={{ fontSize: 'clamp(15px, 4.6vw, 21px)' }}
        >
          {name}
        </span>
        {meta ? <span className="relative mt-1 text-[10px] leading-none text-gold-500">{meta}</span> : null}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* ٢) إطارُ صفحة المصحف                                                */
/* ------------------------------------------------------------------ */

/**
 * `MushafPageFrame` — إطارُ صفحة المصحف: حاشيتان ذهبيّتان بينهما شريطٌ
 * مُنقَّط، وزخرفةُ أركانٍ في الزوايا الأربع، وأرضيّةٌ عاجيّةٌ عليها نقشٌ
 * نجميٌّ باهت. والمحتوى يُمرَّر `children` فلا يرتبط الإطارُ بما فيه.
 */
export function MushafPageFrame({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`relative overflow-hidden rounded-[26px] bg-ink-900 shadow-panel ${className}`}>
      <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden focusable="false">
        <defs>
          <pattern id="tq-page-stars" width="34" height="34" patternUnits="userSpaceOnUse">
            <Star8 cx={17} cy={17} r={9} stroke="rgb(var(--c-gold-500) / 0.10)" width={0.7} />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#tq-page-stars)" />
      </svg>
      {/* الحاشيتان: حدودٌ بالـCSS فتتبع أيَّ ارتفاعٍ للمحتوى بلا حسابٍ في الـSVG */}
      <span aria-hidden className="pointer-events-none absolute inset-[4px] rounded-[22px] border border-gold-500/90" />
      <span aria-hidden className="pointer-events-none absolute inset-[9px] rounded-[18px] border border-dashed border-gold-500/40" />

      {/* زخرفةُ الأركان الأربعة */}
      {[
        { c: 'right-1.5 top-1.5', t: 'rotate(0)' },
        { c: 'left-1.5 top-1.5', t: 'scale(-1,1)' },
        { c: 'right-1.5 bottom-1.5', t: 'scale(1,-1)' },
        { c: 'left-1.5 bottom-1.5', t: 'scale(-1,-1)' },
      ].map((k) => (
        <svg key={k.c} viewBox="0 0 40 40" className={`pointer-events-none absolute h-9 w-9 ${k.c}`} aria-hidden focusable="false">
          <g transform={`translate(20,20) ${k.t}`}>
            <path d="M-13 13 L-13 -4 Q-13 -13 -4 -13 L13 -13" fill="none" stroke={GOLD} strokeWidth="1.2" />
            <path d="M-8 13 L-8 -2 Q-8 -8 -2 -8 L13 -8" fill="none" stroke={GOLD_SOFT} strokeWidth="0.7" />
            <circle cx={-8} cy={-8} r={2.2} fill={GOLD} opacity={0.8} />
          </g>
        </svg>
      ))}

      <div className="relative z-10 px-3 py-4 sm:px-4">{children}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* ٣) علامةُ رقم الآية                                                 */
/* ------------------------------------------------------------------ */

/**
 * `AyahMarker` — وردةُ رقم الآية كما في المصحف: دائرتان وبتلاتٌ ذهبيّة
 * والرقمُ بالأرقام العربية الهندية في قلبها. حجمُها يتبع `size` فتصلح في
 * متن الصفحة وفي القوائم.
 */
export function AyahMarker({ n, size = 26, tone = 'gold' }: { n: number; size?: number; tone?: 'gold' | 'mint' }) {
  const stroke = tone === 'mint' ? 'rgb(var(--c-mint-500))' : GOLD;
  const digits = arabicDigits(n);
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center align-middle"
      style={{ width: size, height: size }}
      aria-label={`الآية ${n}`}
    >
      <svg viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`} className="absolute inset-0 h-full w-full" aria-hidden focusable="false">
        <Rosette r={size / 2 - 1} stroke={stroke} />
      </svg>
      <span
        className="relative font-brand font-semibold leading-none"
        style={{ fontSize: Math.max(8, size * 0.36), color: stroke }}
      >
        {digits}
      </span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* ٤) ترويسةُ صفحة المصحف                                              */
/* ------------------------------------------------------------------ */

/**
 * `QuranHeader` — ترويسةُ الصفحة: لوحُ عنوان السورة، ثمّ البسملةُ حيث
 * تُكتب في المصحف (في كلّ سورةٍ إلا براءة، ولا تُفرد في الفاتحة لأنها آيةٌ
 * منها). ونصُّ البسملة ثابتٌ بالرسم العثماني، ولا يُولَّد من عندنا.
 */
export const BASMALA = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';

export function QuranHeader({
  name,
  meta,
  showBasmala,
  fontPx = 20,
}: {
  name: string;
  meta?: string;
  showBasmala: boolean;
  fontPx?: number;
}) {
  return (
    <header className="mb-3">
      <SurahOrnament name={name} meta={meta} className="h-[96px] w-full" />
      {showBasmala ? (
        <p className="mt-3 text-center font-quran leading-[2] text-brand-600" style={{ fontSize: `${fontPx}px` }}>
          {BASMALA}
        </p>
      ) : null}
    </header>
  );
}

/**
 * `OrnateNumber` — رقمٌ في طبقٍ مثمَّنٍ بحاشيةٍ ذهبية، كأرقام السور في فهارس
 * المصاحف. يُستعمل في قائمة السور وفي رؤوس الدروس.
 */
export function OrnateNumber({ n, size = 40, selected = false }: { n: number; size?: number; selected?: boolean }) {
  const r = size / 2;
  const pts: string[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI / 4) * i + Math.PI / 8;
    pts.push(`${(r + (r - 1) * Math.cos(a)).toFixed(2)},${(r + (r - 1) * Math.sin(a)).toFixed(2)}`);
  }
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 h-full w-full" aria-hidden focusable="false">
        <polygon
          points={pts.join(' ')}
          fill={selected ? 'rgb(var(--c-brand-500))' : 'rgb(var(--c-gold-500) / 0.10)'}
          stroke={selected ? 'rgb(var(--c-gold-500))' : 'rgb(var(--c-gold-500) / 0.55)'}
          strokeWidth="1.1"
        />
      </svg>
      <span
        className={`relative font-brand font-bold leading-none ${selected ? 'text-sand' : 'text-brand-500'}`}
        style={{ fontSize: Math.max(10, size * 0.33) }}
        dir="ltr"
      >
        {n}
      </span>
    </span>
  );
}
