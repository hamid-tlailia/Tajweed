'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { loadLessons, type Lesson, type LessonChapter, type LessonExample, type LessonLibrary } from '@/lib/lessons';
import { ayahAudioUrls, globalAyahNumber, resolveReciter } from '@/lib/reciter';
import { useTahqiq } from '@/store';
import { LuGraduation } from './icons';
import { Badge, Button, Card, IconPause, IconPlay, ListRow, Panel, ScreenHeader, SectionTitle } from './ui';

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

  if (failed) {
    return (
      <Panel title="دروس التجويد" subtitle="تعذّر جلب المكتبة">
        <p className="text-[12px] leading-relaxed text-slate-300">
          تعذّر جلبُ ملفّ الدروس. تحقّق من الاتصال مرّةً واحدة، ثم تعمل المكتبةُ بعدها دون إنترنت.
        </p>
      </Panel>
    );
  }
  if (!lib) {
    return (
      <Panel title="دروس التجويد" subtitle="تُجلب المكتبة…">
        <div className="space-y-2.5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-2xl bg-ink-850" />
          ))}
        </div>
      </Panel>
    );
  }

  const total = lib.chapters.reduce((n, c) => n + c.lessons.length, 0);
  const examples = lib.chapters.reduce((n, c) => n + c.lessons.reduce((m, l) => m + l.examples.length, 0), 0);

  return (
    <div className="fade-up">
      <ScreenHeader title="أكاديمية التجويد" onBack={() => setActiveTab('learn')} />

      <div className="mx-auto max-w-[640px]">
      <div className="mb-4 overflow-hidden rounded-3xl border border-brand-700/60 bg-gradient-to-b from-brand-800 to-brand-900 p-5 text-sand shadow-raise">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gold-400/20 text-gold-300">
          <LuGraduation className="h-6 w-6" />
        </span>
        <p className="mt-3 font-brand text-[20px] font-bold leading-tight text-sand">تعلَّم أحكامَ التجويد بشواهدها</p>
        <p className="mt-1.5 text-[12px] leading-relaxed text-sand/80">
          {lib.chapters.length} أبواب · {total} درسًا · {examples} شاهدًا قرآنيًّا
        </p>
      </div>

      <Card tone="brand" className="mb-4">
        <p className="text-[11.5px] leading-relaxed text-slate-200">
          شواهدُ هذه المكتبة <b className="text-brand-500">مستخرجةٌ من المصحف نفسه</b> بمحرّك الأحكام الذي يُحكم به
          على تلاوتك — لا منقولةً من كتاب. فما تراه هنا هو عينُ ما يُقاس عليك في التمرين.
        </p>
      </Card>

      <div className="space-y-5">
        {lib.chapters.map((c) => (
          <section key={c.id}>
            <SectionTitle hint={c.hint}>{c.title}</SectionTitle>
            <ul className="space-y-2">
              {c.lessons.map((l) => (
                <li key={l.label}>
                  <ListRow
                    icon={c.letter}
                    title={l.label}
                    sub={`${l.examples.length} شواهد · ${l.examples[0]?.surahName ?? ''}`}
                    onClick={() => setOpen({ chapter: c, lesson: l })}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <p className="mt-5 text-[10px] leading-relaxed text-slate-500">
        بُنيت المكتبة في {lib.built} من {lib.scanned} آية. المصدر: {lib.source}.
      </p>
      </div>
    </div>
  );
}

/* ---------------- صفحة الدرس ---------------- */

type Tab = 'explain' | 'examples' | 'practice';

function LessonDetail({ chapter, lesson, onBack }: { chapter: LessonChapter; lesson: Lesson; onBack: () => void }) {
  const [tab, setTab] = useState<Tab>('explain');
  const surahs = useTahqiq((s) => s.surahs);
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

  const TABS: { id: Tab; label: string }[] = [
    { id: 'explain', label: 'الشرح' },
    { id: 'examples', label: 'أمثلة' },
    { id: 'practice', label: 'تمارين' },
  ];

  return (
    <div className="fade-up">
      <ScreenHeader title={lesson.label} onBack={onBack} action={<Badge tone="gold">{chapter.letter}</Badge>} />
      <div className="mx-auto max-w-[640px]">
      <p className="mb-3 text-center text-[11px] text-slate-400">
        {chapter.title} · {lesson.examples.length} شواهد
      </p>

      {/* تبويبات الدرس */}
      <div role="tablist" aria-label="أقسام الدرس" className="mb-4 grid grid-cols-3 gap-1.5 rounded-2xl border border-line bg-ink-850 p-1.5">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-3 py-2 text-[12px] font-semibold transition ${
              tab === t.id ? 'bg-brand-500 text-ink-900 shadow-raise' : 'text-slate-300 hover:bg-ink-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'explain' ? (
        <Card tone="brand">
          <p className="font-quran text-[19px] leading-loose text-brand-500">{lesson.label}</p>
          <p className="mt-2.5 text-[13px] leading-loose text-slate-200">{lesson.note || 'لا شرحَ مسجَّلٌ لهذا الحكم بعد.'}</p>
          {lesson.examples[0] ? (
            <>
              <div className="rule-gold my-3.5" />
              <p className="text-[10.5px] text-slate-400">مثالٌ منه:</p>
              <p className="mt-1.5 font-quran text-[26px] leading-loose text-slate-100">{lesson.examples[0].word}</p>
              <p className="mt-0.5 text-[10.5px] text-slate-400">
                {lesson.examples[0].surahName} — الآية {lesson.examples[0].ayah}
              </p>
            </>
          ) : null}
        </Card>
      ) : null}

      {tab === 'examples' ? (
        <ul className="space-y-2.5">
          {lesson.examples.map((ex, i) => (
            <li key={`${ex.surah}:${ex.ayah}:${i}`}>
              <Card className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => (playing === i ? stop() : play(i, ex))}
                  aria-label={playing === i ? 'إيقاف الاستماع' : `اسمع ${ex.surahName} الآية ${ex.ayah}`}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-brand-500/50 bg-brand-500/10 text-brand-500 transition hover:bg-brand-500/20"
                >
                  {playing === i ? <IconPause className="h-5 w-5" /> : <IconPlay className="h-5 w-5" />}
                </button>
                <div className="min-w-0 flex-1">
                  <p className="font-quran text-[24px] leading-tight text-slate-100">{ex.word}</p>
                  <p className="mt-0.5 text-[10.5px] text-slate-400">
                    {ex.surahName} — الآية {ex.ayah}
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => practiceOn(ex)}>
                  تمرَّن
                </Button>
              </Card>
            </li>
          ))}
        </ul>
      ) : null}

      {tab === 'practice' ? (
        <div className="space-y-3">
          <Card tone="gold">
            <p className="text-[12.5px] leading-relaxed text-slate-200">
              تمرينُ هذا الحكم ليس اختيارًا من متعدّد: <b className="text-brand-500">اقرأ الآيةَ التي فيه</b> فيقيس
              التطبيقُ مقدارَه في صوتك بالمحرّك نفسه، ويقول لك أقصَّرتَ أم أوفيت.
            </p>
          </Card>
          <ul className="space-y-2">
            {lesson.examples.map((ex, i) => (
              <li key={`p${i}`}>
                <ListRow
                  icon={chapter.letter}
                  title={<span className="font-quran text-[19px]">{ex.word}</span>}
                  sub={`${ex.surahName} — الآية ${ex.ayah}`}
                  left={
                    <Button variant="primary" size="sm" onClick={() => practiceOn(ex)}>
                      اقرأها الآن
                    </Button>
                  }
                />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      </div>
    </div>
  );
}
