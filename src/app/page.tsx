'use client';

import { useEffect } from 'react';
import AlignmentConsole from '@/components/AlignmentConsole';
import Header from '@/components/Header';
import HelpPanel from '@/components/HelpPanel';
import HomePanel from '@/components/HomePanel';
import LessonsPanel from '@/components/LessonsPanel';
import ModelPanel from '@/components/ModelPanel';
import ReciterGate from '@/components/ReciterGate';
import RecorderPanel from '@/components/RecorderPanel';
import ReportsPanel from '@/components/ReportsPanel';
import RiwayahPanel from '@/components/RiwayahPanel';
import SurahBrowser from '@/components/SurahBrowser';
import Splash from '@/components/Splash';
import TabBar from '@/components/TabBar';
import { Collapsible } from '@/components/ui';
import { useTahqiq } from '@/store';

export default function Home() {
  const init = useTahqiq((s) => s.init);
  const surahsStatus = useTahqiq((s) => s.surahsStatus);
  const activeTab = useTahqiq((s) => s.activeTab);
  const scope = useTahqiq((s) => s.scope);
  const selectedAyah = useTahqiq((s) => s.selectedAyah);
  const surahName = useTahqiq((s) => s.surahCache[s.selectedSurahId]?.meta.name ?? '');
  const pickHint = surahName ? (scope === 'surah' ? `${surahName} — السورة كاملة` : `${surahName} — الآية ${selectedAyah}`) : 'اختر السورة';

  useEffect(() => {
    void init();
  }, [init]);

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <Splash />
      <div className="sticky top-0 z-40">
        <Header />
      </div>
      <main className="mx-auto w-full max-w-[1500px] flex-1 px-4 py-6 sm:px-5">
        {surahsStatus === 'error' ? (
          <div className="rounded-2xl border border-danger-500/40 bg-danger-500/10 p-8 text-center">
            <p className="font-quran text-xl text-danger-300">
              تعذّر تحميل فهرس السور — تحقق من الاتصال بالشبكة ثم أعد تحميل الصفحة.
            </p>
          </div>
        ) : (
          <>
            {activeTab === 'home' ? (
              <div className="mx-auto max-w-2xl">
                <HomePanel />
              </div>
            ) : null}
            {activeTab === 'practice' ? (
              /* الميكروفونُ أوّلًا: لوحتا الاختيار تُطويان فيبقى ما تقرؤه وزرُّ
                 التسجيل في شاشةٍ واحدة. (كان الزرُّ يقع بعد ٢١٦٤ بكسلًا.) */
              <div className="space-y-4">
                <RecorderPanel />
                <Collapsible title="اختيار السورة والآية" hint={pickHint}>
                  <SurahBrowser />
                </Collapsible>
                <Collapsible title="القارئ المرجعي" hint="من يُقاس إليه ضبطُك، وسماعُ الآية منه">
                  <ReciterGate />
                </Collapsible>
              </div>
            ) : null}
            {activeTab === 'lessons' ? (
              <div className="mx-auto max-w-2xl">
                <LessonsPanel />
              </div>
            ) : null}
            {activeTab === 'reports' || activeTab === 'progress' ? (
              <div className="mx-auto max-w-2xl">
                <ReportsPanel />
              </div>
            ) : null}
            {activeTab === 'settings' ? (
              <div className="mx-auto max-w-2xl space-y-5">
                <RiwayahPanel />
                <ModelPanel />
              </div>
            ) : null}
            {activeTab === 'help' ? (
              <div className="mx-auto max-w-2xl">
                <HelpPanel />
              </div>
            ) : null}
            {activeTab === 'result' ? <AlignmentConsole /> : null}
          </>
        )}
      </main>
      <footer
        className="mt-auto border-t border-line py-5 text-center text-[11px] leading-relaxed text-slate-500"
        style={{ paddingBottom: 'calc(92px + env(safe-area-inset-bottom, 0px))' }}
      >
        <span className="rule-gold mx-auto mb-4 block max-w-[220px]" />
        <span className="font-quran text-[15px] text-brand-500">تَحَقُّق</span>
        <span className="mx-1.5 text-gold-400">·</span>
        تجويدٌ أذكى .. لتلاوةٍ أجمل
        <br />
        يحلّل معالجٌ ذكي صوتَك على جهازك دون أن يُرفَع إلى الإنترنت · أداةُ تمرين لا تُغني عن أستاذ التجويد
        والمُقرئين · نصّ المصحف: الرسم العثماني — AlQuran Cloud · الأحكام: رواية حفص عن عاصم
      </footer>
      {/* شريط التبويب السفلي — فوتر الملاحة الثابت */}
      {surahsStatus !== 'error' ? <TabBar /> : null}
    </div>
  );
}
