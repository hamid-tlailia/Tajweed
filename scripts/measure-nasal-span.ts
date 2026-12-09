// TAHQĪQ — قياسُ الرنين الأنفيِّ من الصوت الخامّ
//
//   npx tsx scripts/measure-nasal-span.ts <مجلَّد> <اسم> <من م.ث> <إلى م.ث>
//
// **لِمَ**: مقاييسُ الغُنّة في المحرّك تقوم على المحاذاة وزمنِ الرموز، فإذا
// شُكَّ في حكمٍ منها لم يصحَّ أن يُراجَع بها نفسِها. وهذا قياسٌ **مستقلٌّ
// عنها كلِّها**: لا محاذاةَ ولا مسطرةَ طاقة، بل بصمةُ الغُنّة في الطيف —
// قطبُ المُرنّة الأنفيّة (١٥٠–٣٥٠ هرتز) مرتفعٌ وموضعُ الصفر الأنفيّ
// (٨٠٠–١٦٠٠) منخفض، مع جهرٍ في مدى النبرة.
//
// وبه كُشف اتّهامٌ كاذبٌ لم يكشفه غيرُه: ﴿لَيُنۢبَذَنَّ﴾ اتُّهمت بترك
// الإقلاب وزمنُ غُنّتها ٧٩٠ م.ث — وفي تلاوةٍ صحيحةٍ للقارئ نفسِه ٨٥٠،
// وحين تركها عمدًا ٣٣٠.

import fs from 'node:fs';
import { spectralFrames } from '../src/lib/dsp';

const SR = 16000;
/** نسبةُ قطب المُرنّة الأنفيّة إلى موضع الصفر — دونها ليس أنفيًّا */
export const NASAL_RATIO = 4;
/** أدنى جهرٍ (ارتباطٌ ذاتيٌّ في مدى النبرة) */
export const NASAL_VOICING = 0.3;
/** أدنى طاقةٍ تُعتبَر صوتًا، منسوبةً إلى وسيط التلاوة (د.ب) */
export const NASAL_FLOOR_DB = -18;

/** زمنُ الرنين الأنفيِّ (م.ث) في نافذةٍ، وخريطتُه إطارًا إطارًا */
export function nasalSpan(x: Float32Array, aMs: number, bMs: number, sr = SR) {
  const all = spectralFrames(x, 0, x.length, sr)
    .map((f) => f.rms)
    .sort((p, q) => p - q);
  const ref = all[all.length >> 1];
  const fr = spectralFrames(x, (aMs / 1000) * sr, (bMs / 1000) * sr, sr);
  let ms = 0;
  let map = '';
  for (const f of fr) {
    const db = 20 * Math.log10(Math.max(f.rms, 1e-9) / Math.max(ref, 1e-12));
    const nasal =
      db > NASAL_FLOOR_DB && f.voicing > NASAL_VOICING && f.nasalPole / Math.max(1e-12, f.nasalZero) >= NASAL_RATIO;
    if (nasal) ms += 10;
    map += nasal ? 'G' : db > NASAL_FLOOR_DB ? '●' : db > -28 ? '·' : '_';
  }
  return { ms, map };
}

if (process.argv[2]) {
  const [D, ids, aMs, bMs] = [process.argv[2], process.argv[3].split(','), +process.argv[4], +process.argv[5]];
  for (const id of ids) {
    const b = fs.readFileSync(`${D}/${id}.f32`);
    const x = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4);
    const r = nasalSpan(x, aMs, bMs);
    console.log(`${id.padEnd(22)} ${aMs}→${bMs}: ${r.map}   غُنّة≈${r.ms} م.ث`);
  }
}
