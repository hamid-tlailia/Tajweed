'use client';

import { useMemo, type ReactNode } from 'react';
import type { SessionRecord } from '@/lib/types';
import { PASS_SCORE } from '@/lib/types';
import { useTahqiq } from '@/store';
import { arabicDigits } from '@/lib/corpus';
import { plainSurahName } from '@/lib/util';
import { Medallion, ScreenHeader } from './ui';

const DAY = 86400000;
const DAY_AR = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];

/**
 * تقاريرُ الأداء — من البيانات المحفوظة وحدها.
 *
 * كلُّ رقمٍ هنا محسوبٌ من `sessions` (سجلُّ جلسات التسميع، يُلحَق بكل نتيجةٍ
 * مكتملة) ومن `progress` (أفضلُ درجةٍ لكل آية). فإن لم يكن للمتعلّم تمرينٌ بعد
 * قيل له ذلك — ولا تُعرض أرقامٌ مُختلقة ولا رسومٌ تجريبيّة.
 */
export default function ReportsPanel() {
  const sessions = useTahqiq((s) => s.sessions);
  const progress = useTahqiq((s) => s.progress);
  const data = useTahqiq((s) => s.surahCache[s.selectedSurahId] ?? null);
  const surahId = useTahqiq((s) => s.selectedSurahId);
  const riwayah = useTahqiq((s) => s.riwayah);
  const selectedAyah = useTahqiq((s) => s.selectedAyah);
  const selectAyah = useTahqiq((s) => s.selectAyah);
  const setScope = useTahqiq((s) => s.setScope);
  const setActiveTab = useTahqiq((s) => s.setActiveTab);

  const r = useMemo(() => report(sessions), [sessions]);

  const recs = progress[`${surahId}:${riwayah}`] ?? {};
  const total = data?.meta.numberOfAyahs ?? 0;
  const passedHere = data ? data.ayahs.filter((a) => recs[a.numberInSurah]?.passed).length : 0;

  const header = (
    <ScreenHeader title="تقارير أدائك" sub="من تمرينك أنت، فلا أرقام لم تصنعها" onBack={() => setActiveTab('more')} />
  );

  if (!sessions.length) {
    return (
      <div className="fade-up">
        {header}
        <div className="card mx-auto flex max-w-[640px] flex-col items-center gap-2.5 p-6 text-center">
          <p className="text-[17px] font-bold text-slate-100">لا تمرينَ بعد</p>
          <p className="text-[13px] leading-relaxed text-slate-500">
            سجّل تلاوةَ آيةٍ واحدة، ثم عُد إلى هنا: تُحسب لك هذه التقارير من تمرينك أنت.
          </p>
          <button type="button" className="btn mt-1 px-6" onClick={() => setActiveTab('recite')}>
            ابدأ التلاوة
          </button>
        </div>
      </div>
    );
  }

  const weekActive = r.week.filter((d) => d.n).length;
  const stats: { k: string; v: ReactNode; accent?: boolean }[] = [
    { k: 'معدّل الإتقان', v: `${arabicDigits(r.mastery)}٪`, accent: true },
    { k: 'جلسات التسميع', v: arabicDigits(r.count) },
    { k: 'آياتٌ اجتزتها', v: arabicDigits(r.passedAyahs) },
    {
      k: 'أيام التمرين',
      v: (
        <>
          {arabicDigits(weekActive)} <span className="text-[13px] font-medium text-slate-500">من ٧</span>
        </>
      ),
    },
  ];

  return (
    <div className="fade-up">
      {header}
      <div className="mx-auto flex max-w-[640px] flex-col gap-3.5">
        <div className="grid grid-cols-2 gap-2">
          {stats.map((c) => (
            <div key={c.k} className="card flex flex-col gap-0.5 p-3.5">
              <span className="text-[12px] text-slate-500">{c.k}</span>
              <span className={`text-[26px] font-bold ${c.accent ? 'text-brand-500' : 'text-slate-100'}`}>{c.v}</span>
            </div>
          ))}
        </div>

        {/* تطوّر الأداء: متوسّطُ كلّ يوم، وخطُّ حدّ الاجتياز */}
        <div className="card flex flex-col gap-2.5 p-4">
          <div className="flex items-center justify-between">
            <span className="text-[15px] font-bold text-slate-100">تطوّر الأداء</span>
            <span className="text-[12px] text-slate-500">متوسّط درجتك كلّ يوم</span>
          </div>
          <div className="relative flex h-[110px] items-end gap-2.5">
            <span className="absolute inset-x-0 border-t border-dashed border-brand-600" style={{ bottom: `${PASS_SCORE}%` }} />
            <span
              className="absolute bg-ink-900 px-1 text-[10px] text-brand-600 ltr:right-0 rtl:left-0"
              style={{ bottom: `${PASS_SCORE}%`, transform: 'translateY(50%)' }}
            >
              {arabicDigits(PASS_SCORE)} حدّ الاجتياز
            </span>
            {r.week.map((d, i) => (
              <div
                key={d.key}
                className={`flex-1 rounded-lg ${!d.n ? 'seg' : i === 6 && d.avg >= PASS_SCORE ? 'bar-best' : d.avg >= PASS_SCORE ? 'bar-ok' : 'bar-low'}`}
                style={{ height: d.n ? `${Math.max(4, d.avg)}%` : '3%' }}
                title={d.n ? `${d.label}: ${d.avg}٪ من ${d.n} جلسة` : `${d.label}: لا تمرين`}
                role="img"
                aria-label={d.n ? `${d.label}: ${d.avg}٪` : `${d.label}: لا تمرين`}
              />
            ))}
          </div>
          <div className="flex justify-between text-[11px] text-slate-500">
            {r.week.map((d, i) => (
              <span key={d.key} className="flex-1 text-center">
                {i === 6 ? 'اليوم' : d.label}
              </span>
            ))}
          </div>
        </div>

        {/* أكثر ما يحتاج تدريبًا */}
        <div className="card flex flex-col gap-3 p-4">
          <span className="text-[15px] font-bold text-slate-100">أكثر ما يحتاج تدريبًا</span>
          {r.weak.length ? (
            r.weak.map((w) => {
              const n = w.miss + w.ok;
              return (
                <button key={w.label} type="button" onClick={() => setActiveTab('academy')} className="flex flex-col gap-1.5 text-start text-slate-100">
                  <span className="flex justify-between gap-2 text-[14px]">
                    <span className="font-semibold">{w.label}</span>
                    <span className="text-[12px] text-slate-500">
                      خرج {timesAr(w.miss)} من {arabicDigits(n)}
                    </span>
                  </span>
                  <span className="block h-1.5 overflow-hidden rounded-full bg-ink-950">
                    <span className="bar-err block h-full rounded-full" style={{ width: `${Math.round((100 * w.miss) / Math.max(1, n))}%` }} />
                  </span>
                </button>
              );
            })
          ) : (
            <p className="m-0 text-[13px] text-slate-500">لم يخرج حكمٌ عن المقدار في تمرينك بعد.</p>
          )}
        </div>

        {/* ما وراء التصميم: الأحكامُ المتقنة وتقدّمُ السورة، مطويّة */}
        <details className="group">
          <summary className="cursor-pointer list-none text-center text-[12px] text-slate-500 underline underline-offset-4 [&::-webkit-details-marker]:hidden">
            ما أتقنتَه، وتقدّمُ السورة المختارة
          </summary>
          <div className="mt-3 flex flex-col gap-3">
            <div className="card flex flex-col gap-2 p-4">
              <span className="text-[15px] font-bold text-slate-100">أحكامٌ أتقنتَها</span>
              {r.strong.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {r.strong.map((w) => (
                    <span key={w.label} className="chip tone-ok">
                      ✓ {w.label} · {arabicDigits(w.ok)}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="m-0 text-[13px] text-slate-500">لم يُتقَن حكمٌ بعد — تمرَّن أكثر ليظهر هنا.</p>
              )}
            </div>
            {data ? (
              <div className="card flex flex-col gap-2.5 p-4">
                <span className="flex justify-between gap-2">
                  <span className="text-[15px] font-bold text-slate-100">تقدّم {plainSurahName(data.meta.name)}</span>
                  <span className="text-[13px] font-semibold text-slate-300">
                    {arabicDigits(passedHere)} من {arabicDigits(total)}
                  </span>
                </span>
                <span className="seg block h-1.5 overflow-hidden rounded-full">
                  <span className="block h-full rounded-full bg-brand-600" style={{ width: `${total ? Math.round((100 * passedHere) / total) : 0}%` }} />
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {data.ayahs.map((a) => {
                    const rec = recs[a.numberInSurah];
                    return (
                      <button
                        key={a.numberInSurah}
                        type="button"
                        onClick={() => {
                          setScope('ayah');
                          selectAyah(a.numberInSurah);
                          setActiveTab('recite');
                        }}
                        title={rec ? `أفضل درجة ${rec.bestScore}%` : 'لم تُقرأ بعد'}
                        aria-label={`الآية ${a.numberInSurah}${rec?.passed ? ' — مجتازة' : ''}`}
                        className={`rounded-xl p-0.5 ${a.numberInSurah === selectedAyah ? 'ring-2 ring-brand-500' : ''} ${rec?.passed ? '' : rec ? 'opacity-85' : 'opacity-55'}`}
                      >
                        <Medallion n={a.numberInSurah} active={!!rec?.passed} />
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        </details>
      </div>
    </div>
  );
}

/** «مرّة» و«مرّتين» و«٣ مرّات» */
function timesAr(n: number): string {
  if (n === 1) return 'مرّة';
  if (n === 2) return 'مرّتين';
  return `${arabicDigits(n)} ${n <= 10 ? 'مرّات' : 'مرّةً'}`;
}

/* ---------------- الحساب ---------------- */

function report(sessions: SessionRecord[]) {
  const count = sessions.length;
  const first = sessions[0]?.at ?? Date.now();
  const scores = sessions.map((s) => s.score);
  const mastery = Math.round(scores.reduce((a, b) => a + b, 0) / Math.max(1, count));
  const best = Math.max(0, ...scores);
  const passedAyahs = new Set(sessions.filter((s) => s.passed).map((s) => `${s.surahId}:${s.ayah}`)).size;
  const activeDays = new Set(sessions.map((s) => new Date(s.at).toDateString())).size;

  // سبعةُ أيامٍ منتهيةٌ باليوم
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today.getTime() - (6 - i) * DAY);
    const inDay = sessions.filter((s) => {
      const x = new Date(s.at);
      return x.getFullYear() === d.getFullYear() && x.getMonth() === d.getMonth() && x.getDate() === d.getDate();
    });
    return {
      key: d.toDateString(),
      label: DAY_AR[d.getDay()],
      n: inDay.length,
      avg: inDay.length ? Math.round(inDay.reduce((a, b) => a + b.score, 0) / inDay.length) : 0,
    };
  });

  // الأحكام: كم مرّةً خرجت عن المقدار وكم مرّةً جاءت فيه
  const tally = new Map<string, { label: string; miss: number; ok: number }>();
  const bump = (label: string, k: 'miss' | 'ok') => {
    const e = tally.get(label) ?? { label, miss: 0, ok: 0 };
    e[k]++;
    tally.set(label, e);
  };
  for (const s of sessions) {
    for (const l of s.missedRules) bump(l, 'miss');
    for (const l of s.okRules) bump(l, 'ok');
  }
  const all = [...tally.values()];
  const weak = all
    .filter((w) => w.miss >= 2 && w.miss / (w.miss + w.ok) >= 0.25)
    .sort((a, b) => b.miss - a.miss)
    .slice(0, 5);
  const weakSet = new Set(weak.map((w) => w.label));
  const strong = all
    .filter((w) => !weakSet.has(w.label) && w.ok >= 3 && w.miss / Math.max(1, w.ok) <= 0.2)
    .sort((a, b) => b.ok - a.ok)
    .slice(0, 10);

  return { count, first, mastery, best, passedAyahs, activeDays, week, weak, strong };
}
