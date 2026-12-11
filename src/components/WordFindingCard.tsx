'use client';

import { useState } from 'react';
import { CONFIDENCE_AR, SUPPORT_AR, SUPPORT_NOTE, type Finding, type WordFinding } from '@/lib/findings';
import { LuAlert, LuCheck, LuChevronDown, LuInfo } from './icons';
import { Badge } from './ui';

/**
 * بطاقةُ نتيجةٍ **واحدةٍ لكلِّ كلمة**.
 *
 * وكان كلُّ ملاحظةٍ بطاقةً، فتظهر الكلمةُ الواحدةُ مرّتين أو ثلاثًا فيُظنُّ
 * التكرارُ خطأً جديدًا. فصارت الكلمةُ هي الوحدة: خطأٌ أصليٌّ ظاهر، وما
 * يتبعه مطويٌّ تحته مسمًّى باسمه، والتفصيلُ التقنيُّ لا يُعرض إلا بطلب.
 */
export default function WordFindingCard({
  f,
  compact = false,
  children,
}: {
  f: WordFinding;
  /** صيغةٌ مختصرةٌ داخل قوائم التقرير */
  compact?: boolean;
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  /**
   * اللونُ من درجة الحكم لا من شدّة الخطأ وحدها: الأحمرُ للمؤكَّد وحده،
   * والمحتملُ كهرمانيٌّ أبدًا — فلا يُقال للقارئ «أخطأتَ» بلونٍ جازمٍ
   * فيما لم يجزم به المحرّك.
   */
  const tone =
    f.confidence === 'confirmed'
      ? f.primary.weight >= 70
        ? 'danger'
        : 'warn'
      : f.confidence === 'possible'
        ? 'warn'
        : f.confidence === 'correct'
          ? 'mint'
          : 'slate';
  /**
   * السطحُ معتمٌ دائمًا (`bg-ink-900`) ولونُ الحالة في الحافّة والشارة —
   * لأنّ تظليلَ الشفافية يرِث لونَ ما تحته، والبطاقةُ تُعرض على خلفيّة
   * الصفحة لا داخلَ بطاقةٍ أخرى، فيقع النصُّ الداكنُ على داكن.
   */
  const ring =
    tone === 'danger'
      ? 'border-danger-500/55'
      : tone === 'warn'
        ? 'border-warn-500/55'
        : tone === 'mint'
          ? 'border-mint-500/50'
          : 'border-line';

  return (
    <div className={`rounded-[24px] border bg-ink-900 ${ring} ${compact ? 'px-3.5 py-3' : 'px-4 py-3.5'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {/* الكلمةُ بارزةً، ويُبرَز حرفُها المعنيُّ إن عُرف */}
          <p className={`font-quran leading-tight text-slate-100 ${compact ? 'text-[20px]' : 'text-[30px]'}`}>
            <HighlightedWord word={f.word} letter={f.primary.letter} at={f.primary.at ?? null} />
          </p>
          <p className="mt-1 text-[10.5px] text-slate-400">
            الكلمة {f.index + 1}
            {f.primary.at ? ` · الحرف ${f.primary.at}` : ''}
            {f.spanMs ? ` · ${(f.spanMs / 1000).toFixed(2)} ث` : ''}
          </p>
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-semibold ${
            tone === 'danger'
              ? 'bg-danger-500 text-sand'
              : tone === 'warn'
                ? 'bg-warn-500 text-sand'
                : tone === 'mint'
                  ? 'bg-mint-500 text-sand'
                  : 'bg-ink-800 text-slate-300'
          }`}
        >
          {f.state === 'error' ? <LuAlert className="h-3.5 w-3.5" /> : f.state === 'correct' ? <LuCheck className="h-3.5 w-3.5" /> : <LuInfo className="h-3.5 w-3.5" />}
          {CONFIDENCE_AR[f.confidence]}
        </span>
      </div>

      {/* الخطأُ الأصليّ */}
      <FindingRow f={f.primary} primary />

      {/* وما يتبعه في الكلمة نفسِها — مسمًّى باسمه فلا يُظَنُّ تكرارًا */}
      {f.secondary.length ? (
        <div className="mt-2 border-t border-line/70 pt-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
            وفي الكلمة أيضًا ({f.secondary.length})
          </p>
          <div className="mt-1.5 space-y-1.5">
            {f.secondary.map((s, i) => (
              <FindingRow key={i} f={s} />
            ))}
          </div>
        </div>
      ) : null}

      {children}

      {/* التفصيلُ التقنيُّ محفوظٌ ولا يُعرض إلا بطلب */}
      {[f.primary, ...f.secondary].some((x) => x.detail) ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="mt-2 inline-flex items-center gap-1 text-[10.5px] text-slate-400 transition hover:text-slate-200"
        >
          <LuChevronDown className={`h-3.5 w-3.5 transition ${open ? 'rotate-180' : ''}`} />
          {open ? 'إخفاءُ القياس' : 'تفصيلُ القياس'}
        </button>
      ) : null}
      {open ? (
        <ul className="mt-1.5 space-y-1 rounded-xl border border-line bg-ink-850 px-2.5 py-2">
          {[f.primary, ...f.secondary]
            .filter((x) => x.detail)
            .map((x, i) => (
              <li key={i} className="flex flex-wrap items-baseline gap-x-2 text-[10px] text-slate-400">
                <span className="text-slate-300">{x.label}</span>
                <span className="font-brand" dir="ltr">
                  {x.detail}
                </span>
                <span className="text-slate-500">· {SUPPORT_AR[x.support]}</span>
              </li>
            ))}
          <li className="pt-1 text-[9.5px] leading-relaxed text-slate-500">{SUPPORT_NOTE[f.primary.support]}</li>
        </ul>
      ) : null}
    </div>
  );
}

/** سطرُ ملاحظةٍ واحدة: اسمُها، ودرجةُ التحقّق منها، وما وقع وكيف يُصحَّح */
function FindingRow({ f, primary = false }: { f: Finding; primary?: boolean }) {
  return (
    <div className={primary ? 'mt-2.5' : ''}>
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge
          tone={
            f.confidence === 'confirmed'
              ? primary
                ? 'danger'
                : 'warn'
              : f.confidence === 'possible'
                ? 'warn'
                : f.confidence === 'correct'
                  ? 'mint'
                  : 'slate'
          }
        >
          {f.label}
        </Badge>
        {f.support !== 'supported' ? (
          <span
            title={SUPPORT_NOTE[f.support]}
            className={`rounded-md px-1.5 py-0.5 text-[9.5px] font-semibold ${
              f.support === 'experimental' ? 'bg-gold-500/15 text-gold-500' : 'bg-ink-800 text-slate-400'
            }`}
          >
            {SUPPORT_AR[f.support]}
          </span>
        ) : null}
        {f.heard ? (
          <span className="text-[10.5px] text-danger-400">
            سُمع <span className="font-quran text-[15px]">{f.heard}</span>
          </span>
        ) : null}
      </div>
      <p className={`mt-1 leading-relaxed text-slate-200 ${primary ? 'text-[12.5px]' : 'text-[11.5px] text-slate-300'}`}>
        {f.what}
      </p>
      {f.fix && f.fix !== f.what ? (
        <p className="mt-0.5 text-[11.5px] leading-relaxed text-mint-300">{f.fix}</p>
      ) : null}
    </div>
  );
}

/**
 * الكلمةُ وقد أُبرز حرفُها المعنيّ. والموضعُ `at` يُعَدُّ على **الحروف**
 * لا على الرموز، فتُتخطّى الحركاتُ والعلامات عند العدّ.
 */
export function HighlightedWord({ word, letter, at, tone = 'gold' }: { word: string; letter?: string; at: number | null; tone?: 'gold' | 'err' }) {
  const chars = [...word];
  const isMark = (c: string) => /[ً-ٰٟۖ-ۭـ]/.test(c);
  let target = -1;
  if (at && at > 0) {
    let n = 0;
    for (let i = 0; i < chars.length; i++) {
      if (isMark(chars[i])) continue;
      n += 1;
      if (n === at) {
        target = i;
        break;
      }
    }
  } else if (letter) {
    target = chars.findIndex((c) => c === letter);
  }
  if (target < 0) return <>{word}</>;
  /** تُضَمُّ إلى الحرف علاماتُه التابعةُ له فلا ينفصل عنها في العرض */
  let end = target + 1;
  while (end < chars.length && isMark(chars[end])) end += 1;
  return (
    <>
      {chars.slice(0, target).join('')}
      <span
        className={
          tone === 'err'
            ? 'text-err border-b-[3px] border-current'
            : 'text-gold-500 underline decoration-gold-500/45 decoration-2 underline-offset-[6px]'
        }
      >
        {chars.slice(target, end).join('')}
      </span>
      {chars.slice(end).join('')}
    </>
  );
}
