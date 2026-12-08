'use client';

import { useEffect, useMemo, useState } from 'react';
import { loadLessons, type LessonLibrary } from '@/lib/lessons';
import { useTahqiq } from '@/store';
import { LuChevronLeft, LuHeadphones, LuInfo, LuMic, LuTarget } from './icons';
import { Button, Card, ScreenHeader } from './ui';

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

/** حروفٌ يكثر فيها الخلط، تُعرض أوّلًا */
const COMMON = ['ض', 'ص', 'ظ', 'ذ', 'ق', 'ط', 'ع', 'ح', 'غ', 'خ', 'ر', 'س', 'ز', 'ث'];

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

  const letters = useMemo(() => [...COMMON, ...Object.keys(MAKHRAJ).filter((c) => !COMMON.includes(c))], []);

  /** كلماتٌ قرآنية فيها هذا الحرف — من شواهد المكتبة (مستخرجةٍ من المصحف) */
  const examples = useMemo(() => {
    if (!lib || !letter) return [];
    const out: { word: string; surah: number; ayah: number; surahName: string }[] = [];
    const seen = new Set<string>();
    for (const c of lib.chapters) {
      for (const l of c.lessons) {
        for (const ex of l.examples) {
          const bare = ex.word.replace(/[^ء-ي]/g, '');
          if (!bare.includes(letter) || seen.has(bare)) continue;
          seen.add(bare);
          out.push(ex);
          if (out.length >= 6) return out;
        }
      }
    }
    return out;
  }, [lib, letter]);

  const info = letter ? MAKHRAJ[letter] : null;

  return (
    <div className="fade-up">
      <ScreenHeader
        title="التدريب على المخارج"
        sub={letter ? `حرف ${letter}` : 'اختر حرفًا'}
        onBack={() => (letter ? setLetter(null) : go('learn'))}
        action={<LuTarget className="h-5 w-5 text-sand/80" />}
      />

      <div className="mx-auto max-w-[640px] space-y-3">
        {!letter ? (
          <>
            <div className="rounded-3xl border border-gold-500/30 bg-sand/[0.06] p-4">
              <p className="text-[12px] leading-relaxed text-sand/90">
                اختر حرفًا لترى مخرجَه وصفاتِه، ثم تتلو كلمةً قرآنيةً فيه فيقيس التطبيقُ نطقَك له في موضعه.
              </p>
            </div>
            <div className="grid grid-cols-5 gap-2 sm:grid-cols-7">
              {letters.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setLetter(c)}
                  aria-label={`تدريب حرف ${c}`}
                  className="flex aspect-square items-center justify-center rounded-2xl border border-line bg-ink-900 font-quran text-[26px] text-brand-500 shadow-panel transition hover:border-gold-500/55 hover:bg-gold-500/[0.08] active:scale-95"
                >
                  {c}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            {/* الحرفُ كبيرًا */}
            <div className="relative overflow-hidden rounded-3xl bg-brand-700 p-6 text-center text-sand">
              <span aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(200,169,107,0.18),transparent_60%)]" />
              <p className="relative text-[11.5px] text-sand/70">تمرين حرف</p>
              <div className="relative mx-auto mt-3 flex h-32 w-32 items-center justify-center rounded-full bg-brand-500 ring-4 ring-gold-500/35">
                <span className="font-quran text-[64px] leading-none">{letter}</span>
              </div>
              <p className="relative mt-3 text-[12.5px] text-sand/85">انطق الحرف بوضوح في كلمته</p>
            </div>

            {info ? (
              <Card>
                <p className="text-[11px] font-semibold text-slate-400">المخرج</p>
                <p className="mt-1 text-[13px] leading-relaxed text-slate-100">{info.makhraj}</p>
                <div className="rule-gold my-3" />
                <p className="text-[11px] font-semibold text-slate-400">الصفات</p>
                <p className="mt-1 text-[13px] leading-relaxed text-slate-100">{info.sifat}</p>
              </Card>
            ) : null}

            <Card tone="gold">
              <p className="flex items-start gap-2 text-[11.5px] leading-relaxed text-slate-200">
                <LuInfo className="mt-0.5 h-4 w-4 shrink-0 text-gold-200" />
                الحرفُ وحدَه لا يُقاس في الهواء: اقرأ كلمةً قرآنيةً فيه، فيقيس المحرّكُ نطقَك له في موضعه ويقول
                أأبدلتَه بغيره أم أصبت.
              </p>
            </Card>

            <p className="px-1 text-[11.5px] font-semibold text-slate-400">كلماتٌ فيها هذا الحرف</p>
            {examples.length ? (
              <ul className="space-y-2">
                {examples.map((ex, k) => (
                  <li key={k}>
                    <button
                      type="button"
                      onClick={() => {
                        setScope('ayah');
                        selectSurah(ex.surah);
                        selectAyah(ex.ayah);
                        go('recite');
                      }}
                      className="flex w-full items-center gap-3 rounded-2xl border border-line bg-ink-900 p-3 text-start shadow-panel transition hover:border-brand-500/45 hover:bg-brand-500/[0.05]"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-mint-500/15 text-mint-400">
                        <LuMic className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-quran text-[22px] leading-tight text-slate-100">{ex.word}</span>
                        <span className="mt-0.5 block text-[10.5px] text-slate-400">
                          {ex.surahName} — الآية {ex.ayah}
                        </span>
                      </span>
                      <LuChevronLeft className="h-4 w-4 shrink-0 text-slate-400" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <Card>
                <p className="text-[12px] leading-relaxed text-slate-300">
                  {lib ? 'لم يُوجد في شواهد المكتبة كلمةٌ بهذا الحرف — جرّب حرفًا آخر.' : 'تُجلب المكتبة…'}
                </p>
              </Card>
            )}

            <div className="flex gap-2">
              <Button variant="quiet" size="lg" className="flex-1" onClick={() => setLetter(null)}>
                حرفٌ آخر
              </Button>
              <Button variant="ghost" size="lg" className="flex-1" onClick={() => go('academy')}>
                <LuHeadphones className="h-[18px] w-[18px]" /> الدروس
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
