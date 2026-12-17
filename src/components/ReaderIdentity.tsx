'use client';

import { useState, useSyncExternalStore } from 'react';
import {
  confirmSameReader,
  readerIdentity,
  selectReader,
  startNewReader,
  subscribeReader,
  type ReaderIdentity as Id,
} from '@/lib/ghunna-selfref';

/**
 * القارئُ النشط ومخزنُ غنّاته — مرجعُ الغنّة مربوطٌ بالقارئ لا بالتبويب
 * (`ghunna-selfref.ts`).
 *
 * - يظهر القارئُ النشطُ قبل كلّ تسجيل («القارئ النشط: القارئ الأوّل»).
 * - بعد أوّل تسجيلٍ يُسأل «هل أنت القارئ نفسه؟» حتّى يُجاب، ولا يمنع التسجيل: من لم
 *   يُجب حُكم عليه بحارس الوسيط وحده.
 * - «قارئٌ آخر» / «تبديل القارئ» يعرض قرّاءَ الجلسة («القارئ الثاني»…) فيعود
 *   المستخدمُ صراحةً إلى مخزن أحدهم، أو «قارئٌ جديد» فيُفتح له مخزنٌ فارغ
 *   (أمرُ صاحب المستودع ١٧/١٢ ١٨:٣٤ بتوقيت قطر). لا يُختار قارئٌ سابقٌ تلقائيًّا.
 */
let snap: Id | null = null;
const subscribe = (f: () => void) =>
  subscribeReader(() => {
    snap = null;
    f();
  });
const getSnapshot = (): Id => {
  if (!snap) snap = readerIdentity();
  return snap;
};
const SERVER: Id = { current: null, label: 'القارئ', readers: [], ordinal: null, confirmed: false, hasData: false, ask: false };

const plural = (n: number) =>
  n === 1 ? 'تسجيلٌ واحد' : n === 2 ? 'تسجيلان' : n <= 10 ? `${n.toLocaleString('ar-EG')} تسجيلات` : `${n.toLocaleString('ar-EG')} تسجيلًا`;

export default function ReaderIdentity({ disabled }: { disabled?: boolean }) {
  const id = useSyncExternalStore(subscribe, getSnapshot, () => SERVER);
  const [choosing, setChoosing] = useState(false);
  if (!id.current) {
    // قبل أوّل تسجيلٍ في الجلسة: يُفتح له «القارئ الأوّل» عند حفظ غنّاته
    return (
      <p className="m-0 text-center text-[11.5px] text-[#8FB3A8]" data-testid="reader-identity-line" data-reader="none">
        القارئ النشط: <span className="font-semibold text-[#F1F7F4]">القارئ الأوّل</span>.
      </p>
    );
  }
  const btn = 'rounded-full px-3 py-1.5 text-[12.5px] font-semibold transition disabled:opacity-40';
  const box = 'mx-auto flex w-full max-w-[420px] flex-col gap-2 rounded-2xl bg-[#0B3A2F] px-4 py-3';
  const others = id.readers.filter((r) => r.id !== id.current);

  if (choosing) {
    return (
      <div className={box} role="group" aria-label="اختيار القارئ" data-testid="reader-identity-choose">
        <p className="m-0 text-[13px] font-semibold text-[#F1F7F4]">مَن يقرأ الآن؟</p>
        <p className="m-0 text-[11.5px] leading-relaxed text-[#A7C7BC]">
          اختر قارئًا سبق أن قرأ في هذه الجلسة لتُقاس غنّتُه بغنّاته هو، أو «قارئٌ جديد» إن لم يقرأ بعد.
        </p>
        <div className="flex flex-wrap gap-2">
          {others.map((r) => (
            <button
              key={r.id}
              type="button"
              disabled={disabled}
              data-reader={r.id}
              onClick={() => {
                selectReader(r.id);
                setChoosing(false);
              }}
              className={`${btn} bg-[#0B5D47] text-white`}
            >
              {r.label}
              {r.recordings ? ` (${plural(r.recordings)})` : ''}
            </button>
          ))}
          <button
            type="button"
            disabled={disabled}
            data-reader="new"
            onClick={() => {
              startNewReader();
              setChoosing(false);
            }}
            className={`${btn} bg-[#062E25] text-[#F1F7F4]`}
          >
            قارئٌ جديد
          </button>
          <button type="button" disabled={disabled} onClick={() => setChoosing(false)} className={`${btn} text-[#A7C7BC]`}>
            إلغاء
          </button>
        </div>
      </div>
    );
  }

  if (id.ask) {
    return (
      <div className={box} role="group" aria-label="هويّة القارئ" data-testid="reader-identity-ask">
        <p className="m-0 text-[13px] font-semibold text-[#F1F7F4]">هل أنت {id.label} نفسه؟</p>
        <p className="m-0 text-[11.5px] leading-relaxed text-[#A7C7BC]">
          تُقاس غنّتُك بغنّاتك أنت في هذه الجلسة. فإن قرأ غيرُك على هذا الجهاز فاختر «قارئٌ آخر» لئلّا تختلط غنّاتكما.
        </p>
        <div className="flex gap-2">
          <button type="button" disabled={disabled} onClick={confirmSameReader} className={`${btn} bg-[#0B5D47] text-white`}>
            نعم، أنا نفسه
          </button>
          <button type="button" disabled={disabled} onClick={() => setChoosing(true)} className={`${btn} bg-[#062E25] text-[#F1F7F4]`}>
            قارئٌ آخر
          </button>
        </div>
      </div>
    );
  }

  return (
    <p className="m-0 text-center text-[11.5px] text-[#8FB3A8]" data-testid="reader-identity-line" data-reader={id.current}>
      القارئ النشط: <span className="font-semibold text-[#F1F7F4]">{id.label}</span>
      {id.confirmed ? '، وتُقاس غنّتُه بغنّاته هو.' : '.'}{' '}
      <button type="button" disabled={disabled} onClick={() => setChoosing(true)} className="font-semibold text-[#F1F7F4] underline disabled:opacity-40">
        تبديل القارئ
      </button>
    </p>
  );
}
