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

import type { CharAlignment } from './char-align';
import { spectralFrames } from './dsp';

/** رموزُ النصّ الصوتيّ الخاصّة بالأحكام */
export const SYM = {
  /** نونُ الإخفاء (والإقلاب) بغُنّتها */
  ikhfa: 'ں',
  /** القلقلة */
  qalqala: 'ڇ',
  /** حروفُ المدّ */
  madd: new Set(['ا', 'ۥ', 'ۦ']),
  /** الغُنّةُ على النون والميم */
  nasal: new Set(['ن', 'م']),
  shortVowels: new Set(['َ', 'ُ', 'ِ']),
} as const;

export type RuleKind = 'ghunna' | 'qalqala' | 'madd';

/** موضعُ حكمٍ في النصّ الصوتيّ: رموزُه ومقدارُه المرجعيّ */
export interface RuleSite {
  kind: RuleKind;
  /** فهرسُ كلمة الهدف (بعد طرح البسملة الجائزة) */
  wordIndex: number;
  /** أوّلُ رمزٍ وآخرُه (شاملًا) */
  from: number;
  to: number;
  /** عددُ الرموز المرجعيّة — دلالةُ المقدار المنتظَر */
  symbols: number;
  /** الرمزُ نفسُه */
  ch: string;
}

/**
 * استخراجُ مواضع الأحكام من النصّ الصوتيّ وحدودِ كلماته.
 * `optional` عددُ كلمات البسملة الجائزة في أوّل الرسالة (تُطرح من فهرس الكلمة).
 */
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
      if (c === SYM.ikhfa) {
        const q = run((x) => x === SYM.ikhfa);
        out.push({ kind: 'ghunna', wordIndex, from: p, to: q, symbols: q - p + 1, ch: c });
        p = q + 1;
        continue;
      }
      if (c === SYM.qalqala) {
        out.push({ kind: 'qalqala', wordIndex, from: p, to: p, symbols: 1, ch: c });
        p++;
        continue;
      }
      if (SYM.nasal.has(c) && syms[p + 1] === c) {
        // نونٌ أو ميمٌ مشدَّدة: غُنّةٌ مقدارُها حركتان
        const q = run((x) => SYM.nasal.has(x));
        out.push({ kind: 'ghunna', wordIndex, from: p, to: q, symbols: q - p + 1, ch: c });
        p = q + 1;
        continue;
      }
      if (SYM.madd.has(c)) {
        const q = run((x) => SYM.madd.has(x));
        const n = q - p + 1;
        if (n >= 2) out.push({ kind: 'madd', wordIndex, from: p, to: q, symbols: n, ch: c });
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

/** قياسُ موضعٍ واحد */
export interface SiteMeasure extends RuleSite {
  /** القلقلةُ وحدها: عمقُ الإطباق (dB) */
  dipDb?: number;
  /** القلقلةُ وحدها: أهي كبرى (عند وقف)؟ */
  kubra?: boolean;
  /** زمنُ رموز الحكم (م.ث) */
  ms: number;
  /** نسبتُه إلى مسطرة التلاوة (زمنِ حركتين) */
  ratio: number;
  /** متوسّطُ ثقة المحاذاة في رموزه */
  prob: number;
}

export function measureSites(
  align: CharAlignment,
  sites: RuleSite[],
  opts: { samples?: Float32Array; words?: [number, number][]; sampleRate?: number } = {},
): { measures: SiteMeasure[]; madd2Ms: number } | null {
  const pace = paceUnit(align, sites);
  if (!pace || pace.madd2Ms <= 0) return null;
  const spanAt = (pos: number) => align.spans.find((x) => x.pos === pos);
  const measures: SiteMeasure[] = [];
  for (const s of sites) {
    const sp = align.spans.filter((x) => x.pos >= s.from && x.pos <= s.to);
    if (!sp.length) continue;
    const startMs = Math.min(...sp.map((x) => x.startMs));
    const endMs = Math.max(...sp.map((x) => x.endMs));
    const ms = endMs - startMs;
    const m: SiteMeasure = { ...s, ms, ratio: ms / pace.madd2Ms, prob: sp.reduce((a, x) => a + x.prob, 0) / sp.length };
    if (s.kind === 'qalqala' && opts.samples) {
      /**
       * الكبرى: الحرفُ آخرُ كلمته ويُوقَف عليه. فيُشترط أن يكون آخرَ رموز
       * الكلمة، وأن يكون آخرَ المقطع أو بعده سكتةٌ ١٢٠ م.ث فأكثر. وأمّا
       * الصغرى (سكونٌ وسطَ الكلمة) فتوزيعُ إطباقها متداخلٌ مع تركِها، فلا
       * يُحكم عليها — وقد قِيس ذلك: أدنى إطباقٍ للكبرى عند المتقنين ١٢ ديسيبل،
       * وللصغرى ٦٫٩.
       */
      const wi = (opts.words ?? []).findIndex(([a, b]) => s.to >= a && s.to < b);
      const wordFinal = wi >= 0 && s.to === (opts.words as [number, number][])[wi][1] - 1;
      const next = spanAt(s.to + 1);
      const kubra = wordFinal && (!next || next.startMs - endMs >= 120);
      m.kubra = kubra;
      const dip = qalqalaDip(opts.samples, startMs, endMs, opts.sampleRate ?? 16000);
      if (dip != null) m.dipDb = Math.round(dip * 10) / 10;
    }
    measures.push(m);
  }
  return { measures, madd2Ms: pace.madd2Ms };
}
