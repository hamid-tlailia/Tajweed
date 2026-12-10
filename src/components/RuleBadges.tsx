'use client';

import { useEffect, useRef, useState } from 'react';
import { WARSH_ONLY_RULES } from '@/lib/tajweed';
import type { RuleBadge } from '@/lib/types';
import { Badge } from './ui';

/**
 * عائلةُ اللون للحكم في «نور» — للعرض وحده، من اسم الحكم. لا تمسّ المحرّكَ
 * ولا الحكمَ نفسه؛ وما لم يُعرف يبقى بلونه القديم.
 */
export function ruleFamily(label: string): string | null {
  // تُنزع علاماتُ الضبط أوّلًا: «قَلْقَلَة» و«مدٌّ» تُطابَق بلا حركاتها
  const l = label.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '');
  if (/قلقل/.test(l)) return 'qalqala';
  if (/إدغام/.test(l)) return 'idgham';
  if (/إخفاء|إقلاب/.test(l)) return 'ikhfa';
  if (/غن/.test(l)) return 'ghunna';
  if (/(^|\s)مد(\s|$)/.test(l)) return 'madd';
  if (/راء|تفخيم|مفخم|مرقق|استعلاء/.test(l)) return 'tafkhim';
  return null;
}

/**
 * شارات أحكام التجويد مع شرح داخل البطاقة (لا تطفو خارج الشاشة).
 * على الجوّال لا يوجد مرور بالمؤشر؛ الشرح يُفتح بضغطة ويبقى ضمن حدود البطاقة.
 */
/**
 * `measured` أسماءُ الأحكام التي **قِيست من صوت القارئ** في هذه التلاوة.
 * وما سواها يُعرض تعليمًا على الكلمة ولا يُحكم بوقوعه ولا بتركه — ولولا
 * هذا التمييزُ لظُنَّ المعروضُ كلُّه متحقَّقًا منه صوتيًّا.
 */
export default function RuleBadges({
  rules,
  max = 3,
  measured,
}: {
  rules: RuleBadge[];
  max?: number;
  align?: 'start' | 'center';
  measured?: Set<string>;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const boxRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (!rules.length) return <span className="text-slate-600">—</span>;

  const shown = rules.slice(0, max);
  const extra = rules.length - shown.length;
  const openRule = open !== null ? rules[open] : null;

  return (
    <span ref={boxRef} className="flex w-full min-w-0 flex-col items-stretch gap-1.5">
      <span className="flex flex-wrap items-center gap-1">
        {shown.map((r, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setOpen(open === i ? null : i)}
            aria-expanded={open === i}
            className={`rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/70 ${r.note ? 'active:scale-[0.97]' : ''}`}
          >
            <Badge tone={ruleFamily(r.label) ?? r.tone}>
              {measured?.has(r.label) ? (
                <span aria-hidden title="مقيسٌ من صوتك في هذه التلاوة" className="me-1 inline-block h-1.5 w-1.5 rounded-full bg-mint-400 align-middle" />
              ) : null}
              {r.label}
              {r.note ? (
                <span aria-hidden className="ms-0.5 text-[9px] opacity-70">
                  ؟
                </span>
              ) : null}
            </Badge>
          </button>
        ))}
        {extra > 0 ? (
          <button
            type="button"
            onClick={() => setOpen(open === shown.length - 1 ? null : 0)}
            className="text-[9px] text-slate-400 underline decoration-dotted"
            aria-label="بقية الأحكام"
          >
            +{extra}
          </button>
        ) : null}
      </span>

      {openRule ? (
        <span
          role="dialog"
          className="w-full max-w-full overflow-hidden rounded-xl border border-brand-500/40 bg-ink-900 p-3 text-start shadow-inner"
        >
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-semibold text-brand-200">{openRule.label}</span>
            {WARSH_ONLY_RULES.includes(openRule.label) ? (
              <span className="rounded border border-mint-500/50 bg-mint-500/10 px-1.5 py-px text-[9px] text-mint-300">
                خاصة برواية ورش
              </span>
            ) : (
              <span className="rounded border border-line px-1.5 py-px text-[9px] text-slate-500">عند جميع القرّاء</span>
            )}
          </span>
          <span className="mt-1.5 block text-[10px] leading-relaxed text-slate-300">{openRule.note ?? 'لا شرح متاح لهذا الحكم.'}</span>
          <button
            type="button"
            onClick={() => setOpen(null)}
            className="mt-2 text-[9px] text-slate-500 underline decoration-dotted"
          >
            إغلاق
          </button>
        </span>
      ) : null}
    </span>
  );
}
