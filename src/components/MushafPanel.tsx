'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { PASS_SCORE } from '@/lib/types';
import { useTahqiq } from '@/store';
import { useAyahAudio } from './ReciterListen';
import { LuPause, LuPlay, LuSettings, LuSkipBack, LuSkipFwd, LuSquare, LuMic } from './icons';
import { arabicDigits, AyahMarker, MushafPageFrame, QuranHeader } from './ornaments';
import { Button, ScreenHeader } from './ui';

/**
 * ٠٣ — المصحف.
 *
 * نصُّ السورة بالرسم العثماني كما في `quran.json` (بتشكيله وعلاماته وأرقام
 * آياته)، واختيارُ الآية منه بالنقر، وسماعُها بصوت القارئ المعتمد مع **إضاءة
 * الكلمة الجارية بأزمنته المقيسة** — لا بمؤقِّت: الأزمنةُ من `refCache` الذي
 * قاسه المحرّكُ نفسه، فإن لم تُقَس بعدُ لم تُضَأ كلمةٌ ولم يُدَّعَ تزامنٌ.
 */
export default function MushafPanel() {
  const data = useTahqiq((s) => s.surahCache[s.selectedSurahId] ?? null);
  const selectedAyah = useTahqiq((s) => s.selectedAyah);
  const selectAyah = useTahqiq((s) => s.selectAyah);
  const scope = useTahqiq((s) => s.scope);
  const setScope = useTahqiq((s) => s.setScope);
  const go = useTahqiq((s) => s.setActiveTab);
  const progress = useTahqiq((s) => s.progress);
  const riwayah = useTahqiq((s) => s.riwayah);
  const fontScale = useTahqiq((s) => s.quranFontScale);

  const { state, atMs, play, stop, available, reciterName } = useAyahAudio();
  const playing = state === 'playing';
  const rowRef = useRef<HTMLLIElement | null>(null);

  const recs = progress[`${data?.id ?? 0}:${riwayah}`] ?? {};
  const ayahs = data?.ayahs ?? [];

  // تمريرُ الآية المختارة إلى الرؤية عند تغيّرها
  useEffect(() => {
    rowRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [selectedAyah, data?.id]);

  const step = (d: number) => {
    const i = ayahs.findIndex((a) => a.numberInSurah === selectedAyah);
    const next = ayahs[Math.min(ayahs.length - 1, Math.max(0, i + d))];
    if (next) selectAyah(next.numberInSurah);
  };

  if (!data) {
    return (
      <div className="fade-up">
        <ScreenHeader title="المصحف" sub="اختر سورةً أولًا" action={<button onClick={() => go('surahs')} aria-label="اختر السورة" className="text-sand/80"><LuSettings className="h-5 w-5" /></button>} />
        <p className="py-16 text-center text-[13px] text-slate-400">لم تُحمَّل السورةُ بعد.</p>
      </div>
    );
  }

  return (
    <div className="fade-up">
      <ScreenHeader
        title={data.meta.name}
        sub={scope === 'surah' ? 'السورة كاملة' : `آية ${selectedAyah} من ${data.meta.numberOfAyahs}`}
        onBack={() => go('surahs')}
        action={
          <button type="button" onClick={() => go('settings')} aria-label="الإعدادات" className="text-sand/80 transition hover:text-sand">
            <LuSettings className="h-5 w-5" />
          </button>
        }
      />

      <div className="mx-auto max-w-[640px] space-y-3">
        {/* نطاقُ التمرين */}
        <div className="flex items-center justify-center gap-1.5 rounded-2xl border border-line bg-ink-850 p-1.5">
          {(['ayah', 'surah'] as const).map((sc) => (
            <button
              key={sc}
              type="button"
              onClick={() => setScope(sc)}
              aria-pressed={scope === sc}
              className={`flex-1 rounded-xl px-3 py-2 text-[11.5px] font-semibold transition ${
                scope === sc ? 'bg-brand-500 text-sand shadow-raise' : 'text-slate-300 hover:bg-ink-800'
              }`}
            >
              {sc === 'ayah' ? 'آية واحدة' : 'السورة كاملة'}
            </button>
          ))}
        </div>

        {/* لوحُ المصحف — بإطاره وزخارفه وعنوانِ السورة ووردةِ رقم الآية */}
        <MushafPageFrame>
          <QuranHeader
            name={data.meta.name}
            meta={`${data.meta.revelationType === 'Meccan' ? 'مكّيّة' : 'مدنيّة'} — ${arabicDigits(data.meta.numberOfAyahs)} آية`}
            showBasmala={data.id !== 1 && data.id !== 9}
            fontPx={Math.round(18 * fontScale)}
          />
          <ul className="max-h-[46vh] overflow-y-auto px-1" dir="rtl">
            {ayahs.map((a) => {
              const on = a.numberInSurah === selectedAyah;
              const rec = recs[a.numberInSurah];
              return (
                <li
                  key={a.numberInSurah}
                  ref={on ? rowRef : null}
                  className={`rounded-2xl px-2.5 py-2 transition ${on ? 'bg-gold-500/[0.14] ring-1 ring-gold-500/45' : ''}`}
                >
                  <button type="button" onClick={() => selectAyah(a.numberInSurah)} className="block w-full text-start">
                    <span
                      className={`font-quran leading-[2.2] ${on ? 'text-slate-50' : 'text-slate-200'}`}
                      style={{ fontSize: `${Math.round(21 * fontScale)}px` }}
                    >
                      {a.text.replace(/[\u00a0\u2060\u200c\ufeff]/g, '').trim()}{' '}
                      <AyahMarker n={a.numberInSurah} size={Math.round(26 * fontScale)} tone={rec?.passed ? 'mint' : 'gold'} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </MushafPageFrame>

        {/* الاستماع إلى القارئ المعتمد */}
        <div className="rounded-3xl border border-line bg-ink-900 p-3.5 shadow-panel">
          <div className="flex items-center justify-between gap-2">
            <p className="min-w-0 truncate text-[11px] text-slate-400">
              القارئ: <span className="text-brand-600">{reciterName}</span>
            </p>
            <p className="shrink-0 text-[10.5px] text-slate-400">
              {playing ? 'جارٍ الاستماع…' : state === 'loading' ? 'جارٍ الجلب…' : state === 'error' ? 'تعذّر الجلب' : 'اسمعها قبل أن تقرأ'}
            </p>
          </div>

          <div className="mt-3 flex items-center justify-center gap-5">
            <button type="button" onClick={() => step(-1)} aria-label="الآية السابقة" className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-300 transition hover:bg-ink-800">
              <LuSkipBack className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={playing || state === 'loading' ? stop : play}
              disabled={!available}
              aria-label={playing ? 'إيقاف' : 'استمع'}
              className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-500 text-sand shadow-raise transition hover:bg-brand-600 disabled:opacity-45"
            >
              {playing ? <LuPause className="h-6 w-6" /> : state === 'loading' ? <LuSquare className="h-5 w-5" /> : <LuPlay className="h-6 w-6" />}
            </button>
            <button type="button" onClick={() => step(1)} aria-label="الآية التالية" className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-300 transition hover:bg-ink-800">
              <LuSkipFwd className="h-5 w-5" />
            </button>
          </div>

          <SyncedWords atMs={atMs} playing={playing} />
        </div>

        <Button size="lg" className="w-full" onClick={() => go('recite')}>
          <LuMic className="h-[18px] w-[18px]" /> ابدأ التلاوة
        </Button>
      </div>
    </div>
  );
}

/**
 * كلماتُ الآية تُضاء مع صوت القارئ — **بأزمنته المقيسة** من `refCache`.
 * وإن لم تُقَس بعدُ لم تُضَأ كلمةٌ ولم يُدَّعَ تزامن.
 */
function SyncedWords({ atMs, playing }: { atMs: number; playing: boolean }) {
  const data = useTahqiq((s) => s.surahCache[s.selectedSurahId] ?? null);
  const selectedAyah = useTahqiq((s) => s.selectedAyah);
  const scope = useTahqiq((s) => s.scope);
  const refCache = useTahqiq((s) => s.refCache);
  const riwayah = useTahqiq((s) => s.riwayah);
  const tempo = useTahqiq((s) => s.tempo);
  const style = useTahqiq((s) => s.recitationStyle);
  const choice = useTahqiq((s) => s.referenceChoice);
  const fontScale = useTahqiq((s) => s.quranFontScale);

  const words = useMemo(() => {
    if (!data) return [];
    const a = data.ayahs.find((x) => x.numberInSurah === selectedAyah);
    if (!a) return [];
    return a.text.replace(/[ ⁠‌﻿]/g, '').split(/\s+/).filter((w) => /[ء-ي]/.test(w));
  }, [data, selectedAyah]);

  const [refWords, setRefWords] = useState<{ startMs: number; endMs: number }[] | null>(null);
  useEffect(() => {
    let alive = true;
    void import('@/lib/reciter').then(({ resolveReciter }) => {
      if (!alive || !data) return;
      const { reciter } = resolveReciter(riwayah, tempo, style, choice);
      const ref = refCache[`${data.id}:${selectedAyah}:${reciter.id}`];
      setRefWords(ref && ref.words.length === words.length ? ref.words : null);
    });
    return () => {
      alive = false;
    };
  }, [data, selectedAyah, refCache, riwayah, tempo, style, choice, words.length]);

  if (!words.length || scope === 'surah') return null;
  const cur = playing && refWords ? refWords.findIndex((w) => atMs >= w.startMs && atMs < w.endMs) : -1;

  return (
    <div className="mt-3 border-t border-line pt-3">
      <div className="flex flex-wrap justify-center gap-x-2 gap-y-1.5" dir="rtl">
        {words.map((w, i) => {
          const rw = refWords?.[i];
          const done = playing && rw ? atMs >= rw.endMs : false;
          const on = i === cur;
          return (
            <span
              key={i}
              className={`font-quran leading-[1.9] transition-[color,opacity] duration-300 ${
                on ? 'text-brand-600' : done ? 'text-slate-100' : refWords && playing ? 'text-slate-400/60' : 'text-slate-200'
              }`}
              style={{ fontSize: `${Math.round(19 * fontScale)}px` }}
            >
              {w}
            </span>
          );
        })}
      </div>
      {!refWords ? (
        <p className="mt-2 text-center text-[10px] leading-relaxed text-slate-400">
          أزمنةُ القارئ لهذه الآية لم تُقَس بعد — فلا تُضاء كلمةٌ مع صوته، ولا نُظهر تزامنًا لم يُقَس.
        </p>
      ) : null}
    </div>
  );
}
