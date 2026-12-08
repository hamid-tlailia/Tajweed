'use client';

import { useEffect, useMemo, useState } from 'react';
import { lessonCount, loadLessons } from '@/lib/lessons';
import { PASS_SCORE } from '@/lib/types';
import { useTahqiq } from '@/store';
import { LuBell, LuBook, LuChart, LuGraduation, LuMic, LuPlay, LuStar, LuUser } from './icons';
import { Card, Ring } from './ui';

const DAY_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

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
      return { label: DAY_AR[d.getDay()], n: list.length, avg: list.length ? Math.round(list.reduce((a, b) => a + b.score, 0) / list.length) : 0 };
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
  }, [sessions, progress, riwayah]);

  const actions = [
    { id: 'recite' as const, label: 'التلاوة', Icon: LuMic },
    { id: 'academy' as const, label: 'التجويد', Icon: LuGraduation, sub: lessons == null ? '' : `${lessons}` },
    { id: 'memorize' as const, label: 'التحفيظ', Icon: LuStar },
    { id: 'reports' as const, label: 'التقارير', Icon: LuChart },
  ];

  return (
    <div className="fade-up space-y-4">
      {/* الترحيب — شريطٌ أخضرُ داكن، تتدلّى عليه بطاقةُ الإتقان العاجيّة */}
      <section className="relative -mx-4 -mt-6 overflow-hidden bg-brand-700 px-4 pb-16 pt-4 text-sand sm:-mx-5 sm:px-5">
        <span aria-hidden className="pointer-events-none absolute -start-16 -top-16 h-48 w-48 rounded-full bg-gold-500/10 blur-3xl" />
        <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.16]">
          <defs>
            <pattern id="tq-home-stars" width="22" height="22" patternUnits="userSpaceOnUse">
              <path d="M11 3 L12.9 9.1 L19 11 L12.9 12.9 L11 19 L9.1 12.9 L3 11 L9.1 9.1 Z" fill="none" stroke="rgb(var(--c-gold-500))" strokeWidth="0.5" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#tq-home-stars)" />
        </svg>
        <div className="relative mx-auto flex max-w-[640px] items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11.5px] text-sand/70">السلام عليكم</p>
            <p className="mt-0.5 font-quran text-[24px] leading-tight">أهلًا بك</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => go('reports')}
              aria-label="تقاريرُ أدائك"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-sand/10 text-sand/85 transition hover:bg-sand/20"
            >
              <LuBell className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => go('settings')}
              aria-label="الإعدادات"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-gold-500/50 bg-sand/10 text-gold-500 transition hover:bg-sand/20"
            >
              <LuUser className="h-5 w-5" />
            </button>
          </div>
        </div>
      </section>

      {/* مستوى الإتقان العام — بطاقةٌ عاجيّةٌ تعلو الشريطَ الأخضر */}
      <div className="-mt-12 rounded-[28px] border border-gold-500/35 bg-ink-900 p-4 shadow-raise">
        <p className="text-center text-[11.5px] font-semibold text-slate-300">مستوى الإتقان العام</p>
        <div className="mt-3 flex justify-center">
          <Ring
            value={stat.mastery ?? 0}
            size={132}
            tone={stat.mastery == null ? 'warn' : stat.mastery >= PASS_SCORE ? 'mint' : 'warn'}
            label={stat.mastery == null ? 'لا تمرينَ بعد' : undefined}
          />
        </div>
        <p className="mt-2.5 text-center text-[11px] text-slate-400">
          {stat.mastery == null
            ? 'سجّل أوّل تلاوةٍ ليُحسب لك'
            : stat.mastery >= 85
              ? 'ممتاز .. استمرّ في التقدّم'
              : stat.mastery >= PASS_SCORE
                ? 'جيّد .. وتمرينٌ أكثرُ يرفعه'
                : 'راجع ملاحظاتِ آخر تلاوة'}
        </p>
        <button
          type="button"
          onClick={() => go('recite')}
          className="mt-3.5 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand-500 text-[14px] font-semibold text-sand shadow-raise transition hover:bg-brand-600 active:scale-[0.985]"
        >
          <LuPlay className="h-[18px] w-[18px]" /> ابدأ التلاوة الآن
        </button>
        <p className="mt-2 text-center text-[10px] text-slate-400">
          {data ? (scope === 'surah' ? `${data.meta.name} — السورة كاملة` : `${data.meta.name} — الآية ${selectedAyah}`) : 'اختر السورة من المصحف'}
          {modelStatus === 'ready' ? ' · السماع جاهز' : ''}
        </p>
      </div>

      {/* إجراءاتٌ سريعة */}
      <div className="grid grid-cols-4 gap-2.5">
        {actions.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => go(a.id)}
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-gold-500/25 bg-brand-500 px-1 py-3 text-sand shadow-panel transition hover:border-gold-500/60 hover:bg-brand-600 active:scale-[0.98]"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sand/10 text-gold-500">
              <a.Icon className="h-5 w-5" />
            </span>
            <span className="text-[11px] font-semibold text-sand">{a.label}</span>
          </button>
        ))}
      </div>

      {/* جلسة اليوم */}
      <Card className="flex items-center gap-3.5">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gold-500/15 text-gold-200">
          <LuBook className="h-6 w-6" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] text-slate-400">جلسة اليوم</p>
          <p className="mt-0.5 text-[13px] font-semibold text-slate-100">
            {stat.ayahsToday ? `${stat.ayahsToday} آية · ${stat.minutesToday || 1} دقيقة تقريبًا` : 'لم تبدأ بعد'}
          </p>
        </div>
        <button type="button" onClick={() => go('memorize')} className="shrink-0 rounded-xl border border-brand-500/40 bg-brand-500/[0.07] px-3 py-2 text-[11px] font-semibold text-brand-500 transition hover:bg-brand-500/[0.13]">
          متابعة الحفظ
        </button>
      </Card>

      {/* إحصاءُ النشاط — من الجلسات المحفوظة */}
      <Card>
        <div className="mb-3 flex items-baseline justify-between">
          <p className="text-[12px] font-semibold text-slate-100">نشاطُ الأسبوع</p>
          <button type="button" onClick={() => go('reports')} className="text-[10.5px] font-semibold text-brand-600">
            التقرير الكامل
          </button>
        </div>
        {stat.n ? (
          <>
            <div className="flex items-end justify-between gap-1.5" style={{ height: 92 }}>
              {stat.week.map((d, i) => (
                <div key={i} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1">
                  <div
                    className={`w-full rounded-t-md transition-[height] duration-700 ${d.n ? (d.avg >= PASS_SCORE ? 'bg-mint-400' : 'bg-gold-500') : 'bg-ink-700'}`}
                    style={{ height: d.n ? `${Math.max(6, (d.avg / 100) * 68)}px` : '4px' }}
                    title={d.n ? `${d.label}: ${d.avg}% من ${d.n} جلسة` : `${d.label}: لا تمرين`}
                  />
                  <span className="truncate text-[9px] text-slate-400">{d.label}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <Mini label="جلسات" value={stat.n} />
              <Mini label="آياتٌ اجتزتها" value={stat.passedAll} />
              <Mini label="أيامُ تمرين" value={new Set(sessions.map((s) => new Date(s.at).toDateString())).size} />
            </div>
          </>
        ) : (
          <p className="py-3 text-center text-[11.5px] leading-relaxed text-slate-400">
            لا نشاطَ بعد — يُرسم هذا من تمرينك أنت، ولا نعرض أرقامًا لم تصنعها.
          </p>
        )}
      </Card>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl bg-ink-850 px-2 py-2">
      <div className="font-brand text-[16px] font-bold leading-none text-brand-500" dir="ltr">
        {value}
      </div>
      <div className="mt-1 text-[9.5px] text-slate-400">{label}</div>
    </div>
  );
}
