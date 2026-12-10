'use client';

import { useMemo } from 'react';
import { PASS_SCORE } from '@/lib/types';
import { useTahqiq } from '@/store';
import { LuBook, LuCalendar, LuCheck, LuMic, LuRefresh } from './icons';
import { Bar, Button, Card, Ring, ScreenHeader, Segmented } from './ui';
import { useState } from 'react';

const DAY_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const DAY = 86400000;

/**
 * ٠٨ — الحفظ والمراجعة.
 *
 * كلُّ رقمٍ من التقدّم المحفوظ (`progress`) ومن سجلّ الجلسات (`sessions`).
 * وجدولُ المراجعة ليس وعدًا: آياتٌ **اجتزتها فعلًا** ومضى على آخر تسميعٍ لها
 * يومان فأكثر — فهي أولى بالمراجعة. ولا يُعرض رقمٌ لم يصنعه المتعلّم.
 */
export default function MemorizePanel() {
  const go = useTahqiq((s) => s.setActiveTab);
  const progress = useTahqiq((s) => s.progress);
  const sessions = useTahqiq((s) => s.sessions);
  const riwayah = useTahqiq((s) => s.riwayah);
  const surahs = useTahqiq((s) => s.surahs);
  const selectSurah = useTahqiq((s) => s.selectSurah);
  const selectAyah = useTahqiq((s) => s.selectAyah);
  const setScope = useTahqiq((s) => s.setScope);
  const [tab, setTab] = useState<'memo' | 'revise' | 'log'>('memo');

  const m = useMemo(() => {
    const bySurah = new Map<number, { passed: number; total: number; name: string }>();
    for (const s of surahs) {
      const recs = progress[`${s.id}:${riwayah}`] ?? {};
      const passed = Object.values(recs).filter((r) => r.passed).length;
      if (passed) bySurah.set(s.id, { passed, total: s.numberOfAyahs, name: s.name });
    }
    const complete = [...bySurah.entries()].filter(([, v]) => v.passed >= v.total);
    const partial = [...bySurah.entries()].filter(([, v]) => v.passed < v.total);
    const ayahsPassed = [...bySurah.values()].reduce((n, v) => n + v.passed, 0);
    const ayahsAll = surahs.reduce((n, s) => n + s.numberOfAyahs, 0);

    // المراجعة: آياتٌ اجتزتها ومضى على آخر تسميعٍ لها يومان فأكثر
    const now = Date.now();
    const due: { surahId: number; ayah: number; name: string; days: number; best: number }[] = [];
    for (const [key, recs] of Object.entries(progress)) {
      if (!key.endsWith(`:${riwayah}`)) continue;
      const sid = Number(key.split(':')[0]);
      const name = surahs.find((x) => x.id === sid)?.name ?? '';
      for (const [ayahStr, r] of Object.entries(recs)) {
        if (!r.passed) continue;
        const days = Math.floor((now - r.at) / DAY);
        if (days >= 2) due.push({ surahId: sid, ayah: Number(ayahStr), name, days, best: r.bestScore });
      }
    }
    due.sort((a, b) => b.days - a.days);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const week = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today.getTime() - (6 - i) * DAY);
      const n = sessions.filter((s) => {
        const x = new Date(s.at);
        return x.getFullYear() === d.getFullYear() && x.getMonth() === d.getMonth() && x.getDate() === d.getDate();
      }).length;
      return { label: DAY_AR[d.getDay()], n };
    });

    return { complete, partial, ayahsPassed, ayahsAll, due, week };
  }, [progress, surahs, riwayah, sessions]);

  const open = (sid: number, ayah: number) => {
    setScope('ayah');
    selectSurah(sid);
    selectAyah(ayah);
    go('recite');
  };

  return (
    <div className="fade-up">
      <ScreenHeader title="الحفظ والمراجعة" sub={`${m.ayahsPassed} آية اجتزتها`} onBack={() => go('learn')} />

      <div className="mx-auto max-w-[640px] space-y-3">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { id: 'memo', label: 'الحفظ' },
            { id: 'revise', label: `المراجعة${m.due.length ? ` (${m.due.length})` : ''}` },
            { id: 'log', label: 'السجل' },
          ]}
        />

        {tab === 'memo' ? (
          <>
            <Card className="flex items-center gap-4">
              <Ring value={m.ayahsAll ? (100 * m.ayahsPassed) / m.ayahsAll : 0} size={110} tone="mint" label="من المصحف" />
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-semibold text-slate-100">ما أتقنتَه</p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-slate-300">
                  {m.ayahsPassed ? (
                    <>
                      <b className="text-brand-600">{m.ayahsPassed}</b> آية من {m.ayahsAll}
                      {m.complete.length ? ` · ${m.complete.length} سورة كاملة` : ''}
                    </>
                  ) : (
                    'لم تجتز آيةً بعد — ابدأ بسورةٍ قصيرة.'
                  )}
                </p>
                <Button variant="ghost" size="sm" className="mt-2.5" onClick={() => go('surahs')}>
                  <LuBook className="h-4 w-4" /> اختر سورة
                </Button>
              </div>
            </Card>

            {m.complete.length ? (
              <>
                <p className="px-1 text-[11.5px] font-semibold text-slate-400">سورٌ أتممتَها</p>
                <div className="flex flex-wrap gap-2">
                  {m.complete.map(([id, v]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => open(id, 1)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-mint-400/50 bg-mint-500/10 px-3 py-1.5 text-[11.5px] text-mint-300"
                    >
                      <LuCheck className="h-3.5 w-3.5" />
                      <span className="font-quran text-[14px]">{v.name}</span>
                    </button>
                  ))}
                </div>
              </>
            ) : null}

            {m.partial.length ? (
              <>
                <p className="px-1 pt-1 text-[11.5px] font-semibold text-slate-400">سورٌ قيد الحفظ</p>
                <ul className="space-y-2">
                  {m.partial.slice(0, 10).map(([id, v]) => (
                    <li key={id}>
                      <button
                        type="button"
                        onClick={() => open(id, 1)}
                        className="w-full rounded-2xl border border-line bg-ink-900 p-3 text-start shadow-panel transition hover:border-brand-500/45"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="truncate font-quran text-[16px] text-slate-100">{v.name}</span>
                          <span className="shrink-0 font-brand text-[11px] text-brand-600" dir="ltr">
                            {v.passed}/{v.total}
                          </span>
                        </div>
                        <Bar value={(100 * v.passed) / v.total} tone="mint" className="mt-2" />
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </>
        ) : null}

        {tab === 'revise' ? (
          m.due.length ? (
            <>
              <Card tone="gold">
                <p className="flex items-start gap-2 text-[11.5px] leading-relaxed text-slate-200">
                  <LuCalendar className="mt-0.5 h-4 w-4 shrink-0 text-gold-200" />
                  هذه آياتٌ <b>اجتزتها فعلًا</b> ومضى على آخر تسميعٍ لها يومان فأكثر — أولاها بالمراجعة أقدمُها عهدًا.
                </p>
              </Card>
              <ul className="space-y-2">
                {m.due.slice(0, 25).map((d, i) => (
                  <li key={i}>
                    <button
                      type="button"
                      onClick={() => open(d.surahId, d.ayah)}
                      className="flex w-full items-center gap-3 rounded-2xl border border-line bg-ink-900 p-3 text-start shadow-panel transition hover:border-brand-500/45"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-500/12 font-brand text-[12px] font-bold text-gold-200" dir="ltr">
                        {d.days}ي
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-quran text-[15px] text-slate-100">
                          {d.name} — الآية {d.ayah}
                        </span>
                        <span className="mt-0.5 block text-[10.5px] text-slate-400">أفضل درجة {d.best}%</span>
                      </span>
                      <LuMic className="h-5 w-5 shrink-0 text-brand-500" />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <Card tone="mint" className="text-center">
              <p className="font-brand text-[17px] font-bold text-mint-300">لا مراجعةَ مستحقّة اليوم</p>
              <p className="mt-2 text-[12px] leading-relaxed text-slate-300">
                {m.ayahsPassed ? 'كلُّ ما اجتزتَه سمّعتَه حديثًا — عد غدًا.' : 'اجتز آيةً أولًا ليُبنى لك جدولُ مراجعة.'}
              </p>
            </Card>
          )
        ) : null}

        {tab === 'log' ? (
          <Card>
            <p className="text-[12px] font-semibold text-slate-100">سجلُّ النشاط — سبعةُ أيام</p>
            {sessions.length ? (
              <>
                <div className="mt-3 flex items-end justify-between gap-1.5" style={{ height: 96 }}>
                  {m.week.map((d, i) => {
                    const max = Math.max(1, ...m.week.map((x) => x.n));
                    return (
                      <div key={i} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1">
                        {d.n ? <span className="font-brand text-[9.5px] text-slate-400" dir="ltr">{d.n}</span> : null}
                        <div
                          className={`w-full rounded-t-md ${d.n ? 'bg-mint-400' : 'bg-ink-700'}`}
                          style={{ height: d.n ? `${Math.max(8, (d.n / max) * 64)}px` : '4px' }}
                        />
                        <span className="truncate text-[9px] text-slate-400">{d.label}</span>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-3 text-[10.5px] leading-relaxed text-slate-400">
                  عددُ جلسات التسميع في كلّ يوم. الإجمالي {sessions.length} جلسة.
                </p>
                <Button variant="ghost" size="sm" className="mt-3" onClick={() => go('reports')}>
                  <LuRefresh className="h-4 w-4" /> التقرير الكامل
                </Button>
              </>
            ) : (
              <p className="mt-2 text-[12px] leading-relaxed text-slate-300">لا جلساتٍ بعد.</p>
            )}
          </Card>
        ) : null}
      </div>
    </div>
  );
}
