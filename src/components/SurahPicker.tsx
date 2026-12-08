'use client';

import { useMemo, useState } from 'react';
import { PASS_SCORE } from '@/lib/types';
import { useTahqiq } from '@/store';
import { LuCheck, LuChevronLeft, LuPlay, LuSearch, LuStar } from './icons';
import { Button, ScreenHeader, Segmented } from './ui';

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

  return (
    <div className="fade-up">
      <ScreenHeader title="اختر السورة" onBack={() => go('home')} />

      <div className="mx-auto max-w-[640px] space-y-3">
        {/* البحث */}
        <div className="flex items-center gap-2 rounded-2xl border border-line bg-ink-900 px-3.5 shadow-panel">
          <LuSearch className="h-4.5 w-4.5 shrink-0 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ابحث عن سورة…"
            aria-label="ابحث عن سورة"
            className="h-12 w-full bg-transparent text-[13px] text-slate-100 outline-none placeholder:text-slate-400"
          />
          {q ? (
            <button type="button" onClick={() => setQ('')} aria-label="مسح البحث" className="text-[11px] text-slate-400">
              مسح
            </button>
          ) : null}
        </div>

        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { id: 'all', label: 'الكل' },
            { id: 'juz', label: 'جزء عمّ' },
            { id: 'fav', label: `المفضّلة${favorites.length ? ` (${favorites.length})` : ''}` },
          ]}
        />

        {/* القائمة */}
        {list.length ? (
          <ul className="space-y-2 pb-2">
            {list.map((s) => {
              const sel = s.id === selected;
              const { passed, done } = doneOf(s.id, s.numberOfAyahs);
              const fav = favorites.includes(s.id);
              return (
                <li key={s.id}>
                  <div
                    className={`flex items-center gap-3 rounded-2xl border p-2.5 shadow-panel transition ${
                      sel ? 'border-gold-500/60 bg-gold-500/[0.09]' : 'border-line bg-ink-900'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleFavorite(s.id)}
                      aria-label={fav ? `أزل ${s.name} من المفضّلة` : `أضف ${s.name} إلى المفضّلة`}
                      aria-pressed={fav}
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                        fav ? 'text-gold-300' : 'text-slate-400 hover:text-gold-300'
                      }`}
                    >
                      <LuStar className="h-5 w-5" />
                    </button>

                    <button type="button" onClick={() => selectSurah(s.id)} className="flex min-w-0 flex-1 items-center gap-3 text-start">
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate font-quran text-[17px] text-slate-100">{s.name}</span>
                          {done ? <LuCheck className="h-4 w-4 shrink-0 text-mint-400" /> : null}
                        </span>
                        <span className="mt-0.5 block text-[10.5px] text-slate-400">
                          {s.numberOfAyahs} آية
                          {passed ? ` · اجتزت ${passed}` : ''}
                        </span>
                      </span>
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-brand text-[13px] font-bold ${
                          sel ? 'bg-brand-500 text-sand' : 'border border-gold-500/40 bg-gold-500/10 text-brand-500'
                        }`}
                        dir="ltr"
                      >
                        {s.id}
                      </span>
                    </button>

                    {sel ? (
                      <button
                        type="button"
                        onClick={() => go('mushaf')}
                        aria-label={`افتح ${s.name}`}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-brand-500"
                      >
                        <LuChevronLeft className="h-5 w-5" />
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-2xl border border-line bg-ink-900 p-8 text-center text-[12px] text-slate-400">
            لا سورةَ بهذا الاسم — جرّب اسمًا آخر أو رقمَ السورة.
          </p>
        )}

        {/* زرُّ البدء */}
        <div className="sticky bottom-[88px] pt-1">
          <Button size="lg" className="w-full" onClick={() => go('mushaf')}>
            <LuPlay className="h-[18px] w-[18px]" /> افتح المصحف وابدأ
          </Button>
        </div>
      </div>
    </div>
  );
}
