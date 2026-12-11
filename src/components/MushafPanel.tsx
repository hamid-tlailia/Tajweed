'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { BASMALA_WORDS } from '@/lib/quran';
import { analyzeWords } from '@/lib/tajweed';
import { useTahqiq } from '@/store';
import { useAyahAudio } from './ReciterListen';
import { arabicDigits } from './ornaments';
import { ruleFamily } from './RuleBadges';
import { Segmented } from './ui';

/**
 * ٠٣ — المصحف، كما في لوحة «المصحف · قراءة الآية» من «نور» حرفيًّا:
 *
 *   ترويسة: زرُّ رجوعٍ أبيض ٤٤، واسمُ السورة بخطّ المصحف ٢٤، وتحته «مكّيّة · ٧
 *   آيات · رواية حفص»، ورقاقةُ ما اجتزتَه منها («٧/٧ ✓»).
 *   مقطعان: «آية واحدة · السورة كاملة».
 *   بطاقةُ النصّ: البسملةُ في الوسط بالأخضر، ثم النصُّ متّصلًا مضبوطًا (٢١ بكسل)،
 *   وأرقامُ الآيات دوائرُ صغيرة، والآيةُ المختارة مُبرَزةٌ بالنعناعيّ ورقمُها
 *   مملوء — وما سواها باهتٌ في وضع «آية واحدة». وتحتها أحكامُ الآية رقاقاتٍ.
 *   بطاقةُ القارئ: زرُّ تشغيلٍ داكنٌ ٤٨، و«اسمعها قبل أن تقرأ · القارئ»، وشريطُ تقدّم.
 *   ثم زرٌّ عريض: «اقرأ الآية ٧ الآن».
 *
 * إضاءةُ الكلمة الجارية مع صوت القارئ **بأزمنته المقيسة** من `refCache` —
 * فإن لم تُقَس بعدُ لم تُضَأ كلمةٌ ولم يُدَّعَ تزامنٌ.
 */

const CLEAN = /[ ⁠‌﻿]/g;
const ayahWords = (text: string) =>
  text
    .replace(CLEAN, '')
    .split(/\s+/)
    .filter((w) => /[ء-يٱ]/.test(w));

/** البسملة كما تُكتب فوق السور (عدا الفاتحة — فهي آيتُها الأولى — والتوبة) */
const BASMALA = BASMALA_WORDS.join(' ');

export default function MushafPanel() {
  const data = useTahqiq((s) => s.surahCache[s.selectedSurahId] ?? null);
  const selectedAyah = useTahqiq((s) => s.selectedAyah);
  const selectAyah = useTahqiq((s) => s.selectAyah);
  const scope = useTahqiq((s) => s.scope);
  const setScope = useTahqiq((s) => s.setScope);
  const go = useTahqiq((s) => s.setActiveTab);
  const progress = useTahqiq((s) => s.progress);
  const riwayah = useTahqiq((s) => s.riwayah);
  const tempo = useTahqiq((s) => s.tempo);
  const fontScale = useTahqiq((s) => s.quranFontScale);
  const refCache = useTahqiq((s) => s.refCache);
  const style = useTahqiq((s) => s.recitationStyle);
  const choice = useTahqiq((s) => s.referenceChoice);

  const { state, atMs, play, stop, available, reciterName } = useAyahAudio();
  const playing = state === 'playing';
  const selRef = useRef<HTMLSpanElement | null>(null);

  const recs = progress[`${data?.id ?? 0}:${riwayah}`] ?? {};
  const ayahs = data?.ayahs ?? [];
  const passed = Object.values(recs).filter((r) => r?.passed).length;

  // تمريرُ الآية المختارة إلى الرؤية عند تغيّرها
  useEffect(() => {
    selRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [selectedAyah, data?.id]);

  const sel = ayahs.find((a) => a.numberInSurah === selectedAyah) ?? null;
  const selWords = useMemo(() => (sel ? ayahWords(sel.text) : []), [sel]);

  // أحكامُ الآية المختارة: أوّلُ حكمٍ من كلّ عائلة (مدّ · غنّة · تفخيم …) — كرقاقات اللوحة
  const ruleChips = useMemo(() => {
    if (!selWords.length) return [] as [string, string][];
    const seen = new Map<string, string>();
    for (const tj of analyzeWords(selWords, riwayah, tempo)) {
      for (const r of tj.rules) {
        const fam = ruleFamily(r.label);
        if (fam && !seen.has(fam)) seen.set(fam, r.label);
      }
    }
    return [...seen.entries()].slice(0, 4);
  }, [selWords, riwayah, tempo]);

  // أزمنةُ القارئ المقيسة لكلمات الآية المختارة (إن وُجدت) — للإضاءة وشريط التقدّم
  const [refWords, setRefWords] = useState<{ startMs: number; endMs: number }[] | null>(null);
  useEffect(() => {
    let alive = true;
    void import('@/lib/reciter').then(({ resolveReciter }) => {
      if (!alive || !data) return;
      const { reciter } = resolveReciter(riwayah, tempo, style, choice);
      const ref = refCache[`${data.id}:${selectedAyah}:${reciter.id}`];
      setRefWords(ref && ref.words.length === selWords.length ? ref.words : null);
    });
    return () => {
      alive = false;
    };
  }, [data, selectedAyah, refCache, riwayah, tempo, style, choice, selWords.length]);

  if (!data) {
    return (
      <div className="fade-up mx-auto flex max-w-[640px] flex-col gap-3.5">
        <h1 className="m-0 pt-2 text-[28px] font-bold text-slate-100">المصحف</h1>
        <div className="card p-5 text-center text-[14px] text-slate-500">
          لم تُحمَّل السورةُ بعد.
          <button type="button" onClick={() => go('surahs')} className="btn mt-3 w-full">
            اختر سورة
          </button>
        </div>
      </div>
    );
  }

  const one = scope === 'ayah';
  const curWord = playing && refWords ? refWords.findIndex((w) => atMs >= w.startMs && atMs < w.endMs) : -1;
  const totalMs = refWords?.length ? refWords[refWords.length - 1].endMs : 0;
  const barPct = playing && totalMs ? Math.min(100, Math.round((100 * atMs) / totalMs)) : 0;
  const n = data.meta.numberOfAyahs;
  const showBasmala = data.id !== 1 && data.id !== 9;
  const qPx = (px: number) => `${Math.round(px * fontScale)}px`;

  const numCircle = (k: number, on: boolean) => (
    <span
      className={`mx-0.5 inline-block rounded-full px-1.5 py-0.5 align-middle font-en text-[11px] leading-none ${
        on ? 'bg-brand-500 text-white' : 'border border-brand-500/30 text-brand-500'
      }`}
      dir="ltr"
    >
      {k}
    </span>
  );

  const ayahButton = (k: number, on: boolean, cls: string, body: ReactNode) => (
    <span
      ref={on ? selRef : undefined}
      role="button"
      tabIndex={0}
      onClick={() => selectAyah(k)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectAyah(k);
        }
      }}
      aria-current={on ? 'true' : undefined}
      aria-label={`الآية ${k}`}
      className={`cursor-pointer transition-colors ${cls}`}
    >
      {body}
    </span>
  );

  return (
    <div className="fade-up mx-auto flex max-w-[640px] flex-col gap-3.5">
      {/* الترويسة */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => go('surahs')}
          aria-label="رجوع"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-ink-900 text-slate-100"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="m9 6 6 6-6 6" />
          </svg>
        </button>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-quran text-[24px] leading-[1.3] text-slate-100">{data.meta.name}</span>
          <span className="text-[12px] text-slate-500">
            {data.meta.revelationType === 'Meccan' ? 'مكّيّة' : 'مدنيّة'} · {arabicDigits(n)} {n >= 3 && n <= 10 ? 'آيات' : 'آية'} · رواية حفص
          </span>
        </div>
        <span className="chip shrink-0 bg-brand-50 text-brand-500">
          {arabicDigits(passed)}/{arabicDigits(n)}
          {passed >= n ? ' ✓' : ''}
        </span>
      </div>

      <Segmented
        value={scope}
        onChange={setScope}
        options={[
          { id: 'ayah', label: 'آية واحدة' },
          { id: 'surah', label: 'السورة كاملة' },
        ]}
      />

      {/* بطاقةُ النصّ */}
      <div className="card flex flex-col gap-1.5 px-[18px] pb-3.5 pt-[18px]">
        {showBasmala ? (
          <div className="text-center font-quran leading-[1.8] text-brand-500" style={{ fontSize: qPx(20) }}>
            {BASMALA}
          </div>
        ) : null}
        <p className="m-0 max-h-[52vh] overflow-y-auto text-justify font-quran" style={{ fontSize: qPx(21), lineHeight: 2 }} dir="rtl">
          {ayahs.map((a) => {
            const k = a.numberInSurah;
            const on = k === selectedAyah;
            // الكلمةُ الجارية مع صوت القارئ تُضاء في الآية المختارة وحدها
            const body = on
              ? selWords.map((w, i) => (
                  <span key={i} className={i === curWord ? 'text-brand-500 underline decoration-2 underline-offset-[10px]' : ''}>
                    {w}
                    {i < selWords.length - 1 ? ' ' : ''}
                  </span>
                ))
              : a.text.replace(CLEAN, '').trim();
            // الفاتحة: آيتُها الأولى هي البسملة — تُكتب في الوسط بالأخضر كما في اللوحة
            if (data.id === 1 && k === 1) {
              return (
                <span key={k} className="block text-center text-brand-500" style={{ fontSize: qPx(20), lineHeight: 1.8 }}>
                  {ayahButton(k, on, on && one ? 'rounded-[10px] bg-brand-50 px-1' : '', body)} {numCircle(k, on && one)}
                </span>
              );
            }
            const cls = on && one ? 'rounded-[10px] bg-brand-50 px-1 py-0.5 text-brand-700' : one ? 'text-[#7A8A85]' : 'text-slate-100';
            return (
              <span key={k}>
                {ayahButton(k, on, cls, body)} {numCircle(k, on && one)}{' '}
              </span>
            );
          })}
        </p>
        {one && ruleChips.length ? (
          <div className="flex flex-wrap gap-1.5 border-t border-ink-800 pt-1.5">
            {ruleChips.map(([fam, label]) => (
              <span key={fam} className={`chip rule-${fam}`}>
                {label}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      {/* بطاقةُ القارئ */}
      <div className="card flex items-center gap-3 px-3.5 py-3">
        <button
          type="button"
          onClick={playing || state === 'loading' ? stop : play}
          disabled={!available}
          aria-label={playing ? 'إيقاف' : 'استمع'}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-0 bg-brand-700 text-white disabled:opacity-45"
        >
          {playing ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="#fff" aria-hidden>
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="#fff" aria-hidden>
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
        </button>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="truncate text-[14px] font-semibold text-slate-100">
            {playing
              ? `يُتلى الآن · ${reciterName}`
              : state === 'loading'
                ? 'يُجلب صوت القارئ…'
                : state === 'error'
                  ? 'تعذّر جلب صوت القارئ'
                  : `اسمعها قبل أن تقرأ · ${reciterName}`}
          </span>
          <div className="seg h-1 overflow-hidden rounded-[9px]">
            {playing && !totalMs ? (
              <div className="h-full w-full animate-pulse rounded-[9px] bg-brand-500/50" />
            ) : (
              <div className="h-full rounded-[9px] bg-brand-500 transition-[width] duration-150" style={{ width: `${barPct}%` }} />
            )}
          </div>
        </div>
      </div>

      <button type="button" onClick={() => go('recite')} className="btn w-full">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
        </svg>
        {one ? `اقرأ الآية ${arabicDigits(selectedAyah)} الآن` : 'اقرأ السورة الآن'}
      </button>
    </div>
  );
}
