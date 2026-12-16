/**
 * قياسُ أحكام الأداء **على رموزها نفسِها** في النصّ الصوتيّ.
 *
 * ============================ الفكرة ============================
 * النصُّ الصوتيُّ المرجعيّ (`public/data/phonetic`) لا يكتب الحروفَ فحسب، بل
 * يكتب **مقاديرَ الأداء** بتكرار الرموز ورموزٍ خاصّة:
 *
 *   مِن  →  مِںںں      «ں» نونُ الإخفاء بغُنّتها، ثلاثةُ رموزٍ لمقدارها
 *   ٱلۡفَلَقِ → لفَلَقڇ   «ڇ» قلقلةُ القاف عند الوقف
 *   مَا  →  مَاا        ألِفان: مدٌّ طبيعيٌّ حركتان
 *   إِنَّاۤ → ءِننَااا   نونٌ مشدَّدةٌ بغُنّتها، وألِفاتٌ لمقدار المدّ
 *
 * فإذا حُوذيت هذه الرموزُ على الصوت (`char-align.ts`) صار لكلّ حكمٍ **حدٌّ
 * زمنيٌّ خاصٌّ به**، لا نافذةٌ بحجم نصف كلمة. وهذا ما كان ينقص: قِيس الفرقُ
 * بين تلاوةٍ صحيحةٍ وأخرى تُرك فيها الحكمُ عمدًا فظهر جليًّا:
 *
 *   غُنّةُ الإخفاء في «مِن»:  ٦٨٠ م.ث صحيحةً  →  ٢٦٠ م.ث متروكةً
 *   مدُّ ﴿إِنَّاۤ﴾:            ١٤٨٠ م.ث صحيحًا →  ١٨٠ م.ث مقصورًا
 *
 * ====================== المعيارُ من التلاوة نفسِها ======================
 * ولا تُقاس هذه الأزمنةُ إلى رقمٍ ثابت: سرعةُ القارئ تختلف، والمرتبةُ تختلف.
 * إنّما تُقاس إلى **مِسطرةٍ من التلاوة نفسِها**: وسيطُ زمن المدّ الطبيعيّ
 * (ألِفان = حركتان) في هذه التلاوة. فمن أسرع قصُرت مسطرتُه فقصُر معها
 * المنتظَر، ومن أبطأ طالت — ولا يُحكم عليه بسرعة غيره.
 */

import { siteBoundaryFlags, siteBoundaryIndex, stateAfter, type BoundaryState } from './boundary';
import type { CharAlignment } from './char-align';
import { siteFit } from './insertion';
import { spectralFrames } from './dsp';

/**
 * رموزُ النصّ الصوتيّ الخاصّة بالأحكام.
 *
 * ومسحُ الرسم كلِّه (٦٢٣٦ آية) أظهر أنّ **كلَّ** غُنَنِ الحرفين تُرمَّز
 * بتكرار الرمز، وأنّ تكرارَ الثلاثة علامةُ غُنّةِ الحكم:
 *
 *   ں×٣ (٥٣٠٣)  إخفاءُ النون والتنوين، والإقلاب   مِن → مِںںں
 *   ۾×٣ (١٠٥٦)  إخفاءٌ شفويّ (ميمٌ ساكنةٌ قبل باء)  عَلَيكُم بِ → كُ۾۾۾بِ
 *   و×٣ (١٤٥٧)  إدغامٌ بغُنّة في الواو            رَحمَةً وَ → رَحمَتَوووَ
 *   ي×٣ (٩٧٧)   إدغامٌ بغُنّة في الياء            مَن يَلعَن → مَيييَلعَن
 *   ن/م×٤       غُنّةُ المشدَّد                    إنَّ → ءِننننَ
 *
 * وتكرارُ الاثنين من و/ي شَدَّةٌ لا غُنّة (بِقُوّة · يُبَيِّن · زَكَرِيّا)، فلا
 * يُحكم عليه — وقد تُثبَّت هذه القسمةُ بالمسح: كلُّ و×٣ وي×٣ في المصحف موضعُ
 * إدغامٍ بغُنّة، لا يشذُّ منها موضع.
 */
export const SYM = {
  /** نونُ الإخفاء (والإقلاب) بغُنّتها */
  ikhfa: 'ں',
  /** الإخفاءُ الشفويّ: ميمٌ ساكنةٌ قبل باء */
  ikhfaShafawi: '\u06FE',
  /** الإدغامُ بغُنّة في الواو والياء */
  idgham: new Set(['\u0648', '\u064A']),
  /** القلقلة */
  qalqala: 'ڇ',
  /** حروفُ المدّ */
  madd: new Set(['ا', 'ۥ', 'ۦ']),
  /** الغُنّةُ على النون والميم */
  nasal: new Set(['ن', 'م']),
  shortVowels: new Set(['َ', 'ُ', 'ِ']),
} as const;

export type RuleKind = 'ghunna' | 'qalqala' | 'madd' | 'izhar';

/**
 * الحكمُ المسمَّى تحت القياس. فالقياسُ واحد (زمنُ الرموز) لكنّ العتبةَ تختلف
 * باختلاف ما تشمله الرموزُ من صوت، ويختلف معها اسمُ الحكم في التغذية الراجعة.
 */
export type RuleName =
  | 'ikhfa'
  | 'ikhfa-shafawi'
  | 'idgham-ghunna'
  | 'shadda-ghunna'
  | 'izhar'
  | 'madd'
  | 'madd-leen'
  | 'qalqala';

/** موضعُ حكمٍ في النصّ الصوتيّ: رموزُه ومقدارُه المرجعيّ */
export interface RuleSite {
  kind: RuleKind;
  /** الحكمُ المسمَّى — منه تُؤخذ العتبةُ والاسم */
  name: RuleName;
  /** فهرسُ كلمة الهدف (بعد طرح البسملة الجائزة) */
  wordIndex: number;
  /** أوّلُ رمزٍ وآخرُه (شاملًا) */
  from: number;
  to: number;
  /** عددُ الرموز المرجعيّة — دلالةُ المقدار المنتظَر */
  symbols: number;
  /** الرمزُ نفسُه */
  ch: string;
  /**
   * مدٌّ جائزٌ منفصل: حرفُ المدّ آخرَ الكلمة والهمزةُ أوّلَ التي تليها.
   * وفيه عند حفصٍ وجهان صحيحان — القصرُ (حركتان، من طريق الطيّبة) والتوسّطُ
   * (أربعٌ أو خمس، من طريق الشاطبيّة) — فلا يُتّهم القارئُ بقصره.
   */
  munfasil?: boolean;
}

/**
 * استخراجُ مواضع الأحكام من النصّ الصوتيّ وحدودِ كلماته.
 * `optional` عددُ كلمات البسملة الجائزة في أوّل الرسالة (تُطرح من فهرس الكلمة).
 */
/** اسمُ الحكم كما يُعرض للقارئ */
export const RULE_LABEL: Record<RuleName, string> = {
  ikhfa: 'غُنّةُ الإخفاء',
  'ikhfa-shafawi': 'غُنّةُ الإخفاء الشفويّ',
  'idgham-ghunna': 'غُنّةُ الإدغام',
  'shadda-ghunna': 'غُنّةُ المشدَّد',
  izhar: 'الإظهار',
  madd: 'المدّ',
  'madd-leen': 'مدُّ اللِّين',
  qalqala: 'القلقلة',
};

/**
 * أساكنٌ هذا الحرفُ؟ أي لم تَلِه حركةٌ قصيرةٌ ولا حرفُ مدّ. وآخرُ الكلمة
 * يُنظر فيه إلى أوّل ما بعدها، فالساكنُ آخرَ الكلمة حكمُه بما يليه.
 */
function isSakin(syms: string[], p: number, wordEnd: number): boolean {
  if (syms[p - 1] === syms[p] || syms[p + 1] === syms[p]) return false; // مشدَّد
  const nx = syms[p + 1];
  if (nx == null) return false;
  if (SYM.shortVowels.has(nx) || SYM.madd.has(nx)) return false;
  return p === wordEnd - 1 || CONS_RE.test(nx) || nx === SYM.ikhfa || nx === SYM.ikhfaShafawi;
}

/** الحروفُ الصامتة في الرسم الصوتيّ (ما عدا الحركاتِ ورموزِ المدّ والأحكام) */
const CONS_RE = /[\u0621-\u064A]/;

export function findRuleSites(script: string, words: [number, number][], optional = 0): RuleSite[] {
  const syms = [...script];
  const out: RuleSite[] = [];
  words.forEach(([a, b], w) => {
    if (a < 0) return;
    const wordIndex = w - optional;
    if (wordIndex < 0) return; // البسملة: لا يُحكم عليها
    let p = a;
    while (p < b) {
      const c = syms[p];
      const run = (test: (x: string) => boolean) => {
        let q = p;
        while (q + 1 < b && test(syms[q + 1]) && syms[q + 1] === syms[p]) q++;
        return q;
      };
      if (c === SYM.ikhfa || c === SYM.ikhfaShafawi) {
        const q = run((x) => x === c);
        out.push({
          kind: 'ghunna',
          name: c === SYM.ikhfa ? 'ikhfa' : 'ikhfa-shafawi',
          wordIndex, from: p, to: q, symbols: q - p + 1, ch: c,
        });
        p = q + 1;
        continue;
      }
      if (c === SYM.qalqala) {
        out.push({ kind: 'qalqala', name: 'qalqala', wordIndex, from: p, to: p, symbols: 1, ch: c });
        p++;
        continue;
      }
      if (SYM.nasal.has(c) && syms[p + 1] === c) {
        // نونٌ أو ميمٌ مشدَّدة: غُنّةٌ مقدارُها حركتان
        const q = run((x) => SYM.nasal.has(x));
        out.push({ kind: 'ghunna', name: 'shadda-ghunna', wordIndex, from: p, to: q, symbols: q - p + 1, ch: c });
        p = q + 1;
        continue;
      }
      if (SYM.idgham.has(c)) {
        /**
         * و/ي ثلاثًا رمزٌ مشترك، يُفرَّق بينهما بما بعد الجَرْية:
         *   • تَلِيها حركةٌ قصيرة  → إدغامٌ بغُنّة، فالحرفُ مدغَمٌ فيه متحرّك
         *       رَحمَةً وَ → رَحمَتَوووَ · مَن يَلعَن → مَيييَلعَن
         *   • يَلِيها صامتٌ أو آخرُ الكلمة → مدُّ لِينٍ عند الوقف، فالحرفُ
         *     ساكنٌ قبل ساكن
         *       قُرَيش → قُرَيييش · خَوف → خَوووف · ٱلبَيت → لبَيييت
         * واثنتان شَدّةٌ لا غُنّةَ فيها (بِقُوّة · يُبَيِّن · زَكَرِيّا).
         */
        const q = run((x) => x === c);
        const n = q - p + 1;
        if (n >= 3) {
          const nx = syms[q + 1];
          const idgham = nx != null && SYM.shortVowels.has(nx);
          out.push(
            idgham
              ? { kind: 'ghunna', name: 'idgham-ghunna', wordIndex, from: p, to: q, symbols: n, ch: c }
              : { kind: 'madd', name: 'madd-leen', wordIndex, from: p, to: q, symbols: n, ch: c },
          );
        }
        p = q + 1;
        continue;
      }
      if (SYM.nasal.has(c) && isSakin(syms, p, b)) {
        /**
         * نونٌ أو ميمٌ ساكنةٌ مفردةٌ لم يُرمَّز لها غُنّة: هذا موضعُ **إظهار**،
         * والحكمُ فيه أن تُنطق خالصةً بلا غُنّة. فيُقاس زمنُها: من أضاف غُنّةً
         * حيث لا غُنّةَ طال رمزُها.
         */
        out.push({ kind: 'izhar', name: 'izhar', wordIndex, from: p, to: p, symbols: 1, ch: c });
        p++;
        continue;
      }
      if (SYM.madd.has(c)) {
        const q = run((x) => SYM.madd.has(x));
        const n = q - p + 1;
        if (n >= 2) {
          const site: RuleSite = { kind: 'madd', name: 'madd', wordIndex, from: p, to: q, symbols: n, ch: c };
          if (n >= 3 && q + 1 === b && syms[b] === 'ء') site.munfasil = true;
          out.push(site);
        }
        p = q + 1;
        continue;
      }
      p++;
    }
  });
  return out;
}

/**
 * مسطرةُ التلاوة: زمنُ حركتين عند هذا القارئ في هذا التسجيل.
 *
 * أصلُها وسيطُ زمن المدّ الطبيعيّ (ألِفان) في التلاوة نفسِها. وفي المقاطع
 * القصيرة قد لا يكون فيها إلا مدٌّ أو مدّان، وقد يُشبعهما القارئ عند الوقف،
 * فتطول المسطرةُ فتقصُر معها كلُّ النسب ويُتَّهم المصيب. ولذلك تُقيَّد
 * المسطرةُ بوسيط الحركات القصيرة في التلاوة نفسِها: الحركتان لا تكونان أقلَّ
 * من ضِعفِ الحركة ولا أكثرَ من أربعة أضعافها.
 */
export function paceUnit(align: CharAlignment, sites: RuleSite[]): { madd2Ms: number; from: number } | null {
  const durOf = (s: RuleSite) => {
    const sp = align.spans.filter((x) => x.pos >= s.from && x.pos <= s.to);
    return sp.length ? Math.max(...sp.map((x) => x.endMs)) - Math.min(...sp.map((x) => x.startMs)) : 0;
  };
  const med = (a: number[]) => {
    const s = [...a].sort((x, y) => x - y);
    return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0;
  };
  const shorts = align.spans.filter((x) => SYM.shortVowels.has(x.ch) && x.prob >= 0.2).map((x) => x.endMs - x.startMs);
  const haraka = shorts.length >= 3 ? med(shorts) : 0;
  const natural = sites.filter((s) => s.kind === 'madd' && s.symbols === 2).map(durOf).filter((x) => x > 0);

  if (natural.length >= 2) {
    let u = med(natural);
    if (haraka > 0) u = Math.min(Math.max(u, 1.6 * haraka), 4 * haraka);
    return { madd2Ms: u, from: natural.length };
  }
  if (haraka > 0) return { madd2Ms: 2.4 * haraka, from: 0 };
  return null;
}

/**
 * قياسُ القلقلة: عمقُ الإطباق بالديسيبل في نافذةٍ حول رمزها «ڇ».
 *
 * القلقلةُ في الأداء: يُطبَق على الحرف فينقطع الصوت لحظةً، ثم يُطلق بنبرةٍ
 * تُسمع. فأبينُ ما فيها **الإطباق**: خفوتٌ عميقٌ قبل الإطلاق. وقِيس على
 * ثلاثةٍ من المتقنين: عمقُ الإطباق عند الوقف لا ينزل عن ١٢٫٨ ديسيبل
 * (وسيطُه ٢٠٫٨)، وفي تلاوةٍ تُركت فيها القلقلة عمدًا كان ٦٫٧ و٨٫٨.
 */
export function qalqalaDip(samples: Float32Array, startMs: number, endMs: number, sr = 16000): number | null {
  const a = Math.max(0, ((startMs - 120) / 1000) * sr);
  const z = Math.min(samples.length, ((endMs + 200) / 1000) * sr);
  const fr = spectralFrames(samples, a, z, sr);
  if (fr.length < 4) return null;
  const db = (v: number) => 20 * Math.log10(Math.max(v, 1e-9));
  const peak = Math.max(...fr.map((f) => f.rms));
  const low = Math.min(...fr.map((f) => f.rms));
  return db(peak) - db(low);
}

/**
 * أدنى فجوةٍ بين رمزين تُقاس طاقتُها (ما دونها ملتبسٌ بحدود المحاذاة).
 */
export const GAP_MIN_MS = 120;



/**
 * أدنى سكتةٍ بعد نونِ الإظهار أو ميمِه تُعَدُّ وقفًا، فيسقط الحكم.
 *
 * وكان الفصلُ بطاقة الفجوة، فتبيّن أنّ الطاقةَ مقياسٌ معطوبٌ هنا كما في
 * الغُنّة: تتبع علوَّ الصوت لا حقيقةَ الصوت. والطولُ مستقلٌّ عنه، وقد
 * قِيس: مواضعُ الإظهار الصحيحةُ التي انهارت فيها ثقةُ المحاذاة موضعان
 * اثنان لا غير في ٦٩٠ (﴿عَقِيمًاۚ﴾ عند عبد الباسط والمنشاويِّ)، وفجوتاهما
 * ١٢٤١ و٩٦٠ م.ث — وقفٌ صريح. وموضعا الغُنّة المزيدة عمدًا فجوتاهما ٤٢٠
 * و٥٠١ م.ث. والوقفُ الحقيقيُّ بين الآيات قِيس من قبلُ ٥٨٠–١١٠١ م.ث،
 * وفجواتُ المحاذاة وسطَ الكلام ١٤١–٣٨١. فالحدُّ ٧٠٠ فوق الغُنّة المزيدة
 * وتحت الوقفين المرصودين.
 */
export const IZHAR_STOP_MS = 700;

/** وسيطُ طاقة الرموز المحاذاة: مسطرةُ الطاقة في التلاوة الواحدة */
function energyRuler(samples: Float32Array, spans: { startMs: number; endMs: number }[], sr: number): number | null {
  const v: number[] = [];
  for (const sp of spans) {
    const i0 = Math.max(0, Math.round((sp.startMs / 1000) * sr));
    const i1 = Math.min(samples.length, Math.round((sp.endMs / 1000) * sr));
    if (i1 - i0 < 80) continue;
    let a = 0;
    for (let i = i0; i < i1; i++) a += samples[i] * samples[i];
    v.push(Math.sqrt(a / (i1 - i0)));
  }
  if (v.length < 10) return null;
  v.sort((a, b) => a - b);
  return v[v.length >> 1];
}

/**
 * طاقةُ مدًى زمنيٍّ منسوبةً إلى مسطرة الطاقة (د.ب) — **تُعرَض ولا يُحكم
 * بها**: قِيست فتبيّن أنّها تتبع علوَّ صوت القارئ لا حقيقةَ أدائه، وكان
 * الحكمُ بها يتّهم من رفع صوتَه (انظر `measureSites`).
 */
function windowDb(samples: Float32Array, aMs: number, bMs: number, ref: number, sr: number): number | null {
  const i0 = Math.max(0, Math.round((aMs / 1000) * sr));
  const i1 = Math.min(samples.length, Math.round((bMs / 1000) * sr));
  if (i1 - i0 < 80) return null;
  let a = 0;
  for (let i = i0; i < i1; i++) a += samples[i] * samples[i];
  return 20 * Math.log10(Math.max(Math.sqrt(a / (i1 - i0)), 1e-9) / Math.max(ref, 1e-9));
}

/**
 * حدُّ ﻿«الصائتِ الممتدّ» في المدّ: طاقةُ الإطار منسوبةً إلى وسيط إطارات
 * التلاوة، وجهرُه.
 *
 * **ولِمَ عاد القياسُ بالطاقة هنا وقد رُفض في الغُنّة؟** لأنّ السؤالين
 * مختلفان: هناك ﻿«أهذه الهمهمةُ الخافتةُ قويّةٌ بما يكفي؟» وفرقُها عن الحدّ
 * أجزاءٌ من الديسيبل. وهنا ﻿«أهذا صائتٌ أم سكوت؟» وبينهما عشرون ديسيبلًا
 * فأكثر. ودليلُ المتانة أنّ النتيجةَ لم تتغيّر البتّةَ بين −١٥ و−٢٠ د.ب.
 */
export const VOWEL_FLOOR_DB = -15;
/** أدنى جهرٍ يُعَدُّ معه الإطارُ صائتًا */
export const VOWEL_VOICING = 0.5;

/** أدنى عددِ قلقلاتٍ كبرى في التلاوة يُبنى عليها مسطرةُ الإطباق */
export const QALQALA_MIN_KUBRA = 3;

/**
 * أدنى سكتةٍ تُعدُّ وقفًا، فتكون القلقلةُ عندها كبرى.
 *
 * وكان الحدُّ ١٢٠ م.ث فأفسد القياس: فجواتُ المحاذاة وسطَ الآية عند المتقنين
 * ١٤١–٣٨١ م.ث وليست وقفًا (لَقَدۡ خَلَقۡنَا · لَمۡ يَلِدۡ وَلَمۡ يُولَد ·
 * وَٱسۡجُدۡ وَٱقۡتَرِب · لَمۡ يُخۡلَقۡ مِثۡلُهَا) — فحُسبت كبرى وهي صغرى،
 * وإطباقُها الضعيف أفسد معايرةَ الكبرى. وأمّا الوقفُ الحقيقيُّ بين آيات
 * السورة ففجوتُه ٥٨٠–١١٠١ م.ث. فالحدُّ ٥٠٠ يفصل بينهما فصلًا تامًّا.
 */
export const KUBRA_PAUSE_MS = 500;

/**
 * مسطرةُ الإطباق: وسيطُ عمقِ القلقلات الكبرى في التلاوة نفسِها.
 *
 * والعمقُ المطلقُ لا يفصل: أدنى ما قيس عند المتقنين ٨٫٧ ديسيبل، وأعلى ما
 * قيس في موضعٍ تُركت فيه القلقلةُ عمدًا ٨٫٨ — فتوزيعُهما متداخل، لأنّ العمقَ
 * يتبع المايك والصوت وشدّة التلاوة. وأمّا نسبةُ الموضع إلى وسيط التلاوة
 * نفسِها ففاصلة: عند المتقنين لا تنزل عن ٠٫٤٢ (٢٠٣ مواضعَ)، وفي المتروكين
 * ٠٫٢٦ و٠٫٣٤. فمن قلقل في تلاوته ثم تركها في موضعٍ شهد عليه سائرُ مواضعه.
 *
 * ولذلك لا يُحكم على القلقلة إلا في تلاوةٍ فيها ثلاثُ قلقلاتٍ كبرى فأكثر.
 */
export function applyQalqalaRef(measures: SiteMeasure[]): number | null {
  const dips = measures.filter((m) => m.kubra && m.dipDb != null).map((m) => m.dipDb as number);
  if (dips.length < QALQALA_MIN_KUBRA) return null;
  const a = [...dips].sort((x, y) => x - y);
  const ref = a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2;
  if (!(ref > 0)) return null;
  for (const m of measures) {
    if (m.kubra && m.dipDb != null) m.dipRel = Math.round((m.dipDb / ref) * 1000) / 1000;
  }
  return ref;
}

/** قياسُ موضعٍ واحد */
export interface SiteMeasure extends RuleSite {
  /** القلقلةُ وحدها: عمقُ الإطباق (dB) */
  dipDb?: number;
  /** القلقلةُ الكبرى وحدها: نسبةُ عمقها إلى وسيط التلاوة نفسِها */
  dipRel?: number;
  /** القلقلةُ وحدها: أهي كبرى (عند وقف)؟ */
  kubra?: boolean;
  /**
   * آخرُ رموز الموضع يليه سكوتٌ `KUBRA_PAUSE_MS` فأكثر (أو آخرُ المقطع):
   * أي أنّ القارئ وقف هنا. وأحكامُ الوصل (إخفاءُ التنوين وغُنّتُه) لا تقع
   * عند الوقف أصلًا، فالموضعُ حينها ليس موضعَ حكم.
   */
  atPause?: boolean;
  /**
   * وقف القارئُ على **كلمة** الموضع (لا على رمزه). ويلزم في المدّ خاصّةً:
   * فالمدُّ العارضُ للسكون يجوز فيه القصرُ والتوسّطُ والإشباع، والرسمُ
   * الصوتيُّ يكتب وجهًا واحدًا — فمن قصَره لم يُخطئ.
   */
  wordAtPause?: boolean;
  /**
   * مدٌّ **عارضٌ للسكون**: حرفُ المدِّ يليه حرفٌ واحدٌ هو آخرُ الكلمة
   * (وليس همزةً، فتلك متّصل)، وقد وقف القارئُ على الكلمة. وحكمُه أنّ فيه
   * ثلاثةَ أوجهٍ جائزة: القصرُ حركتان والتوسّطُ أربعٌ والإشباعُ ستّ.
   */
  aaridh?: boolean;
  /** طاقةُ الفجوة التي تلي الموضع منسوبةً إلى مسطرة طاقة التلاوة (د.ب) */
  gapDb?: number;
  /** طولُ تلك الفجوة (م.ث) */
  gapMs?: number;
  /**
   * أقصى بُعدٍ لإطارٍ من إطارات الموضع عن أحسن حرفٍ يسمعه النموذجُ بلا
   * إلزامٍ بالنصّ (`insertion.ts`). ولا يُحسب إلا إذا حملت المحاذاةُ
   * `frameFit` — وهو شاهدٌ على **الإبدال والزيادة** لا على النقص.
   */
  fitPeak?: number;
  /** زمنُ إطباقٍ مجهورٍ أُضيف إلى زمن الموضع (م.ث) — الإخفاءُ الشفويّ */
  closureMs?: number;
  /** زمنُ رموز الحكم (م.ث) */
  ms: number;
  /** نسبتُه إلى مسطرة التلاوة (زمنِ حركتين) */
  ratio: number;
  /** متوسّطُ ثقة المحاذاة في رموزه */
  prob: number;
  /** الموضعُ ينتهي بآخر رموز كلمته */
  atWordEnd?: boolean;
  /** الموضعُ يبدأ بأوّل رموز كلمته */
  atWordStart?: boolean;
  /**
   * حالةُ الحدّ الذي يتوقّف عليه حكمُ الموضع، من الحالة المشتركة (`boundary.ts`).
   * لا شيء إن كان الموضعُ داخلَ كلمته أو لم تُمرَّر الحالة.
   */
  boundary?: BoundaryState;
  /** الحدُّ غيرُ محسوم (علامةُ وقفٍ بلا سكوتٍ مسموع): يُمتنع عن الحكم */
  undecided?: boolean;
}

export function measureSites(
  align: CharAlignment,
  sites: RuleSite[],
  opts: {
    samples?: Float32Array;
    words?: [number, number][];
    sampleRate?: number;
    script?: string;
    /**
     * الحالةُ المشتركة للحدود بفهارس كلمات الآية (`boundaryStates`). إن مُرّرت
     * قرأتها الأحكامُ كلُّها ولم يقرّر قياسٌ هنا الحدَّ بفجوته؛ وإلّا فالفجوةُ كما كانت.
     */
    boundary?: readonly BoundaryState[];
  } = {},
): { measures: SiteMeasure[]; madd2Ms: number; rulerAMs?: number } | null {
  const pace = paceUnit(align, sites);
  if (!pace || pace.madd2Ms <= 0) return null;
  /**
   * المسطرةُ «أ» للحارس الاحتياطيّ في الغنّة (REPORT §6): ضعفُ متوسّط الحركات
   * القصيرة في التسجيل نفسه، ولا تُبنى من أقلّ من ثلاث.
   */
  const shortsMs = align.spans.filter((x) => SYM.shortVowels.has(x.ch) && x.prob >= 0.2).map((x) => x.endMs - x.startMs);
  const rulerAMs = shortsMs.length >= 3 ? (2 * shortsMs.reduce((a, b) => a + b, 0)) / shortsMs.length : undefined;
  const wordsOf = (opts.words ?? []) as [number, number][];
  const scriptSyms = opts.script ? [...opts.script] : null;
  const spanAt = (pos: number) => align.spans.find((x) => x.pos === pos);
  const sr = opts.sampleRate ?? 16000;
  const ruler = opts.samples ? energyRuler(opts.samples, align.spans, sr) : null;
  /**
   * إطاراتُ التلاوة كلِّها ووسيطُ طاقتها — تُحسب مرّةً واحدةً عند الحاجة،
   * ويُمَدُّ بها الصائتُ في المدّ إلى حيث ينقطع.
   */
  let frames: { tMs: number; rms: number; voicing: number }[] | null = null;
  let frameRef = 0;
  const vowelEnd = (fromMs: number, limitMs: number): number => {
    if (!opts.samples || limitMs <= fromMs) return fromMs;
    if (!frames) {
      frames = spectralFrames(opts.samples, 0, opts.samples.length, sr);
      const v = frames.map((f) => f.rms).sort((a, b) => a - b);
      frameRef = v.length ? v[v.length >> 1] : 0;
    }
    if (!frames.length || frameRef <= 0) return fromMs;
    const step = frames.length > 1 ? frames[1].tMs - frames[0].tMs : 10;
    let end = fromMs;
    for (let t = fromMs; t < limitMs; t += step) {
      const f = frames[Math.max(0, Math.min(frames.length - 1, Math.round((t - frames[0].tMs) / step)))];
      if (!f) break;
      if (20 * Math.log10(Math.max(f.rms, 1e-9) / frameRef) < VOWEL_FLOOR_DB || f.voicing < VOWEL_VOICING) break;
      end = t + step;
    }
    return Math.min(end, limitMs);
  };
  const measures: SiteMeasure[] = [];
  for (const s of sites) {
    const sp = align.spans.filter((x) => x.pos >= s.from && x.pos <= s.to);
    if (!sp.length) continue;
    const startMs = Math.min(...sp.map((x) => x.startMs));
    const endMs = Math.max(...sp.map((x) => x.endMs));
    const ms = endMs - startMs;
    const m: SiteMeasure = { ...s, ms, ratio: ms / pace.madd2Ms, prob: sp.reduce((a, x) => a + x.prob, 0) / sp.length };
    /**
     * الفجوةُ التي تلي الموضع: إمّا غُنّةٌ تجري في إطباقٍ لا يضع فيه المحاذي
     * رمزًا (الإخفاءُ الشفويّ)، وإمّا سكوتُ وقفٍ فلا حكمَ أصلًا. ويُفصَل
     * بينهما بطاقة الفجوة منسوبةً إلى مسطرة التلاوة نفسِها. وعند انعدام
     * الصوت الخامّ: الإخفاءُ الشفويُّ يُحمل على الإطباق (وسيطُه ٦٤١ م.ث
     * مجهورة)، وغيرُه على الوقف.
     */
    const nextSp = spanAt(s.to + 1);
    const gapMs = nextSp ? nextSp.startMs - endMs : Infinity;
    if (nextSp && gapMs >= GAP_MIN_MS) {
      const db = ruler != null ? windowDb(opts.samples as Float32Array, endMs, nextSp.startMs, ruler, sr) : null;
      if (db != null) m.gapDb = Math.round(db * 10) / 10;
      m.gapMs = Math.round(gapMs);
    }
    /**
     * **الفجوةُ بعد رموز الغُنّة غُنّةٌ، تُضَمُّ إليها بلا شرط.**
     *
     * وكان الشرطُ أن تكون طاقتُها فوق حدٍّ منسوبٍ إلى وسيط طاقة التلاوة،
     * فانكشف أنّه مقياسٌ معطوب: **يعاقب رفعَ الصوت**. فالغُنّةُ أخفتُ
     * بطبعها من الحركات، فكلّما علا صوتُ القارئ انخفض نصيبُها النسبيُّ.
     * ورُصد ذلك على موضعٍ بعينه: ﴿لَيُنۢبَذَنَّ﴾ قرأها صاحبُ التطبيق مرّتين،
     * زمنُ رموزها ٢٦٠ م.ث في المرّتين، وفجوتُها ٤٦٠ م.ث بطاقة −٥٫٤ في
     * الأولى و٣٨٠ م.ث بطاقة −١٠٫٠ في الثانية — والحدُّ −١٠. فسقطت الثانيةُ
     * تحته بأجزاءٍ من الديسيبل فاتُّهم ظلمًا، وإنّما علا صوتُه (وسيطُ طاقة
     * التلاوة ٠٫١٧٩ في مقابل ٠٫١٣٥). وقِيس الرنينُ الأنفيُّ من الصوت الخامّ
     * فإذا الغُنّةُ تامّةٌ في المرّتين: ٧٩٠ و٨٥٠ م.ث (وحين تركها عمدًا ٣٣٠).
     *
     * وجُرِّب بدلَ الطاقة: نصيبُ الإطارات الأنفيّة ونصيبُ المصوَّتة، فلم
     * يفصلا (أدنى الإطباق الشفويِّ ٠٫١٠ أنفيّةً، والجهرُ ٠٫٨٢–١٫٠٠ في
     * الإطباق والوقف جميعًا). فرُفع الشرطُ أصلًا.
     *
     * **وهو الأسلمُ لا الأيسر**: ضمُّ الفجوة يزيد الزمنَ، وزيادةُ الزمن لا
     * تُنشئ اتّهامًا أبدًا بل تُزيله. والعشرةُ المواضعُ المتروكةُ عمدًا
     * تسعةٌ منها بلا فجوةٍ أصلًا وواحدٌ فجوتُه ١٢٠ م.ث كانت محسوبةً — فلم
     * يتغيّر كشفُها بشيء. وثمنُه مصرَّحٌ به: من ترك الغُنّةَ **ثمّ سكت**
     * طويلًا لا يُكشف، ويُحتسب سكوتُه منها.
     */
    const voiced = Boolean(nextSp) && gapMs >= GAP_MIN_MS;
    /**
     * ولا يُضَمُّ الإطباقُ إلا إلى الغُنَن المُمسَكة (الإخفاءُ والإدغامُ
     * والمشدَّد والإخفاءُ الشفويّ): حكمُها في الفقه إمساكُ الغُنّة حركتين،
     * فزمنُ الإطباق منها. وأمّا الإظهارُ فحكمُه ألّا تُمسَك، وما بعد نونِه
     * أو ميمِه من سكوتٍ هو إطباقُ الحرف التالي لا غُنّةٌ — وقد قِيس: ضمُّه
     * إليه يرفع نسبتَه فوق عتبة الزيادة فيُتَّهم ٦٢٫٨٪ من الصحيح.
     */
    const held = voiced && s.kind === 'ghunna';
    if (held) {
      m.closureMs = Math.round(gapMs);
      m.ms = endMs + gapMs - startMs;
      m.ratio = m.ms / pace.madd2Ms;
    }
    /**
     * وما يُعَدُّ وقفًا يختلف باختلاف الحكم: في أحكام الغُنّة والإظهار
     * الفجوةُ المجهورةُ غُنّةٌ لا سكوت، فليست وقفًا وإن طالت — وقد رُصد
     * موضعُ إظهارٍ زِيدت فيه الغُنّةُ عمدًا ففجوتُه ٥٠١ م.ث بطاقة −٠٫٣ د.ب،
     * فلو عُدَّ وقفًا لسقط عن الحكم وهو عينُ الخطأ المطلوب كشفُه. وأمّا
     * القلقلةُ والمدُّ فالفجوةُ بعدهما إطباقُ حرفٍ أو سكوت، وطاقتُها ملتبسةٌ
     * بنبرة الإطلاق — فيُكتفى فيهما بطول السكتة.
     */
    /**
     * والوقفُ في الغُنّة: أن لا يكون بعدها رمزٌ أصلًا. وأمّا طولُ الفجوة
     * فليس دليلَ وقفٍ فيها، لأنّ إطباقَ الإخفاء الشفويِّ وسيطُه ٦٠٠ م.ث.
     * وأمّا الإظهارُ فالفجوةُ بعده ليست من حكمه، فيبقى فيه حدُّ السكتة
     * مع شرط الهمهمة.
     */
    const wi2 = (opts.words ?? []).findIndex(([a, b]) => s.to >= a && s.to < b);
    if (wi2 >= 0) {
      const wEnd = spanAt((opts.words as [number, number][])[wi2][1] - 1);
      const wNext = spanAt((opts.words as [number, number][])[wi2][1]);
      m.wordAtPause = !wEnd || !wNext || wNext.startMs - wEnd.endMs >= KUBRA_PAUSE_MS;
      m.atWordEnd = s.to === wordsOf[wi2][1] - 1;
    }
    const wiFrom = wordsOf.findIndex(([a, b]) => s.from >= a && s.from < b);
    if (wiFrom >= 0) m.atWordStart = s.from === wordsOf[wiFrom][0];
    /**
     * **الحالةُ المشتركة تقرّر الحدّ، لا الفجوةُ هنا.** كانت هذه الطبقةُ تعدّ
     * فجوةً ٥٠٠ م.ث بين رموز كلمتين وقفًا، ومحرّكُ الحروف يعدّ وقفًا ما سُمع
     * سكوتُه في الطاقة، وعلامةُ الوقف عنده موضعُ امتناع — فتناقضتا في الموضع
     * الواحد. فإن مُرّرت الحالةُ قرأها كلُّ حكم: الوقفُ وقف، والوصلُ وصل،
     * وغيرُ المحسوم يُمتنع عنه. والمدُّ آخرَ الكلمة (لا يليه إلّا حرفٌ واحد)
     * يتوقّف على الحدّ كذلك: فهو عارضٌ عند الوقف، والصلةُ تسقط عنده.
     */
    let bIdx = siteBoundaryIndex(m);
    if (bIdx == null && s.kind === 'madd' && wi2 >= 0) {
      const tail = (
        scriptSyms ? scriptSyms.slice(s.to + 1, wordsOf[wi2][1]) : align.spans.filter((x) => x.pos > s.to && x.pos < wordsOf[wi2][1]).map((x) => x.ch)
      ).filter((c) => c !== SYM.qalqala);
      if (tail.length <= 1) bIdx = s.wordIndex;
    }
    if (opts.boundary && bIdx != null) {
      m.boundary = stateAfter(opts.boundary, bIdx);
      const f = siteBoundaryFlags(m.boundary, true);
      m.wordAtPause = f.wordAtPause;
      if (f.undecided) m.undecided = true;
    } else if (opts.boundary && wi2 >= 0) {
      // موضعٌ داخلَ كلمته: لا حدَّ بعده يُوقف عليه إلّا آخرُ المقروء
      m.wordAtPause = !spanAt(wordsOf[wi2][1]);
    }
    /**
     * **المدُّ يمتدُّ إلى حيث ينقطع الصائت، لا إلى آخر نبرةٍ يُخرجها النموذج.**
     *
     * فنموذجُ CTC ناتئٌ: يُخرج رمزَ المدِّ نبراتٍ متفرّقةً عشرينَ ملي ثانيةً
     * ثمّ يصمت والصائتُ ممتدّ. ورُصد ذلك في ﴿أَبَابِیلَ﴾: نبراتُها
     * ١٨٦٨٠→١٨٨٤٠ والحرفُ التالي عند ١٨٩٤٠، والصائتُ مقيسًا من الصوت الخامِّ
     * ٣٧٠ م.ث — فكان المحرَّكُ يقيس ١٦٠ ويتّهم.
     *
     * ولا يُبتلع السكوت: الامتدادُ يقف عند انقطاع الصائت. ولو ضُمَّ ما إلى
     * الرمز التالي بلا شرطٍ (كما في الغُنّة) لسقط خطأٌ مصرَّحٌ به: ﴿إِنَّاۤ﴾
     * قُرئت ١٤٨٠ م.ث صحيحةً و١٨٠ في تسجيل ترك المدّ، ثمانيةَ أضعاف — فلا
     * يجوز لعلاجٍ أن يُعميَ عنه.
     */
    if (s.kind === 'madd' && s.name !== 'madd-leen' && opts.samples) {
      const nx2 = spanAt(s.to + 1);
      const grown = vowelEnd(endMs, nx2 ? nx2.startMs : endMs);
      if (grown > endMs) {
        m.ms = grown - startMs;
        m.ratio = m.ms / pace.madd2Ms;
      }
    }
    if (s.kind === 'madd' && wi2 >= 0) {
      /**
       * ما بقي من الكلمة بعد حرف المدّ، بعد طرح رمز القلقلة «ڇ» فإنّه
       * علامةُ أداءٍ لا حرف. فإن كان حرفًا واحدًا وليس همزةً فالمدُّ
       * عارضٌ للسكون (﴿بَعِیدࣱ﴾ ← «بَعِۦۦۦۦدڇ»)، وإن كان همزةً فمتّصلٌ
       * لا قصرَ فيه.
       */
      const [, wEndPos] = (opts.words as [number, number][])[wi2];
      const rest = (
        scriptSyms
          ? scriptSyms.slice(s.to + 1, wEndPos)
          : align.spans.filter((x) => x.pos > s.to && x.pos < wEndPos).map((x) => x.ch)
      ).filter((c) => c !== SYM.qalqala);
      m.aaridh = m.wordAtPause === true && rest.length === 1 && rest[0] !== '\u0621';
    }
    m.atPause =
      !nextSp ||
      (s.kind === 'ghunna'
        ? false
        : s.kind === 'izhar'
          ? gapMs >= IZHAR_STOP_MS
          : gapMs >= KUBRA_PAUSE_MS && !held);
    // الحالةُ المشتركة تغلب الفجوة (انظر أعلاه): الوقفُ عند الحدّ وقفٌ في كلّ حكم، والغنّةُ منها
    if (opts.boundary) m.atPause = siteBoundaryFlags(m.boundary, Boolean(nextSp)).atPause;
    if (s.kind === 'qalqala' && opts.samples) {
      /**
       * الكبرى: الحرفُ آخرُ كلمته ويُوقَف عليه. فيُشترط أن يكون آخرَ رموز
       * الكلمة، وأن يكون آخرَ المقطع أو بعده سكتةٌ `KUBRA_PAUSE_MS` فأكثر.
       * وأمّا الصغرى (سكونٌ لا وقفَ بعده) فتوزيعُ إطباقها متداخلٌ مع تركِها،
       * فلا يُحكم عليها — وقد قِيس ذلك: أدنى إطباقٍ للكبرى عند المتقنين ١٢
       * ديسيبل، وللصغرى ٦٫٩.
       */
      const wi = (opts.words ?? []).findIndex(([a, b]) => s.to >= a && s.to < b);
      const wordFinal = wi >= 0 && s.to === (opts.words as [number, number][])[wi][1] - 1;
      const kubra = wordFinal && m.atPause === true;
      m.kubra = kubra;
      const dip = qalqalaDip(opts.samples, startMs, endMs, sr);
      if (dip != null) m.dipDb = Math.round(dip * 10) / 10;
    }
    if (align.frameFit && align.freeTop) {
      const lf = siteFit(align, s.from, s.to);
      if (lf) m.fitPeak = lf.peak;
    }
    measures.push(m);
  }
  applyQalqalaRef(measures);
  return { measures, madd2Ms: pace.madd2Ms, rulerAMs };
}
