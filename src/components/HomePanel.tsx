'use client';

import { useEffect, useState } from 'react';
import { lessonCount, loadLessons } from '@/lib/lessons';
import { PASS_SCORE } from '@/lib/types';
import { useTahqiq } from '@/store';
import { Button, Card, IconChart, IconHelp, IconLessons, IconMic, IconSliders, Panel, Ring } from './ui';

/**
 * الصفحة الرئيسية — زرُّ التسميع واختصاراتُ الأقسام.
 *
 * ما يُعرض فيها كلُّه حقيقيّ: آخرُ نتيجةٍ محفوظة، وعددُ الجلسات، وعددُ الدروس
 * في المكتبة. وما لم يُصنع بعدُ يُقال فيه ذلك ولا يُملأ برقمٍ من عندنا.
 */
export default function HomePanel() {
  const setActiveTab = useTahqiq((s) => s.setActiveTab);
  const data = useTahqiq((s) => s.surahCache[s.selectedSurahId] ?? null);
  const selectedAyah = useTahqiq((s) => s.selectedAyah);
  const scope = useTahqiq((s) => s.scope);
  const sessions = useTahqiq((s) => s.sessions);
  const result = useTahqiq((s) => s.result);
  const modelStatus = useTahqiq((s) => s.modelStatus);
  const [lessons, setLessons] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    void loadLessons().then((v) => alive && setLessons(lessonCount(v)));
    return () => {
      alive = false;
    };
  }, []);

  const last = sessions.length ? sessions[sessions.length - 1] : null;
  const mastery = sessions.length
    ? Math.round(sessions.reduce((a, b) => a + b.score, 0) / sessions.length)
    : null;

  const tiles = [
    { id: 'lessons' as const, label: 'دروس التجويد', sub: lessons == null ? 'تُجلب…' : `${lessons} درسًا`, Icon: IconLessons },
    { id: 'reports' as const, label: 'تقارير أدائك', sub: sessions.length ? `${sessions.length} جلسة` : 'تبدأ بأوّل تسميع', Icon: IconChart },
    { id: 'settings' as const, label: 'الإعدادات', sub: 'المرتبة والسماع', Icon: IconSliders },
    { id: 'help' as const, label: 'مساعدة', sub: 'كيف يعمل التطبيق', Icon: IconHelp },
  ];

  return (
    <div className="space-y-5 fade-up">
      {/* الترحيب وزرُّ التلاوة */}
      <section className="relative overflow-hidden rounded-3xl border border-brand-600/30 bg-gradient-to-b from-brand-700 to-brand-600 p-5 text-sand shadow-raise">
        <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-l from-transparent via-gold-500 to-transparent" />
        <span aria-hidden className="pointer-events-none absolute -left-10 -top-10 h-40 w-40 rounded-full bg-gold-500/10 blur-2xl" />
        <p className="font-quran text-[26px] leading-tight">مرحبًا بك</p>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-sand-dim">
          لنبدأ رحلةَ تحسين تلاوتك — تُقاس مدودُك وغُننُك وحروفُك على جهازك، بلا إنترنت.
        </p>

        <Button
          size="lg"
          className="mt-4 w-full !bg-sand !bg-none !text-brand-700 hover:!bg-sand-dim"
          onClick={() => setActiveTab('practice')}
        >
          <IconMic className="h-5 w-5" /> ابدأ التلاوة الآن
        </Button>

        <p className="mt-2.5 text-center text-[10.5px] text-sand-dim">
          {data
            ? scope === 'surah'
              ? `${data.meta.name} — السورة كاملة`
              : `${data.meta.name} — الآية ${selectedAyah}`
            : 'اختر السورة من تبويب التمرين'}
          {modelStatus === 'ready' ? ' · السماع الذكي جاهز' : ''}
        </p>
      </section>

      {/* آخر نتيجة — إن وُجدت */}
      {last ? (
        <Card tone={last.passed ? 'mint' : 'warn'} className="flex items-center gap-4">
          <Ring value={last.score} size={84} tone={last.passed ? 'mint' : 'warn'} />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] text-slate-400">آخرُ تسميع</p>
            <p className="mt-0.5 truncate font-quran text-[18px] text-slate-100">
              {last.surahName} — الآية {last.ayah}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
              {last.passed ? 'اجتزتها' : `لم تبلغ حدّ الاجتياز (${PASS_SCORE}٪)`}
              {last.lahnJaliy ? ` · ${last.lahnJaliy} لحنٌ جليّ` : ''}
              {mastery != null ? ` · معدّلك ${mastery}%` : ''}
            </p>
          </div>
          {result ? (
            <Button variant="ghost" size="sm" onClick={() => setActiveTab('result')}>
              التفاصيل
            </Button>
          ) : null}
        </Card>
      ) : null}

      {/* الاختصارات */}
      <div className="grid grid-cols-2 gap-3">
        {tiles.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className="group flex flex-col items-center gap-2 rounded-2xl border border-line bg-ink-900 p-4 text-center shadow-panel transition hover:border-brand-500/50 hover:bg-brand-500/[0.05] active:scale-[0.985]"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-gold-500/40 bg-gold-500/10 text-brand-500 transition group-hover:bg-gold-500/20">
              <t.Icon className="h-6 w-6" />
            </span>
            <span className="text-[12.5px] font-semibold text-slate-100">{t.label}</span>
            <span className="text-[10px] text-slate-400">{t.sub}</span>
          </button>
        ))}
      </div>

      <Panel title="كيف يحكم عليك التطبيق" subtitle="ثلاثُ طبقاتٍ لكلّ تلاوة">
        <ol className="space-y-2.5">
          {[
            ['أهي الآية؟', 'نموذجٌ قرآنيٌّ يكتب حروفَ ما تلوتَ، فيُعرف أقرأتَ هذه الآية أم غيرَها أم كلامًا ليس من القرآن.'],
            ['أيُّ حرفٍ وبأيّ حركة؟', 'نموذجُ الحروف يعرض على صوتك الحركاتِ الثلاث وما يُشبه كلَّ حرف، فيُعلَّم إبدالُ الحرف وتغييرُ الحركة.'],
            ['كم مقدارُ المدّ والغنّة؟', 'محرّكُ الأحكام يقيس زمنَ كل كلمةٍ بأوجهها الجائزة في مرتبتك، ويقارنك بقارئٍ معتمد.'],
          ].map(([t, d], i) => (
            <li key={i} className="flex gap-3 rounded-2xl border border-line bg-ink-850 p-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-500 font-brand text-[12px] font-bold text-ink-900">
                {i + 1}
              </span>
              <span className="min-w-0">
                <b className="block text-[12.5px] text-slate-100">{t}</b>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-400">{d}</span>
              </span>
            </li>
          ))}
        </ol>
      </Panel>
    </div>
  );
}
