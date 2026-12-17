'use client';

import { useSyncExternalStore } from 'react';
import { confirmSameReader, readerIdentity, startNewReader, subscribeReader, type ReaderIdentity as Id } from '@/lib/ghunna-selfref';

/**
 * «هل أنت القارئ نفسه؟» — مرجعُ الغنّة مربوطٌ بالقارئ لا بالتبويب
 * (`ghunna-selfref.ts`). يُسأل بعد أوّل تسجيلٍ في الجلسة حتّى يُجاب، ولا يمنع
 * التسجيل: من لم يُجب حُكم عليه بحارس الوسيط وحده.
 * وبعد الجواب يبقى سطرٌ صغيرٌ يُبدَّل منه القارئ متى شاء.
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
const SERVER: Id = { current: null, ordinal: null, confirmed: false, hasData: false, ask: false };

export default function ReaderIdentity({ disabled }: { disabled?: boolean }) {
  const id = useSyncExternalStore(subscribe, getSnapshot, () => SERVER);
  if (!id.current) return null;
  const btn =
    'rounded-full px-3 py-1.5 text-[12.5px] font-semibold transition disabled:opacity-40';
  if (id.ask) {
    return (
      <div
        className="mx-auto flex w-full max-w-[420px] flex-col gap-2 rounded-2xl bg-[#0B3A2F] px-4 py-3"
        role="group"
        aria-label="هويّة القارئ"
        data-testid="reader-identity-ask"
      >
        <p className="m-0 text-[13px] font-semibold text-[#F1F7F4]">هل أنت القارئ نفسه؟</p>
        <p className="m-0 text-[11.5px] leading-relaxed text-[#A7C7BC]">
          تُقاس غنّتُك بغنّاتك أنت في هذه الجلسة. فإن قرأ غيرُك على هذا الجهاز فاختر «قارئٌ آخر» لئلّا تختلط غنّاتكما.
        </p>
        <div className="flex gap-2">
          <button type="button" disabled={disabled} onClick={confirmSameReader} className={`${btn} bg-[#0B5D47] text-white`}>
            نعم، أنا نفسه
          </button>
          <button type="button" disabled={disabled} onClick={startNewReader} className={`${btn} bg-[#062E25] text-[#F1F7F4]`}>
            قارئٌ آخر
          </button>
        </div>
      </div>
    );
  }
  if (!id.confirmed) return null;
  return (
    <p className="m-0 text-center text-[11.5px] text-[#8FB3A8]" data-testid="reader-identity-line">
      تُقاس غنّتك بغنّاتك أنت{id.ordinal && id.ordinal > 1 ? ` (القارئ ${id.ordinal})` : ''}.{' '}
      <button type="button" disabled={disabled} onClick={startNewReader} className="font-semibold text-[#F1F7F4] underline disabled:opacity-40">
        قارئٌ آخر؟
      </button>
    </p>
  );
}
