'use client';

import { useMemo, useState } from 'react';
import { useTahqiq } from '@/store';
import { useAyahAudio } from './ReciterListen';
import { LuCheck, LuInfo, LuPlay, LuRefresh, LuTarget, LuX } from './icons';
import { Button, Card, ScreenHeader } from './ui';

type Kind = 'letter' | 'harakah' | 'madd' | 'rule';

const KIND_AR: Record<Kind, string> = {
  letter: 'إبدال حرف',
  harakah: 'تغيير حركة',
  madd: 'مدٌّ غيرُ مستوفًى',
  rule: 'حكمُ تجويد',
};
const KIND_TONE: Record<Kind, 'danger' | 'warn'> = { letter: 'danger', harakah: 'warn', madd: 'warn', rule: 'warn' };

/**
 * ٠٤ — تصحيح الأخطاء.
 *
 * تعرض أخطاءَ آخر تلاوةٍ واحدًا واحدًا: الكلمةُ بالرسم العثماني، وموضعُ الحرف،
 * وبابُ الخطأ، وشرحُه، وسماعُ النطق الصحيح بصوت القارئ المعتمد، ثم إعادةُ
 * المحاولة أو تدريبٌ مكثَّف على مخرج الحرف.
 *
 * ولا يُصنَّف خطأٌ إلا بما قاسه المحرّك: الحروفُ والحركات من `words[].lahn`
 * (نموذج tajweed-v2)، والمدودُ والأحكام من حالة الكلمة الزمنيّة. فإن لم يكن
 * في التلاوة خطأٌ مقيس قيل ذلك — ولا تُختلق أخطاء.
 */
export default function ErrorsPanel() {
  const result = useTahqiq((s) => s.result);
  const go = useTahqiq((s) => s.setActiveTab);
  const requestRerun = useTahqiq((s) => s.requestRerun);
  const setArticulationLetter = useTahqiq((s) => s.setArticulationLetter);
  const { play, stop, state, available } = useAyahAudio();
  const [i, setI] = useState(0);

  const errors = useMemo(() => {
    if (!result) return [];
    const out: { word: string; index: number; kind: Kind; title: string; note: string; at: number | null; letter?: string }[] = [];
    for (const w of result.words) {
      for (const l of w.lahn ?? []) {
        const kind: Kind = l.kind.includes('حرف') || l.kind.includes('الشدّة') ? 'letter' : l.kind.includes('مدّ') ? 'madd' : 'harakah';
        out.push({ word: w.word, index: w.index, kind, title: l.kind, note: l.note, at: l.at, letter: l.letter });
      }
      if (!(w.lahn ?? []).length && (w.status === 'short' || w.status === 'long' || w.status === 'silent')) {
        const rule = w.tajweed?.rules?.[0]?.label;
        out.push({
          word: w.word,
          index: w.index,
          kind: w.tajweed?.isMadd ? 'madd' : 'rule',
          title: w.status === 'silent' ? 'لم تُسمع' : w.status === 'short' ? 'أقصرُ من المقدار' : 'أطولُ من المقدار',
          note:
            w.status === 'silent'
              ? 'لم يُسمع لهذه الكلمة صوتٌ في تسجيلك.'
              : `${rule ? `${rule}: ` : ''}قِيس زمنُها ${(Math.max(0, w.endMs - w.startMs) / 1000).toFixed(2)} ث، والمقدارُ الجائز ${(w.tajweed.minMs / 1000).toFixed(2)}–${(w.tajweed.maxMs / 1000).toFixed(2)} ث بمرتبتك.`,
          at: null,
        });
      }
    }
    return out;
  }, [result]);

  if (!result) {
    return (
      <div className="fade-up">
        <ScreenHeader title="تصحيح الأخطاء" onBack={() => go('recite')} />
        <p className="py-16 text-center text-[13px] text-slate-400">سجّل تلاوةً أولًا ليُعرض تصحيحُها.</p>
      </div>
    );
  }

  if (!errors.length) {
    return (
      <div className="fade-up">
        <ScreenHeader title="تصحيح الأخطاء" sub={result.targetLabel} onBack={() => go('result')} />
        <div className="mx-auto max-w-[640px]">
          <Card tone="mint" className="text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-mint-400 text-sand">
              <LuCheck className="h-7 w-7" />
            </span>
            <p className="mt-3 font-quran text-[20px] text-mint-300">لا خطأَ مقيسًا في هذه التلاوة</p>
            <p className="mt-2 text-[12px] leading-relaxed text-slate-300">
              {result.harakat?.skipped
                ? 'غير أنّ حروفك لم تُفحص في هذه التلاوة — انظر تفصيلَ ذلك في تقرير الجلسة.'
                : 'فُحصت حروفُك وحركاتُك وأزمنتُك فلم يخرج موضعٌ عن مقداره.'}
            </p>
            <Button variant="ghost" size="sm" className="mt-3" onClick={() => go('result')}>
              تقرير الجلسة
            </Button>
          </Card>
        </div>
      </div>
    );
  }

  const e = errors[Math.min(i, errors.length - 1)];
  const tone = KIND_TONE[e.kind];

  return (
    <div className="fade-up">
      <ScreenHeader
        title="تصحيح الأخطاء"
        sub={`${i + 1} من ${errors.length} · ${result.targetLabel}`}
        onBack={() => go('result')}
        action={
          <button type="button" onClick={() => go('result')} aria-label="إغلاق" className="text-sand/80 transition hover:text-sand">
            <LuX className="h-5 w-5" />
          </button>
        }
      />

      <div className="mx-auto max-w-[640px] space-y-3">
        {/* بابُ الخطأ */}
        <div className="flex justify-center">
          <span
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-[12px] font-semibold ${
              tone === 'danger' ? 'bg-danger-500 text-sand' : 'bg-warn-500 text-sand'
            }`}
          >
            <LuX className="h-4 w-4" /> {e.title}
          </span>
        </div>

        {/* الكلمة */}
        <Card className="text-center">
          <p className="font-quran text-[40px] leading-tight text-slate-100">{e.word}</p>
          <p className="mt-2 text-[11.5px] text-slate-400">
            الكلمة {e.index + 1}
            {e.at ? ` · الحرف ${e.at}` : ''}
            {e.letter ? ` · «${e.letter}»` : ''}
          </p>
          <div className="rule-gold my-3" />
          <p className="text-start text-[11px] font-semibold text-slate-400">نوعُ الخطأ</p>
          <p className="mt-1 text-start text-[12.5px] text-slate-100">{KIND_AR[e.kind]}</p>
          <p className="mt-3 text-start text-[11px] font-semibold text-slate-400">الشرح</p>
          <p className="mt-1 text-start text-[12.5px] leading-relaxed text-slate-200">{e.note}</p>
        </Card>

        {/* سماعُ النطق الصحيح */}
        <Card className="flex items-center gap-3">
          <button
            type="button"
            onClick={state === 'playing' ? stop : play}
            disabled={!available}
            aria-label="اسمع النطق الصحيح"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-mint-500 text-sand transition hover:bg-mint-600 disabled:opacity-45"
          >
            <LuPlay className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold text-slate-100">النطق الصحيح</p>
            <p className="mt-0.5 text-[10.5px] text-slate-400">الآيةُ كاملةً بصوت القارئ المعتمد</p>
          </div>
        </Card>

        {/* التنقّل بين الأخطاء */}
        {errors.length > 1 ? (
          <div className="flex items-center justify-between gap-2">
            <Button variant="quiet" size="sm" onClick={() => setI((v) => Math.max(0, v - 1))} disabled={i === 0}>
              السابق
            </Button>
            <span className="font-brand text-[11px] text-slate-400" dir="ltr">
              {i + 1} / {errors.length}
            </span>
            <Button variant="quiet" size="sm" onClick={() => setI((v) => Math.min(errors.length - 1, v + 1))} disabled={i >= errors.length - 1}>
              التالي
            </Button>
          </div>
        ) : null}

        <Button
          size="lg"
          className="w-full"
          onClick={() => {
            requestRerun();
            go('recite');
          }}
        >
          <LuRefresh className="h-[18px] w-[18px]" /> إعادة المحاولة
        </Button>

        {e.letter ? (
          <Button
            variant="ghost"
            size="lg"
            className="w-full"
            onClick={() => {
              setArticulationLetter(e.letter!);
              go('articulation');
            }}
          >
            <LuTarget className="h-[18px] w-[18px]" /> تدريبٌ مكثَّف على «{e.letter}»
          </Button>
        ) : null}

        <p className="flex items-start gap-2 px-1 text-[10.5px] leading-relaxed text-slate-400">
          <LuInfo className="mt-0.5 h-4 w-4 shrink-0" />
          كلُّ خطأٍ هنا **مقيسٌ** في صوتك: الحروفُ والحركات بنموذج التجويد، والمدودُ والأحكام بزمن الكلمة مقابلَ
          أوجهها الجائزة في مرتبتك. ولا يُعرض خطأٌ لم يُقَس.
        </p>
      </div>
    </div>
  );
}
