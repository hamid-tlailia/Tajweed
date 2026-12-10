'use client';

import { useEffect, useState } from 'react';
import { lessonCount, loadLessons, type LessonLibrary } from '@/lib/lessons';
import { arabicDigits } from '@/lib/corpus';
import { useTahqiq } from '@/store';
import type { AppScreen } from '@/lib/types';
import { ScreenHeader, Toggle } from './ui';

const L = {
  ar: {
    learnTitle: 'التعلّم',
    moreTitle: 'المزيد',
    academy: 'أكاديمية التجويد',
    loading: 'تُجلب…',
    lessons: (n: number) => `${n} درسًا بشواهدها من المصحف`,
    articulation: 'التدريب على المخارج',
    articulationSub: 'مخرجُ كلّ حرف وصفاتُه، وكلماتٌ تتلوها فيه',
    memorize: 'الحفظ والمراجعة',
    memorizeSub: 'ما أتقنتَه، وما استحقّ المراجعة',
    reports: 'تقارير أدائك',
    reportsSub: (n: number) => (n ? `${n} جلسة تسميع` : 'تبدأ بأوّل تسميع'),
    settings: 'الإعدادات',
    settingsSub: 'الرواية والمرتبة والسماع والخطّ واللغة',
    help: 'المساعدة والتعريف',
    helpSub: 'كيف يعمل التطبيق، ومصادرُ أحكامه',
    learnHint: 'تعلَّم القواعد بسهولةٍ وتطبيقٍ عمليّ',
    moreHint: 'أدواتُ التطبيق وإعداداتُه',
    learnSection: 'أقسام التعلّم',
    tools: 'الأدوات',
    look: 'المظهر والخصوصية',
    lookHint: 'تُحفظ على جهازك وحده',
    nightOn: 'الوضع الليلي: مُشغَّل',
    nightOff: 'الوضع الليلي: مُطفأ',
    nightSub: 'زمرّديٌّ داكنٌ مريحٌ للقراءة ليلًا',
    language: 'English',
    languageSub: 'Switch the interface to English',
    privacy: 'الخصوصية',
    privacySub: 'صوتُك يُحلَّل على جهازك ولا يُرفَع إلى الإنترنت',
  },
  en: {
    learnTitle: 'Learn',
    moreTitle: 'More',
    academy: 'Tajweed academy',
    loading: 'Loading…',
    lessons: (n: number) => `${n} lessons with examples from the Mushaf`,
    articulation: 'Articulation practice',
    articulationSub: 'Where each letter comes from, with words to recite',
    memorize: 'Memorize & review',
    memorizeSub: 'What you have mastered, and what is due for review',
    reports: 'Your reports',
    reportsSub: (n: number) => (n ? `${n} recitation sessions` : 'Starts with your first recitation'),
    settings: 'Settings',
    settingsSub: 'Riwayah, pace, listening, font and language',
    help: 'Help & about',
    helpSub: 'How the app works, and where its rules come from',
    learnHint: 'Learn the rules simply, with practice',
    moreHint: 'App tools and settings',
    learnSection: 'Learning',
    tools: 'Tools',
    look: 'Appearance & privacy',
    lookHint: 'Saved on this device only',
    nightOn: 'Night mode: on',
    nightOff: 'Night mode: off',
    nightSub: 'Deep emerald, easy on the eyes at night',
    language: 'العربية',
    languageSub: 'التبديل إلى الواجهة العربية',
    privacy: 'Privacy',
    privacySub: 'Your voice is analysed on your device and never uploaded',
  },
};

/** لونُ الباب كما في التصميم (للعرض وحده) */
export const CHAPTER_TONE: Record<string, string> = {
  noon: 'ghunna',
  meem: 'ghunna',
  madd: 'madd',
  raa: 'tafkhim',
  tafkhim: 'tafkhim',
  letters: 'qalqala',
  waqf: 'idgham',
};

/** «٣ دروس» و«١٢ درسًا» — تمييزُ العدد كما في التصميم */
export function lessonsLabel(n: number): string {
  if (n === 1) return 'درسٌ واحد';
  if (n === 2) return 'درسان';
  return `${arabicDigits(n)} ${n >= 3 && n <= 10 ? 'دروس' : 'درسًا'}`;
}

/**
 * قسما «التعلّم» و«المزيد» — صفحتا فهرسٍ تفتحان الشاشاتِ الداخلية.
 * وكلُّ صفٍّ فيهما يفتح شاشةً حقيقيّة، ولا يوجد زرٌّ شكليّ.
 */
export default function MorePanel({ section }: { section: 'learn' | 'more' }) {
  const go = useTahqiq((s) => s.setActiveTab);
  const theme = useTahqiq((s) => s.theme);
  const setTheme = useTahqiq((s) => s.setTheme);
  const lang = useTahqiq((s) => s.lang);
  const setLang = useTahqiq((s) => s.setLang);
  const sessions = useTahqiq((s) => s.sessions);
  const setLessonChapter = useTahqiq((s) => s.setLessonChapter);
  const [lessons, setLessons] = useState<number | null>(null);
  const [lib, setLib] = useState<LessonLibrary | null>(null);
  const tx = L[lang];

  useEffect(() => {
    let alive = true;
    void loadLessons().then((v) => {
      if (!alive) return;
      setLessons(lessonCount(v));
      setLib(v);
    });
    return () => {
      alive = false;
    };
  }, []);


  if (section === 'learn') {
    const chapters = lib?.chapters ?? [];
    return (
      <div className="fade-up">
        <ScreenHeader title={tx.learnTitle} />
        <div className="mx-auto flex max-w-[640px] flex-col gap-3.5">
          <div className="grid grid-cols-2 gap-2.5">
            {/* أكاديمية التجويد: البطاقةُ الداكنة */}
            <button
              type="button"
              onClick={() => {
                setLessonChapter(null);
                go('academy');
              }}
              className="flex min-h-[132px] flex-col gap-2.5 rounded-[24px] bg-[#062E25] p-4 text-start text-white"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0B5D47] text-[#F2C46B]">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M2 9l10-5 10 5-10 5z" />
                  <path d="M6 11v5c3 2 9 2 12 0v-5" />
                </svg>
              </span>
              <span className="text-[16px] font-bold">{tx.academy}</span>
              <span className="text-[12px] text-[#A7C7BC]">
                {lib
                  ? lang === 'en'
                    ? `${chapters.length} chapters · ${lessons} lessons with Mushaf examples`
                    : `${arabicDigits(chapters.length)} أبواب · ${arabicDigits(lessons ?? 0)} درسًا بشواهد من المصحف`
                  : tx.loading}
              </span>
            </button>
            {/* مخارج الحروف */}
            <button type="button" onClick={() => go('articulation')} className="card flex min-h-[132px] flex-col gap-2.5 p-4 text-start text-slate-100">
              <span className="rule-ikhfa flex h-10 w-10 items-center justify-center rounded-xl font-quran text-[24px]">ض</span>
              <span className="text-[16px] font-bold">{lang === 'en' ? 'Articulation' : 'مخارج الحروف'}</span>
              <span className="text-[12px] text-slate-500">{lang === 'en' ? 'Where each letter comes from' : 'مخرجُ كلّ حرف وصفاتُه'}</span>
            </button>
          </div>

          <span className="mt-1 text-[15px] font-bold text-slate-100">{lang === 'en' ? 'Academy chapters' : 'أبواب الأكاديمية'}</span>
          <div className="flex flex-col gap-2">
            {lib == null
              ? [0, 1, 2, 3, 4, 5, 6].map((k) => <div key={k} className="card h-[68px] animate-pulse" />)
              : chapters.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setLessonChapter(c.id);
                      go('academy');
                    }}
                    className="card flex items-center gap-3 px-3.5 py-3 text-start text-slate-100"
                  >
                    <span className={`rule-${CHAPTER_TONE[c.id] ?? 'tafkhim'} flex h-11 w-11 flex-none items-center justify-center rounded-[14px] font-quran text-[24px]`}>
                      {c.letter}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                      <span className="text-[15px] font-semibold">{c.title.replace(/^أحكام (النون|الميم|الوقف)/, '$1')}</span>
                      <span className="truncate text-[12px] text-slate-500">{c.hint}</span>
                    </span>
                    <span className="text-[12px] font-semibold text-slate-300">{lessonsLabel(c.lessons.length)}</span>
                  </button>
                ))}
          </div>
        </div>
      </div>
    );
  }

  const marks: Record<string, { mark: string; tone: string }> = {
    reports: { mark: '٪', tone: 'rule-idgham' },
    memorize: { mark: '✓', tone: 'rule-ikhfa' },
    settings: { mark: '•••', tone: 'rule-tafkhim' },
    help: { mark: '؟', tone: 'rule-qalqala' },
  };
  const moreRows: { id: AppScreen; title: string; sub: string }[] = [
    { id: 'reports', title: tx.reports, sub: lang === 'en' ? 'Your progress and what needs practice' : 'تطوّرك وأكثر ما يحتاج تدريبًا' },
    { id: 'memorize', title: tx.memorize, sub: tx.memorizeSub },
    { id: 'settings', title: tx.settings, sub: lang === 'en' ? 'Riwayah, pace, listening and font' : 'الرواية والمرتبة والسماع والخطّ' },
    { id: 'help', title: tx.help, sub: tx.helpSub },
  ];

  return (
    <div className="fade-up">
      <ScreenHeader title={tx.moreTitle} />
      <div className="mx-auto flex max-w-[640px] flex-col gap-3.5">
        <div className="card overflow-hidden">
          {moreRows.map((r, k) => (
            <button
              key={r.id}
              type="button"
              onClick={() => go(r.id)}
              className={`flex min-h-12 w-full items-center gap-3 px-4 py-3.5 text-start text-slate-100 ${k < moreRows.length - 1 ? 'border-b border-ink-800' : ''}`}
            >
              <span className={`${marks[r.id].tone} flex h-10 w-10 flex-none items-center justify-center rounded-xl font-bold`}>{marks[r.id].mark}</span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-[15px] font-semibold">{r.title}</span>
                <span className="text-[12px] text-slate-500">{r.sub}</span>
              </span>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden className="flex-none text-slate-600 ltr:-scale-x-100">
                <path d="m15 6-6 6 6 6" />
              </svg>
            </button>
          ))}
        </div>

        <span className="text-[15px] font-bold text-slate-100">{lang === 'en' ? 'Appearance & language' : 'المظهر واللغة'}</span>
        <div className="card px-4 py-1.5">
          <div className="flex min-h-14 items-center justify-between gap-3 border-b border-ink-800">
            <span className="flex flex-col">
              <span className="text-[15px] font-semibold text-slate-100">{lang === 'en' ? 'Night mode' : 'الوضع الليلي'}</span>
              <span className="text-[12px] text-slate-500">{lang === 'en' ? 'Deep green, easy on the eyes at night' : 'أخضرُ داكنٌ مريحٌ للقراءة ليلًا'}</span>
            </span>
            <Toggle on={theme === 'night'} onChange={(v) => setTheme(v ? 'night' : 'day')} label={lang === 'en' ? 'Night mode' : 'الوضع الليلي'} />
          </div>
          <div className="flex min-h-14 items-center justify-between gap-3">
            <span className="text-[15px] font-semibold text-slate-100">{lang === 'en' ? 'Language' : 'اللغة'}</span>
            <div className="seg flex rounded-xl p-[3px]" role="radiogroup" aria-label={lang === 'en' ? 'Language' : 'اللغة'}>
              {(['ar', 'en'] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  role="radio"
                  aria-checked={lang === l}
                  onClick={() => setLang(l)}
                  className={`rounded-[9px] px-3 py-1.5 text-[13px] font-semibold ${l === 'en' ? 'font-en' : ''} ${lang === l ? 'bg-ink-900 text-slate-100' : 'text-slate-300'}`}
                >
                  {l === 'ar' ? 'العربية' : 'English'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 rounded-[18px] bg-brand-50 p-3.5 text-[13px] leading-relaxed text-brand-500">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden className="flex-none">
            <rect x="5" y="11" width="14" height="10" rx="2" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
          {tx.privacySub}
        </div>
      </div>
    </div>
  );
}
