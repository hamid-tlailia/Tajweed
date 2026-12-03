'use client';

import { TAJWEED_SOURCES } from '@/lib/tajweed';
import { useTahqiq } from '@/store';
import { Button, Card, Panel, SectionTitle } from './ui';

/** المساعدة والتعريف بالتطبيق — ما يفعله، وما لا يفعله، ومصادرُ أحكامه. */
export default function HelpPanel() {
  const setActiveTab = useTahqiq((s) => s.setActiveTab);

  return (
    <Panel title="المساعدة والتعريف" subtitle="كيف تستعمله، وعلى أيّ شيءٍ بُنيت أحكامُه" className="fade-up">
      <SectionTitle hint="أربعُ خطواتٍ لا غير">كيف تسمّع</SectionTitle>
      <ol className="mb-5 space-y-2">
        {[
          ['اختر السورة والآية', 'من تبويب التمرين. والتمرينُ آيةً آيةً أدقُّ من السورة كاملة.'],
          ['اسمعها من قارئٍ متقن', 'بزرّ «اسمع الآية» فوق الميكروفون — فترى أين يمدّ وأين يصل قبل أن تقرأ.'],
          ['اضغط الميكروفون واقرأ', 'ترى كلماتك تُضيء مع قراءتك، فإذا فرغت أوقفتَ التسجيل.'],
          ['اقرأ النتيجة كلمةً كلمة', 'زمنُ كل كلمة وأحكامُها، وما عُلِّم على حروفها وحركاتها، وما ينبغي إصلاحه.'],
        ].map(([t, d], i) => (
          <li key={i} className="flex gap-3 rounded-2xl border border-line bg-ink-850 p-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-500 font-brand text-[12px] font-bold text-ink-900">
              {i + 1}
            </span>
            <span className="min-w-0">
              <b className="block text-[12.5px] text-slate-100">{t}</b>
              <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-400">{d}</span>
            </span>
          </li>
        ))}
      </ol>

      <SectionTitle hint="قُل هذا لمن يسألك عن التطبيق">ما يفعله وما لا يفعله</SectionTitle>
      <div className="mb-5 grid gap-2.5 sm:grid-cols-2">
        <Card tone="mint">
          <p className="text-[12px] font-semibold text-mint-300">يفعل</p>
          <ul className="mt-2 space-y-1.5 text-[11.5px] leading-relaxed text-slate-200">
            <li>· يعرف أقرأتَ الآيةَ أم غيرَها أم كلامًا ليس من القرآن.</li>
            <li>· يُعلِّم إبدالَ الحرف وحذفَه وتركَ الشدّة وتغييرَ الحركة.</li>
            <li>· يقيس مقدارَ المدّ والغنّة بأوجهها الجائزة في مرتبتك.</li>
            <li>· يعمل كلُّه على جهازك، ولا يُرفع صوتُك إلى الإنترنت.</li>
          </ul>
        </Card>
        <Card tone="warn">
          <p className="text-[12px] font-semibold text-warn-300">لا يفعل</p>
          <ul className="mt-2 space-y-1.5 text-[11.5px] leading-relaxed text-slate-200">
            <li>· لا يُغني عن أستاذ التجويد والمُقرئين — وهو أداةُ تمرين.</li>
            <li>· لا يحكم على كيفيّة أداء الأحكام، إنّما على مقدارها.</li>
            <li>· لا يُجيز إلا رواية حفص عن عاصم في الحروف والحركات.</li>
            <li>· لا يُجيز تلاوةً لم يتبيّن أنها الآيةُ المختارة.</li>
          </ul>
        </Card>
      </div>

      <SectionTitle hint="إن لم يُعلَّم على شيءٍ أو عُلِّم على صوابك">إذا أشكل عليك شيء</SectionTitle>
      <ul className="mb-5 space-y-2 text-[11.5px] leading-relaxed text-slate-300">
        <li className="rounded-2xl border border-line bg-ink-850 p-3">
          <b className="text-slate-100">كلُّ كلماتي «أقصر من المطلوب»:</b> سرعتُك لا تُوافق المرتبة المختارة. تعرض عليك
          النتيجةُ المرتبةَ الموافقة بزرٍّ يُعيد التقييمَ بها على التسجيل نفسه.
        </li>
        <li className="rounded-2xl border border-line bg-ink-850 p-3">
          <b className="text-slate-100">قيل «لم يُسمع كلام» وقد قرأت:</b> سجّل في موضعٍ هادئ وقرّب الهاتف. وإن كان
          التسجيلُ من سمّاعة بلوتوث فنطاقُه ضيّق، ويُقال لك ذلك في النتيجة.
        </li>
        <li className="rounded-2xl border border-line bg-ink-850 p-3">
          <b className="text-slate-100">لم يُحكم على حروفي:</b> ثمانيُ آياتٍ لم يُبنَ لها مرجعٌ صوتيٌّ بعد، والسورةُ
          كاملةً لا تُفحص حروفُها — سمِّع آيةً آيةً.
        </li>
      </ul>

      <SectionTitle hint={`${TAJWEED_SOURCES.length} مرجعًا`}>مصادر الأحكام</SectionTitle>
      <ul className="mb-5 space-y-2">
        {TAJWEED_SOURCES.map((s) => (
          <li key={s.title} className="rounded-2xl border border-line bg-ink-850 p-3">
            <p className="text-[12px] font-semibold text-slate-100">{s.title}</p>
            <p className="mt-0.5 text-[10.5px] text-slate-400">{s.author}</p>
            <p className="mt-1 text-[10.5px] leading-relaxed text-slate-300">{s.used}</p>
          </li>
        ))}
      </ul>

      <Card tone="brand">
        <p className="text-[12px] leading-relaxed text-slate-200">
          نصُّ المصحف بالرسم العثماني من AlQuran Cloud، ونسخةٌ منه محفوظةٌ في التطبيق ليعمل دون إنترنت.
        </p>
        <Button variant="ghost" size="sm" className="mt-3" onClick={() => setActiveTab('practice')}>
          ابدأ التمرين
        </Button>
      </Card>
    </Panel>
  );
}
