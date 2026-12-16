/*
 * قناتان معكوستا الطور: حين يُسجَّل الصوتُ في قناةٍ ونقيضُه في الأخرى (ارتباطُهما
 * قريبٌ من −١)، فإنّ جمعَهما إلى قناةٍ واحدة 0.5·(يسار+يمين) يُلغي الصوتَ إلغاءً
 * فيبقى منه الفرقُ الضئيل بينهما. وُجد ذلك في 215 من 216 تلاوةً لعبدالله
 * (ارتباطٌ بين −0.989 و−0.889، ومستوى المجموع دون اليسار بنحو 16 ديسيبل في الوسيط)،
 * فيُقال للقارئ «ما سُمع ليس نصَّ هذه الآية» عن عيبٍ في الملفّ لا في تلاوته.
 *
 * الكشف: ارتباطُ القناتين ≤ STEREO_OPPOSITE_CORR، ثمّ تُؤخذ القناةُ الأعلى وحدها.
 * العتبة −0.5 بين أسوأ ملفّ معكوس (−0.889) وأدنى ملفّ سليم قيس (+0.176 عند عبد الباسط؛
 * الحصري 0.96 فأعلى، المنشاوي 0.381 فأعلى، 1,073 ملفًّا)، وتسجيلاتُ الهاتف قناةٌ واحدة.
 * ما سوى ذلك يبقى كما كان: الجمعُ إلى قناةٍ واحدة.
 */
export const STEREO_OPPOSITE_CORR = -0.5;

/** ارتباط بيرسون بين قناتين (null إن كانت إحداهما صامتة) */
export function channelCorrelation(a: Float32Array, b: Float32Array): number | null {
  const n = Math.min(a.length, b.length);
  if (n === 0) return null;
  let sa = 0, sb = 0;
  for (let i = 0; i < n; i++) { sa += a[i]; sb += b[i]; }
  const ma = sa / n, mb = sb / n;
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) {
    const x = a[i] - ma, y = b[i] - mb;
    sab += x * y; saa += x * x; sbb += y * y;
  }
  const d = Math.sqrt(saa * sbb);
  return d > 0 ? sab / d : null;
}

/** أيُّ مصدرٍ يُحوَّل إلى قناةٍ واحدة: 'downmix' للجمع المعتاد، أو رقمُ القناة التي تُؤخذ وحدها */
export function monoSource(channels: Float32Array[]): { use: 'downmix' | number; corr: number | null } {
  if (channels.length < 2) return { use: 'downmix', corr: null };
  const corr = channelCorrelation(channels[0], channels[1]);
  if (corr === null || corr > STEREO_OPPOSITE_CORR) return { use: 'downmix', corr };
  const rms = (c: Float32Array) => { let s = 0; for (let i = 0; i < c.length; i++) s += c[i] * c[i]; return s; };
  return { use: rms(channels[0]) >= rms(channels[1]) ? 0 : 1, corr };
}
