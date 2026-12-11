'use client';

import { useMemo } from 'react';
import { arabicDigits } from '@/lib/corpus';
import { PASS_SCORE } from '@/lib/types';
import { plainSurahName } from '@/lib/util';
import { useTahqiq } from '@/store';
import { LuBook, LuChart, LuGraduation, LuMic, LuSettings } from './icons';

const DAY_AR = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
const DAY_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** «منذ ساعتين»، «منذ ٣ أيام»… من فرق الزمن */
function agoAr(ms: number): string {
  const m = Math.max(1, Math.round(ms / 60000));
  if (m < 60) return m === 1 ? 'منذ دقيقة' : m === 2 ? 'منذ دقيقتين' : `منذ ${arabicDigits(m)} ${m <= 10 ? 'دقائق' : 'دقيقة'}`;
  const h = Math.round(m / 60);
  if (h < 24) return h === 1 ? 'منذ ساعة' : h === 2 ? 'منذ ساعتين' : `منذ ${arabicDigits(h)} ${h <= 10 ? 'ساعات' : 'ساعة'}`;
  const d = Math.round(h / 24);
  return d === 1 ? 'منذ يوم' : d === 2 ? 'منذ يومين' : `منذ ${arabicDigits(d)} ${d <= 10 ? 'أيام' : 'يومًا'}`;
}
function agoEn(ms: number): string {
  const m = Math.max(1, Math.round(ms / 60000));
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? '' : 's'} ago`;
}

/** نصوصُ الشاشة باللغتين، كما في «نور» */
const L = {
  ar: {
    salam: 'السلام عليكم',
    welcome: 'أهلًا بك',
    settings: 'الإعدادات',
    mastery: 'مستوى الإتقان العام',
    noPractice: 'لا تمرينَ بعد',
    firstRecite: 'سجّل أوّل تلاوةٍ ليُحسب لك',
    great: 'ممتاز، فاستمرّ في التقدّم',
    good: 'جيّد، وتمرينٌ أكثرُ يرفعه',
    review: 'راجع ملاحظاتِ آخر تلاوة',
    last: (name: string, ago: string) => `آخر تلاوة: ${name} · ${ago}`,
    cont: (name: string, n: number | null) => `تابع: سورة ${name}${n == null ? ' كاملة' : ` · الآية ${arabicDigits(n)}`}`,
    pickSurah: 'اختر السورة من المصحف',
    recite: 'التلاوة',
    tajweed: 'التجويد',
    memorize: 'التحفيظ',
    reports: 'التقارير',
    today: 'جلسة اليوم',
    aboutMin: (m: number) => (m <= 1 ? 'دقيقة تقريبًا' : m === 2 ? 'دقيقتان تقريبًا' : `${arabicDigits(m)} ${m <= 10 ? 'دقائق' : 'دقيقة'} تقريبًا`),
    allDone: 'أتممتَها ✓',
    surahLine: (name: string, n: number) => `سورة ${name} · ${arabicDigits(n)} ${n <= 10 ? 'آيات' : 'آية'}`,
    ofN: (a: number, b: number) => `${arabicDigits(a)} من ${arabicDigits(b)}`,
    week: 'نشاط الأسبوع',
    fullReport: 'التقرير الكامل',
    todayLabel: 'اليوم',
    noActivity: 'يُرسم هذا من تمرينك أنت، ولا نعرض أرقامًا لم تصنعها.',
    pct: (n: number) => `${arabicDigits(n)}٪`,
    barTitle: (d: string, avg: number, n: number) => `${d}: ${arabicDigits(avg)}٪ من ${arabicDigits(n)} جلسة`,
    barEmpty: (d: string) => `${d}: لا تمرين`,
  },
  en: {
    salam: 'Assalamu alaikum',
    welcome: 'Welcome back',
    settings: 'Settings',
    mastery: 'Overall mastery',
    noPractice: 'No practice yet',
    firstRecite: 'Record your first recitation to see it',
    great: 'Excellent. Keep going',
    good: 'Good. More practice will lift it',
    review: 'Review the notes from your last recitation',
    last: (name: string, ago: string) => `Last: ${name} · ${ago}`,
    cont: (name: string, n: number | null) => `Continue: ${name}${n == null ? ' (whole surah)' : ` · verse ${n}`}`,
    pickSurah: 'Pick a surah from the Mushaf',
    recite: 'Recite',
    tajweed: 'Tajweed',
    memorize: 'Memorize',
    reports: 'Reports',
    today: "Today's session",
    aboutMin: (m: number) => `About ${Math.max(1, m)} min`,
    allDone: 'Done ✓',
    surahLine: (name: string, n: number) => `${name} · ${n} verses`,
    ofN: (a: number, b: number) => `${a} of ${b}`,
    week: 'This week',
    fullReport: 'Full report',
    todayLabel: 'Today',
    noActivity: 'Drawn only from your own practice.',
    pct: (n: number) => `${n}%`,
    barTitle: (d: string, avg: number, n: number) => `${d}: ${avg}% over ${n} sessions`,
    barEmpty: (d: string) => `${d}: no practice`,
  },
};

/**
 * ٠١ — الرئيسية، كما رُسمت في «نور».
 *
 * كلُّ رقمٍ فيها محسوبٌ من تمرين المستعمل المحفوظ على جهازه (`sessions` و
 * `progress`). وما لم يُصنع بعدُ يُقال فيه ذلك ولا يُملأ برقمٍ من عندنا.
 */
export default function HomePanel() {
  const go = useTahqiq((s) => s.setActiveTab);
  const data = useTahqiq((s) => s.surahCache[s.selectedSurahId] ?? null);
  const selectedSurahId = useTahqiq((s) => s.selectedSurahId);
  const selectedAyah = useTahqiq((s) => s.selectedAyah);
  const scope = useTahqiq((s) => s.scope);
  const sessions = useTahqiq((s) => s.sessions);
  const progress = useTahqiq((s) => s.progress);
  const riwayah = useTahqiq((s) => s.riwayah);
  const lang = useTahqiq((s) => s.lang);
  const tx = L[lang];
  const en = lang === 'en';

  const stat = useMemo(() => {
    const days = en ? DAY_EN : DAY_AR;
    const n = sessions.length;
    const mastery = n ? Math.round(sessions.reduce((a, b) => a + b.score, 0) / n) : null;
    const last = n ? sessions.reduce((a, b) => (b.at > a.at ? b : a)) : null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const week = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today.getTime() - (6 - i) * 86400000);
      const list = sessions.filter((s) => {
        const x = new Date(s.at);
        return x.getFullYear() === d.getFullYear() && x.getMonth() === d.getMonth() && x.getDate() === d.getDate();
      });
      return {
        key: d.toDateString(),
        label: days[d.getDay()],
        n: list.length,
        avg: list.length ? Math.round(list.reduce((a, b) => a + b.score, 0) / list.length) : 0,
      };
    });
    return { n, mastery, last, week };
  }, [sessions, en]);

  // جلسة اليوم: السورةُ المختارة، وما اجتزتَ من آياتها
  const total = data?.ayahs.length ?? 0;
  const recs = progress[`${selectedSurahId}:${riwayah}`] ?? {};
  const passedHere = data ? data.ayahs.filter((a) => recs[a.numberInSurah]?.passed).length : 0;
  const remaining = Math.max(0, total - passedHere);
  const name = data ? (en && data.meta.englishName ? data.meta.englishName : plainSurahName(data.meta.name)) : '';

  const note =
    stat.mastery == null ? tx.noPractice : stat.mastery >= 85 ? tx.great : stat.mastery >= PASS_SCORE ? tx.good : tx.review;
  const ring = stat.mastery ?? 0;
  const C = 2 * Math.PI * 34;

  const actions = [
    { id: 'recite' as const, label: tx.recite, Icon: LuMic, tone: 'rule-ghunna' },
    { id: 'learn' as const, label: tx.tajweed, Icon: LuGraduation, tone: 'rule-qalqala' },
    { id: 'memorize' as const, label: tx.memorize, Icon: LuBook, tone: 'rule-ikhfa' },
    { id: 'reports' as const, label: tx.reports, Icon: LuChart, tone: 'rule-idgham' },
  ];

  return (
    <div className="fade-up mx-auto flex max-w-[640px] flex-col gap-4">
      {/* الترحيب */}
      <header className="flex items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-[14px] text-slate-500">{tx.salam}</span>
          <h1 className="m-0 text-[24px] font-bold text-slate-100">{tx.welcome}</h1>
        </div>
        <button
          type="button"
          onClick={() => go('settings')}
          aria-label={tx.settings}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-ink-900 text-slate-100 transition active:scale-95"
        >
          <LuSettings className="h-[22px] w-[22px]" />
        </button>
      </header>

      {/* بطاقة الإتقان والمتابعة: زمرّديّةٌ داكنة بحلقةٍ ذهبيّة */}
      <section className="flex flex-col gap-4 rounded-[28px] bg-[#062E25] p-5 text-white">
        <div className="flex items-center gap-4">
          <div className="relative h-[84px] w-[84px] shrink-0" role="img" aria-label={`${tx.mastery}: ${tx.pct(ring)}`}>
            <svg width="84" height="84" viewBox="0 0 84 84" aria-hidden="true">
              <circle cx="42" cy="42" r="34" fill="none" stroke="#14513F" strokeWidth="8" />
              {stat.mastery != null ? (
                <circle
                  cx="42"
                  cy="42"
                  r="34"
                  fill="none"
                  stroke="#F2C46B"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={`${(C * ring) / 100} ${C}`}
                  transform="rotate(-90 42 42)"
                />
              ) : null}
            </svg>
            <span className="font-en absolute inset-0 flex items-center justify-center text-[22px] font-bold" dir="ltr">
              {stat.mastery == null ? '—' : `${ring}%`}
            </span>
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-[13px] text-[#A7C7BC]">{tx.mastery}</span>
            <span className="text-[18px] font-semibold leading-snug">{note}</span>
            <span className="text-[13px] text-[#A7C7BC]">
              {stat.last
                ? tx.last(
                    en ? stat.last.surahName : plainSurahName(stat.last.surahName),
                    (en ? agoEn : agoAr)(Date.now() - stat.last.at),
                  )
                : tx.firstRecite}
            </span>
          </div>
        </div>
        <button
          type="button"
          // الاستئناف: إلى التلاوة من آخر موضعٍ قرأ فيه (يُحفظ ويُستعاد عند الفتح)
          onClick={() => go(data ? 'recite' : 'surahs')}
          className="btn w-full bg-[#F2C46B] text-[#062E25]"
        >
          {data ? tx.cont(name, scope === 'surah' ? null : selectedAyah) : tx.pickSurah}
        </button>
      </section>

      {/* إجراءاتٌ سريعة */}
      <div className="grid grid-cols-4 gap-2.5">
        {actions.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => go(a.id)}
            className="card flex flex-col items-center gap-2 px-1 py-3.5 text-[13px] font-semibold text-slate-100 transition active:scale-[0.97]"
          >
            <span className={`flex h-[42px] w-[42px] items-center justify-center rounded-[14px] ${a.tone}`}>
              <a.Icon className="h-[22px] w-[22px]" />
            </span>
            {a.label}
          </button>
        ))}
      </div>

      {/* جلسة اليوم */}
      {data ? (
        <button type="button" onClick={() => go('mushaf')} className="card flex flex-col gap-3 p-[18px] text-start">
          <span className="flex w-full items-center justify-between gap-2">
            <span className="text-[16px] font-bold text-slate-100">{tx.today}</span>
            <span className="chip tone-ok">{remaining ? tx.aboutMin(remaining) : tx.allDone}</span>
          </span>
          <span className="flex w-full justify-between gap-2 text-[14px] text-slate-300">
            <span>{tx.surahLine(name, total)}</span>
            <span>{tx.ofN(passedHere, total)}</span>
          </span>
          <span className="seg block h-2 w-full overflow-hidden rounded-full">
            <span className="block h-full rounded-full bg-brand-500" style={{ width: `${total ? (100 * passedHere) / total : 0}%` }} />
          </span>
        </button>
      ) : null}

      {/* نشاط الأسبوع */}
      <div className="card flex flex-col gap-3 p-[18px]">
        <div className="flex items-center justify-between">
          <span className="text-[16px] font-bold text-slate-100">{tx.week}</span>
          <button type="button" onClick={() => go('reports')} className="text-[13px] font-semibold text-brand-500">
            {tx.fullReport}
          </button>
        </div>
        <div className="flex h-16 items-end justify-between gap-2">
          {stat.week.map((d, i) => (
            <div
              key={d.key}
              className={`flex-1 rounded-lg ${!d.n ? 'seg' : i === 6 ? 'bg-brand-500' : 'week-bar'}`}
              style={{ height: d.n ? `${Math.max(12, d.avg)}%` : '8%' }}
              title={d.n ? tx.barTitle(d.label, d.avg, d.n) : tx.barEmpty(d.label)}
              role="img"
              aria-label={d.n ? tx.barTitle(d.label, d.avg, d.n) : tx.barEmpty(d.label)}
            />
          ))}
        </div>
        <div className="flex justify-between text-[11px] text-slate-500">
          {stat.week.map((d, i) => (
            <span key={d.key} className={`flex-1 text-center ${i === 6 ? 'font-bold text-brand-500' : ''}`}>
              {i === 6 ? tx.todayLabel : d.label}
            </span>
          ))}
        </div>
        {!stat.n ? <p className="m-0 text-center text-[12px] text-slate-500">{tx.noActivity}</p> : null}
      </div>
    </div>
  );
}
