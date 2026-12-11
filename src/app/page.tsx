'use client';

import { useEffect } from 'react';
import AlignmentConsole from '@/components/AlignmentConsole';
import ArticulationPanel from '@/components/ArticulationPanel';
import ErrorsPanel from '@/components/ErrorsPanel';
import HelpPanel from '@/components/HelpPanel';
import HomePanel from '@/components/HomePanel';
import LessonsPanel from '@/components/LessonsPanel';
import MemorizePanel from '@/components/MemorizePanel';
import MorePanel from '@/components/MorePanel';
import MushafPanel from '@/components/MushafPanel';
import RecitePanel from '@/components/RecitePanel';
import ReportsPanel from '@/components/ReportsPanel';
import SettingsPanel from '@/components/SettingsPanel';
import Splash from '@/components/Splash';
import SurahPicker from '@/components/SurahPicker';
import TabBar from '@/components/TabBar';
import { toScreen } from '@/lib/types';
import { useT } from '@/lib/use-t';
import { useTahqiq } from '@/store';

/**
 * التوجيهُ داخل التطبيق.
 *
 * شاشةٌ واحدةٌ في كلّ مرّة، والشريطُ السفلي يُبرز القسمَ الذي تنتمي إليه
 * (SECTION_OF) فلا تُكتب الحالةُ النشطة يدويًّا. وكلُّ شاشةٍ داخلية لها زرُّ
 * رجوعٍ إلى قسمها.
 */
/**
 * في لوحات «نور» شاشةٌ واحدةٌ داكنة: التلاوةُ، غامرةٌ بلا شريطٍ سفليّ ولا تذييل.
 * وكلُّ ما سواها فاتحُ الأرضيّة (#F3F5F4) ببطاقاتٍ بيضاء.
 */
const DARK_SCREENS = new Set(['recite']);
/** الشاشاتُ الغامرة: تملأ الشاشةَ كلَّها بلا هوامش ولا شريطٍ سفليّ */
const IMMERSIVE = new Set(['recite']);
/** شاشاتٌ داخليّةٌ لها زرُّها الثابتُ في الأسفل: بلا شريطٍ سفليٍّ ولا تذييل */
const NO_DOCK = new Set(['result']);

export default function Home() {
  const init = useTahqiq((s) => s.init);
  const surahsStatus = useTahqiq((s) => s.surahsStatus);
  const screen = useTahqiq((s) => s.activeTab);
  const t = useT();

  useEffect(() => {
    void init();
  }, [init]);

  /**
   * مِفتاحُ فحصٍ للمطوّر: `?debug=1` يكشف المخزنَ في `window.__tahqiq` ليُعاين
   * شكلُ الشاشات في حالاتٍ يصعب بلوغُها يدويًّا (نتيجةٌ فيها لحن، أو امتناعٌ عن
   * الحكم). لا يُغيّر شيئًا في التطبيق، ولا يُفتح إلا بطلبٍ صريحٍ في العنوان.
   */
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!new URLSearchParams(window.location.search).has('debug')) return;
    const w = window as unknown as Record<string, unknown>;
    w.__tahqiq = useTahqiq;
    /**
     * محاذاةُ الحروف للمعايرة: تُعطى العيّناتِ والنصَّ الصوتيّ فتُرجع حدَّ كلّ
     * رمز. تُستعمل في قياس أحكام الأداء على تسجيلاتٍ معلومةِ الصواب.
     */
    w.__tahqiqCharAlign = async (samples: Float32Array, script: string) => {
      const [{ harakatLogprobs, HARAKAT_LEAD_MS }, { ctcForcedAlign }] = await Promise.all([
        import('@/lib/harakat'),
        import('@/lib/char-align'),
      ]);
      const r = await harakatLogprobs(samples);
      if (!r) return null;
      return ctcForcedAlign(r.lp, r.T, r.V, script, { stepMs: r.stepMs, startMs: -HARAKAT_LEAD_MS });
    };
    /** رسالةُ الفحص (النصّ الصوتيّ وحدودُ كلماته) للهدف المختار حاليًّا */
    w.__tahqiqRequest = async () => {
      const { harakatRequestFor } = await import('@/lib/harakat');
      const { buildTarget } = await import('@/lib/quran');
      const st = useTahqiq.getState();
      const data = st.surahCache[st.selectedSurahId];
      if (!data) return null;
      const target = buildTarget(data, st.scope, st.selectedAyah);
      const text =
        st.scope === 'ayah'
          ? (data.ayahs.find((a) => a.numberInSurah === st.selectedAyah)?.text ?? '')
          : data.ayahs.map((a) => a.text).join(' ');
      const req = await harakatRequestFor(target, text);
      return req ? { ...req, words: req.words, targetWords: target.words } : null;
    };
  }, []);

  // كلُّ تبديلِ شاشةٍ يبدأ من أعلى الصفحة
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [screen]);

  /**
   * الشاشةُ في عنوان الصفحة (`#recite`) — فيُعاد فتحُ التطبيق على الشاشة نفسِها،
   * ويعمل زرُّ رجوعِ المتصفّح والهاتف داخلَ التطبيق لا خارجَه.
   */
  const setScreen = useTahqiq((s) => s.setActiveTab);
  useEffect(() => {
    const fromHash = () => {
      const h = window.location.hash.replace(/^#/, '');
      if (h) setScreen(toScreen(h));
    };
    fromHash();
    window.addEventListener('hashchange', fromHash);
    return () => window.removeEventListener('hashchange', fromHash);
  }, [setScreen]);

  useEffect(() => {
    if (window.location.hash.replace(/^#/, '') !== screen) {
      window.history.replaceState(null, '', `#${screen}`);
    }
    document.documentElement.setAttribute('data-screen', screen);
    // الشاشاتُ ذاتُ الأرضيّة الخضراء الداكنة كما في التصميم المرجعي
    document.documentElement.classList.toggle('screen-dark', DARK_SCREENS.has(screen));
  }, [screen]);

  const SCREENS: Record<string, React.ReactNode> = {
    home: <HomePanel />,
    mushaf: <MushafPanel />,
    surahs: <SurahPicker />,
    recite: <RecitePanel />,
    result: <AlignmentConsole />,
    errors: <ErrorsPanel />,
    learn: <MorePanel section="learn" />,
    academy: <LessonsPanel />,
    articulation: <ArticulationPanel />,
    memorize: <MemorizePanel />,
    more: <MorePanel section="more" />,
    reports: <ReportsPanel />,
    settings: <SettingsPanel />,
    help: <HelpPanel />,
  };

  if (IMMERSIVE.has(screen) && surahsStatus !== 'error') {
    return (
      <div className="min-h-screen overflow-x-clip bg-[#062E25]" style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}>
        <Splash />
        <div key={screen} className="screen-enter">
          {SCREENS[screen]}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <Splash />
      <main className="mx-auto w-full max-w-[1500px] flex-1 px-4 pb-6 pt-5 sm:px-5" style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 20px)' }}>
        {surahsStatus === 'error' ? (
          <div className="rounded-3xl border border-danger-500/25 bg-danger-500/[0.07] p-8 text-center">
            <p className="text-[15px] font-semibold text-danger-400">{t('error.surahs')}</p>
          </div>
        ) : (
          // المفتاحُ بالشاشة: كلُّ انتقالٍ يُعيد حركةَ الانزلاق مع اتّجاه القراءة
          <div key={screen} className="screen-enter">
            {SCREENS[screen] ?? SCREENS.home}
          </div>
        )}
      </main>
      {NO_DOCK.has(screen) ? null : (
      <footer
        className="mt-auto px-6 py-5 text-center text-[11.5px] leading-relaxed text-slate-500"
        style={{ paddingBottom: 'calc(118px + env(safe-area-inset-bottom, 0px))' }}
      >
        <span className="font-brand text-[13px] font-bold text-brand-500">تَحَقُّق</span>
        <span className="mx-1.5 text-gold-500">·</span>
        {t('footer.tagline')}
        <br />
        {t('footer.privacy')} · {t('footer.disclaimer')} · {t('footer.riwayah')}
      </footer>
      )}
      {surahsStatus !== 'error' && !NO_DOCK.has(screen) ? <TabBar /> : null}
    </div>
  );
}
