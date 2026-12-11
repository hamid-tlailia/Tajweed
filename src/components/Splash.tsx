'use client';

import { useEffect, useState } from 'react';
import { useTahqiq } from '@/store';

/** يُحفظ على الجهاز بعد أوّل «ابدأ»: فلا تُعرض أزرارُ البداية بعدها */
const SEEN_KEY = 'tahqiq-onboarded-v1';

const POINTS = ['يعمل على جهازك، ولا يُرفع صوتُك إلى الإنترنت', 'رواية حفص عن عاصم', 'أداةُ تمرين لا تُغني عن المُقرئ'];

/**
 * شاشةُ البداية، كما رُسمت في «نور».
 *
 * في أوّل فتحٍ على الجهاز: الشعار والتعريف وزرّا «ابدأ» و«Continue in English»،
 * ولا تذوب حتى يُضغط أحدُهما. وبعدها: الشعارُ وحده لحظةً ثم يذوب، ولا يحجب شيئًا
 * (يُزال من الشجرة). والمحتوى يُركَّب تحتها في الوقت نفسه فلا تُؤخّر العمل.
 */
export default function Splash() {
  const setLang = useTahqiq((s) => s.setLang);
  const [on, setOn] = useState(true);
  const [fade, setFade] = useState(false);
  const [intro, setIntro] = useState(false);

  useEffect(() => {
    let seen = true;
    try {
      seen = localStorage.getItem(SEEN_KEY) === '1';
    } catch {
      /* التخزين غير متاح: نعاملها كأنها ليست أوّل مرّة */
    }
    if (!seen) {
      setIntro(true);
      return;
    }
    const a = setTimeout(() => setFade(true), 900);
    const b = setTimeout(() => setOn(false), 1500);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, []);

  const start = (lang: 'ar' | 'en') => {
    try {
      localStorage.setItem(SEEN_KEY, '1');
    } catch {
      /* noop */
    }
    setLang(lang);
    setFade(true);
    setTimeout(() => setOn(false), 450);
  };

  if (!on) return null;

  return (
    <div
      role={intro ? 'dialog' : undefined}
      aria-modal={intro ? true : undefined}
      aria-label={intro ? 'تحقّق: البداية' : undefined}
      aria-hidden={intro ? undefined : true}
      dir="rtl"
      className={`fixed inset-0 z-[200] flex flex-col items-center bg-[#062E25] px-7 text-white transition-opacity duration-500 ${
        intro ? 'justify-between pb-14 pt-[120px]' : 'justify-center'
      } ${fade ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
      style={{ paddingTop: intro ? 'calc(env(safe-area-inset-top, 0px) + 120px)' : undefined }}
    >
      <div className="flex flex-col items-center gap-5">
        <span className="flex h-28 w-28 items-center justify-center rounded-[34px] bg-[#0B5D47] shadow-[0_0_0_10px_rgba(242,196,107,0.12)]">
          <span className="font-quran text-[64px] leading-none text-[#F2C46B]">ت</span>
        </span>
        <h1 className="m-0 font-quran text-[40px] font-normal">تَحَقُّق</h1>
        <p className="m-0 text-center text-[17px] leading-[1.7] text-[#A7C7BC]">
          رفيقُك لإتقان التلاوة،
          <br />
          يسمعك كلمةً كلمة ويُريك أين تُحسن
        </p>
      </div>

      {intro ? (
        <div className="flex w-full max-w-[480px] flex-col gap-3">
          <ul className="m-0 mb-3 flex list-none flex-col gap-2.5 p-0 text-[14px] text-[#D5E5DF]">
            {POINTS.map((p) => (
              <li key={p} className="flex items-center gap-2.5">
                <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-[#F2C46B]" />
                {p}
              </li>
            ))}
          </ul>
          <button type="button" autoFocus onClick={() => start('ar')} className="btn bg-[#F2C46B] text-[#062E25]">
            ابدأ
          </button>
          <button
            type="button"
            lang="en"
            onClick={() => start('en')}
            className="btn border border-[#2C6B58] bg-transparent font-en text-white"
          >
            Continue in English
          </button>
        </div>
      ) : null}
    </div>
  );
}
