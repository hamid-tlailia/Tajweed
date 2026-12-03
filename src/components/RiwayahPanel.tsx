'use client';

import { resolveReciter } from '@/lib/reciter';
import { useTahqiq } from '@/store';
import { useAyahAudio } from './ReciterListen';
import { IconPause, IconPlay, IconStop, Panel } from './ui';



export default function RiwayahPanel() {
  const riwayah = useTahqiq((s) => s.riwayah);
  const scope = useTahqiq((s) => s.scope);
  const tempo = useTahqiq((s) => s.tempo);
  const style = useTahqiq((s) => s.recitationStyle);
  const choice = useTahqiq((s) => s.referenceChoice);

  // مشغّل صوت القارئ نفسه المستعمل فوق زرّ الميكروفون (بلا تكرار منطق التشغيل)
  const { state, play, stop, available, playAyah } = useAyahAudio();

  // القارئ المرجعي نفسه الذي يُقاس إليه التحليل (التلقائي بحسب المرتبة ونوع التلاوة، أو المختار)
  const { reciter } = resolveReciter(riwayah, tempo, style, choice);

  const busy = state === 'loading';

  return (
    <Panel title="الرواية والقارئ المرجعي" subtitle="اختر الرواية التي تريد إتقانها، واسمع الآية من قارئٍ متقنٍ قبل أن تسجّل">
      {/* رواية حفصٍ وحدها الآن: مرجعُ الحروف والحركات مبنيٌّ بها، فلا تُعرض روايةٌ
          يُحكم بها على نصفٍ من التلاوة وتُترك حروفُها بلا حكم. وأصولُ ورشٍ باقيةٌ
          في محرّك الأحكام (tajweed.ts) ساكنةً حتى يُبنى لها مرجعٌ صوتيّ. */}
      <div className="rounded-xl border border-brand-600/40 bg-brand-500/[0.07] p-3.5">
        <p className="text-sm font-semibold text-brand-200">حفص عن عاصم</p>
        <p className="mt-1 text-[10.5px] leading-relaxed text-slate-400">
          قراءة أهل المشرق: بدل حركتين، ومتصل ومنفصل ٤–٥. وهي الروايةُ المعتمدة في التطبيق الآن — بها يُحكم على
          أزمنتك وعلى حروفك وحركاتك جميعًا.
        </p>
      </div>

      <div className="mt-4 rounded-xl border border-line bg-ink-850/70 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-slate-200">
              القارئ المرجعي: <span className="text-brand-200">{reciter.name}</span>
            </p>
            <p className="mt-0.5 text-[10px] text-slate-500">
              {scope === 'surah' ? 'يُسمَع أول آية من السورة المختارة' : `الآية ${playAyah} من السورة المختارة`} — بلا أي
              أثرٍ على صوتك المُسجَّل
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {state === 'playing' ? (
              <>
                <button
                  onClick={stop}
                  aria-label="إيقاف الاستماع"
                  className="flex h-10 items-center gap-2 rounded-lg border border-danger-500/50 bg-danger-500/10 px-3 text-xs text-danger-300 transition hover:bg-danger-500/20"
                >
                  <IconStop className="h-4 w-4" /> إيقاف
                </button>
                <span className="flex items-center gap-1.5 text-[11px] text-mint-300">
                  <IconPause className="h-3.5 w-3.5" /> يُسمَع الآن
                </span>
              </>
            ) : (
              <button
                onClick={() => play()}
                disabled={busy || !available}
                className="flex h-10 items-center gap-2 rounded-lg border border-brand-600/50 bg-brand-500/15 px-3.5 text-xs font-semibold text-brand-200 transition hover:bg-brand-500/25 disabled:opacity-50"
              >
                <IconPlay className="h-4 w-4" /> {busy ? 'جارٍ الجلب…' : 'اسمع الآية'}
              </button>
            )}
          </div>
        </div>
        {state === 'error' ? (
          <p className="mt-2 text-[10px] leading-relaxed text-danger-300">
            تعذّر جلب الصوت المرجعي الآن — تحقّق من اتصال الإنترنت ثم أعد المحاولة. (بقية التطبيق تعمل على جهازك بلا
            إنترنت.)
          </p>
        ) : (
          <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
            هذه الميزة الوحيدة التي تحتاج إنترنت، ولا يُرسَل منها شيء عنك — ولا تتأثّر بها دقة التقييم.
          </p>
        )}
      </div>
    </Panel>
  );
}
