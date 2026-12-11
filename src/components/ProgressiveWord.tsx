'use client';

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { clusterAt, letterClusters } from '@/lib/letters';

/**
 * الكلمةُ الجارية حرفًا حرفًا: يُذهَّب منها ما نطقه القارئ، ويُؤشَّر على
 * الحرف الذي هو فيه الآن، ويبقى ما لم يبلغه باهتًا.
 *
 * ============================ حفظُ الرسم والشكل ============================
 * الكلمةُ العربيّة تتشكّل حروفُها بجيرانها (أوّليّةٌ ووسطيّةٌ ونهائيّة)، فلو
 * قُسمت الكلمةُ عنصرَين (spans) لانقطع الاتّصالُ عند القسمة وتبدّل شكلُ
 * الحرفين. فلا يُقسم النصُّ هنا أصلًا: الكلمةُ **نصٌّ واحد** يُرسم طبقتين
 * متطابقتين — طبقةٌ باهتة، وفوقها طبقةٌ مذهَّبةٌ تُقتطع (clip-path) عند حدّ
 * الحرف المنطوق. فالتشكيلُ والتشكُّلُ والترابطُ كما هي بلا مَسّ.
 *
 * وحدُّ الاقتطاع يُقاس من الصفحة نفسها بـ Range على محرف الحرف (لا بتقديرِ
 * عرضٍ لكلّ حرف) — فيصيب موضعَ الحرف وإن تشكَّل أو ارتبط أو كان مركَّبًا.
 *
 * ============================ مصدرُ التقدّم ============================
 * النسبةُ `ratio` من المتتبِّع الحيّ: زمنٌ **مصوَّت** من الكلمة مقيسًا إلى
 * أعلى أوجهها (live.ts) — فيقف الضوءُ عند سكتة القارئ، ولا يُتمّ الكلمة قبل
 * أن يُسمع حدُّها. وموضعُ الحرف داخل الكلمة تقديرٌ من مقادير التجويد
 * (letters.ts) لا قياسٌ لكلّ حرف، ولا يُبنى عليه حكمٌ.
 */
export default function ProgressiveWord({
  word,
  ratio,
  className = '',
  /** أَوقِف التتبّع الحرفيّ (كلمةٌ ليست جارية) — تُرسم كاملةً */
  idle = false,
  /** ألوانُ الطبقات — تتبدّل حين تقع الكلمةُ على إبرازٍ ملوَّن (شاشة التلاوة) */
  dimClass = 'text-brand-100/40',
  fillClass = 'text-gold-500',
  markClass = 'bg-gold-500/80',
}: {
  word: string;
  ratio: number;
  className?: string;
  idle?: boolean;
  dimClass?: string;
  fillClass?: string;
  markClass?: string;
}) {
  const hostRef = useRef<HTMLSpanElement | null>(null);
  const baseRef = useRef<HTMLSpanElement | null>(null);
  const [geom, setGeom] = useState<{ inset: number; mark: { start: number; width: number } | null } | null>(null);

  const clusters = useMemo(() => letterClusters(word), [word]);
  const k = idle ? -1 : clusterAt(clusters, ratio);
  const cur = k >= 0 ? clusters[k] : null;

  useLayoutEffect(() => {
    const host = hostRef.current;
    const base = baseRef.current;
    if (!host || !base || !cur) {
      setGeom(null);
      return;
    }
    const node = base.firstChild;
    if (!node || node.nodeType !== Node.TEXT_NODE) {
      setGeom(null);
      return;
    }
    try {
      const len = (node.textContent ?? '').length;
      const hostRect = host.getBoundingClientRect();
      const rtl = getComputedStyle(host).direction !== 'ltr';
      const edge = (from: number, to: number): { left: number; right: number } | null => {
        const r = document.createRange();
        r.setStart(node, Math.max(0, Math.min(from, len)));
        r.setEnd(node, Math.max(0, Math.min(to, len)));
        const rects = Array.from(r.getClientRects()).filter((x) => x.width > 0);
        r.detach?.();
        if (!rects.length) return null;
        return { left: Math.min(...rects.map((x) => x.left)), right: Math.max(...rects.map((x) => x.right)) };
      };
      // حدُّ ما نُطق: من أوّل الكلمة إلى آخر الحرف الجاري
      const done = edge(0, cur.to);
      const own = edge(cur.from, cur.to);
      if (!done) {
        setGeom(null);
        return;
      }
      // في العربيّة (يمينًا إلى يسار) المنطوقُ هو الجانبُ الأيمن: يُقتطع من اليسار
      const inset = rtl ? Math.max(0, done.left - hostRect.left) : Math.max(0, hostRect.right - done.right);
      const mark = own
        ? { start: rtl ? Math.max(0, hostRect.right - own.right) : Math.max(0, own.left - hostRect.left), width: Math.max(2, own.right - own.left) }
        : null;
      setGeom({ inset, mark });
    } catch {
      setGeom(null);
    }
    // النسبةُ تتغيّر مع الصوت، فيُعاد القياسُ معها
  }, [word, cur?.from, cur?.to, cur, idle]);

  const clip = geom ? `inset(0 0 0 ${geom.inset.toFixed(1)}px)` : null;

  return (
    <span ref={hostRef} className={`relative inline-block whitespace-nowrap ${className}`} style={{ paddingBlock: '0.14em' }}>
      {/* الطبقةُ الأساس: الكلمةُ كاملةً — نصٌّ واحد لا يُقسم (حفظًا للرسم) */}
      <span ref={baseRef} className={idle || !clip ? '' : dimClass}>
        {word}
      </span>
      {/* الطبقةُ المذهَّبة: الكلمةُ نفسها مقتطعةً عند حدّ الحرف المنطوق */}
      {clip ? (
        <span aria-hidden className={`pointer-events-none absolute inset-0 ${fillClass}`} style={{ clipPath: clip, paddingBlock: '0.14em' }}>
          {word}
        </span>
      ) : null}
      {/* مؤشّرُ الحرف الجاري */}
      {geom?.mark ? (
        <span
          aria-hidden
          className={`pointer-events-none absolute -bottom-0.5 h-[2px] rounded-full ${markClass} transition-[inset-inline-start,width] duration-75`}
          style={{ insetInlineStart: `${geom.mark.start.toFixed(1)}px`, width: `${geom.mark.width.toFixed(1)}px` }}
        />
      ) : null}
    </span>
  );
}
