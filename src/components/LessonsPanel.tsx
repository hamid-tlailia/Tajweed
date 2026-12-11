'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { loadLessons, type Lesson, type LessonChapter, type LessonExample, type LessonLibrary } from '@/lib/lessons';
import { ayahAudioUrls, globalAyahNumber, resolveReciter } from '@/lib/reciter';
import { useTahqiq } from '@/store';
import { arabicDigits } from '@/lib/corpus';
import type { SurahData } from '@/lib/types';
import { IconMic, ScreenHeader, Segmented } from './ui';
import { CHAPTER_TONE, lessonsLabel } from './MorePanel';

/**
 * مكتبة دروس التجويد.
 *
 * ليست مادّةً منسوخة: الشروحُ من محرّك الأحكام نفسِه (`note` في `tajweed.ts`)،
 * والشواهدُ استُخرجت بتمرير المصحف كلِّه (٦٢٣٦ آية) على المحرّك
 * (`scripts/build-lessons.mjs`) — فما يُعلَّم في الدرس هو عينُ ما يُحكم به على
 * تلاوتك. والمثالُ يُسمع بصوت القارئ المعتمد نفسِه من المسار الذي يستعمله
 * التطبيق في «اسمع الآية».
 */
export default function LessonsPanel() {
  const setActiveTab = useTahqiq((s) => s.setActiveTab);
  const chapterId = useTahqiq((s) => s.lessonChapter);
  const [lib, setLib] = useState<LessonLibrary | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<{ chapter: LessonChapter; lesson: Lesson } | null>(null);

  useEffect(() => {
    let alive = true;
    void loadLessons().then((v) => {
      if (!alive) return;
      if (v) setLib(v);
      else setFailed(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (open) return <LessonDetail chapter={open.chapter} lesson={open.lesson} onBack={() => setOpen(null)} />;

  const only = lib && chapterId ? lib.chapters.find((c) => c.id === chapterId) : undefined;
  const title = only ? only.title : 'أكاديمية التجويد';

  if (failed || !lib) {
    return (
      <div className="fade-up">
        <ScreenHeader title={title} onBack={() => setActiveTab('learn')} />
        <div className="mx-auto flex max-w-[640px] flex-col gap-2">
          {failed ? (
            <div className="card p-5 text-[14px] leading-relaxed text-slate-300">
              تعذّر جلبُ ملفّ الدروس. تحقّق من الاتصال مرّةً واحدة، ثم تعمل المكتبةُ بعدها دون إنترنت.
            </div>
          ) : (
            [0, 1, 2, 3].map((i) => <div key={i} className="card h-[68px] animate-pulse" />)
          )}
        </div>
      </div>
    );
  }

  const chapters = only ? [only] : lib.chapters;
  const total = lib.chapters.reduce((n, c) => n + c.lessons.length, 0);
  const examples = lib.chapters.reduce((n, c) => n + c.lessons.reduce((m, l) => m + l.examples.length, 0), 0);

  return (
    <div className="fade-up">
      <ScreenHeader
        title={title}
        sub={only ? only.hint : `${arabicDigits(lib.chapters.length)} أبواب · ${arabicDigits(total)} درسًا · ${arabicDigits(examples)} شاهدًا`}
        onBack={() => setActiveTab('learn')}
      />

      <div className="mx-auto flex max-w-[640px] flex-col gap-4">
        {chapters.map((c) => (
          <section key={c.id} className="flex flex-col gap-2">
            {only ? null : (
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[15px] font-bold text-slate-100">{c.title}</span>
                <span className="text-[12px] font-semibold text-slate-300">{lessonsLabel(c.lessons.length)}</span>
              </div>
            )}
            {c.lessons.map((l) => (
              <button
                key={l.label}
                type="button"
                onClick={() => setOpen({ chapter: c, lesson: l })}
                className="card flex items-center gap-3 px-3.5 py-3 text-start text-slate-100"
              >
                <span className={`rule-${CHAPTER_TONE[c.id] ?? 'tafkhim'} flex h-11 w-11 flex-none items-center justify-center rounded-[14px] font-quran text-[24px]`}>
                  {c.letter}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                  <span className="text-[15px] font-semibold">{l.label}</span>
                  <span className="truncate text-[12px] text-slate-500">
                    {arabicDigits(l.examples.length)} شواهد · {l.examples[0]?.surahName ?? ''}
                  </span>
                </span>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden className="flex-none text-slate-600 ltr:-scale-x-100">
                  <path d="m15 6-6 6 6 6" />
                </svg>
              </button>
            ))}
          </section>
        ))}

        <p className="text-[12px] leading-relaxed text-slate-500">
          الشواهد مستخرجةٌ من المصحف بالمحرّك نفسه الذي يقيس تلاوتك ({arabicDigits(lib.scanned)} آية)، فما تراه هنا هو ما يُقاس عليك.
        </p>
      </div>
    </div>
  );
}

/**
 * عددُ الحركات حيث لا خلافَ فيه في رواية حفص: يُرسم خاناتٍ في الشرح كما في
 * التصميم. وما فيه أوجهٌ (المتّصل والمنفصل والعارض واللين…) لا يُرسم له
 * عددٌ واحد، فلا يُعلَّم القارئُ ما ليس مقطوعًا به.
 */
function fixedHarakat(label: string): number | null {
  const l = label.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '');
  if (/لازم/.test(l) && !/لين/.test(l)) return 6;
  if (/طبيعي|البدل|الصلة الصغرى|العوض/.test(l)) return 2;
  if (/^غنة (الإخفاء|الإدغام|الإقلاب)/.test(l)) return 2;
  return null;
}

/* ---------------- صفحة الدرس ---------------- */

type Tab = 'explain' | 'examples' | 'practice';

function LessonDetail({ chapter, lesson, onBack }: { chapter: LessonChapter; lesson: Lesson; onBack: () => void }) {
  const [tab, setTab] = useState<Tab>('explain');
  const surahs = useTahqiq((s) => s.surahs);
  const surahCache = useTahqiq((s) => s.surahCache);
  const riwayah = useTahqiq((s) => s.riwayah);
  const tempo = useTahqiq((s) => s.tempo);
  const style = useTahqiq((s) => s.recitationStyle);
  const choice = useTahqiq((s) => s.referenceChoice);
  const selectSurah = useTahqiq((s) => s.selectSurah);
  const selectAyah = useTahqiq((s) => s.selectAyah);
  const setScope = useTahqiq((s) => s.setScope);
  const setActiveTab = useTahqiq((s) => s.setActiveTab);
  const { reciter } = resolveReciter(riwayah, tempo, style, choice);

  const [playing, setPlaying] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stop = () => {
    audioRef.current?.pause();
    audioRef.current = null;
    setPlaying(null);
  };
  useEffect(() => () => stop(), []);

  /** يُسمع المثالُ بصوت القارئ المعتمد — من المسار نفسه الذي يستعمله «اسمع الآية» */
  const play = (i: number, ex: LessonExample) => {
    stop();
    const urls = ayahAudioUrls(reciter, ex.surah, ex.ayah, globalAyahNumber(surahs, ex.surah, ex.ayah));
    if (!urls.length) return;
    setPlaying(i);
    const start = (k: number) => {
      if (k >= urls.length) {
        setPlaying(null);
        return;
      }
      const el = new Audio(urls[k]);
      audioRef.current = el;
      el.onended = () => {
        if (audioRef.current === el) audioRef.current = null;
        setPlaying(null);
      };
      el.onerror = () => start(k + 1);
      void el.play().catch(() => start(k + 1));
    };
    start(0);
  };

  /** يفتح الآيةَ في التمرين ليتلوها القارئ ويُقاس عليها الحكم */
  const practiceOn = (ex: LessonExample) => {
    stop();
    setScope('ayah');
    selectSurah(ex.surah);
    selectAyah(ex.ayah);
    setActiveTab('recite');
  };

  const tone = CHAPTER_TONE[chapter.id] ?? 'tafkhim';
  const pos = chapter.lessons.findIndex((l) => l.label === lesson.label);
  const harakat = fixedHarakat(lesson.label);
  const first = lesson.examples[0];
  const ayahText = first ? surahAyahText(surahCache, first.surah, first.ayah) : null;

  return (
    <div className="fade-up">
      <ScreenHeader
        eyebrow={`${chapter.title} · الدرس ${arabicDigits(pos + 1)} من ${arabicDigits(chapter.lessons.length)}`}
        title={lesson.label}
        onBack={onBack}
      />
      <div className="mx-auto flex max-w-[640px] flex-col gap-3.5">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { id: 'explain', label: 'الشرح' },
            { id: 'examples', label: 'الشواهد' },
            { id: 'practice', label: 'التمرين' },
          ]}
        />

        {tab === 'explain' ? (
          <div className="flex flex-col gap-3">
            <div className="card flex flex-col gap-3 p-[18px]">
              <p className="m-0 text-[15px] leading-[1.9] text-slate-100">{lesson.note || 'لا شرحَ مسجَّلٌ لهذا الحكم بعد.'}</p>
              {first ? (
                <div className={`rule-${tone} rounded-[18px] p-3 text-center`}>
                  <span className="font-quran text-[36px] leading-[1.8] text-slate-100">{first.word}</span>
                </div>
              ) : null}
              {harakat ? (
                <div className="grid grid-cols-6 gap-1.5" role="img" aria-label={`${arabicDigits(harakat)} حركات`}>
                  {Array.from({ length: 6 }, (_, k) => (
                    <span key={k} className={`h-2.5 rounded-[5px] ${k < harakat ? `rule-${tone} lesson-bar` : 'seg'}`} />
                  ))}
                </div>
              ) : null}
            </div>
            <p className="m-0 text-[13px] leading-[1.7] text-slate-300">
              الشواهد مستخرجةٌ من المصحف بالمحرّك نفسه الذي يقيس تلاوتك، فما تراه هنا هو ما يُقاس عليك.
            </p>
          </div>
        ) : null}

        {tab === 'examples' ? (
          <div className="flex flex-col gap-2">
            {lesson.examples.map((ex, i) => (
              <div key={`${ex.surah}:${ex.ayah}:${i}`} className="card flex items-center gap-3 px-3.5 py-2.5">
                <button type="button" onClick={() => practiceOn(ex)} className="flex min-w-0 flex-1 flex-col text-start" aria-label={`تمرَّن على ${ex.surahName} الآية ${ex.ayah}`}>
                  <span className="font-quran text-[24px] leading-[1.6] text-slate-100">{ex.word}</span>
                  <span className="text-[12px] text-slate-500">
                    {plain(ex.surahName)} · {arabicDigits(ex.ayah)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => (playing === i ? stop() : play(i, ex))}
                  aria-label={playing === i ? 'إيقاف الاستماع' : 'استمع'}
                  className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-ink-950 text-brand-700 [.theme-night_&]:text-slate-100"
                >
                  {playing === i ? (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                      <rect x="6" y="5" width="4" height="14" rx="1" />
                      <rect x="14" y="5" width="4" height="14" rx="1" />
                    </svg>
                  ) : (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden className="ltr:-scale-x-100">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  )}
                </button>
              </div>
            ))}
          </div>
        ) : null}

        {tab === 'practice' ? (
          <div className="card flex flex-col gap-3 p-[18px]">
            <span className="text-[15px] font-bold text-slate-100">تمرينٌ بصوتك، لا اختيارٌ من متعدّد</span>
            <p className="m-0 text-[14px] leading-[1.8] text-slate-300">
              اقرأ الآيةَ التي فيها الحكم، فيقيس التطبيق مقداره في صوتك ويقول لك: أقصّرتَ أم أوفيت.
            </p>
            {first ? (
              <>
                <p className="verse-tint m-0 rounded-2xl p-2 text-center font-quran text-[21px] leading-[2.1] text-slate-100">
                  {ayahText ?? first.word}
                </p>
                <span className="text-center text-[12px] text-slate-500">
                  من {plain(first.surahName)} · {arabicDigits(first.ayah)}
                </span>
              </>
            ) : null}
          </div>
        ) : null}

        {first ? (
          <button type="button" onClick={() => practiceOn(first)} className="btn gap-2">
            <IconMic className="h-5 w-5" /> تمرَّن الآن
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** «سورة البقرة» ← «البقرة» */
const plain = (name: string) => name.replace(/^سورة\s+/, '');

/** نصُّ الآية إن كانت سورتُها محمَّلة — وإلّا عُرضت الكلمةُ الشاهدُ وحدها */
function surahAyahText(cache: Record<number, SurahData | undefined>, surah: number, ayah: number): string | null {
  const a = cache[surah]?.ayahs.find((x) => x.numberInSurah === ayah);
  return a?.text ?? null;
}
