'use client';

import type { ComponentType } from 'react';
import type { AppSection } from '@/lib/types';
import { PASS_SCORE, SECTION_OF } from '@/lib/types';
import type { I18nKey } from '@/lib/i18n';
import { useT } from '@/lib/use-t';
import { useTahqiq } from '@/store';
import { LuBook, LuGraduation, LuHome, LuMic, LuMore, type IconProps } from './icons';

/** الأقسامُ الخمسة — وهي وحدَها ما يظهر في الشريط، والتلاوةُ في وسطها */
const SECTIONS: { id: AppSection; label: I18nKey; Icon: ComponentType<IconProps> }[] = [
  { id: 'home', label: 'nav.home', Icon: LuHome },
  { id: 'mushaf', label: 'nav.mushaf', Icon: LuBook },
  { id: 'recite', label: 'nav.recite', Icon: LuMic },
  { id: 'learn', label: 'nav.learn', Icon: LuGraduation },
  { id: 'more', label: 'nav.more', Icon: LuMore },
];

/**
 * الشريطُ السفلي في تصميم «نور»: بطاقةٌ بيضاءُ عائمةٌ فوق الأرضيّة بحوافَّ واسعة،
 * وفي وسطها زرُّ ميكروفونٍ زمرّديٌّ مرتفعٌ هو المدخلُ إلى التلاوة.
 *
 * والقسمُ المضيءُ **مشتقٌّ من الشاشة الجارية** (SECTION_OF) لا مكتوبٌ يدويًّا:
 * فصفحةُ النتيجة تُبرز «التلاوة»، وصفحةُ الدرس تُبرز «التعلّم»، والإعداداتُ
 * تُبرز «المزيد».
 */
export default function TabBar() {
  const t = useT();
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

  const reciteHint = processing ? '…' : result ? (result.overallScore >= PASS_SCORE ? '✓' : '!') : null;

  return (
    <nav
      aria-label={t('nav.label')}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4"
      style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 14px)' }}
    >
      <div className="pointer-events-auto relative mx-auto grid h-[70px] max-w-[560px] grid-cols-5 items-stretch rounded-3xl border border-line bg-ink-900/95 px-1 shadow-dock backdrop-blur-md sm:max-w-[600px]">
        {SECTIONS.map((s) => {
          const on = active === s.id;
          const label = t(s.label);

          if (s.id === 'recite') {
            return (
              <div key={s.id} className="relative flex flex-col items-center justify-end pb-2">
                <button
                  type="button"
                  onClick={() => go('recite')}
                  aria-current={on ? 'page' : undefined}
                  aria-label={recording ? t('nav.recordingAria') : t('nav.reciteAria')}
                  className={`absolute -top-5 flex h-[62px] w-[62px] items-center justify-center rounded-full bg-brand-500 text-white shadow-raise ring-4 ring-ink-950 transition duration-200 hover:bg-brand-600 active:scale-95 focus-visible:outline-none focus-visible:ring-gold-500 ${
                    recording ? 'mic-pulse' : ''
                  }`}
                >
                  <s.Icon className="h-[26px] w-[26px]" />
                  {reciteHint ? (
                    <span
                      className={`absolute -end-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-brand text-[10px] font-bold leading-none ring-2 ring-ink-900 ${
                        reciteHint === '✓' ? 'bg-mint-400 text-white' : reciteHint === '!' ? 'bg-gold-500 text-brand-100' : 'bg-ink-800 text-slate-300'
                      }`}
                    >
                      {reciteHint}
                    </span>
                  ) : null}
                </button>
                <span className={`text-[11px] font-semibold ${on ? 'text-brand-500' : 'text-slate-500'}`}>{label}</span>
              </div>
            );
          }

          const hint = s.id === 'mushaf' && total ? `${passed}/${total}` : null;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => go(s.id)}
              aria-current={on ? 'page' : undefined}
              className="group relative flex min-w-0 flex-col items-center justify-center gap-1 rounded-2xl transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/60"
            >
              <span
                className={`relative flex h-8 w-14 items-center justify-center rounded-full transition-all duration-200 ${
                  on ? 'bg-brand-50 text-brand-500' : 'text-slate-500 group-hover:text-slate-300'
                }`}
              >
                <s.Icon className="h-[22px] w-[22px]" />
                {hint ? (
                  <span
                    dir="ltr"
                    className="absolute -end-1.5 -top-1.5 rounded-full bg-ink-900 px-1.5 py-px font-brand text-[9px] font-semibold leading-tight text-slate-400 ring-1 ring-line"
                  >
                    {hint}
                  </span>
                ) : null}
              </span>
              <span
                className={`whitespace-nowrap text-[11px] font-semibold transition-colors duration-200 ${
                  on ? 'text-brand-500' : 'text-slate-500'
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
