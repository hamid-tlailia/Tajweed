// TAHQĪQ — جمعُ ما وقع في الكلمة الواحدة في نتيجةٍ واحدة
//
// **لِمَ**: المحرّكُ يُخرج ملاحظاتِه من ثلاثة أبواب — لحنُ الحروف والحركات
// من نموذج التلاوة، وحالةُ الكلمة الزمنيّة، وأحكامُ الأداء المقيسةُ على
// رموزها. وكانت تُعرض مصفوفةً مسطَّحةً، فتظهر الكلمةُ الواحدةُ مرّتين أو
// ثلاثًا في بطاقاتٍ متفرّقة — فيظنُّ القارئُ أنّها أخطاءٌ متعدّدة، أو
// يحسبها تكرارًا لخطأٍ واحد. وهنا تُجمع كلُّها في **نتيجةٍ واحدةٍ لكلِّ
// كلمة**، فيها خطأٌ أصليٌّ وما يتبعه.
//
// وهذه الطبقةُ **عرضٌ محض**: لا تُنشئ حكمًا ولا تُلغيه ولا تمسُّ عتبةً،
// إنّما ترتِّب ما حكم به المحرّك.

import type { AlignmentResult } from './types';

/** درجةُ التحقّق من الحكم — تُعرض للقارئ صراحةً فلا يُظَنُّ المقيسُ غيرَ المقيس */
export type RuleSupport = 'supported' | 'experimental' | 'taught';

export const SUPPORT_AR: Record<RuleSupport, string> = {
  supported: 'مُتحقَّقٌ منه',
  experimental: 'تجريبيّ',
  taught: 'تعليميٌّ لا يُقاس',
};

export const SUPPORT_NOTE: Record<RuleSupport, string> = {
  supported: 'هذا الحكمُ يُقاس من صوتك. وقد قيس على تلاوات ثلاثةٍ من المتقنين، ولم يُقَس بعدُ على تلاوة المتعلّم على الهاتف، وقد ظهرت فيها اتّهاماتٌ كاذبة؛ فإن رأيتَه في موضعٍ تثق بصحّة قراءتك فيه فراجِعه.',
  experimental: 'هذا الحكمُ يُقاس من صوتك، ولم يُقَس بعدُ كشفُه للخطأ على تسجيلاتٍ مصنَّفة — فهو مؤشِّرٌ لا حكمٌ قاطع.',
  taught: 'هذا الحكمُ يُعرض تعليمًا على الكلمة، ولا يُقاس من صوتك ولا يُحكم بوقوعه أو تركه.',
};

/**
 * درجةُ كلِّ بابٍ من أبواب الحكم. وما ليس هنا فتعليميٌّ لا يُقاس.
 *
 * والمقيسُ منها سبعة. ودعوى «اتّهامُها الكاذب صفرٌ على ٧٤٩٠ موضعًا» مسحوبةٌ منذ
 * ٢٠٢٦-١٢-١٥. والقياسُ يُعاد منذ ٢٠٢٦-١٢-١٦ (أمسيةُ تسجيلات صاحب المستودع على
 * الهاتف أخرجت اتّهاماتٍ كاذبةً على تسجيلاتٍ صحيحة). وعلّةُ الدعوى لم تكن في الرقم بل
 * في المدوّنة: متقنون في استوديو. فالواجهةُ تقول أين قيس (ثلاثةٌ من المتقنين) وما لم
 * يُقَس (تلاوةُ المتعلّم على الهاتف)، والامتناعاتِ المعلنةَ وأثرَها، ولا تذكر رقمًا ولا
 * تَعِد بغياب الاتّهام الكاذب. والأرقامُ والحدودُ في `docs/CALIBRATION.md` («ما لا يُحكم به»).
 * أرقامٌ متجاوَزة تبقى للدرس: «اتّهامان كاذبان من ٧٣٧٠ موضعًا» (غنّة الإدغام في
 * ٧١:١٢ وقلقلة ٨٥:١٠، كلاهما للحصريّ)، و«التفخيمُ اتّهامُه الكاذب صفرٌ من ٩٦».
 */
export const RULE_SUPPORT: Record<string, RuleSupport> = {
  ghunna: 'supported',
  madd: 'supported',
  qalqala: 'supported',
  izhar: 'supported',
  letter: 'supported',
  harakah: 'supported',
  emphasis: 'experimental',
  leen: 'experimental',
};

export function supportOf(rule: string): RuleSupport {
  return RULE_SUPPORT[rule] ?? 'taught';
}

/**
 * **درجاتُ الحكم الأربع** — ما يُقال للقارئ عن كلِّ موضع:
 *
 *   `confirmed`    خطأٌ مؤكَّد: بابٌ مُتحقَّقٌ منه على تلاوات المتقنين (لا اتّهامَ
 *                  كاذبًا فيه)، ودليلُه في هذا الموضع واثق
 *   `possible`     خطأٌ محتمل يحتاج مراجعة: بابٌ تجريبيٌّ قِيس على قارئٍ واحد،
 *                  أو دليلٌ غيرُ واثق (نموذجُ التلاوة لم يجزم بما سمع)
 *   `correct`      صحيحٌ بالدليل
 *   `insufficient` لا دليلَ صوتيًّا كافيًا، فيُمتنع عن الحكم
 *
 * والمعيارُ المقدَّم **ألّا يُظلم القارئ المصيب**: فلا يُقال «مؤكَّد» إلا
 * فيما ثبت أنّه لا يتّهم المتقنين.
 */
export type Confidence = 'confirmed' | 'possible' | 'correct' | 'insufficient';

export const CONFIDENCE_AR: Record<Confidence, string> = {
  confirmed: 'خطأٌ مؤكَّد',
  possible: 'خطأٌ محتمل — يحتاج مراجعة',
  correct: 'صحيح',
  insufficient: 'الدليلُ الصوتيُّ غيرُ كافٍ',
};

export function confidenceOf(f: { state: 'error' | 'correct' | 'insufficient'; support: RuleSupport; sure?: boolean }): Confidence {
  if (f.state === 'correct') return 'correct';
  if (f.state === 'insufficient') return 'insufficient';
  return f.support === 'supported' && f.sure !== false ? 'confirmed' : 'possible';
}

export type FindingKind = 'letter' | 'harakah' | 'madd' | 'rule';

export interface Finding {
  /** بابُ الحكم كما يُخرجه المحرّك */
  rule: string;
  kind: FindingKind;
  /** اسمُ الحكم كما يُعرض (غُنّةُ الإقلاب · مدٌّ متّصل …) */
  label: string;
  state: 'error' | 'correct' | 'insufficient';
  /** ما وقع، في سطرٍ واحد */
  what: string;
  /** كيف يُصحَّح، في سطرٍ واحد — ولا يُكرَّر إن كان نصَّ `what` نفسَه */
  fix?: string;
  /** التفصيلُ التقنيُّ: المقيسُ والمنتظَرُ والثقة — لا يُعرض إلا بطلب */
  detail?: string;
  letter?: string;
  at?: number | null;
  support: RuleSupport;
  /** أجزم نموذجُ التلاوة بما سمع؟ (للحن الحروف والحركات وحده) */
  sure?: boolean;
  /** درجةُ الحكم الأربع (انظر `Confidence`) */
  confidence: Confidence;
  /** ما سمعه نموذجُ التلاوة مكانَ الكلمة، إن تبيّن */
  heard?: string;
  /** الصوابُ وما سُمع بحرفٍ وحركة (للحن الحروف والحركات) */
  want?: string;
  said?: string;
  /** للترتيب: الأعلى أوّلًا */
  weight: number;
}

export interface WordFinding {
  index: number;
  word: string;
  startMs: number;
  endMs: number;
  spanMs: number;
  /** أبرزُ ما وقع في الكلمة */
  primary: Finding;
  /** وما يتبعه فيها — وقد يكون فارغًا */
  secondary: Finding[];
  state: 'error' | 'correct' | 'insufficient';
  /** درجةُ الكلمة: أعلى درجات ما فيها (المؤكَّدُ فالمحتملُ فالصحيحُ فالممتنع) */
  confidence: Confidence;
}

/** ترتيبُ الأبواب: اللحنُ الجليُّ أوّلًا، ثمّ تركُ الحكم، ثمّ قصرُه */
const WEIGHT: Record<string, number> = { wordMissing: 120, wordExtra: 115, letter: 100, harakah: 90, missing: 70, short: 60, long: 55 };

const trim = (s: string | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

/**
 * يقسم شرحَ المحرّك إلى ﻿«ما وقع» و﻿«كيف يُصحَّح»: المحرّكُ يكتب جملةً
 * واحدةً فيها الأمران مفصولين بـ﻿«:» أو ﻿«—»، فيُؤخذ صدرُها للأوّل وعجزُها
 * للثاني. وإن لم ينفصلا عُرض النصُّ كلُّه في ﻿«ما وقع» ولم يُكرَّر.
 */
function splitNote(note: string): { what: string; fix?: string } {
  const n = trim(note);
  const m = n.match(/^(.*?[:：])\s*(.+)$/s);
  if (m && m[1].length > 12 && m[2].length > 12) return { what: trim(m[1]).replace(/[:：]$/, ''), fix: trim(m[2]) };
  return { what: n };
}

/**
 * حرفُ الحكم في رسم الكلمة — لإبرازه للقارئ.
 *
 * والنصُّ الصوتيُّ المرجعيُّ لا يُطابق الرسمَ العثمانيَّ حرفًا بحرف، فلا
 * يُنقل موضعُ الرمز إليه. وإنّما يُستخرج الحرفُ من الرسم بباب الحكم:
 * فالإقلابُ والإخفاءُ والإدغامُ على نونٍ أو تنوينٍ أو ميم، والقلقلةُ على
 * أحد حروفها، والتفخيمُ على الراء. وإن لم يتبيّن لم يُبرَز شيء — ولا
 * يُبرَز بالظنّ.
 */
export function ruleLetterIn(word: string, rule: string, label: string): string | undefined {
  return ruleSiteIn(word, rule, label).letter;
}

const MARKS = /[\u064B-\u0670\u065F\u06D6-\u06ED\u0640\u08F0-\u08F3]/;

/**
 * موضعُ الحكم في الكلمة: حرفُه، ورتبتُه بين حروفها (`at`، من ١).
 *
 * كان يُؤخذ آخرُ نونٍ أو ميمٍ في الكلمة لكلِّ غنّة، فوقع لونُ غنّة الإخفاء في
 * ﴿تُنذِرۡهُمۡ﴾ على الميم الأخيرة — وهي ساكنةٌ مُظهَرة — لا على النون المخفاة.
 * والرسمُ العثمانيُّ يبيّن الموضع: النونُ المخفاةُ أو المدغمةُ عاريةٌ بلا سكون،
 * والمُظهَرةُ عليها السكون «ۡ»، والإقلابُ عليه ميمٌ صغيرة «ۢ»، والتنوينُ المخفى
 * متتابعٌ (U+08F0–08F2)، والميمُ المشدّدةُ في أوّل الكلمة من إدغامٍ فيها.
 */
export function ruleSiteIn(word: string, rule: string, label: string): { letter?: string; at?: number } {
  const ls: { ch: string; marks: string; nth: number }[] = [];
  for (const c of word) {
    if (MARKS.test(c)) {
      if (ls.length) ls[ls.length - 1].marks += c;
    } else ls.push({ ch: c, marks: '', nth: ls.length + 1 });
  }
  const lab = label.replace(/[\u064B-\u065F\u0670]/g, '');
  const site = (l: { ch: string; nth: number } | undefined) => (l ? { letter: l.ch, at: l.nth } : {});
  const lastOf = (set: string) => [...ls].reverse().find((l) => set.includes(l.ch));
  const hidden = (l: { ch: string; marks: string }) => !/[\u064E-\u0652\u06E1\u064B-\u064D\u08F0-\u08F2]/.test(l.marks.replace(/[\u06D6-\u06DC\u06DE]/g, ''));
  const tanween = () => [...ls].reverse().find((l) => /[\u064B-\u064D\u08F0-\u08F2]/.test(l.marks));
  const noonSakin = (shown: boolean) =>
    ls.find((l) => l.ch === 'ن' && (shown ? /[\u0652\u06E1]/.test(l.marks) : hidden(l)));

  if (rule === 'qalqala') return site(lastOf('قطبجد'));
  if (rule === 'emphasis') return site(lastOf('ر'));
  if (rule === 'izhar') {
    if (/شفوي/.test(lab)) return site([...ls].reverse().find((l) => l.ch === 'م' && /[\u0652\u06E1]/.test(l.marks)) ?? lastOf('م'));
    return site(noonSakin(true) ?? tanween() ?? lastOf('نم'));
  }
  if (rule === 'ghunna') {
    if (/إقلاب|اقلاب/.test(lab)) return site(ls.find((l) => l.marks.includes('\u06E2')) ?? noonSakin(false) ?? tanween() ?? lastOf('ن'));
    if (/شفوي/.test(lab)) return site([...ls].reverse().find((l) => l.ch === 'م' && hidden(l)) ?? lastOf('م'));
    if (/إخفاء|اخفاء/.test(lab)) return site(noonSakin(false) ?? tanween() ?? lastOf('ن'));
    if (/إدغام|ادغام/.test(lab)) {
      // المدغَمُ فيه أوّلُ الكلمة («مِّن»)، أو نونُها الساكنة وتنوينُها تُدغم فيما بعدها
      if (ls[0] && ls[0].marks.includes('\u0651') && 'نمويی'.includes(ls[0].ch)) return site(ls[0]);
      return site(noonSakin(false) ?? tanween() ?? lastOf('ن'));
    }
    // الغنّةُ في النون والميم المشدّدتين
    return site(ls.find((l) => (l.ch === 'ن' || l.ch === 'م') && l.marks.includes('\u0651')) ?? lastOf('نم'));
  }
  return {};
}

/**
 * **ما أُعلن الامتناعُ عنه يُمتنع عنه في العرض أيضًا.**
 *
 * في `docs/CALIBRATION.md` («ما لا يُحكم به») بابان أُعلن أن المقياسَ لا يفصل فيهما
 * بين الصواب والخطأ: **القلقلةُ الصغرى** (الإطباقُ معكوسٌ فيها) و**الراءُ الساكنة**
 * (المفخَّمةُ والمرقَّقةُ عند الوقف توزيعان متطابقان). وكان مسارُ القياس يمتنع
 * عنهما، ونموذجُ التلاوة يُخرج فيهما «لحنًا» فيُعرض خطأً محتملًا — فاتُّهم صاحبُ
 * المستودع في قراءتين صحيحتين: ﴿وَٱلۡفَجۡرِ﴾ (قلقلةُ الجيم صغرى) و﴿وَٱنۡحَرۡ﴾ (راءٌ
 * ساكنةٌ عند الوقف). فلا يُعرض في البابين خطأٌ من أيّ مسارٍ جاء، بل يُقال إنّه
 * ممتنعٌ عن الحكم فيه.
 *
 * وأثرُه معلومٌ سلفًا ومكتوب: تسقط معه كشوفٌ كانت تقع في البابين (﴿أَدۡرَىٰكَ﴾
 * و﴿أَطۡعَمَهُم﴾ و﴿ٱلۡأَبۡتَرُ﴾ قلقلةً صغرى، وراءُ ﴿ٱلۡفَجۡرِ﴾ عند الوقف). وليس ذلك
 * نقصًا بل تنفيذٌ لما أُعلن. ولا يمسّ هذا حكمَ المحرّك ولا درجتَه ولا عتبة.
 *
 * والقلقلةُ الكبرى (آخرُ الكلمة عند الوقف) والراءُ المتحرّكة باقيتان على حكمهما.
 */
export const DECLARED_ABSTENTION = {
  qalqalaSughra: {
    label: 'قلقلةٌ صغرى',
    what: 'القلقلةُ الصغرى ممتنعٌ عن الحكم فيها: لا يفصل مقياسُنا بين أدائها وتركها، فلا يُنسب إليك فيها خطأ.',
  },
  raaSakin: {
    label: 'راءٌ ساكنة',
    what: 'الراءُ الساكنة ممتنعٌ عن الحكم فيها: لا يفصل مقياسُنا بين تفخيمها وترقيقها، فلا يُنسب إليك فيها خطأ.',
  },
} as const;

/** حروفُ الكلمة بعلاماتها، مرتّبةً كما يرتّبها نموذجُ التلاوة (`harakat.ts`: `NOT_LETTER`) */
const LAHN_NOT_LETTER = /[\u064B-\u0670\u065F\u06D6-\u06ED]/;
function lettersOf(word: string, lahnCount: boolean): { ch: string; marks: string }[] {
  const ls: { ch: string; marks: string }[] = [];
  for (const c of word) {
    const mark = lahnCount ? LAHN_NOT_LETTER.test(c) || /[\u08F0-\u08F3]/.test(c) : MARKS.test(c);
    if (mark) {
      if (ls.length) ls[ls.length - 1].marks += c;
    } else ls.push({ ch: c, marks: '' });
  }
  return ls;
}

/**
 * أيقع الحكمُ في بابٍ معلنٍ الامتناعُ عنه؟ يُستخرج الحرفُ من رسم الكلمة برتبته
 * (`at`)، فإن لم يتبيّن الحرفُ لم يُمتنع بالظنّ وبقي الحكمُ كما هو.
 */
export function declaredAbstentionOf(
  f: { rule: string; letter?: string; at?: number | null },
  word: string,
  atWaqf: boolean,
  lahnCount: boolean,
): keyof typeof DECLARED_ABSTENTION | null {
  if (f.rule !== 'qalqala' && f.rule !== 'emphasis') return null;
  const ls = lettersOf(word, lahnCount);
  let k = f.at != null && f.at >= 1 ? f.at - 1 : -1;
  if (k < 0 || k >= ls.length || (f.letter && ls[k].ch !== f.letter)) {
    // رتبةٌ لا تطابق: يُقبل الحرفُ إن لم يكن في الكلمة إلّا واحدٌ منه
    const want = f.letter ?? (f.rule === 'emphasis' ? 'ر' : '');
    const hits = ls.map((l, i) => (l.ch === want ? i : -1)).filter((i) => i >= 0);
    if (hits.length !== 1) return null;
    k = hits[0];
  }
  const l = ls[k];
  // آخرُ حروف الكلمة: ما بعده ألفُ تنوين الفتح أو علامةٌ لا يُعدّ حرفًا يُنطق قبله
  const last = k === ls.length - 1;
  const stopped = last && atWaqf;
  const vowel = /[\u064B-\u0650\u08F0-\u08F2]/.test(l.marks);
  if (f.rule === 'qalqala') return 'قطبجد'.includes(l.ch) && !stopped ? 'qalqalaSughra' : null;
  if (l.ch !== 'ر') return null;
  return !vowel || stopped ? 'raaSakin' : null;
}

/** يحذف ذكرَ الكلمة من الشرح، فهي معروضةٌ فوقه بالخطّ الكبير */
function dropWord(note: string, word: string): string {
  return note.replace(new RegExp(`\\s*(?:في|من)?\\s*«${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}»`, 'g'), '').replace(/\s{2,}/g, ' ').trim();
}

/**
 * **كلمةٌ ناقصة أو زائدة** — ولا تُسمّى كذلك إلا بدليلين مستقلّين، لا بدليلٍ واحد:
 *
 *   الناقصة: لم تُعطِها المحاذاةُ زمنًا (`silent`) **و**لم يسمع لفظَها السماعُ
 *   الذكيّ (`textHeard === false`)، ولم يسمع نموذجُ التلاوة مكانَها حرفًا
 *   مُبدلًا — فإن سمعه فالكلمةُ مُبدلةٌ لا ناقصة، وتبقى أحكامُ حروفها كما هي.
 *   قِيس على تلاوات القارئ: لم تُسمَّ كلمةٌ واحدةٌ ناقصةً في تلاواته الصحيحة،
 *   ولا في كلمةٍ أُبدلت بأخرى.
 *
 *   الزائدة: ما سمعه السماعُ الذكيُّ كلامًا ليس في الآية (`asrExtras`). وهو
 *   دليلٌ واحد، فلا يُجزم به إلا إن سمع نموذجُ التلاوة لحنًا جازمًا في الكلمة
 *   نفسِها أو التي تليها؛ وإلا عُرض «محتملًا يحتاج مراجعة».
 *
 * ولا يُحكم بشيءٍ منهما إن لم يُتحقَّق من نصّ الآية أصلًا (تلاوةُ آيةٍ أخرى أو صمت).
 */
export interface WordGaps {
  missing: number[];
  /** `before`: الزيادةُ قبل الكلمة الأولى لا بعدها */
  extra: { at: number; words: string[]; sure: boolean; before: boolean }[];
}

export function wordGaps(result: AlignmentResult): WordGaps {
  if (result.textCheck !== 'ok' && result.textCheck !== 'weak') return { missing: [], extra: [] };
  // إبدالٌ **جازم** وحده يدلّ على أن الكلمة قيلت بحرفٍ آخر؛ وأمّا المحتمل فأثرُ
  // محاذاة حروفٍ لا صوتَ لها (﴿ٱلصِّرَٰطَ﴾ المتروكة في الفاتحة: «إبدال حرف» محتمل)
  const swapped = (w: AlignmentResult['words'][number]) => (w.lahn ?? []).some((l) => l.sure && /إبدال حرف|^letter/.test(l.kind || ''));
  const missing = result.words.filter((w) => w.status === 'silent' && w.textHeard === false && !swapped(w)).map((w) => w.index);
  const n = result.words.length;
  const sureAt = (i: number) => (result.words[i]?.lahn ?? []).some((l) => l.sure && !l.rule);
  const extra = (result.asrExtras ?? [])
    .filter((e) => e.words.some((x) => x.trim()) && n > 0)
    .map((e) => {
      const at = Math.min(n - 1, Math.max(0, e.after));
      return { at, words: e.words, sure: sureAt(at) || sureAt(at + 1), before: e.after < 0 };
    });
  return { missing, extra };
}

/**
 * نتائجُ التلاوة مجموعةً بالكلمة.
 *
 * `only` يحصر المُخرَج في حالةٍ بعينها (الخطأ وحدَه في شاشة التصحيح).
 * ولا تُعاد كلمةٌ مرّتين البتّة، ولا يُعاد في الكلمة حكمان اسمُهما واحد.
 */
export function wordFindings(result: AlignmentResult, only?: 'error'): WordFinding[] {
  const heardOf = new Map<string, string>();
  for (const d of result.asrDiffs ?? []) if (d.heard) heardOf.set(d.expected, d.heard);

  const byWord = new Map<number, { word: string; startMs: number; endMs: number; items: Finding[] }>();
  const slot = (index: number, word: string, startMs: number, endMs: number) => {
    let s = byWord.get(index);
    if (!s) {
      s = { word, startMs, endMs, items: [] };
      byWord.set(index, s);
    }
    const items = s.items;
    return {
      items: {
        push: (f: Omit<Finding, 'confidence'>) => {
          const full: Finding = { ...f, confidence: confidenceOf(f) };
          items.push(full);
          return full;
        },
      },
    };
  };

  /** ما جاء من نموذج التلاوة: رتبةُ حرفه (`at`) بعدِّ `harakat.ts` لا بعدِّ `ruleSiteIn` */
  const lahnSourced = new WeakSet<Finding>();

  const gaps = wordGaps(result);
  const missing = new Set(gaps.missing);
  for (const e of gaps.extra) {
    const w = result.words[e.at];
    slot(w.index, w.word, w.startMs, w.endMs).items.push({
      rule: 'letter',
      kind: 'letter',
      label: 'كلمة زائدة',
      state: 'error',
      what: `سُمع ${e.before ? 'قبل' : 'بعد'} هذه الكلمة كلامٌ ليس في الآية: «${e.words.join(' ')}»`,
      fix: 'اقرأ الآيةَ كما هي، بلا زيادة.',
      support: supportOf('letter'),
      sure: e.sure,
      weight: WEIGHT.wordExtra,
    });
  }

  for (const w of result.words) {
    /* ٠) كلمةٌ ناقصة بدليلين: تُذكر وحدَها، فما عُلِّم على حروفها أثرُ نقصِها لا لحنٌ فيها */
    if (missing.has(w.index)) {
      slot(w.index, w.word, w.startMs, w.endMs).items.push({
        rule: 'letter',
        kind: 'letter',
        label: 'كلمة ناقصة',
        state: 'error',
        what: 'لم تُقرأ هذه الكلمة: لم يُسمع لفظُها ولا زمنٌ لها في تسجيلك.',
        fix: 'أعد الآيةَ واقرأ الكلمةَ في موضعها.',
        support: supportOf('letter'),
        sure: true,
        weight: WEIGHT.wordMissing,
      });
      continue;
    }
    /* ١) لحنُ الحروف والحركات — من نموذج التلاوة */
    for (const l of w.lahn ?? []) {
      /*
       * التفخيمُ والترقيقُ ومدُّ اللين والقلقلةُ من نموذج التلاوة: أبوابٌ تجريبيّة
       * (قِيست على قارئٍ واحد)، فتُعرض مؤشِّرًا لا حكمًا قاطعًا.
       */
      if (l.rule === 'emphasis' || l.rule === 'leen' || l.rule === 'qalqala') {
        const { what, fix } = splitNote(l.note);
        const pushed = slot(w.index, w.word, w.startMs, w.endMs).items.push({
          rule: l.rule,
          kind: l.rule === 'leen' ? 'madd' : 'rule',
          label: l.kind,
          state: 'error',
          what,
          fix,
          letter: l.letter,
          at: l.at,
          heard: heardOf.get(w.word),
          support: 'experimental',
          sure: l.sure,
          weight: 45,
        });
        lahnSourced.add(pushed);
        continue;
      }
      const k = l.kind || '';
      const kind: FindingKind = /حرف|الشدّة|letter|del|shadda/.test(k)
        ? 'letter'
        : /مدّ|madd|lengthen/.test(k)
          ? 'madd'
          : 'harakah';
      const { what, fix } = splitNote(l.note);
      slot(w.index, w.word, w.startMs, w.endMs).items.push({
        rule: kind === 'letter' ? 'letter' : kind === 'madd' ? 'madd' : 'harakah',
        kind,
        label: l.kind,
        state: 'error',
        what,
        fix,
        letter: l.letter,
        at: l.at,
        heard: heardOf.get(w.word),
        want: l.want,
        said: l.said,
        support: supportOf(kind === 'letter' ? 'letter' : kind === 'madd' ? 'madd' : 'harakah'),
        sure: l.sure,
        weight: WEIGHT[kind] ?? 80,
      });
    }

    /*
     * ٢) حالةُ الكلمة الزمنيّة.
     *
     * وهي قياسٌ **تقريبيٌّ على الكلمة كلِّها**: زمنُها في مقابل نافذة
     * أوجهها الجائزة. وهي غيرُ معايَرة، فلا تُخرج أحمرَ أبدًا: تُعرض
     * مؤشِّرًا «دليلُه غيرُ كافٍ» ويُمتنع عن الحكم بها — لأنّها تقيس
     * الكلمةَ لا الحرف، وقد رُصد أنّها تَسِم ثماني كلماتٍ من ﴿الفلق﴾
     * المقروءةِ صحيحةً ولم تقع فيها مخالفةٌ واحدةٌ في الطبقة المعايَرة.
     *
     * وكانت تُخفَّض حين تقوم الطبقةُ المعايَرة وتُرفع إلى أحمر حين تسقط —
     * وهذا مقلوب: فالحالُ التي تتكلّم فيها وحدَها هي التي لا يُوثق بها فيها.
     * ومنها جاءت ٢٢ حكمًا أحمر على ستّ تلاواتٍ صحيحةٍ لصاحب التطبيق
     * (﴿تَبَـٰرَكَ﴾ و﴿إِنَّاۤ﴾ «زمنُ الكلمة خارجُ مقدارها»). وسقوطُ مسار
     * الحروف يُقال للقارئ صراحةً (`ruleChecksFell`). ولا يتغيّر بهذا حكمُ
     * المحرّك ولا درجتُه، إنّما يتغيّر ما يُعرض اتّهامًا.
     */
    if (!(w.lahn ?? []).length && (w.status === 'short' || w.status === 'long' || w.status === 'silent')) {
      const rule = w.tajweed?.rules?.[0]?.label;
      /*
       * كلمةٌ لم يتبيّن لفظُها في السماع الذكيّ: لا يُقال «أقصرُ من المقدار»،
       * فزمنُها ليس زمنَ قراءتها. قرأ صاحبُ التطبيق ﴿فِی قُلُوبِهِم مَّرَضࣱ﴾ ساكتًا
       * عنها فقيل له «أقصر، أقصر…» ولم يُقل «لم تُسمع» إلا في كلمتين.
       * ويُجزم بها إن لم يُسمع نصُّ الآية أصلًا، وإلّا عُرضت «تحتاج مراجعة»،
       * فالسماعُ الذكيُّ قد يفوته لفظٌ قُرئ.
       */
      const unheard = w.status === 'silent' || w.textHeard === false;
      const wholeUnheard = result.textCheck === 'nospeech' || result.textCheck === 'mismatch';
      const coarse = !unheard;
      slot(w.index, w.word, w.startMs, w.endMs).items.push({
        rule: w.tajweed?.isMadd ? 'madd' : 'rule',
        kind: w.tajweed?.isMadd ? 'madd' : 'rule',
        label: unheard ? 'لم تُسمع' : w.status === 'short' ? 'أقصرُ من المقدار' : 'أطولُ من المقدار',
        state: coarse ? 'insufficient' : 'error',
        what:
          w.status === 'silent'
            ? 'لم يُسمع لهذه الكلمة صوتٌ في تسجيلك.'
            : unheard
              ? 'لم يتبيّن لفظُ هذه الكلمة في تلاوتك، فلا يُقاس زمنُها.'
              : `${rule ? `${rule}: ` : ''}زمنُ الكلمة خارجُ مقدارها الجائز.`,
        fix: unheard
          ? 'اقرأ الكلمةَ في موضعها بصوتٍ بيّن.'
          : result.ruleChecksCharLevel === true
            ? 'قياسٌ تقريبيٌّ على الكلمة كلِّها، والحكمُ المعتمدُ ما قِيس على الحرف نفسِه.'
            : result.ruleChecksNone === true
              ? 'قياسٌ تقريبيٌّ على الكلمة كلِّها، غيرُ معايَر، فلا يُحكم به. وليس في هذه الآية موضعُ غنّةٍ ولا مدٍّ ولا قلقلة.'
              : result.ruleChecksFell
                ? `قياسٌ تقريبيٌّ على الكلمة كلِّها، غيرُ معايَر، فلا يُحكم به. ${result.ruleChecksFell}`
                : 'قياسٌ تقريبيٌّ على الكلمة كلِّها، غيرُ معايَر، فلا يُحكم به. ولم تُقَس أحكامُ هذه التلاوة على حروفها.',
        detail: unheard
          ? undefined
          : `قِيس ${((w.endMs - w.startMs) / 1000).toFixed(2)} ث · الجائز ${(w.tajweed.minMs / 1000).toFixed(2)}–${(w.tajweed.maxMs / 1000).toFixed(2)} ث`,
        heard: heardOf.get(w.word),
        support: coarse ? 'experimental' : supportOf('madd'),
        sure: unheard ? w.status === 'silent' || wholeUnheard : undefined,
        weight: coarse ? 5 : (WEIGHT[unheard ? 'missing' : w.status] ?? 50),
      });
    }
  }

  /* ٣) أحكامُ الأداء المقيسةُ على رموزها */
  for (const r of result.ruleChecks ?? []) {
    const w = result.words[r.index];
    // القلقلةُ سمعها نموذجُ التلاوة نفسُه متروكةً: فلا يُعرض معها قياسُ الإطباق على الكلمة نفسها
    if (r.rule === 'qalqala' && (w?.lahn ?? []).some((l) => l.rule === 'qalqala')) continue;
    const { what, fix } = splitNote(dropWord(r.note, r.word));
    const detail =
      r.rule === 'qalqala'
        ? `إطباق ${r.measured} د.ب (أدنى ${r.expected})`
        : r.rule === 'emphasis'
          ? `الصيغة الثانية ${r.measured} هرتز · مسطرةُ الحركة ${r.expected}`
          : `قِيس ${r.measured} م.ث · المنتظَر ${r.expected} · ثقةُ المحاذاة ${r.confidence}`;
    slot(r.index, r.word, w?.startMs ?? 0, w?.endMs ?? 0).items.push({
      rule: r.rule,
      kind: r.rule === 'madd' ? 'madd' : 'rule',
      label: r.label,
      state: r.state,
      what,
      fix,
      detail,
      ...ruleSiteIn(r.word, r.rule, r.label),
      support: supportOf(r.rule),
      weight: WEIGHT[r.verdict] ?? (r.state === 'error' ? 50 : 10),
    });
  }

  /*
   * جارتا الكلمة الناقصة: نموذجُ التلاوة يُحاذي حروفَ الآية كلَّها على الصوت،
   * فإذا سقطت كلمةٌ اضطربت محاذاةُ ما حولها. مقيسٌ على تلاوة صاحب التطبيق للفاتحة
   * بلا ﴿ٱلصِّرَٰطَ﴾: جُزم في ﴿ٱهۡدِنَا﴾ بحذف حرفٍ وحركة، وفي ﴿ٱلۡمُسۡتَقِیمَ﴾ بترك
   * الإظهار، ولم يُسمع فيهما خطأ. فلا يُجزم بشيءٍ فيهما، بل يُعرض «يحتاج مراجعة».
   */
  for (const i of missing) {
    for (const j of [i - 1, i + 1]) {
      if (missing.has(j)) continue;
      for (const f of byWord.get(j)?.items ?? []) {
        if (f.confidence !== 'confirmed' || f.label === 'كلمة زائدة') continue;
        f.sure = false;
        f.confidence = confidenceOf(f);
      }
    }
  }

  /*
   * ٤) ما أُعلن الامتناعُ عنه (`DECLARED_ABSTENTION`): يُعرض «ممتنعٌ عن الحكم فيه»
   * لا خطأً. وإن كان في الكلمة حكمٌ آخرُ من البابِ نفسِه لم يُكرَّر معه.
   */
  for (const [index, s] of byWord) {
    const w = result.words.find((x) => x.index === index);
    const atWaqf = !!w?.tajweed?.atWaqf;
    const keep: Finding[] = [];
    const turned: Finding[] = [];
    for (const f of s.items) {
      const abst = f.state === 'error' ? declaredAbstentionOf(f, s.word, atWaqf, lahnSourced.has(f)) : null;
      if (!abst) {
        keep.push(f);
        continue;
      }
      const d = DECLARED_ABSTENTION[abst];
      turned.push({
        ...f,
        label: d.label,
        state: 'insufficient',
        what: d.what,
        fix: undefined,
        detail: undefined,
        want: undefined,
        said: undefined,
        sure: undefined,
        confidence: 'insufficient',
        weight: 4,
      });
    }
    for (const t of turned) if (!keep.some((f) => f.rule === t.rule)) keep.push(t);
    s.items = keep;
  }

  const out: WordFinding[] = [];
  for (const [index, s] of byWord) {
    /** لا يُعاد في الكلمة حكمان اسمُهما وبابُهما واحد */
    const seen = new Set<string>();
    const items = s.items
      .filter((f) => {
        const k = `${f.rule}|${f.label}|${f.state}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .sort((a, b) => b.weight - a.weight);
    if (!items.length) continue;
    const errs = items.filter((f) => f.state === 'error');
    const state: WordFinding['state'] = errs.length
      ? 'error'
      : items.some((f) => f.state === 'correct')
        ? 'correct'
        : 'insufficient';
    if (only && state !== only) continue;
    /** الأصليُّ أبرزُ ما وقع؛ وإن لم يقع خطأٌ فأوّلُ ما قِيس */
    const ordered = errs.length ? [...errs, ...items.filter((f) => f.state !== 'error')] : items;
    const rank: Confidence[] = ['confirmed', 'possible', 'correct', 'insufficient'];
    const confidence = rank.find((c) => items.some((f) => f.confidence === c)) ?? 'insufficient';
    out.push({
      index,
      word: s.word,
      startMs: s.startMs,
      endMs: s.endMs,
      spanMs: Math.max(0, s.endMs - s.startMs),
      primary: ordered[0],
      secondary: ordered.slice(1),
      state,
      confidence,
    });
  }
  return out.sort((a, b) => a.index - b.index);
}

/** عددُ الكلمات في كلِّ حالة — للعنوان المختصر */
export function findingTally(list: WordFinding[]) {
  return {
    confirmed: list.filter((x) => x.confidence === 'confirmed').length,
    possible: list.filter((x) => x.confidence === 'possible').length,
    error: list.filter((x) => x.state === 'error').length,
    correct: list.filter((x) => x.state === 'correct').length,
    insufficient: list.filter((x) => x.state === 'insufficient').length,
  };
}
