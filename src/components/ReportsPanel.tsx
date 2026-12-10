'use client';

import { useMemo } from 'react';
import type { SessionRecord } from '@/lib/types';
import { PASS_SCORE } from '@/lib/types';
import { useTahqiq } from '@/store';
import { Bar, Card, Medallion, Panel, Ring, SectionTitle } from './ui';

const DAY = 86400000;
const DAY_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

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

  if (!sessions.length) {
    return (
      <Panel title="تقارير أدائك" subtitle="تُبنى من تمرينك، فتبدأ بأوّل تسميع">
        <Card tone="brand" className="text-center">
          <p className="font-brand text-[18px] font-bold text-brand-500">لا تمرينَ بعد</p>
          <p className="mt-2 text-[12px] leading-relaxed text-slate-300">
            سجّل تلاوةَ آيةٍ واحدة من تبويب <b className="text-brand-500">التمرين</b>، ثم عُد إلى هنا: تُحسب لك هذه
            التقارير من تمرينك أنت — لا نعرض أرقامًا لم تصنعها.
          </p>
        </Card>
      </Panel>
    );
  }

  return (
    <Panel
      title="تقارير أدائك"
      subtitle={`${r.count} جلسة تسميع · منذ ${new Date(r.first).toLocaleDateString('ar')}`}
      className="fade-up"
    >
      {/* الإتقان العام */}
      <div className="mb-5 flex flex-wrap items-center justify-center gap-5">
        <Ring value={r.mastery} label="معدّل الإتقان" tone={r.mastery >= PASS_SCORE ? 'mint' : r.mastery >= 50 ? 'warn' : 'danger'} size={132} />
        <div className="grid flex-1 grid-cols-2 gap-2.5" style={{ minWidth: 190 }}>
          <Mini label="جلسات التسميع" value={r.count} />
          <Mini label="آياتٌ اجتزتها" value={r.passedAyahs} />
          <Mini label="أفضل درجة" value={`${r.best}%`} />
          <Mini label="أيامُ التمرين" value={r.activeDays} />
        </div>
      </div>

      {/* تطوّر الأداء — سبعةُ أيام */}
      <SectionTitle hint="متوسّطُ درجاتك في كل يوم من الأسبوع الماضي">تطوّر الأداء</SectionTitle>
      <Card className="mb-5">
        <div className="flex items-end justify-between gap-1.5" style={{ height: 132 }}>
          {r.week.map((d) => (
            <div key={d.key} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
              {d.n ? (
                <span className="font-brand text-[10px] font-semibold text-slate-300" dir="ltr">
                  {d.avg}%
                </span>
              ) : null}
              <div
                className={`w-full rounded-t-lg transition-[height] duration-700 ${
                  d.n ? (d.avg >= PASS_SCORE ? 'bg-brand-500' : 'bg-warn-500') : 'bg-ink-700'
                }`}
                style={{ height: d.n ? `${Math.max(6, (d.avg / 100) * 96)}px` : '4px' }}
                title={d.n ? `${d.label}: ${d.avg}% من ${d.n} جلسة` : `${d.label}: لا تمرين`}
              />
              <span className="truncate text-[9.5px] text-slate-400">{d.label}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[10px] leading-relaxed text-slate-500">
          العمودُ الفارغ يومٌ لم تتمرّن فيه. والأخضرُ بلغ حدّ الاجتياز ({PASS_SCORE}٪).
        </p>
      </Card>

      {/* أكثر الأخطاء تكرارًا */}
      <SectionTitle hint="أحكامٌ خرجت كلماتُها عن المقدار في تمرينك">أكثر ما يحتاج تدريبًا</SectionTitle>
      {r.weak.length ? (
        <ul className="mb-5 space-y-2">
          {r.weak.map((w) => (
            <li key={w.label}>
              <Card className="py-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-quran text-[17px] text-slate-100">{w.label}</span>
                  <span className="shrink-0 font-brand text-[11px] text-warn-300" dir="ltr">
                    {w.miss}/{w.miss + w.ok}
                  </span>
                </div>
                <Bar value={(100 * w.miss) / Math.max(1, w.miss + w.ok)} tone="warn" className="mt-2" />
                <p className="mt-1.5 text-[10px] text-slate-400">
                  خرجت عن المقدار {w.miss} مرّة من {w.miss + w.ok}.
                </p>
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <Card tone="mint" className="mb-5">
          <p className="text-[12px] leading-relaxed text-slate-200">لم يخرج حكمٌ عن المقدار في تمرينك بعد.</p>
        </Card>
      )}

      {/* ما أتقنتَه */}
      <SectionTitle hint="أحكامٌ جاءت كلماتُها في المقدار ولم تخرج عنه">أحكامٌ أتقنتَها</SectionTitle>
      {r.strong.length ? (
        <div className="mb-5 flex flex-wrap gap-2">
          {r.strong.map((w) => (
            <span
              key={w.label}
              className="inline-flex items-center gap-1.5 rounded-full border border-mint-500/45 bg-mint-500/10 px-3 py-1.5 text-[11px] text-mint-300"
            >
              <span aria-hidden>✓</span>
              <span className="font-quran text-[14px]">{w.label}</span>
              <span className="font-brand text-[10px] opacity-80" dir="ltr">
                {w.ok}
              </span>
            </span>
          ))}
        </div>
      ) : (
        <Card className="mb-5">
          <p className="text-[12px] leading-relaxed text-slate-300">لم يُتقَن حكمٌ بعد — تمرَّن أكثر ليظهر هنا.</p>
        </Card>
      )}

      {/* تقدّمُ السورة المختارة */}
      {data ? (
        <>
          <SectionTitle hint={`${passedHere} من ${total} آية اجتزتها في هذه السورة`}>تقدّم {data.meta.name}</SectionTitle>
          {total > 0 && passedHere >= total ? (
            <Card tone="mint" className="mb-3 text-center success-burst">
              <p className="font-brand text-[18px] font-bold text-mint-300">أتممت السورة</p>
              <p className="mt-1 text-[11px] text-slate-400">كلُّ آياتها اجتازت حدّ {PASS_SCORE}٪ — أحسنت.</p>
            </Card>
          ) : null}
          <div className="mb-3 grid grid-cols-3 gap-2.5">
            <Mini label="الآيات المُجتازة" value={`${passedHere}/${total}`} />
            <Mini label="نسبة الإتمام" value={`${total ? Math.round((100 * passedHere) / total) : 0}%`} />
            <Mini
              label="متوسّط أفضل درجة"
              value={(() => {
                const att = data.ayahs.filter((a) => recs[a.numberInSurah]);
                return att.length ? `${Math.round(att.reduce((n, a) => n + (recs[a.numberInSurah]?.bestScore ?? 0), 0) / att.length)}%` : '—';
              })()}
            />
          </div>
          <Bar value={total ? (100 * passedHere) / total : 0} tone="mint" className="mb-3" />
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
                  className={`rounded-xl p-0.5 transition ${
                    a.numberInSurah === selectedAyah ? 'ring-2 ring-brand-400' : ''
                  } ${rec?.passed ? 'opacity-100' : rec ? 'opacity-85' : 'opacity-55'}`}
                >
                  <Medallion n={a.numberInSurah} active={!!rec?.passed} />
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-[10px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-mint-500/80" /> مُجتازة
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-warn-500/80" /> حاولتَ ولم تجتز
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-ink-700" /> لم تُقرأ
            </span>
          </div>
        </>
      ) : null}

      <p className="mt-5 text-[10px] leading-relaxed text-slate-500">
        كلُّ رقمٍ هنا محسوبٌ من تمرينك المحفوظ على جهازك — لا يُرفع شيءٌ منه إلى الإنترنت، ولا يُعرض رقمٌ لم تصنعه.
      </p>
    </Panel>
  );
}

function Mini({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-2xl border border-line bg-ink-850 px-3 py-2.5">
      <div className="text-[10px] text-slate-400">{label}</div>
      <div className="mt-1 font-brand text-[18px] font-bold leading-none text-brand-500" dir="ltr">
        {value}
      </div>
    </div>
  );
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
