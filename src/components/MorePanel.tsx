'use client';

import { useEffect, useState } from 'react';
import { lessonCount, loadLessons } from '@/lib/lessons';
import { useTahqiq } from '@/store';
import type { AppScreen } from '@/lib/types';
import { LuChart, LuGraduation, LuInfo, LuMoon, LuSettings, LuShield, LuStar, LuSun, LuTarget } from './icons';
import { ListRow, ScreenHeader, SectionTitle } from './ui';

/**
 * قسما «التعلّم» و«المزيد» — صفحتا فهرسٍ تفتحان الشاشاتِ الداخلية.
 * وكلُّ صفٍّ فيهما يفتح شاشةً حقيقيّة، ولا يوجد زرٌّ شكليّ.
 */
export default function MorePanel({ section }: { section: 'learn' | 'more' }) {
  const go = useTahqiq((s) => s.setActiveTab);
  const theme = useTahqiq((s) => s.theme);
  const setTheme = useTahqiq((s) => s.setTheme);
  const sessions = useTahqiq((s) => s.sessions);
  const [lessons, setLessons] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    void loadLessons().then((v) => alive && setLessons(lessonCount(v)));
    return () => {
      alive = false;
    };
  }, []);

  const learn: { id: AppScreen; title: string; sub: string; icon: React.ReactNode }[] = [
    { id: 'academy', title: 'أكاديمية التجويد', sub: lessons == null ? 'تُجلب…' : `${lessons} درسًا بشواهدها من المصحف`, icon: <LuGraduation className="h-5 w-5" /> },
    { id: 'articulation', title: 'التدريب على المخارج', sub: 'مخرجُ كلّ حرف وصفاتُه، وكلماتٌ تتلوها فيه', icon: <LuTarget className="h-5 w-5" /> },
    { id: 'memorize', title: 'الحفظ والمراجعة', sub: 'ما أتقنتَه، وما استحقّ المراجعة', icon: <LuStar className="h-5 w-5" /> },
  ];

  const more: { id: AppScreen; title: string; sub: string; icon: React.ReactNode }[] = [
    { id: 'reports', title: 'تقارير أدائك', sub: sessions.length ? `${sessions.length} جلسة تسميع` : 'تبدأ بأوّل تسميع', icon: <LuChart className="h-5 w-5" /> },
    { id: 'settings', title: 'الإعدادات', sub: 'الرواية والمرتبة والسماع والخطّ', icon: <LuSettings className="h-5 w-5" /> },
    { id: 'help', title: 'المساعدة والتعريف', sub: 'كيف يعمل التطبيق، ومصادرُ أحكامه', icon: <LuInfo className="h-5 w-5" /> },
  ];

  const rows = section === 'learn' ? learn : more;

  return (
    <div className="fade-up">
      <ScreenHeader title={section === 'learn' ? 'التعلّم' : 'المزيد'} />
      <div className="mx-auto max-w-[640px] space-y-3">
        <SectionTitle hint={section === 'learn' ? 'تعلَّم القواعد بسهولةٍ وتطبيقٍ عمليّ' : 'أدواتُ التطبيق وإعداداتُه'}>
          {section === 'learn' ? 'أقسام التعلّم' : 'الأدوات'}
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
            <SectionTitle hint="تُحفظ على جهازك وحده">المظهر والخصوصية</SectionTitle>
            <ul className="space-y-2">
              <li>
                <ListRow
                  icon={theme === 'night' ? <LuMoon className="h-5 w-5" /> : <LuSun className="h-5 w-5" />}
                  title={theme === 'night' ? 'الوضع الليلي: مُشغَّل' : 'الوضع الليلي: مُطفأ'}
                  sub="أخضرُ داكنٌ مريحٌ للقراءة ليلًا"
                  onClick={() => setTheme(theme === 'night' ? 'day' : 'night')}
                />
              </li>
              <li>
                <ListRow
                  icon={<LuShield className="h-5 w-5" />}
                  title="الخصوصية"
                  sub="صوتُك يُحلَّل على جهازك ولا يُرفَع إلى الإنترنت"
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
