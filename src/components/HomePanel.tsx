'use client';

import { useEffect, useMemo, useState } from 'react';
import { lessonCount, loadLessons } from '@/lib/lessons';
import { PASS_SCORE } from '@/lib/types';
import { useTahqiq } from '@/store';
import { LuBell, LuBook, LuChart, LuGraduation, LuMic, LuPlay, LuStar, LuUser } from './icons';
import { Card, Ring } from './ui';

const DAY_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const DAY_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** نصوصُ الشاشة باللغتين — ثابتةٌ في الشِّفرة */
const L = {
  ar: {
    salam: 'السلام عليكم',
    welcome: 'أهلًا بك',
    reports: 'تقاريرُ أدائك',
    settings: 'الإعدادات',
    continue: 'تابع من حيث توقّفت',
    wholeSurah: 'السورة كاملة',
    ayah: (n: number) => `الآية ${n}`,
    pickSurah: 'اختر السورة من المصحف',
    listening: 'السماع جاهز على جهازك',
    start: 'ابدأ التلاوة الآن',
    mastery: 'مستوى الإتقان العام',
    noPractice: 'لا تمرينَ بعد',
    firstRecite: 'سجّل أوّل تلاوةٍ ليُحسب لك',
    great: 'ممتاز .. استمرّ في التقدّم',
    good: 'جيّد .. وتمرينٌ أكثرُ يرفعه',
    review: 'راجع ملاحظاتِ آخر تلاوة',
    recite: 'التلاوة',
    tajweed: 'التجويد',
    memorize: 'التحفيظ',
    reportsShort: 'التقارير',
    today: 'جلسة اليوم',
    todayValue: (a: number, m: number) => `${a} آية · ${m} دقيقة تقريبًا`,
    notStarted: 'لم تبدأ بعد',
    keepMemorizing: 'متابعة الحفظ',
    week: 'نشاطُ الأسبوع',
    fullReport: 'التقرير الكامل',
    sessions: 'جلسات',
    passed: 'آياتٌ اجتزتها',
    days: 'أيامُ تمرين',
    noActivity: 'لا نشاطَ بعد — يُرسم هذا من تمرينك أنت، ولا نعرض أرقامًا لم تصنعها.',
    barTitle: (d: string, avg: number, n: number) => `${d}: ${avg}% من ${n} جلسة`,
    barEmpty: (d: string) => `${d}: لا تمرين`,
  },
  en: {
    salam: 'Assalamu alaikum',
    welcome: 'Welcome back',
    reports: 'Your reports',
    settings: 'Settings',
    continue: 'Continue where you left off',
    wholeSurah: 'whole surah',
    ayah: (n: number) => `ayah ${n}`,
    pickSurah: 'Pick a surah from the Mushaf',
    listening: 'Listening ready on your device',
    start: 'Start reciting',
    mastery: 'Overall mastery',
    noPractice: 'No practice yet',
    firstRecite: 'Record your first recitation to see it',
    great: 'Excellent, keep going',
    good: 'Good, more practice will lift it',
    review: 'Review the notes from your last recitation',
    recite: 'Recite',
    tajweed: 'Tajweed',
    memorize: 'Memorize',
    reportsShort: 'Reports',
    today: "Today's session",
    todayValue: (a: number, m: number) => `${a} ayahs · about ${m} min`,
    notStarted: 'Not started yet',
    keepMemorizing: 'Keep memorizing',
    week: 'This week',
    fullReport: 'Full report',
    sessions: 'Sessions',
    passed: 'Ayahs passed',
    days: 'Practice days',
    noActivity: 'No activity yet. This chart is drawn only from your own practice.',
    barTitle: (d: string, avg: number, n: number) => `${d}: ${avg}% over ${n} sessions`,
    barEmpty: (d: string) => `${d}: no practice`,
  },
};

/**
 * ٠١ — الصفحة الرئيسية.
 *
 * كلُّ رقمٍ فيها محسوبٌ من تمرين المستعمل المحفوظ على جهازه (`sessions` و
 * `progress`). وما لم يُصنع بعدُ يُقال فيه ذلك ولا يُملأ برقمٍ من عندنا.
 */
export default function HomePanel() {
  const go = useTahqiq((s) => s.setActiveTab);
  const data = useTahqiq((s) => s.surahCache[s.selectedSurahId] ?? null);
  const selectedAyah = useTahqiq((s) => s.selectedAyah);
  const scope = useTahqiq((s) => s.scope);
  const sessions = useTahqiq((s) => s.sessions);
  const progress = useTahqiq((s) => s.progress);
  const riwayah = useTahqiq((s) => s.riwayah);
  const modelStatus = useTahqiq((s) => s.modelStatus);
  const lang = useTahqiq((s) => s.lang);
  const tx = L[lang];
  const days = lang === 'en' ? DAY_EN : DAY_AR;
  const [lessons, setLessons] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    void loadLessons().then((v) => alive && setLessons(lessonCount(v)));
    return () => {
      alive = false;
    };
  }, []);

  const stat = useMemo(() => {
    const n = sessions.length;
    const mastery = n ? Math.round(sessions.reduce((a, b) => a + b.score, 0) / n) : null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todays = sessions.filter((s) => s.at >= today.getTime());
    const ayahsToday = new Set(todays.map((s) => `${s.surahId}:${s.ayah}`)).size;
    const minutesToday = Math.round(todays.length * 0.5);
    const week = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today.getTime() - (6 - i) * 86400000);
      const list = sessions.filter((s) => {
        const x = new Date(s.at);
        return x.getFullYear() === d.getFullYear() && x.getMonth() === d.getMonth() && x.getDate() === d.getDate();
      });
      return { label: days[d.getDay()], n: list.length, avg: list.length ? Math.round(list.reduce((a, b) => a + b.score, 0) / list.length) : 0 };
    });
    // الآياتُ المجتازة في كلّ السور
    let passedAll = 0;
    let knownAll = 0;
    for (const [k, recs] of Object.entries(progress)) {
      if (!k.endsWith(`:${riwayah}`)) continue;
      for (const r of Object.values(recs)) {
        knownAll++;
        if (r.passed) passedAll++;
      }
    }
    return { n, mastery, ayahsToday, minutesToday, week, passedAll, knownAll };
  }, [sessions, progress, riwayah, days]);

  const actions = [
    { id: 'recite' as const, label: tx.recite, Icon: LuMic },
    { id: 'academy' as const, label: tx.tajweed, Icon: LuGraduation, sub: lessons == null ? '' : `${lessons}` },
    { id: 'memorize' as const, label: tx.memorize, Icon: LuStar },
    { id: 'reports' as const, label: tx.reportsShort, Icon: LuChart },
  ];

  const where = data
    ? `${data.meta.name} — ${scope === 'surah' ? tx.wholeSurah : tx.ayah(selectedAyah)}`
    : tx.pickSurah;
  const masteryNote =
    stat.mastery == null ? tx.firstRecite : stat.mastery >= 85 ? tx.great : stat.mastery >= PASS_SCORE ? tx.good : tx.review;

  return (
    <div className="mx-auto max-w-[640px] space-y-4">
      {/* الترحيب: على الأرضيّة نفسها، وزرّا التقارير والإعدادات دائريّان */}
      <header className="flex items-center justify-between gap-3 pt-1">
        <div className="min-w-0">
          <p className="text-[13px] text-slate-400">{tx.salam}</p>
          <h1 className="mt-0.5 font-brand text-[26px] font-bold leading-tight text-slate-100">{tx.welcome}</h1>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => go('reports')}
            aria-label={tx.reports}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-ink-900 text-slate-300 shadow-panel transition hover:bg-ink-800 active:scale-95"
          >
            <LuBell className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => go('settings')}
            aria-label={tx.settings}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand-500 transition hover:bg-brand-500/[0.14] active:scale-95"
          >
            <LuUser className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* بطاقةُ المتابعة: زمرّديّةٌ داكنة، فيها موضعُ التلاوة وزرُّ البدء */}
      <section className="relative overflow-hidden rounded-[28px] bg-brand-700 p-5 text-sand shadow-raise">
        <span aria-hidden className="pointer-events-none absolute -end-10 -top-12 h-40 w-40 rounded-full bg-brand-500/50 blur-2xl" />
        <span aria-hidden className="pointer-events-none absolute -bottom-16 -start-10 h-40 w-40 rounded-full bg-gold-500/15 blur-3xl" />
        <div className="relative">
          <p className="text-[12px] font-medium text-sand/70">{tx.continue}</p>
          <p className="mt-1 truncate font-brand text-[19px] font-bold leading-snug">{where}</p>
          {modelStatus === 'ready' ? (
            <p className="mt-1.5 inline-flex items-center gap-1.5 text-[11.5px] text-sand-dim">
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-sand-dim" />
              {tx.listening}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => go('recite')}
            className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-white text-[14.5px] font-bold text-brand-500 transition hover:bg-brand-50 active:scale-[0.985]"
          >
            <LuPlay className="h-[18px] w-[18px]" /> {tx.start}
          </button>
        </div>
      </section>

      {/* إجراءاتٌ سريعة: مربّعاتٌ فاتحة بأيقونةٍ زمرّديّة */}
      <div className="grid grid-cols-4 gap-2.5">
        {actions.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => go(a.id)}
            className="flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-3xl border border-line bg-ink-900 px-1 py-3 shadow-panel transition duration-200 hover:bg-ink-850 active:scale-[0.97]"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-500">
              <a.Icon className="h-5 w-5" />
            </span>
            <span className="text-[12px] font-semibold text-slate-200">{a.label}</span>
          </button>
        ))}
      </div>

      {/* مستوى الإتقان العام */}
      <Card className="flex items-center gap-4 p-5">
        <Ring
          value={stat.mastery ?? 0}
          size={104}
          tone={stat.mastery == null ? 'warn' : stat.mastery >= PASS_SCORE ? 'mint' : 'warn'}
        />
        <div className="min-w-0 flex-1">
          <p className="text-[12.5px] font-medium text-slate-400">{tx.mastery}</p>
          <p className="mt-1 text-[15px] font-bold leading-snug text-slate-100">
            {stat.mastery == null ? tx.noPractice : masteryNote}
          </p>
          {stat.mastery == null ? <p className="mt-1 text-[12px] text-slate-400">{masteryNote}</p> : null}
        </div>
      </Card>

      {/* جلسة اليوم */}
      <Card className="flex items-center gap-3.5">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gold-500/15 text-gold-300">
          <LuBook className="h-6 w-6" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] text-slate-400">{tx.today}</p>
          <p className="mt-0.5 text-[14px] font-semibold text-slate-100">
            {stat.ayahsToday ? tx.todayValue(stat.ayahsToday, stat.minutesToday || 1) : tx.notStarted}
          </p>
        </div>
        <button
          type="button"
          onClick={() => go('memorize')}
          className="min-h-[40px] shrink-0 rounded-xl bg-brand-50 px-3.5 py-2 text-[12px] font-semibold text-brand-500 transition hover:bg-brand-500/[0.14]"
        >
          {tx.keepMemorizing}
        </button>
      </Card>

      {/* إحصاءُ النشاط — من الجلسات المحفوظة */}
      <Card>
        <div className="mb-3 flex items-baseline justify-between">
          <p className="text-[14px] font-bold text-slate-100">{tx.week}</p>
          <button type="button" onClick={() => go('reports')} className="text-[12px] font-semibold text-brand-500">
            {tx.fullReport}
          </button>
        </div>
        {stat.n ? (
          <>
            <div className="flex items-end justify-between gap-1.5" style={{ height: 92 }}>
              {stat.week.map((d, i) => (
                <div key={i} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1">
                  <div
                    className={`w-full max-w-[28px] rounded-full transition-[height] duration-700 ${d.n ? (d.avg >= PASS_SCORE ? 'bg-brand-500' : 'bg-gold-500') : 'bg-ink-700'}`}
                    style={{ height: d.n ? `${Math.max(8, (d.avg / 100) * 68)}px` : '6px' }}
                    title={d.n ? tx.barTitle(d.label, d.avg, d.n) : tx.barEmpty(d.label)}
                  />
                  <span className="truncate text-[10px] text-slate-400">{d.label}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <Mini label={tx.sessions} value={stat.n} />
              <Mini label={tx.passed} value={stat.passedAll} />
              <Mini label={tx.days} value={new Set(sessions.map((s) => new Date(s.at).toDateString())).size} />
            </div>
          </>
        ) : (
          <p className="py-3 text-center text-[12.5px] leading-relaxed text-slate-400">{tx.noActivity}</p>
        )}
      </Card>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-2xl bg-ink-850 px-2 py-2.5">
      <div className="font-brand text-[18px] font-bold leading-none text-brand-500" dir="ltr">
        {value}
      </div>
      <div className="mt-1 text-[11px] text-slate-400">{label}</div>
    </div>
  );
}
