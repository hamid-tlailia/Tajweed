'use client';

import { useMemo, useState } from 'react';
import { useTahqiq } from '@/store';
import { LuStar } from './icons';
import { arabicDigits } from './ornaments';

type Filter = 'all' | 'juz' | 'fav';

/**
 * ٠٢ — اختيار السورة.
 *
 * القائمةُ كاملةٌ (١١٤)، ببحثٍ بالاسم أو الرقم، وتصفيةٍ بالجزء الأخير
 * وبالمفضَّلة. والسورُ التي اجتزتَ آياتِها كلَّها تُعلَّم بعلامةٍ خضراء —
 * من تقدّمك المحفوظ لا من رقمٍ مُختلق.
 */
export default function SurahPicker() {
  const surahs = useTahqiq((s) => s.surahs);
  const selected = useTahqiq((s) => s.selectedSurahId);
  const selectSurah = useTahqiq((s) => s.selectSurah);
  const go = useTahqiq((s) => s.setActiveTab);
  const progress = useTahqiq((s) => s.progress);
  const riwayah = useTahqiq((s) => s.riwayah);
  const favorites = useTahqiq((s) => s.favorites);
  const toggleFavorite = useTahqiq((s) => s.toggleFavorite);

  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const list = useMemo(() => {
    const norm = (t: string) => t.replace(/[ً-ٰٟـ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه');
    const needle = norm(q.trim());
    return surahs.filter((s) => {
      if (filter === 'fav' && !favorites.includes(s.id)) return false;
      // «الجزء»: آخرُ ثلاثين سورة (جزء عمّ) — أكثرُ ما يُتمرَّن عليه
      if (filter === 'juz' && s.id < 78) return false;
      if (!needle) return true;
      return norm(s.name).includes(needle) || String(s.id) === needle || norm(s.englishName ?? '').includes(needle);
    });
  }, [surahs, q, filter, favorites]);

  const doneOf = (id: number, total: number) => {
    const recs = progress[`${id}:${riwayah}`] ?? {};
    const passed = Object.values(recs).filter((r) => r.passed).length;
    return { passed, done: total > 0 && passed >= total };
  };

  const segs: { id: Filter; label: string }[] = [
    { id: 'all', label: 'الكل' },
    { id: 'juz', label: 'جزء عمّ' },
    { id: 'fav', label: 'المفضّلة' },
  ];

  return (
    <div className="fade-up mx-auto flex max-w-[640px] flex-col gap-3.5">
      <h1 className="m-0 pt-2 text-[28px] font-bold text-slate-100">المصحف</h1>

      {/* البحث: حقلٌ أبيض ٥٢ بزوايا ١٦ */}
      <label className="flex h-[52px] items-center gap-2.5 rounded-2xl bg-ink-900 px-3.5 text-slate-500">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <span className="sr-only">البحث</span>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value.slice(0, 40))}
          placeholder="ابحث باسم السورة أو رقمها"
          maxLength={40}
          className="h-full min-w-0 flex-1 border-0 bg-transparent text-[16px] text-slate-100 outline-none placeholder:text-slate-500"
        />
      </label>

      {/* المرشّحات: أقراصٌ مستديرة، والمختارُ داكن */}
      <div className="flex gap-2">
        {segs.map((sg) => (
          <button
            key={sg.id}
            type="button"
            onClick={() => setFilter(sg.id)}
            aria-pressed={filter === sg.id}
            className={`h-10 rounded-full border-0 px-[18px] text-[14px] font-semibold transition ${
              filter === sg.id ? 'bg-brand-700 text-white' : 'seg text-slate-100'
            }`}
          >
            {sg.label}
          </button>
        ))}
      </div>

      {/* القائمة */}
      {list.length ? (
        <ul className="m-0 flex list-none flex-col gap-2 p-0 pb-2">
          {list.map((s) => {
            const sel = s.id === selected;
            const { passed, done } = doneOf(s.id, s.numberOfAyahs);
            const fav = favorites.includes(s.id);
            const n = s.numberOfAyahs;
            return (
              <li key={s.id} className={`card flex min-h-[48px] items-center gap-3.5 px-3.5 py-3 ${sel ? 'ring-2 ring-brand-500/40' : ''}`}>
                <button
                  type="button"
                  onClick={() => {
                    selectSurah(s.id);
                    go('mushaf');
                  }}
                  className="flex min-w-0 flex-1 items-center gap-3.5 text-start"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-950 font-en text-[14px] font-semibold text-brand-500">
                    {s.id}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate font-quran text-[22px] leading-[1.3] text-slate-100">{s.name.replace(/^\S+\s+/, '')}</span>
                    <span className="text-[12px] text-slate-500">
                      {s.revelationType === 'Meccan' ? 'مكّيّة' : 'مدنيّة'} · {arabicDigits(n)} {n >= 3 && n <= 10 ? 'آيات' : 'آية'}
                    </span>
                  </span>
                  {passed ? (
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] ${
                        done ? 'bg-brand-50 font-bold text-brand-600' : 'bg-ink-950 font-semibold text-slate-300'
                      }`}
                    >
                      {arabicDigits(passed)}/{arabicDigits(n)}
                    </span>
                  ) : null}
                </button>
                <button
                  type="button"
                  onClick={() => toggleFavorite(s.id)}
                  aria-label={fav ? 'أزلها من المفضّلة' : 'أضفها إلى المفضّلة'}
                  aria-pressed={fav}
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${fav ? 'text-gold-500' : 'text-slate-600 hover:text-gold-500'}`}
                >
                  <LuStar className="h-[18px] w-[18px]" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="card m-0 p-8 text-center text-[13px] text-slate-500">لا سورةَ بهذا الاسم — جرّب اسمًا آخر أو رقمَ السورة.</p>
      )}
    </div>
  );
}
