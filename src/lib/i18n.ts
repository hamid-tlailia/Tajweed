/**
 * لغةُ الواجهة — العربية أصلًا، والإنجليزية خيارٌ.
 *
 * القاموسُ هنا نصوصٌ ثابتةٌ مكتوبةٌ في الشِّفرة (لا تُجلب من الشبكة ولا يُدخلها
 * المستعمل)، فلا يمرّ منها شيءٌ إلى HTML إلا نصًّا عاديًّا يهرّبه React.
 * واللغةُ المحفوظة تُقرأ بـ`toLang` فقط، فلا تُقبل قيمةٌ غير 'ar' و'en'.
 *
 * نصُّ القرآن وأسماءُ الأحكام بالعربية في اللغتين: الترجمةُ للواجهة وحدها.
 */

export type Lang = 'ar' | 'en';

export const LANGS: { id: Lang; label: string }[] = [
  { id: 'ar', label: 'العربية' },
  { id: 'en', label: 'English' },
];

/** يقبل 'en' وحدها، وكلُّ ما سواها عربيّ — فلا تدخل قيمةٌ مجهولة إلى <html> */
export function toLang(v: unknown): Lang {
  return v === 'en' ? 'en' : 'ar';
}

const AR = {
  'nav.label': 'التنقّل الرئيس',
  'nav.home': 'الرئيسية',
  'nav.mushaf': 'المصحف',
  'nav.recite': 'التلاوة',
  'nav.learn': 'التعلّم',
  'nav.more': 'المزيد',
  'nav.reciteAria': 'ابدأ التلاوة',
  'nav.recordingAria': 'جارٍ التسجيل',
  'common.back': 'رجوع',
  'footer.tagline': 'تلاوةٌ أجمل .. بفهمٍ أعمق .. بإتقانٍ أكبر',
  'footer.privacy': 'يعمل على جهازك ولا يُرفَع صوتُك إلى الإنترنت',
  'footer.disclaimer': 'أداةُ تمرين لا تُغني عن أستاذ التجويد والمُقرئين',
  'footer.riwayah': 'رواية حفص عن عاصم',
  'error.surahs': 'تعذّر تحميل فهرس السور — تحقق من الاتصال بالشبكة ثم أعد تحميل الصفحة.',
  'settings.language': 'لغة الواجهة',
  'settings.languageHint': 'نصُّ القرآن وأسماءُ الأحكام تبقى بالعربية',
  'orientation.title': 'أدِر هاتفك إلى الوضع الرأسي',
  'orientation.body': 'تطبيق تَحَقُّق يعمل في الوضع الرأسي فقط.',
} as const;

export type I18nKey = keyof typeof AR;

const EN: Record<I18nKey, string> = {
  'nav.label': 'Main navigation',
  'nav.home': 'Home',
  'nav.mushaf': 'Mushaf',
  'nav.recite': 'Recite',
  'nav.learn': 'Learn',
  'nav.more': 'More',
  'nav.reciteAria': 'Start reciting',
  'nav.recordingAria': 'Recording',
  'common.back': 'Back',
  'footer.tagline': 'Recite beautifully, understand deeply, master with confidence',
  'footer.privacy': 'Runs on your device; your voice is never uploaded',
  'footer.disclaimer': 'A practice tool, not a replacement for a qualified teacher',
  'footer.riwayah': 'Ḥafṣ ʿan ʿĀṣim',
  'error.surahs': 'Could not load the surah index. Check your connection, then reload the page.',
  'settings.language': 'Interface language',
  'settings.languageHint': 'Quran text and rule names stay in Arabic',
  'orientation.title': 'Turn your phone upright',
  'orientation.body': 'Tahqiq works in portrait mode only.',
};

const DICT: Record<Lang, Record<I18nKey, string>> = { ar: AR, en: EN };

export function translate(lang: Lang, key: I18nKey): string {
  return DICT[lang][key] ?? AR[key];
}

/** اتّجاهُ الكتابة لكلّ لغة */
export function dirOf(lang: Lang): 'rtl' | 'ltr' {
  return lang === 'en' ? 'ltr' : 'rtl';
}

/** يضع اللغة والاتّجاه على <html> — فتنقلب الواجهة كلُّها (start/end) دون إعادة بناء */
export function applyLang(lang: Lang) {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  html.setAttribute('lang', lang);
  html.setAttribute('dir', dirOf(lang));
}
