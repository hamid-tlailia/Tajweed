'use client';

import { useEffect, useMemo, useState } from 'react';
import { loadLessons, type LessonLibrary } from '@/lib/lessons';
import { useTahqiq } from '@/store';
import { IconMic, ScreenHeader } from './ui';

/** مخارجُ الحروف وصفاتُها — نصٌّ مختصرٌ موثَّق لكلّ حرف */
const MAKHRAJ: Record<string, { makhraj: string; sifat: string }> = {
  ء: { makhraj: 'أقصى الحلق', sifat: 'شديدة · مهموسة عند بعضهم · مستفلة' },
  ه: { makhraj: 'أقصى الحلق', sifat: 'رخوة · مهموسة · مستفلة' },
  ع: { makhraj: 'وسط الحلق', sifat: 'بين الشدّة والرخاوة · مجهورة' },
  ح: { makhraj: 'وسط الحلق', sifat: 'رخوة · مهموسة' },
  غ: { makhraj: 'أدنى الحلق', sifat: 'رخوة · مجهورة · مستعلية (تُفخَّم)' },
  خ: { makhraj: 'أدنى الحلق', sifat: 'رخوة · مهموسة · مستعلية (تُفخَّم)' },
  ق: { makhraj: 'أقصى اللسان مع ما يحاذيه من الحنك', sifat: 'شديدة · مجهورة · مستعلية · قلقلة' },
  ك: { makhraj: 'أقصى اللسان أسفلَ مخرج القاف', sifat: 'شديدة · مهموسة · مستفلة' },
  ج: { makhraj: 'وسط اللسان مع ما يحاذيه', sifat: 'شديدة · مجهورة · قلقلة' },
  ش: { makhraj: 'وسط اللسان', sifat: 'رخوة · مهموسة · متفشّية' },
  ي: { makhraj: 'وسط اللسان', sifat: 'رخوة · مجهورة · لِين' },
  ض: { makhraj: 'حافّة اللسان مع ما يليها من الأضراس', sifat: 'رخوة · مجهورة · مستعلية · مُطبَقة · استطالة' },
  ل: { makhraj: 'أدنى حافّة اللسان إلى منتهاه', sifat: 'متوسّطة · مجهورة · انحراف' },
  ن: { makhraj: 'طرف اللسان تحت مخرج اللام', sifat: 'متوسّطة · مجهورة · غُنّة' },
  ر: { makhraj: 'طرف اللسان قريبًا من مخرج النون', sifat: 'متوسّطة · مجهورة · تكرير' },
  ط: { makhraj: 'طرف اللسان مع أصول الثنايا العليا', sifat: 'شديدة · مجهورة · مُطبَقة · قلقلة' },
  د: { makhraj: 'طرف اللسان مع أصول الثنايا العليا', sifat: 'شديدة · مجهورة · مستفلة · قلقلة' },
  ت: { makhraj: 'طرف اللسان مع أصول الثنايا العليا', sifat: 'شديدة · مهموسة · مستفلة' },
  ص: { makhraj: 'طرف اللسان مع الثنايا السفلى', sifat: 'رخوة · مهموسة · مُطبَقة · صفير' },
  ز: { makhraj: 'طرف اللسان مع الثنايا السفلى', sifat: 'رخوة · مجهورة · مستفلة · صفير' },
  س: { makhraj: 'طرف اللسان مع الثنايا السفلى', sifat: 'رخوة · مهموسة · مستفلة · صفير' },
  ظ: { makhraj: 'طرف اللسان مع أطراف الثنايا العليا', sifat: 'رخوة · مجهورة · مُطبَقة' },
  ذ: { makhraj: 'طرف اللسان مع أطراف الثنايا العليا', sifat: 'رخوة · مجهورة · مستفلة' },
  ث: { makhraj: 'طرف اللسان مع أطراف الثنايا العليا', sifat: 'رخوة · مهموسة · مستفلة' },
  ف: { makhraj: 'باطن الشفة السفلى مع أطراف الثنايا العليا', sifat: 'رخوة · مهموسة' },
  ب: { makhraj: 'ما بين الشفتين', sifat: 'شديدة · مجهورة · قلقلة' },
  م: { makhraj: 'ما بين الشفتين', sifat: 'متوسّطة · مجهورة · غُنّة' },
  و: { makhraj: 'ما بين الشفتين بانفتاح', sifat: 'رخوة · مجهورة · لِين' },
  ا: { makhraj: 'الجوف', sifat: 'مدّيّة لا توصف بشدّةٍ ولا رخاوة' },
};

/** ترتيبُ الحروف على مخارجها كما في التصميم: من الجوف فالحلق إلى الشفتين */
const ORDER = ['ا', 'ء', 'ه', 'ع', 'ح', 'غ', 'خ', 'ق', 'ك', 'ج', 'ش', 'ي', 'ض', 'ل', 'ن', 'ر', 'ط', 'د', 'ت', 'ص', 'ز', 'س', 'ظ', 'ذ', 'ث', 'ف', 'ب', 'م', 'و'];

/** منطقةُ المخرج ولونُها (للعرض وحده) */
function areaOf(makhraj: string): { name: string; tone: string } {
  if (makhraj.includes('الحلق')) return { name: 'الحلق', tone: 'rule-ikhfa' };
  if (makhraj.includes('اللسان')) return { name: 'اللسان', tone: 'rule-qalqala' };
  if (makhraj.includes('الجوف')) return { name: 'الجوف', tone: 'rule-ghunna' };
  return { name: 'الشفتان', tone: 'rule-idgham' };
}

/**
 * ٠٧ — التدريب على المخارج.
 *
 * الحرفُ لا يُقاس في الهواء: يُعرض مخرجُه وصفاتُه، ثم **تُفتح كلمةٌ قرآنية فيه
 * من مكتبة الدروس** ليُتلى في موضعه — فيقيس المحرّكُ نفسُه نطقَه فيها ويقول
 * أأبدلتَه أم أصبت. فلا تقديرَ ولا محاكاة.
 */
export default function ArticulationPanel() {
  const go = useTahqiq((s) => s.setActiveTab);
  const letter = useTahqiq((s) => s.articulationLetter);
  const setLetter = useTahqiq((s) => s.setArticulationLetter);
  const selectSurah = useTahqiq((s) => s.selectSurah);
  const selectAyah = useTahqiq((s) => s.selectAyah);
  const setScope = useTahqiq((s) => s.setScope);
  const [lib, setLib] = useState<LessonLibrary | null>(null);

  useEffect(() => {
    let alive = true;
    void loadLessons().then((v) => alive && setLib(v));
    return () => {
      alive = false;
    };
  }, []);

  /** الحرفُ المختار — يُفتح على «ض» كما في التصميم ما لم يُطلب حرفٌ بعينه */
  const sel = letter && MAKHRAJ[letter] ? letter : 'ض';

  /** كلماتٌ قرآنية فيها هذا الحرف — من شواهد المكتبة (مستخرجةٍ من المصحف) */
  const examples = useMemo(() => {
    if (!lib) return [];
    const out: { word: string; surah: number; ayah: number; surahName: string }[] = [];
    const seen = new Set<string>();
    for (const c of lib.chapters) {
      for (const l of c.lessons) {
        for (const ex of l.examples) {
          const bare = ex.word.replace(/[^ء-ي]/g, '');
          if (!bare.includes(sel) || seen.has(bare)) continue;
          seen.add(bare);
          out.push(ex);
          if (out.length >= 6) return out;
        }
      }
    }
    return out;
  }, [lib, sel]);

  const info = MAKHRAJ[sel];
  const area = areaOf(info.makhraj);
  const practice = (ex: { surah: number; ayah: number }) => {
    setScope('ayah');
    selectSurah(ex.surah);
    selectAyah(ex.ayah);
    go('recite');
  };

  return (
    <div className="fade-up">
      <ScreenHeader title="مخارج الحروف" onBack={() => go('learn')} />

      <div className="mx-auto flex max-w-[640px] flex-col gap-3.5">
        <div className="card flex flex-col gap-3 p-[18px]">
          <div className="flex items-center gap-3.5">
            <span className={`${area.tone} flex h-[72px] w-[72px] flex-none items-center justify-center rounded-[22px] font-quran text-[44px]`}>{sel}</span>
            <div className="flex flex-col gap-1">
              <span className={`${area.tone} self-start !bg-transparent text-[12px] font-semibold`}>مخرج {area.name}</span>
              <span className="text-[16px] font-bold leading-normal text-slate-100">{info.makhraj}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {info.sifat.split(' · ').map((x) => (
              <span key={x} className="chip bg-ink-950 text-[#334155] [.theme-night_&]:text-slate-300">
                {x}
              </span>
            ))}
          </div>
          <button
            type="button"
            disabled={!examples.length}
            onClick={() => examples[0] && practice(examples[0])}
            className="btn !min-h-12 gap-2 !text-[15px]"
          >
            <IconMic className="h-[18px] w-[18px]" />
            {examples.length || !lib ? `اقرأ كلمةً فيها حرف ${sel}` : 'لا شاهدَ لهذا الحرف في المكتبة'}
          </button>
        </div>

        <div className="flex flex-wrap gap-3 text-[12px] text-slate-300">
          {[
            ['الحلق', 'rule-ikhfa'],
            ['اللسان', 'rule-qalqala'],
            ['الشفتان', 'rule-idgham'],
            ['الجوف', 'rule-ghunna'],
          ].map(([n, t]) => (
            <span key={n} className="flex items-center gap-1.5">
              <span className={`${t} h-2.5 w-2.5 rounded-[3px]`} />
              {n}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {ORDER.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setLetter(c)}
              aria-label={`حرف ${c}`}
              aria-pressed={c === sel}
              className={`${areaOf(MAKHRAJ[c].makhraj).tone} h-11 rounded-xl border-2 font-quran text-[24px] leading-none !text-slate-100 ${
                c === sel ? 'border-brand-700 [.theme-night_&]:border-slate-100' : 'border-transparent'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {examples.length > 1 ? (
          <details className="group">
            <summary className="cursor-pointer list-none text-center text-[12px] text-slate-500 underline underline-offset-4 [&::-webkit-details-marker]:hidden">
              كلماتٌ أخرى فيها حرف {sel}
            </summary>
            <div className="mt-2 flex flex-col gap-2">
              {examples.slice(1).map((ex, k) => (
                <button key={k} type="button" onClick={() => practice(ex)} className="card flex items-center gap-3 px-3.5 py-2.5 text-start">
                  <span className="flex-1 font-quran text-[22px] leading-[1.6] text-slate-100">{ex.word}</span>
                  <span className="text-[12px] text-slate-500">
                    {ex.surahName.replace(/^سورة\s+/, '')} · {ex.ayah}
                  </span>
                </button>
              ))}
            </div>
          </details>
        ) : null}
      </div>
    </div>
  );
}
