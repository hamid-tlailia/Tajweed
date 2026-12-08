'use client';

import RecorderPanel from './RecorderPanel';
import { useTahqiq } from '@/store';
import { FontStepper, ScreenHeader } from './ui';
import { LuBook } from './icons';

/**
 * ٠٣ب — شاشةُ التلاوة والتسميع المباشر.
 *
 * غلافٌ بترويسة الهويّة حول `RecorderPanel` — وهو المحرّكُ القائم بكلّ ما فيه:
 * الميكروفون، والمرافقة الحيّة، وسماعُ القارئ، ورفعُ ملفٍّ صوتيّ، وإعادةُ
 * التقييم. ولم يُمَسّ منطقُه، إنّما أُحيط بالهويّة الجديدة.
 */
export default function RecitePanel() {
  const go = useTahqiq((s) => s.setActiveTab);
  const data = useTahqiq((s) => s.surahCache[s.selectedSurahId] ?? null);
  const selectedAyah = useTahqiq((s) => s.selectedAyah);
  const scope = useTahqiq((s) => s.scope);

  return (
    <div className="fade-up">
      <ScreenHeader
        title="التلاوة والتسميع"
        sub={data ? (scope === 'surah' ? `${data.meta.name} — السورة كاملة` : `${data.meta.name} — الآية ${selectedAyah}`) : 'اختر سورةً أولًا'}
        onBack={() => go('mushaf')}
        action={
          <button type="button" onClick={() => go('mushaf')} aria-label="المصحف" className="text-sand/80 transition hover:text-sand">
            <LuBook className="h-5 w-5" />
          </button>
        }
      />
      <div className="mx-auto max-w-[640px]">
        {/* مكبّرُ الخطّ قبل لوح التسجيل: يُقرَأ النصُّ بالحجم الذي يريحك، ويُحفظ */}
        <div className="mb-3 flex justify-end">
          <FontStepper />
        </div>
        <RecorderPanel />
      </div>
    </div>
  );
}
