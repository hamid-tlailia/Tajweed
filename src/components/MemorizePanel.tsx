'use client';

import { useMemo } from 'react';
import { useTahqiq } from '@/store';
import { arabicDigits } from '@/lib/corpus';
import { plainSurahName } from '@/lib/util';
import { ScreenHeader, Segmented } from './ui';
import { useState } from 'react';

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
  const riwayah = useTahqiq((s) => s.riwayah);
  const surahs = useTahqiq((s) => s.surahs);
  const selectSurah = useTahqiq((s) => s.selectSurah);
  const selectAyah = useTahqiq((s) => s.selectAyah);
  const setScope = useTahqiq((s) => s.setScope);
  const [tab, setTab] = useState<'review' | 'mem'>('review');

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

    return { complete, partial, ayahsPassed, ayahsAll, due };
  }, [progress, surahs, riwayah]);

  const open = (sid: number, ayah: number) => {
    setScope('ayah');
    selectSurah(sid);
    selectAyah(ayah);
    go('recite');
  };

  const ageLabel = (d: number) => (d === 2 ? 'منذ يومين' : `منذ ${arabicDigits(d)} ${d <= 10 ? 'أيام' : 'يومًا'}`);
  const memList = [...m.complete, ...m.partial.sort((a, b) => b[1].passed / b[1].total - a[1].passed / a[1].total)];

  return (
    <div className="fade-up">
      <ScreenHeader title="الحفظ والمراجعة" onBack={() => go('more')} />

      <div className="mx-auto flex max-w-[640px] flex-col gap-3.5">
        <div className="grid grid-cols-3 gap-2">
          {[
            { v: m.ayahsPassed, k: 'آية اجتزتها', warn: false },
            { v: m.complete.length, k: 'سور أتممتها', warn: false },
            { v: m.due.length, k: 'للمراجعة اليوم', warn: true },
          ].map((c) => (
            <div key={c.k} className="card flex flex-col items-center gap-0.5 px-2.5 py-3.5">
              <span className={`text-[24px] font-bold ${c.warn ? 'text-[#B45309] [.theme-night_&]:text-[#FCD34D]' : 'text-brand-500'}`}>{arabicDigits(c.v)}</span>
              <span className="text-[12px] text-slate-500">{c.k}</span>
            </div>
          ))}
        </div>

        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { id: 'review', label: 'المراجعة' },
            { id: 'mem', label: 'الحفظ' },
          ]}
        />

        {tab === 'review' ? (
          <div className="flex flex-col gap-2">
            <p className="m-0 text-[13px] leading-[1.7] text-slate-300">
              {m.due.length
                ? 'آياتٌ اجتزتها ومضى على آخر تسميعٍ لها يومان فأكثر. أقدمُها أولاها.'
                : m.ayahsPassed
                  ? 'لا مراجعةَ مستحقّة اليوم: كلُّ ما اجتزتَه سمّعتَه حديثًا.'
                  : 'اجتز آيةً أولًا ليُبنى لك جدولُ مراجعة.'}
            </p>
            {m.due.slice(0, 25).map((d, i) => (
              <button key={i} type="button" onClick={() => open(d.surahId, d.ayah)} className="card flex items-center gap-3 px-3.5 py-3 text-start text-slate-100">
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-[15px] font-semibold">
                    {plainSurahName(d.name)} · الآية {arabicDigits(d.ayah)}
                  </span>
                  <span className="text-[12px] text-slate-500">أفضل درجة {arabicDigits(d.best)}</span>
                </span>
                <span className="chip tone-amber flex-none">{ageLabel(d.days)}</span>
              </button>
            ))}
          </div>
        ) : null}

        {tab === 'mem' ? (
          <div className="flex flex-col gap-2">
            {memList.length ? (
              memList.slice(0, 30).map(([id, v]) => {
                const pct = Math.round((100 * v.passed) / v.total);
                const done = v.passed >= v.total;
                return (
                  <button key={id} type="button" onClick={() => open(id, 1)} className="card flex flex-col gap-2 p-3.5 text-start text-slate-100">
                    <span className="flex justify-between gap-2">
                      <span className="font-quran text-[20px] leading-[1.4]">{plainSurahName(v.name)}</span>
                      <span className="text-[13px] font-semibold text-slate-300">
                        {arabicDigits(v.passed)} من {arabicDigits(v.total)}
                      </span>
                    </span>
                    <span className="seg block h-1.5 overflow-hidden rounded-full">
                      <span className={`block h-full rounded-full ${done ? 'bg-brand-600' : 'bg-brand-500'}`} style={{ width: `${Math.max(2, pct)}%` }} />
                    </span>
                  </button>
                );
              })
            ) : (
              <div className="card flex flex-col items-center gap-3 p-5 text-center">
                <p className="m-0 text-[14px] text-slate-300">لم تجتز آيةً بعد — ابدأ بسورةٍ قصيرة.</p>
                <button type="button" className="btn px-6" onClick={() => go('surahs')}>
                  اختر سورة
                </button>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
