'use client';

import type { ComponentType } from 'react';
import type { AppSection } from '@/lib/types';
import { PASS_SCORE, SECTION_OF } from '@/lib/types';
import { useTahqiq } from '@/store';
import { LuBook, LuGraduation, LuHome, LuMic, LuMore, type IconProps } from './icons';

/** الأقسام الخمسة — وهي وحدَها ما يظهر في الشريط */
const SECTIONS: { id: AppSection; label: string; Icon: ComponentType<IconProps> }[] = [
  { id: 'home', label: 'الرئيسية', Icon: LuHome },
  { id: 'mushaf', label: 'المصحف', Icon: LuBook },
  { id: 'recite', label: 'التلاوة', Icon: LuMic },
  { id: 'learn', label: 'التعلّم', Icon: LuGraduation },
  { id: 'more', label: 'المزيد', Icon: LuMore },
];

/**
 * الشريطُ السفلي — ثابتٌ في كلّ الشاشات.
 *
 * والقسمُ المضيءُ **مشتقٌّ من الشاشة الجارية** (SECTION_OF) لا مكتوبٌ يدويًّا:
 * فصفحةُ النتيجة تُبرز «التلاوة»، وصفحةُ الدرس تُبرز «التعلّم»، والإعداداتُ
 * تُبرز «المزيد» — ولا تبقى «الرئيسية» مضيئةً والمستعملُ في غيرها.
 */
export default function TabBar() {
  const screen = useTahqiq((s) => s.activeTab);
  const go = useTahqiq((s) => s.setActiveTab);
  const result = useTahqiq((s) => s.result);
  const processing = useTahqiq((s) => s.processing);
  const progress = useTahqiq((s) => s.progress);
  const recording = useTahqiq((s) => s.recording);
  const surahId = useTahqiq((s) => s.selectedSurahId);
  const riwayah = useTahqiq((s) => s.riwayah);
  const data = useTahqiq((s) => s.surahCache[s.selectedSurahId] ?? null);

  const active: AppSection = SECTION_OF[screen] ?? 'home';
  const recs = progress[`${surahId}:${riwayah}`] ?? {};
  const passed = Object.values(recs).filter((r) => r.passed).length;
  const total = data?.meta.numberOfAyahs ?? 0;

  return (
    <nav
      aria-label="التنقّل الرئيس"
      className="fixed inset-x-0 bottom-0 z-40 bg-brand-700 shadow-dock"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      {/* خطٌّ ذهبيٌّ رفيع يعلو الشريط */}
      <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-l from-transparent via-gold-500/70 to-transparent" />

      <div className="mx-auto grid max-w-[560px] grid-cols-5 px-1 py-1.5 sm:max-w-[640px]">
        {SECTIONS.map((t) => {
          const on = active === t.id;
          const hint =
            t.id === 'recite' && (processing || result)
              ? processing
                ? '…'
                : result && result.overallScore >= PASS_SCORE
                  ? '✓'
                  : '!'
              : t.id === 'mushaf' && total
                ? `${passed}/${total}`
                : null;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => go(t.id)}
              aria-current={on ? 'page' : undefined}
              className="group relative flex min-w-0 flex-col items-center gap-1 rounded-2xl px-1 py-1.5 transition"
            >
              {/* خلفيّةُ القسم النشط — انتقالٌ ناعم */}
              <span
                aria-hidden
                className={`absolute inset-x-1 inset-y-0.5 rounded-2xl bg-gold-500/[0.16] ring-1 ring-gold-500/40 transition-all duration-300 ${
                  on ? 'scale-100 opacity-100' : 'scale-90 opacity-0'
                }`}
              />
              <span className="relative">
                <t.Icon className={`h-[22px] w-[22px] transition-colors duration-300 ${on ? 'text-gold-500' : 'text-sand/55'}`} />
                {t.id === 'recite' && recording ? (
                  <span className="live-dot absolute -end-1 -top-0.5 h-2 w-2 rounded-full bg-danger-500 ring-2 ring-brand-700" />
                ) : null}
                {hint ? (
                  <span
                    className={`absolute -end-3 -top-2 rounded-md px-1 py-px font-brand text-[8.5px] font-semibold leading-none ring-2 ring-brand-700 ${
                      hint === '✓'
                        ? 'bg-mint-400 text-brand-700'
                        : hint === '!'
                          ? 'bg-warn-400 text-brand-700'
                          : 'bg-brand-800 text-sand/80'
                    }`}
                  >
                    {hint}
                  </span>
                ) : null}
              </span>
              <span
                className={`relative whitespace-nowrap text-[10px] font-semibold transition-colors duration-300 sm:text-[11px] ${
                  on ? 'text-gold-500' : 'text-sand/55'
                }`}
              >
                {t.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
