'use client';

import { useState } from 'react';
import ModelPanel from './ModelPanel';
import { LANGS } from '@/lib/i18n';
import { useT } from '@/lib/use-t';
import { useTahqiq } from '@/store';
import { LuBook, LuDatabase, LuHeadphones, LuInfo, LuMoon, LuShield, LuType, LuWifiOff } from './icons';
import { Card, RowGroup, ScreenHeader, SectionTitle, SettingRow, Toggle } from './ui';

/**
 * ٠٩ — الإعدادات.
 *
 * كلُّ مفتاحٍ هنا يغيّر سلوكًا حقيقيًّا في التطبيق ويُحفظ على الجهاز:
 * الرواية، ومرتبة القراءة، والسماع الذكي وفحصُ الحروف، وحجمُ خطّ المصحف،
 * والوضعُ الليلي، ووضعُ عدم الاتصال، وإدارةُ البيانات. ولا مفتاحَ شكليّ.
 */
export default function SettingsPanel() {
  const go = useTahqiq((s) => s.setActiveTab);
  const theme = useTahqiq((s) => s.theme);
  const setTheme = useTahqiq((s) => s.setTheme);
  const fontScale = useTahqiq((s) => s.quranFontScale);
  const setFontScale = useTahqiq((s) => s.setQuranFontScale);
  const offline = useTahqiq((s) => s.offlineMode);
  const setOffline = useTahqiq((s) => s.setOfflineMode);
  const sessions = useTahqiq((s) => s.sessions);
  const lang = useTahqiq((s) => s.lang);
  const setLang = useTahqiq((s) => s.setLang);
  const t = useT();
  const [wipe, setWipe] = useState(false);

  return (
    <div className="fade-up">
      <ScreenHeader title="الإعدادات" onBack={() => go('more')} />

      <div className="mx-auto max-w-[640px] space-y-4">
        {/* القراءة */}
        <div>
          <SectionTitle hint="بها تُقاس أحكامُك ومقاديرُ مدودك">القراءة</SectionTitle>
          <RowGroup>
            <SettingRow icon={<LuBook className="h-5 w-5" />} title="الرواية" value="حفص عن عاصم — وهي المعتمدة في التطبيق" />
            <SettingRow icon={<LuHeadphones className="h-5 w-5" />} title="مرتبة القراءة" value="تُختار من «السماع والتحليل» أسفلَه مع دقّة السماع" />
          </RowGroup>
        </div>

        {/* الصوت والسماع */}
        <div>
          <SectionTitle hint="النماذجُ تعمل على جهازك">السماع والتحليل</SectionTitle>
          <ModelPanel />
        </div>

        {/* العرض */}
        <div>
          <SectionTitle hint="تُحفظ على جهازك">العرض</SectionTitle>
          <RowGroup>
            <div className="px-4 py-3.5">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-500">
                    <LuType className="h-5 w-5" />
                  </span>
                  <span className="text-[14px] font-semibold text-slate-100">حجم خطّ المصحف</span>
                </span>
                <span className="font-brand text-[11px] text-slate-400" dir="ltr">
                  {Math.round(fontScale * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.8}
                max={1.6}
                step={0.05}
                value={fontScale}
                onChange={(e) => setFontScale(Number(e.target.value))}
                aria-label="حجم خطّ المصحف"
                className="mt-3 w-full"
              />
              <p className="mt-2 text-center font-quran text-slate-100" style={{ fontSize: `${Math.round(21 * fontScale)}px` }}>
                بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
              </p>
            </div>
            {/* لغةُ الواجهة: تقلب الاتّجاه كلَّه (RTL/LTR) وتُحفظ على الجهاز */}
            <SettingRow
              icon={<span className="font-brand text-[13px] font-bold">ع/A</span>}
              title={t('settings.language')}
              value={t('settings.languageHint')}
              right={
                <span role="radiogroup" aria-label={t('settings.language')} className="flex shrink-0 gap-1 rounded-xl bg-ink-800 p-1">
                  {LANGS.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      role="radio"
                      aria-checked={lang === l.id}
                      lang={l.id}
                      onClick={() => setLang(l.id)}
                      className={`min-h-[36px] rounded-lg px-3 text-[12px] font-semibold transition ${
                        lang === l.id ? 'bg-ink-900 text-brand-500 shadow-panel' : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </span>
              }
            />
            <SettingRow
              icon={<LuMoon className="h-5 w-5" />}
              title="الوضع الليلي"
              value="زمرّديٌّ داكنٌ مريحٌ للقراءة ليلًا"
              right={<Toggle on={theme === 'night'} onChange={(v) => setTheme(v ? 'night' : 'day')} label="الوضع الليلي" />}
            />
            <SettingRow
              icon={<LuWifiOff className="h-5 w-5" />}
              title="وضع عدم الاتصال"
              value="لا يُجلب صوتُ القارئ ولا شيءٌ من الشبكة — التحليلُ يعمل كما هو"
              right={<Toggle on={offline} onChange={setOffline} label="وضع عدم الاتصال" />}
            />
          </RowGroup>
        </div>

        {/* الخصوصية والبيانات */}
        <div>
          <SectionTitle hint="كلُّ شيءٍ على جهازك">الخصوصية والبيانات</SectionTitle>
          <RowGroup>
            <SettingRow
              icon={<LuShield className="h-5 w-5" />}
              title="الخصوصية"
              value="صوتُك يُحلَّل على جهازك ولا يُرفَع إلى الإنترنت"
              onClick={() => go('help')}
            />
            <SettingRow
              icon={<LuDatabase className="h-5 w-5" />}
              title="إدارة البيانات"
              value={`${sessions.length} جلسة محفوظة على هذا الجهاز`}
              onClick={() => setWipe((v) => !v)}
            />
            {wipe ? (
              <div className="bg-danger-500/[0.06] px-3.5 py-3">
                <p className="text-[11.5px] leading-relaxed text-slate-200">
                  حذفُ البيانات يمسح تقدّمَك وجلساتِك وإعداداتِك من هذا الجهاز، ولا يمكن التراجع عنه.
                </p>
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        localStorage.removeItem('tahqiq-progress-v1');
                        localStorage.removeItem('tahqiq-sessions-v1');
                        localStorage.removeItem('tahqiq-settings-v1');
                      } catch {
                        /* noop */
                      }
                      location.reload();
                    }}
                    className="flex-1 rounded-xl bg-danger-500 px-3 py-2.5 text-[12px] font-semibold text-sand transition hover:bg-danger-600"
                  >
                    احذف كلَّ بياناتي
                  </button>
                  <button type="button" onClick={() => setWipe(false)} className="flex-1 rounded-xl border border-line bg-ink-850 px-3 py-2.5 text-[12px] font-semibold text-slate-200">
                    تراجع
                  </button>
                </div>
              </div>
            ) : null}
            <SettingRow icon={<LuInfo className="h-5 w-5" />} title="حول التطبيق" value="تحقيق · رفيقك لإتقان تلاوة القرآن الكريم" onClick={() => go('help')} />
          </RowGroup>
        </div>

        <Card tone="brand">
          <p className="flex items-start gap-2 text-[11.5px] leading-relaxed text-slate-200">
            <LuHeadphones className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
            للحكم الأدقّ على الحروف: سجّل من مايك الجهاز في موضعٍ هادئ. وسمّاعةُ البلوتوث تقطع ما فوق ٤ ك.هرتز،
            فيُرفع حدُّ الحكم ويُقال لك ذلك في النتيجة.
          </p>
        </Card>
      </div>
    </div>
  );
}
