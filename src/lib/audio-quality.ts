/**
 * الطبقةُ الأولى من المعمارية: **فحصُ صلاحية التسجيل قبل الحكم**.
 *
 * السؤالُ هنا ليس «ماذا قرأ؟» بل «أيصلح هذا التسجيل لأن يُحكم به؟». فإن كان
 * الصوتُ مقصوصًا (clipping) أو الضجيجُ يغمره أو النطاقُ ضيّقًا (سمّاعةُ بلوتوث
 * تقطع ما فوق ٤ ك.هرتز، وهو عينُ ما يُفرَّق به بين ص وس وز) فالحكمُ على
 * الحروف يصير رجمًا بالغيب — والأصلحُ أن يُقال: **أعد التسجيل**، لا أن
 * يُلفَّق للقارئ خطأٌ لم يقع، أو تُجاز تلاوةٌ لم تُسمع.
 *
 * ولا يُعالَج الصوتُ هنا ولا يُنقَّى: التنقيةُ تأكل الهسهسةَ التي تُميّز
 * الحروف. إنّما يُوصَف وصفًا، ويُترك الحكمُ لما بعده.
 */

import { speechPresence, type SpeechPresence } from './audio';

export type AudioVerdict = 'good' | 'fair' | 'unusable';

export interface AudioQuality {
  /** حكمٌ مُجمل: صالح / على ضعف / لا يصلح للحكم */
  verdict: AudioVerdict;
  /** نسبةُ العيّنات المقصوصة عند الذروة (١٫٠ أو −١٫٠) */
  clipRatio: number;
  /** أعلى مستوى في التسجيل (dBFS) */
  peakDb: number;
  /** مستوى أرضيّة الضجيج (dBFS) — المئين الخامس من مستويات الإطارات */
  noiseFloorDb: number;
  /** نسبةُ الإشارة إلى الضجيج التقديرية (dB) */
  snrDb: number;
  /** نسبةُ الطاقة فوق ٤ ك.هرتز إلى الطاقة الكلّية — الهاتفُ والبلوتوث يقطعانها */
  highBandRatio: number;
  /** نطاقٌ ضيّق: ما فوق ٤ ك.هرتز مقطوع، فالصفيرُ والهمسُ لا يُقاسان */
  narrowBand: boolean;
  /** مدّةُ التسجيل (م.ث) */
  durationMs: number;
  /** قياسُ ظهور الكلام (الطبقةُ نفسُها التي تمنع إجازةَ السكوت) */
  speech: SpeechPresence;
  /** أسبابُ الحكم بلفظٍ يُعرض للقارئ */
  reasons: string[];
  /** ما يُطلب من القارئ إن لم يصلح التسجيل */
  advice: string | null;
}

/** حدودُ القبول — مُعايَرةٌ على تسجيلات الهواتف والحواسيب */
export const AQ = {
  /** قصٌّ فوق هذه النسبة يُفسد قياس الحروف */
  CLIP_BAD: 0.01,
  CLIP_WARN: 0.002,
  /** دون هذه النسبة لا يُفرَّق بين الحروف الصفيرية */
  SNR_BAD: 6,
  SNR_WARN: 12,
  /** أخفضُ من هذا المستوى: تسجيلٌ هامد، يُرفع المايك أو يُقرَّب */
  PEAK_BAD: -40,
  PEAK_WARN: -28,
  /** دون هذه النسبة يُعدّ النطاقُ ضيّقًا (قُيست على تسجيلات ١٦ كهرتز) */
  HIGH_BAND_NARROW: 0.012,
  /** أقصرُ من هذا لا يصلح للحكم أصلًا */
  MIN_MS: 400,
} as const;

/**
 * نسبةُ الطاقة فوق ٤ ك.هرتز، بمرشّحٍ بسيطٍ من الدرجة الأولى (y=x−x₋₁) الذي
 * يرفع الترددات العالية بميلٍ معلوم، ثم تُقارَن طاقتُه بالطاقة الكلّية.
 * وهو تقديرٌ يكفي لكشف القطع، ولا يُراد به تحليلٌ طيفيٌّ دقيق.
 */
function highBandEnergyRatio(x: Float32Array): number {
  let hi = 0;
  let all = 0;
  let prev = x[0] ?? 0;
  for (let i = 1; i < x.length; i++) {
    const v = x[i];
    const d = v - prev;
    prev = v;
    hi += d * d;
    all += v * v;
  }
  if (all <= 0) return 0;
  // المرشّحُ يضاعف الطاقة العالية؛ المعامل معايرةٌ تجعل كلامًا عريضَ النطاق ≈ ٠٫٠٥
  return (hi / all) * 0.25;
}

export function analyzeAudioQuality(samples: Float32Array, sampleRate = 16000): AudioQuality {
  const durationMs = (samples.length / sampleRate) * 1000;
  const speech = speechPresence(samples);

  let clipped = 0;
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = Math.abs(samples[i]);
    if (a >= 0.985) clipped++;
    if (a > peak) peak = a;
  }
  const clipRatio = samples.length ? clipped / samples.length : 0;
  const peakDb = 20 * Math.log10(Math.max(peak, 1e-9));

  // أرضيّةُ الضجيج ومستوى الكلام من مستويات إطاراتٍ بطول ٢٠ م.ث
  const frame = Math.max(1, Math.round(sampleRate * 0.02));
  const n = Math.floor(samples.length / frame);
  const rms: number[] = [];
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = 0; j < frame; j++) {
      const v = samples[i * frame + j] ?? 0;
      s += v * v;
    }
    rms.push(Math.sqrt(s / frame));
  }
  const sorted = [...rms].sort((a, b) => a - b);
  const at = (q: number) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(q * (sorted.length - 1))))] ?? 0;
  const noiseFloor = sorted.length ? at(0.05) : 0;
  const speechLevel = sorted.length ? at(0.9) : 0;
  const noiseFloorDb = 20 * Math.log10(Math.max(noiseFloor, 1e-9));
  const snrDb = 20 * Math.log10(Math.max(speechLevel, 1e-9) / Math.max(noiseFloor, 1e-9));

  const highBandRatio = highBandEnergyRatio(samples);
  const narrowBand = highBandRatio < AQ.HIGH_BAND_NARROW;

  const reasons: string[] = [];
  let verdict: AudioVerdict = 'good';
  let advice: string | null = null;
  const worse = (v: AudioVerdict) => {
    const rank = { good: 0, fair: 1, unusable: 2 } as const;
    if (rank[v] > rank[verdict]) verdict = v;
  };

  if (durationMs < AQ.MIN_MS) {
    reasons.push('التسجيلُ أقصرُ من أن يُحكم عليه.');
    advice = 'سجّل الآيةَ كاملةً ثم أوقف التسجيل.';
    worse('unusable');
  }
  if (!speech.hasSpeech) {
    reasons.push(
      speech.reason === 'silent'
        ? 'لم يُسمع في التسجيل صوت.'
        : speech.reason === 'noise'
          ? 'ما في التسجيل ضجيجٌ لا كلامُ إنسان.'
          : 'الصوتُ خافتٌ جدًّا فلم يتبيّن فيه كلام.',
    );
    advice = 'قرّب المايكَ وأعد التلاوةَ في موضعٍ هادئ.';
    worse('unusable');
  }
  if (clipRatio >= AQ.CLIP_BAD) {
    reasons.push(`الصوتُ مقصوصٌ عند الذروة (${(clipRatio * 100).toFixed(1)}٪ من العيّنات) فتَلِفت حدودُ الحروف.`);
    advice = 'أبعد المايكَ قليلًا أو اخفض صوتك، ثم أعد التسجيل.';
    worse('unusable');
  } else if (clipRatio >= AQ.CLIP_WARN) {
    reasons.push('في الصوت قصٌّ يسيرٌ عند الذروة.');
    worse('fair');
  }
  /**
   * نسبةُ الإشارة إلى الضجيج تُقاس بفرق المئين التسعين عن المئين الخامس من
   * مستويات الإطارات. وهي تصلح حيث في التسجيل سكتات؛ فإن كان متّصلًا بلا
   * سكوت (تلاوةٌ موصولة) تقاربت النسبتان وخرجت صفرًا — وليس ذلك ضجيجًا.
   * ولذلك لا يُحكم بـ«الضجيجُ يغمر الصوت» إلا إذا شهد كاشفُ الكلام أنّ ما في
   * التسجيل ليس بنيةَ كلامِ إنسان؛ وإلا فهو تنبيهٌ لا امتناع.
   */
  const noisyNotSpeech = snrDb < AQ.SNR_BAD && (!speech.hasSpeech || speech.speechRatio < 0.35);
  if (noisyNotSpeech) {
    reasons.push(`الضجيجُ يغمر الصوت (نسبةُ الإشارة إلى الضجيج ${snrDb.toFixed(0)} dB).`);
    advice = 'اقرأ في موضعٍ أهدأ — الضجيجُ يُفسد الحكمَ على الحروف.';
    worse('unusable');
  } else if (snrDb < AQ.SNR_WARN) {
    reasons.push('في الخلفيّة ضجيجٌ ملحوظ، فتُرفع عتبةُ الحكم على الحروف.');
    worse('fair');
  }
  if (peakDb < AQ.PEAK_BAD) {
    reasons.push('التسجيلُ هامدٌ جدًّا.');
    advice = 'قرّب المايكَ وارفع صوتك قليلًا.';
    worse('unusable');
  } else if (peakDb < AQ.PEAK_WARN) {
    reasons.push('مستوى التسجيل منخفض.');
    worse('fair');
  }
  if (narrowBand) {
    reasons.push('النطاقُ ضيّق (سمّاعةُ بلوتوث أو مايك هاتف): ما فوق ٤ ك.هرتز مقطوع، وبه تُميَّز ص وس وز.');
    worse('fair');
  }

  return { verdict, clipRatio, peakDb, noiseFloorDb, snrDb, highBandRatio, narrowBand, durationMs, speech, reasons, advice };
}

/** هل يُمتنع عن الحكم على الحروف بهذا التسجيل؟ */
export function shouldAbstain(q: AudioQuality): boolean {
  return q.verdict === 'unusable';
}
