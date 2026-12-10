'use client';

import { useEffect, useState } from 'react';
import { lessonCount, loadLessons } from '@/lib/lessons';
import { useTahqiq } from '@/store';
import type { AppScreen } from '@/lib/types';
import { LuChart, LuGraduation, LuInfo, LuMoon, LuSettings, LuShield, LuStar, LuSun, LuTarget } from './icons';
import { ListRow, ScreenHeader, SectionTitle } from './ui';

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
  const [lessons, setLessons] = useState<number | null>(null);
  const tx = L[lang];

  useEffect(() => {
    let alive = true;
    void loadLessons().then((v) => alive && setLessons(lessonCount(v)));
    return () => {
      alive = false;
    };
  }, []);

  const learn: { id: AppScreen; title: string; sub: string; icon: React.ReactNode }[] = [
    { id: 'academy', title: tx.academy, sub: lessons == null ? tx.loading : tx.lessons(lessons), icon: <LuGraduation className="h-5 w-5" /> },
    { id: 'articulation', title: tx.articulation, sub: tx.articulationSub, icon: <LuTarget className="h-5 w-5" /> },
    { id: 'memorize', title: tx.memorize, sub: tx.memorizeSub, icon: <LuStar className="h-5 w-5" /> },
  ];

  const more: { id: AppScreen; title: string; sub: string; icon: React.ReactNode }[] = [
    { id: 'reports', title: tx.reports, sub: tx.reportsSub(sessions.length), icon: <LuChart className="h-5 w-5" /> },
    { id: 'settings', title: tx.settings, sub: tx.settingsSub, icon: <LuSettings className="h-5 w-5" /> },
    { id: 'help', title: tx.help, sub: tx.helpSub, icon: <LuInfo className="h-5 w-5" /> },
  ];

  const rows = section === 'learn' ? learn : more;

  return (
    <div className="fade-up">
      <ScreenHeader title={section === 'learn' ? tx.learnTitle : tx.moreTitle} />
      <div className="mx-auto max-w-[640px] space-y-3">
        <SectionTitle hint={section === 'learn' ? tx.learnHint : tx.moreHint}>
          {section === 'learn' ? tx.learnSection : tx.tools}
        </SectionTitle>
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.id}>
              <ListRow icon={r.icon} title={r.title} sub={r.sub} onClick={() => go(r.id)} />
            </li>
          ))}
        </ul>

        {section === 'more' ? (
          <>
            <SectionTitle hint={tx.lookHint}>{tx.look}</SectionTitle>
            <ul className="space-y-2">
              <li>
                <ListRow
                  icon={theme === 'night' ? <LuMoon className="h-5 w-5" /> : <LuSun className="h-5 w-5" />}
                  title={theme === 'night' ? tx.nightOn : tx.nightOff}
                  sub={tx.nightSub}
                  onClick={() => setTheme(theme === 'night' ? 'day' : 'night')}
                />
              </li>
              <li>
                <ListRow
                  icon={<span className="font-brand text-[14px] font-bold">{lang === 'en' ? 'ع' : 'A'}</span>}
                  title={tx.language}
                  sub={tx.languageSub}
                  onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
                />
              </li>
              <li>
                <ListRow
                  icon={<LuShield className="h-5 w-5" />}
                  title={tx.privacy}
                  sub={tx.privacySub}
                  onClick={() => go('help')}
                />
              </li>
            </ul>
          </>
        ) : null}
      </div>
    </div>
  );
}
