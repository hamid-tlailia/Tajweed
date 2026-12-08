/**
 * أدواتُ تحليلٍ طيفيٍّ صغيرة — تُستعمل في قياس أحكام التجويد من الصوت.
 *
 * لا حزمةَ خارجية: التطبيق يعمل على الجهاز وبلا إنترنت، وما يُحتاج إليه هنا
 * بضعُ دوالّ (نافذة، وتحويلُ فورييه السريع، وطاقاتُ النُّطُق، والارتباطُ
 * الذاتيّ للتصويت) يُكتب في صفحةٍ ويُقرأ في دقيقة.
 */

/** تحويلُ فورييه السريع في الموضع (طولٌ من قوى العدد ٢) */
export function fftInPlace(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ur = re[i + k];
        const ui = im[i + k];
        const vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci;
        const vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ur + vr;
        im[i + k] = ui + vi;
        re[i + k + len / 2] = ur - vr;
        im[i + k + len / 2] = ui - vi;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
}

export interface SpectralFrame {
  /** زمنُ منتصف الإطار (م.ث) */
  tMs: number;
  /** طاقةُ الإطار (RMS) */
  rms: number;
  /** طاقةُ النُّطُق: دون ٤٠٠ هرتز · ٤٠٠–١٠٠٠ · ١٠٠٠–٢٥٠٠ · ٢٥٠٠–٧٥٠٠ */
  low: number;
  lowMid: number;
  mid: number;
  high: number;
  /** أعلى ارتباطٍ ذاتيٍّ في مدى النبرة (٧٠–٤٠٠ هرتز) — المصوَّت ≥ ٠٫٤ */
  voicing: number;
  /** طاقةُ قطب المُرنّة الأنفيّة (١٥٠–٣٥٠ هرتز) */
  nasalPole: number;
  /** طاقةُ موضع الصفر الأنفيّ (٨٠٠–١٦٠٠ هرتز) — تنخفض في الغُنّة */
  nasalZero: number;
}

const FRAME_MS = 25;
const HOP_MS = 10;
const NFFT = 512;

/** نافذةُ هان */
const HANN = (() => {
  const w = new Float64Array(NFFT);
  for (let i = 0; i < NFFT; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (NFFT - 1));
  return w;
})();

/**
 * تحليلُ مقطعٍ من الصوت إلى إطاراتٍ طيفيّة.
 * `from`/`to` بالعيّنات، و`sr` معدّلُ العيّنات.
 */
export function spectralFrames(x: Float32Array, from: number, to: number, sr = 16000): SpectralFrame[] {
  const frame = Math.min(NFFT, Math.max(64, Math.round((sr * FRAME_MS) / 1000)));
  const hop = Math.max(1, Math.round((sr * HOP_MS) / 1000));
  const a = Math.max(0, Math.min(x.length, Math.floor(from)));
  const z = Math.max(a, Math.min(x.length, Math.ceil(to)));
  const out: SpectralFrame[] = [];
  const re = new Float64Array(NFFT);
  const im = new Float64Array(NFFT);
  const binHz = sr / NFFT;
  const bandOf = (f: number) => Math.max(1, Math.min(NFFT / 2 - 1, Math.round(f / binHz)));
  const b150 = bandOf(150);
  const b350 = bandOf(350);
  const b800 = bandOf(800);
  const b1600 = bandOf(1600);
  const b400 = bandOf(400);
  const b1000 = bandOf(1000);
  const b2500 = bandOf(2500);
  const b7500 = bandOf(7500);

  for (let s = a; s + frame <= z; s += hop) {
    re.fill(0);
    im.fill(0);
    let sum = 0;
    for (let i = 0; i < frame; i++) {
      const v = x[s + i] ?? 0;
      sum += v * v;
      re[i] = v * HANN[Math.floor((i * NFFT) / frame)];
    }
    const rms = Math.sqrt(sum / frame);
    fftInPlace(re, im);
    let low = 0;
    let lowMid = 0;
    let mid = 0;
    let high = 0;
    let nasalPole = 0;
    let nasalZero = 0;
    for (let k = 1; k < NFFT / 2; k++) {
      const p = re[k] * re[k] + im[k] * im[k];
      if (k < b400) low += p;
      else if (k < b1000) lowMid += p;
      else if (k < b2500) mid += p;
      else if (k < b7500) high += p;
      if (k >= b150 && k < b350) nasalPole += p;
      if (k >= b800 && k < b1600) nasalZero += p;
    }
    out.push({
      tMs: ((s + frame / 2) / sr) * 1000,
      rms,
      low,
      lowMid,
      mid,
      high,
      nasalPole,
      nasalZero,
      voicing: autocorrPeak(x, s, frame, sr),
    });
  }
  return out;
}

/** أعلى ارتباطٍ ذاتيٍّ مُطبَّعٍ في مدى نبرة الإنسان (٧٠–٤٠٠ هرتز) */
export function autocorrPeak(x: Float32Array, s: number, frame: number, sr = 16000): number {
  let e0 = 0;
  for (let i = 0; i < frame; i++) {
    const v = x[s + i] ?? 0;
    e0 += v * v;
  }
  if (e0 <= 1e-12) return 0;
  const loLag = Math.max(2, Math.round(sr / 400));
  const hiLag = Math.min(frame - 2, Math.round(sr / 70));
  let best = 0;
  for (let lag = loLag; lag <= hiLag; lag++) {
    let acc = 0;
    let e1 = 0;
    for (let i = 0; i + lag < frame; i++) {
      const u = x[s + i] ?? 0;
      const v = x[s + i + lag] ?? 0;
      acc += u * v;
      e1 += v * v;
    }
    const r = acc / Math.sqrt(e0 * Math.max(e1, 1e-12));
    if (r > best) best = r;
  }
  return best;
}
