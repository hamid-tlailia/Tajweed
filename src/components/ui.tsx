'use client';

import { useTahqiq } from '@/store';

import { useEffect, useRef, useState } from 'react';
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import type { WordStatus } from '@/lib/types';

/* ---------------- Panel ---------------- */

export function Panel({
  title,
  subtitle,
  children,
  className = '',
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`min-w-0 overflow-hidden rounded-[24px] bg-ink-900 ${className}`}>
      <header className="px-5 pb-1 pt-5">
        <h2 className="text-[17px] font-bold leading-snug text-slate-100">{title}</h2>
        {subtitle ? <p className="mt-1 text-[12px] leading-relaxed text-slate-500">{subtitle}</p> : null}
      </header>
      <div className="p-5 pt-4">{children}</div>
    </section>
  );
}

/* ---------------- Badge ---------------- */

const badgeTones: Record<string, string> = {
  brand: 'border-transparent bg-brand-50 text-brand-500',
  gold: 'border-transparent bg-gold-500/15 text-gold-200',
  mint: 'border-transparent bg-mint-100 text-mint-300',
  warn: 'border-transparent bg-warn-500/12 text-warn-300',
  danger: 'border-transparent bg-danger-500/12 text-danger-300',
  slate: 'border-transparent bg-ink-800 text-slate-300',
  // ألوانُ الأحكام في «نور» — أزواجُ خلفيّةٍ ونصّ (globals.css)
  madd: 'border-transparent rule-madd',
  ghunna: 'border-transparent rule-ghunna',
  qalqala: 'border-transparent rule-qalqala',
  ikhfa: 'border-transparent rule-ikhfa',
  idgham: 'border-transparent rule-idgham',
  tafkhim: 'border-transparent rule-tafkhim',
};

export function Badge({ tone = 'slate', children, className = '' }: { tone?: string; children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold ${badgeTones[tone] ?? badgeTones.slate} ${className}`}>
      {children}
    </span>
  );
}

/* ---------------- Stat ---------------- */

export function Stat({
  label,
  value,
  sub,
  tone = 'slate',
}: {
  label: string;
  value: ReactNode;
  sub?: string;
  tone?: 'brand' | 'gold' | 'mint' | 'warn' | 'danger' | 'slate';
}) {
  const tones: Record<string, string> = {
    brand: 'text-brand-500',
    gold: 'text-gold-200',
    mint: 'text-mint-300',
    warn: 'text-warn-300',
    danger: 'text-danger-300',
    slate: 'text-slate-100',
  };
  return (
    <div className="rounded-2xl bg-ink-850 p-3.5 ring-1 ring-line">
      <div className="text-[11px] font-medium text-slate-400">{label}</div>
      <div className={`mt-1.5 font-brand text-xl font-bold leading-none ${tones[tone]}`}>{value}</div>
      {sub ? <div className="mt-1.5 text-[10px] leading-snug text-slate-500">{sub}</div> : null}
    </div>
  );
}



/* ================================================================
   نظام التصميم المشترك — أزرارٌ وبطاقاتٌ وحلقةُ إتقانٍ وصفوف.
   تُستعمل في كل الصفحات فلا يتكرّر تعريفُ شكلٍ في مكانين.
   ================================================================ */

type BtnVariant = 'primary' | 'ghost' | 'quiet' | 'danger';
const btnBase =
  'inline-flex items-center justify-center gap-2 rounded-2xl font-semibold transition active:scale-[0.985] disabled:opacity-45 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/60 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-950';
const btnVariants: Record<BtnVariant, string> = {
  primary: 'btn-primary bg-brand-500 text-white hover:bg-brand-600',
  ghost: 'btn-ghost border border-transparent bg-brand-50 text-brand-500 hover:bg-brand-500/[0.14]',
  quiet: 'btn-quiet border border-ink-600 bg-ink-900 text-slate-100 hover:bg-ink-850',
  danger: 'border border-transparent bg-danger-500/10 text-danger-400 hover:bg-danger-500/[0.18]',
};
// الحجمُ المتوسّطُ ٤٨px فما فوق: هدفُ لمسٍ مريح
const btnSizes = { sm: 'min-h-[40px] px-4 text-[13px]', md: 'min-h-[48px] px-5 text-[15px]', lg: 'min-h-[52px] px-6 text-[16px]' };

/** زرُّ التطبيق الموحَّد — زمرّديٌّ مصمَتٌ في الأساسيّ */
export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...rest
}: {
  variant?: BtnVariant;
  size?: keyof typeof btnSizes;
  className?: string;
  children: ReactNode;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...rest} className={`${btnBase} ${btnVariants[variant]} ${btnSizes[size]} ${className}`}>
      {children}
    </button>
  );
}

/** بطاقةٌ بحوافَّ ناعمةٍ وظلٍّ خفيف — وحدةُ البناء في كل الصفحات */
export function Card({
  children,
  className = '',
  tone = 'plain',
  as: As = 'div',
  ...rest
}: {
  children: ReactNode;
  className?: string;
  /** plain عاجيّة · brand خضراء خفيفة · gold ذهبيّة · حالات الحكم */
  tone?: 'plain' | 'brand' | 'gold' | 'mint' | 'warn' | 'danger';
  as?: 'div' | 'li' | 'section' | 'article';
} & HTMLAttributes<HTMLElement>) {
  const tones: Record<string, string> = {
    plain: 'border-transparent bg-ink-900',
    brand: 'border-transparent bg-brand-50',
    gold: 'border-gold-500/30 bg-gold-500/[0.08]',
    mint: 'border-transparent bg-mint-100',
    warn: 'border-warn-500/25 bg-warn-500/[0.07]',
    danger: 'border-danger-500/25 bg-danger-500/[0.07]',
  };
  return (
    <As {...(rest as any)} className={`rounded-[24px] border p-4 ${tones[tone]} ${className}`}>
      {children}
    </As>
  );
}

/** عنوانُ قسمٍ داخل صفحة، بزخرفةٍ ذهبيّة خفيفة */
export function SectionTitle({ children, hint, action }: { children: ReactNode; hint?: string; action?: ReactNode }) {
  return (
    <div className="mb-2 flex items-end justify-between gap-3">
      <div className="min-w-0">
        <h3 className="text-[15px] font-bold leading-snug text-slate-100">{children}</h3>
        {hint ? <p className="mt-1 text-[12px] leading-relaxed text-slate-500">{hint}</p> : null}
      </div>
      {action}
    </div>
  );
}

/**
 * حلقةُ النسبة — كحلقة «٩٨٪» في التصميم المعتمد.
 * تُرسم بـSVG فتبقى حادّةً على كل كثافةِ شاشة، وتُقرأ بنصِّها لا بلونها وحده.
 */
export function Ring({
  value,
  size = 128,
  label,
  tone = 'brand',
  onDark = false,
}: {
  /** ٠–١٠٠ */
  value: number;
  size?: number;
  label?: ReactNode;
  tone?: 'brand' | 'mint' | 'warn' | 'danger';
  /** على سطحٍ أخضرَ داكن: يُقلب لونُ النصّ والمسار ليبقى مقروءًا */
  onDark?: boolean;
}) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const shown = useCountUp(v);
  const stroke = Math.max(7, Math.round(size * 0.075));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const colors: Record<string, string> = {
    brand: 'rgb(var(--c-brand-500))',
    mint: onDark ? 'rgb(var(--c-mint-400))' : 'rgb(var(--c-mint-500))',
    warn: onDark ? 'rgb(var(--c-gold-500))' : 'rgb(var(--c-warn-500))',
    danger: 'rgb(var(--c-danger-500))',
  };
  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={onDark ? 'rgb(var(--c-sand) / 0.18)' : 'rgb(var(--c-ink-700))'} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={colors[tone]}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${(c * v) / 100} ${c}`}
          style={{ transition: 'stroke-dasharray 700ms cubic-bezier(0.22,1,0.36,1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`font-brand text-[clamp(18px,7vw,28px)] font-bold leading-none ${onDark ? 'text-sand' : 'text-slate-100'}`} dir="ltr">
          {shown}%
        </span>
        {label ? <span className={`mt-1.5 text-[10px] leading-none ${onDark ? 'text-sand/70' : 'text-slate-400'}`}>{label}</span> : null}
      </div>
    </div>
  );
}

/**
 * عدٌّ تصاعديٌّ للنسبة في ٦٠٠ms (حركةُ «نور»)، ويبقى الرقمُ النهائيُّ فورًا لمن
 * طلب حركةً أقلّ في نظامه.
 */
function useCountUp(target: number, ms = 600): number {
  const [n, setN] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setN(target);
      from.current = target;
      return;
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / ms);
      const eased = 1 - Math.pow(1 - k, 3);
      setN(Math.round(a + (target - a) * eased));
      if (k < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return n;
}

/** صفٌّ في قائمة (درسٌ، سورة…): أيقونةٌ ونصٌّ وسهم */
export function ListRow({
  icon,
  title,
  sub,
  left,
  onClick,
  className = '',
}: {
  icon?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  left?: ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  const inner = (
    <>
      {icon ? (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 font-quran text-[20px] leading-none text-brand-500">
          {icon}
        </span>
      ) : null}
      <span className="min-w-0 flex-1 text-start">
        <span className="block truncate text-[15px] font-semibold text-slate-100">{title}</span>
        {sub ? <span className="mt-0.5 block truncate text-[12px] leading-snug text-slate-500">{sub}</span> : null}
      </span>
      {left ?? <IconChevron className="h-[18px] w-[18px] shrink-0 text-slate-600" />}
    </>
  );
  const cls = `flex min-h-[48px] w-full items-center gap-3 rounded-[24px] bg-ink-900 px-3.5 py-3 text-start transition duration-200 ${
    onClick ? 'hover:bg-ink-850 active:scale-[0.99]' : ''
  } ${className}`;
  return onClick ? (
    <button type="button" onClick={onClick} className={cls}>
      {inner}
    </button>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

/** شريطُ تقدّمٍ أفقيّ بنصٍّ مقروء */
export function Bar({ value, tone = 'brand', className = '' }: { value: number; tone?: 'brand' | 'mint' | 'warn' | 'danger'; className?: string }) {
  const v = Math.max(0, Math.min(100, value));
  const tones: Record<string, string> = { brand: 'bg-brand-500', mint: 'bg-mint-500', warn: 'bg-warn-500', danger: 'bg-danger-500' };
  return (
    <div className={`h-2 overflow-hidden rounded-full bg-ink-700 ${className}`} role="presentation">
      <div className={`h-full rounded-full ${tones[tone]} transition-[width] duration-700`} style={{ width: `${v}%` }} />
    </div>
  );
}

/* ---------------- Status badge (word verdict) ---------------- */

const statusMap: Record<WordStatus, { t: string; c: string }> = {
  excellent: { t: 'مُتقَن ✓', c: 'border-mint-500/50 bg-mint-500/15 text-mint-300' },
  ok: { t: 'جيد', c: 'border-mint-500/30 bg-mint-500/10 text-mint-300/90' },
  short: { t: 'أقصر من المطلوب ↓', c: 'border-warn-500/50 bg-warn-500/15 text-warn-300' },
  long: { t: 'أطول من المطلوب ↑', c: 'border-warn-500/50 bg-warn-500/15 text-warn-300' },
  silent: { t: 'لم يُسمع', c: 'border-danger-500/50 bg-danger-500/15 text-danger-300' },
};

export function StatusBadge({
  status,
  unheard = false,
  unverified = false,
}: {
  status: WordStatus;
  unheard?: boolean;
  /** قِيس الزمن ولم يتبيّن اللفظ: يُعرض الحكم مكتومًا بعلامة استفهام */
  unverified?: boolean;
}) {
  if (unverified && !unheard) {
    const s = statusMap[status];
    return (
      <span
        title="قِيس زمنها، ولم يتبيّن لفظُها في السماع الذكي"
        className="inline-flex rounded-md border border-line bg-ink-800/60 px-2 py-0.5 text-[10px] font-medium text-slate-400"
      >
        {s.t} · بلا تحقُّقٍ من اللفظ
      </span>
    );
  }
  if (unheard) {
    return (
      <span className="inline-flex rounded-md border border-line bg-ink-800/60 px-2 py-0.5 text-[10px] font-medium text-slate-400">
        لم يُسمع لفظُها
      </span>
    );
  }
  const s = statusMap[status];
  return <span className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-medium ${s.c}`}>{s.t}</span>;
}

export function statusCardClass(status: WordStatus | null): string {
  if (!status) return 'border-line bg-ink-850/70';
  if (status === 'excellent' || status === 'ok') return 'border-mint-500/40 bg-mint-500/10';
  if (status === 'short' || status === 'long') return 'border-warn-500/40 bg-warn-500/10';
  return 'border-danger-500/40 bg-danger-500/10';
}

/* ---------------- Surah medallion (octagon) ---------------- */

export function Medallion({ n, size = 'sm', active = false }: { n: number; size?: 'sm' | 'md'; active?: boolean }) {
  const clip = 'polygon(29.3% 0%, 70.7% 0%, 100% 29.3%, 100% 70.7%, 70.7% 100%, 29.3% 100%, 0% 70.7%, 0% 29.3%)';
  const box = size === 'sm' ? 'h-8 w-8' : 'h-11 w-11';
  const txt = size === 'sm' ? 'text-[10px]' : 'text-sm';
  return (
    <span className={`relative inline-flex shrink-0 items-center justify-center ${box}`}>
      <span
        className={`absolute inset-0 ${active ? 'bg-brand-500' : 'bg-gradient-to-b from-brand-500/30 to-brand-500/10'}`}
        style={{ clipPath: clip }}
      />
      <span className={`absolute inset-[3px] ${active ? 'bg-brand-500' : 'bg-ink-900'}`} style={{ clipPath: clip }} />
      <span className={`relative font-brand font-semibold ${txt} ${active ? 'text-white' : 'text-brand-500'}`}>{n}</span>
    </span>
  );
}

/* ---------------- Icons ---------------- */

type IconProps = { className?: string };

export const IconMic = ({ className = 'h-5 w-5' }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
    <line x1="12" y1="19" x2="12" y2="22" />
  </svg>
);

export const IconStop = ({ className = 'h-5 w-5' }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <rect x="6" y="6" width="12" height="12" rx="2.5" />
  </svg>
);

export const IconPlay = ({ className = 'h-5 w-5' }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M8 5.5v13l11-6.5z" />
  </svg>
);

export const IconPause = ({ className = 'h-5 w-5' }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <rect x="6.5" y="5" width="3.6" height="14" rx="1.2" />
    <rect x="13.9" y="5" width="3.6" height="14" rx="1.2" />
  </svg>
);

export const IconUpload = ({ className = 'h-5 w-5' }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M21 15v3a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-3" />
    <path d="m7 8 5-5 5 5" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </svg>
);

export const IconWand = ({ className = 'h-5 w-5' }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
    <circle cx="12" cy="12" r="3.2" />
  </svg>
);

export const IconRefresh = ({ className = 'h-5 w-5' }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M21 12a9 9 0 1 1-2.64-6.36" />
    <path d="M21 3v6h-6" />
  </svg>
);

export const IconWaveEmpty = ({ className = 'h-10 w-28' }: IconProps) => (
  <svg viewBox="0 0 120 40" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className={className}>
    <path d="M4 20h6M16 13v14M26 8v24M36 15v10M46 6v28M56 14v12M66 9v22M76 16v8M86 5v30M96 14v12M106 10v20M116 18v4" />
  </svg>
);

/* ---------------- أيقونات شريط التبويب السفلي والثيم ---------------- */

export const IconBookOpen = ({ className = 'h-5 w-5' }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M12 6.5C10.4 5 8.3 4.4 5.5 4.4c-.8 0-1.5.6-1.5 1.4v10.7c0 .8.7 1.4 1.5 1.4 2.8 0 4.9.6 6.5 2.1 1.6-1.5 3.7-2.1 6.5-2.1.8 0 1.5-.6 1.5-1.4V5.8c0-.8-.7-1.4-1.5-1.4-2.8 0-4.9.6-6.5 2.1Z" />
    <path d="M12 6.5v13.5" />
  </svg>
);

export const IconSliders = ({ className = 'h-5 w-5' }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className={className}>
    <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
    <circle cx="15" cy="7" r="2.2" />
    <circle cx="9" cy="17" r="2.2" />
  </svg>
);

export const IconPulse = ({ className = 'h-5 w-5' }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M2.5 12h4l2.5-6.5 4 13 2.5-6.5h6" />
  </svg>
);

export const IconMedal = ({ className = 'h-5 w-5' }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <circle cx="12" cy="14.5" r="5" />
    <path d="m9.5 10-3-6.5h11L14.5 10M12 12.3l.9 1.8 2 .3-1.4 1.4.3 2-1.8-1-1.8 1 .3-2-1.4-1.4 2-.3Z" />
  </svg>
);

export const IconSun = ({ className = 'h-5 w-5' }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className={className}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5 5l1.4 1.4M17.6 17.6 19 19M19 5l-1.4 1.4M6.4 17.6 5 19" />
  </svg>
);

export const IconMoon = ({ className = 'h-5 w-5' }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M20 13.5A8 8 0 0 1 10.5 4 8 8 0 1 0 20 13.5Z" />
  </svg>
);

export const IconShieldCheck = ({ className = 'h-5 w-5' }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M12 3 5 5.8v5.4c0 4.4 2.9 7.6 7 9.8 4.1-2.2 7-5.4 7-9.8V5.8L12 3Z" />
    <path d="m9 11.6 2.2 2.2 4-4.2" />
  </svg>
);

export const IconBolt = ({ className = 'h-5 w-5' }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M13 2 4.5 13.5H10L9 22l8.5-11.5H12L13 2Z" />
  </svg>
);

/** يشير إلى «الأمام» في اتّجاه القراءة: يسارًا في العربية، ويمينًا في الإنجليزية */
export const IconChevron = ({ className = 'h-5 w-5' }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" className={`${className} ltr:-scale-x-100`} aria-hidden>
    <path d="M15 6l-6 6 6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconArrowBack = ({ className = 'h-5 w-5' }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" className={`${className} ltr:-scale-x-100`} aria-hidden>
    <path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconHelp = ({ className = 'h-5 w-5' }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" />
    <path d="M9.6 9.3a2.4 2.4 0 1 1 3.3 2.2c-.6.3-.9.8-.9 1.4v.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    <circle cx="12" cy="16.6" r="1" fill="currentColor" />
  </svg>
);

export const IconChart = ({ className = 'h-5 w-5' }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
    <path d="M4 20V10M10 20V5M16 20v-7M22 20H2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const IconLessons = ({ className = 'h-5 w-5' }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
    <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H10a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H5.5A1.5 1.5 0 0 1 4 15.5v-10Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H14a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h4.5a1.5 1.5 0 0 0 1.5-1.5v-10Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
);

export const IconHome = ({ className = 'h-5 w-5' }: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
    <path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19v-8.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
    <path d="M9.5 20.5v-5.2a2.5 2.5 0 0 1 5 0v5.2" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
  </svg>
);

/**
 * قسمٌ يُطوى — يُبقي الصفحة قصيرةً فيبقى المهمُّ في الشاشة.
 *
 * كانت لوحةُ اختيار السورة (٨٤٩ بكسلًا) ولوحةُ القارئ (٨٨٠) فوق زرّ
 * الميكروفون، فيقع الزرُّ عند ٢١٦٤ بكسلًا من أوّل الصفحة — شاشتان ونصفٌ تحت
 * الآية، فلا يرى القارئُ ما يقرؤه وهو يسجّل.
 */
export function Collapsible({
  title,
  hint,
  children,
  defaultOpen = false,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="overflow-hidden rounded-3xl border border-line bg-ink-900 shadow-panel">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-3.5 text-start transition hover:bg-brand-500/[0.05]"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-brand text-[15px] font-bold leading-snug text-slate-100">{title}</span>
          {hint ? <span className="mt-1 block truncate text-[11.5px] text-slate-400">{hint}</span> : null}
        </span>
        <span className={`shrink-0 text-slate-400 transition-transform duration-200 ${open ? 'rotate-90' : '-rotate-90'}`}>
          <IconChevron className="h-5 w-5" />
        </span>
      </button>
      {open ? <div className="border-t border-line p-3 pt-4">{children}</div> : null}
    </section>
  );
}

/**
 * ترويسةُ شاشة في «نور»: زرُّ رجوعٍ دائريٌّ أبيض، وعنوانٌ عريضٌ بخطّ الواجهة
 * على الأرضيّة نفسها (لا شريطَ ملوَّن)، وزرُّ إجراءٍ في الطرف الآخر.
 * وعلى الشاشات الداكنة يتبدّل اللونُ وحده عبر `screen-dark` في globals.css.
 */
export function ScreenHeader({
  title,
  sub,
  onBack,
  action,
  titleClass,
  eyebrow,
}: {
  title: ReactNode;
  sub?: ReactNode;
  onBack?: () => void;
  action?: ReactNode;
  /** صنفٌ بديلٌ للعنوان (عنوانُ السورة بخطّ المصحف مثلًا) */
  titleClass?: string;
  /** سطرٌ صغيرٌ ملوَّنٌ فوق العنوان (باب الدرس ورقمه) */
  eyebrow?: ReactNode;
}) {
  const lang = useTahqiq((s) => s.lang);
  // الشاشاتُ الرئيسة (بلا رجوع): عنوانٌ كبيرٌ ٢٨ بكسل كما في «المصحف» و«التعلّم» و«المزيد»
  if (!onBack) {
    return (
      <div className="mx-auto mb-3.5 flex max-w-[640px] items-center gap-3 pt-2">
        <div className="min-w-0 flex-1">
          <h1 className={titleClass ?? 'm-0 truncate text-[28px] font-bold leading-tight text-slate-100'}>{title}</h1>
          {sub ? <p className="mt-0.5 truncate text-[12px] text-slate-500">{sub}</p> : null}
        </div>
        {action ? <div className="flex shrink-0 items-center">{action}</div> : null}
      </div>
    );
  }
  return (
    <div className="mx-auto mb-3.5 flex max-w-[640px] items-center gap-3">
      <button
        type="button"
        onClick={onBack}
        aria-label={lang === 'en' ? 'Back' : 'رجوع'}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-ink-900 text-slate-100 transition active:scale-95"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden className="ltr:-scale-x-100">
          <path d="m9 6 6 6-6 6" />
        </svg>
      </button>
      <div className="flex min-w-0 flex-1 flex-col">
        {eyebrow ? <span className="truncate text-[12px] font-semibold text-[#9F1239]">{eyebrow}</span> : null}
        <h1 className={titleClass ?? 'm-0 truncate text-[20px] font-bold leading-snug text-slate-100'}>{title}</h1>
        {sub ? <span className="truncate text-[12px] text-slate-500">{sub}</span> : null}
      </div>
      {action ? <div className="flex shrink-0 items-center">{action}</div> : null}
    </div>
  );
}

/** صفُّ إعدادٍ: أيقونةٌ وعنوانٌ وقيمةٌ وسهم — كشاشة الإعدادات في المواصفة */
export function SettingRow({
  icon,
  title,
  value,
  onClick,
  right,
}: {
  icon?: ReactNode;
  title: string;
  value?: ReactNode;
  onClick?: () => void;
  right?: ReactNode;
}) {
  const body = (
    <>
      {icon ? (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500">{icon}</span>
      ) : null}
      <span className="min-w-0 flex-1 text-start">
        <span className="block truncate text-[14px] font-semibold text-slate-100">{title}</span>
        {value ? <span className="mt-0.5 block truncate text-[12px] text-slate-400">{value}</span> : null}
      </span>
      {right ?? (onClick ? <IconChevron className="h-4 w-4 shrink-0 text-slate-400" /> : null)}
    </>
  );
  const cls = 'flex min-h-[56px] w-full items-center gap-3 px-4 py-3 text-start transition';
  return onClick ? (
    <button type="button" onClick={onClick} className={`${cls} hover:bg-brand-500/[0.05]`}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** مفتاحُ تشغيلٍ/إطفاء بأسلوب الهويّة */
export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`flex h-8 w-[52px] shrink-0 items-center rounded-full p-[3px] transition-colors duration-200 ${on ? 'justify-end bg-brand-500' : 'justify-start bg-ink-600'}`}
    >
      <span className="h-[26px] w-[26px] rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,.2)]" />
    </button>
  );
}

/** قائمةٌ من الصفوف داخل بطاقةٍ واحدة بفواصلَ رفيعة */
export function RowGroup({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-[24px] bg-ink-900 [&>*+*]:border-t [&>*+*]:border-ink-800 ${className}`}>
      {children}
    </div>
  );
}

/** تبويباتٌ داخل شاشة (الكلّ · الجزء · المفضّلة) */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className = '',
}: {
  value: T;
  onChange: (v: T) => void;
  options: { id: T; label: string }[];
  className?: string;
}) {
  return (
    <div role="tablist" className={`seg grid rounded-[14px] p-1 ${className}`} style={{ gridTemplateColumns: `repeat(${options.length},minmax(0,1fr))` }}>
      {options.map((o) => (
        <button
          key={o.id}
          role="tab"
          aria-selected={value === o.id}
          onClick={() => onChange(o.id)}
          className={`h-10 rounded-[11px] px-2 text-[14px] font-semibold transition duration-200 ${
            value === o.id ? 'bg-ink-900 text-slate-100 shadow-[0_1px_3px_rgba(0,0,0,.08)]' : 'text-slate-300 hover:text-slate-100'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * مكبّرُ خطّ المصحف: زرّا «−» و«+» ونسبةٌ بينهما.
 *
 * يغيّر `quranFontScale` نفسَه الذي في الإعدادات (من ٨٠٪ إلى ١٦٠٪ بخطوة ١٠٪)،
 * ويُحفظ على الجهاز، فيسري على المصحف وعلى كلمات التسميع معًا.
 */
export function FontStepper({ className = '', label = 'حجم الخطّ' }: { className?: string; label?: string }) {
  const scale = useTahqiq((s) => s.quranFontScale);
  const setScale = useTahqiq((s) => s.setQuranFontScale);
  const step = (d: number) => setScale(Math.round((scale + d) * 100) / 100);
  const btn =
    'flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-ink-850 text-[17px] font-bold leading-none text-slate-100 transition hover:bg-ink-800 disabled:opacity-40';
  return (
    <div className={`flex items-center gap-1.5 rounded-2xl border border-line bg-ink-900 px-2 py-1.5 shadow-panel ${className}`}>
      <span className="px-1 text-[10.5px] font-semibold text-slate-400">{label}</span>
      <button type="button" onClick={() => step(-0.1)} disabled={scale <= 0.8} aria-label="صغّر خطّ المصحف" className={btn}>
        −
      </button>
      <span className="min-w-[38px] text-center font-brand text-[11px] font-semibold text-slate-200" dir="ltr">
        {Math.round(scale * 100)}%
      </span>
      <button type="button" onClick={() => step(0.1)} disabled={scale >= 1.6} aria-label="كبّر خطّ المصحف" className={btn}>
        +
      </button>
    </div>
  );
}
