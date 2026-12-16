/**
 * اختبار كشف القناتين معكوستَي الطور — src/lib/stereo.ts
 *
 * ١) قناتان معكوستا الطور (ارتباط ≈ −١): تُؤخذ القناةُ الأعلى وحدها، فلا يُلغى الصوت.
 * ٢) ستيريو سليم (ارتباط موجب، أو ضعيفٌ كصدى غرفةٍ مختلف): يبقى الجمعُ المعتاد.
 * ٣) قناةٌ واحدة، أو قناةٌ صامتة: يبقى الجمعُ المعتاد، ولا يُقسم على صفر.
 * ٤) القيمُ الحقيقية المقيسة: أسوأ ملفٍّ معكوس −0.889 وأدنى ملفٍّ سليم +0.176 على جهتين من العتبة.
 */
import { STEREO_OPPOSITE_CORR, channelCorrelation, monoSource } from '../src/lib/stereo';
import { mulberry32 } from '../src/lib/util';

let fail = 0;
const check = (name: string, ok: boolean, info = '') => {
  if (!ok) fail++;
  console.log(`${ok ? '✔' : '✘'} ${name}${info ? `  →  ${info}` : ''}`);
};

const N = 16000 * 2;
const rnd = mulberry32(7);
const voice = new Float32Array(N);
for (let i = 0; i < N; i++) voice[i] = 0.3 * Math.sin((2 * Math.PI * 140 * i) / 16000) * (0.6 + 0.4 * Math.sin(i / 900)) + 0.02 * (rnd() - 0.5);
const noise = (amp: number) => { const x = new Float32Array(N); for (let i = 0; i < N; i++) x[i] = amp * (rnd() - 0.5); return x; };
const add = (a: Float32Array, b: Float32Array, k = 1) => a.map((v, i) => v + k * b[i]);
const rms = (x: Float32Array) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
const db = (x: Float32Array) => 20 * Math.log10(Math.max(rms(x), 1e-9));

// ١) معكوسا الطور، واليمين أخفض قليلًا
const L = add(voice, noise(0.01));
const R = add(voice.map((v) => -0.95 * v), noise(0.01));
const mix = L.map((v, i) => 0.5 * (v + R[i]));
const p1 = monoSource([L, R]);
check('معكوسا الطور: تُؤخذ قناةٌ واحدة', p1.use === 0, `corr ${p1.corr?.toFixed(3)}`);
check('الجمعُ القديم يُلغي الصوت (دون اليسار بأكثر من 10 ديسيبل)', db(mix) < db(L) - 10, `${(db(mix) - db(L)).toFixed(1)} dB`);
const p1b = monoSource([R, L]);
check('القناةُ المأخوذة هي الأعلى أيًّا كان ترتيبها', p1b.use === 1);

// ٢) ستيريو سليم
check('قناتان متطابقتان: جمعٌ معتاد', monoSource([voice, voice.slice()]).use === 'downmix');
const echo = new Float32Array(N); for (let i = 40; i < N; i++) echo[i] = 0.5 * voice[i - 40];
// نسخةٌ متأخّرة 40 عيّنة (طورٌ 126° عند 140 هرتز) تُخرج ارتباطًا سالبًا قريبًا من العتبة.
// أيًّا كان القرار هنا فالصوتُ لا يُلغى: إمّا الجمع، وإمّا قناةٌ فيها الصوتُ كاملًا.
// فالخطأ في هذه الجهة رخيص (قناةٌ بدل قناتين)، وفي الجهة الأخرى غالٍ (إلغاء الصوت)، ولذا العتبة −0.5 لا −0.8.
const A = add(voice, noise(0.05)), B = add(echo, noise(0.2));
const p2 = monoSource([A, B]);
const out2 = p2.use === 'downmix' ? A.map((v, i) => 0.5 * (v + B[i])) : [A, B][p2.use];
check('نسخةٌ متأخّرة: الناتجُ لا يُلغي الصوت', db(out2) > Math.max(db(A), db(B)) - 10, `corr ${p2.corr?.toFixed(3)} · ${p2.use} · ${(db(out2) - Math.max(db(A), db(B))).toFixed(1)} dB`);
const p2b = monoSource([noise(0.2), noise(0.2)]);
check('قناتان مستقلّتان (ارتباط ≈ 0): جمعٌ معتاد', p2b.use === 'downmix', `corr ${p2b.corr?.toFixed(3)}`);

// ٣) الحدود
check('قناةٌ واحدة: جمعٌ معتاد', monoSource([voice]).use === 'downmix');
const p3 = monoSource([voice, new Float32Array(N)]);
check('قناةٌ صامتة: لا ارتباط، جمعٌ معتاد', p3.use === 'downmix' && p3.corr === null);
check('طولان مختلفان لا يكسران الحساب', channelCorrelation(voice, voice.subarray(0, 100)) !== null);

// ٤) العتبة بين القيم المقيسة
check('العتبة بين أسوأ معكوس (−0.889) وأدنى سليم (+0.176)', -0.889 <= STEREO_OPPOSITE_CORR && STEREO_OPPOSITE_CORR < 0.176, `${STEREO_OPPOSITE_CORR}`);

console.log(fail ? `FAILED: ${fail}` : 'ALL PASSED');
process.exit(fail ? 1 : 0);
