/**
 * اختبار ملف التسجيل الأصلي (WAV ‏PCM ‏24-bit أحادي) — src/lib/wav.ts
 *
 * ١) الترويسة تُكتب وتُقرأ بالقيم نفسها، وترويسةٌ تالفة تُرفض.
 * ٢) كلّ عيّنةٍ تعود بعد الكتابة والقراءة بفرقٍ لا يتجاوز نصف درجة 24-bit.
 * ٣) القصّ يُعدّ ولا يُخفى: ±1.0 وما بعدها وNaN تُحسب، ولا تُغيَّر عيّنةٌ غيرها.
 * ٤) الصمت الرقمي يُكتب أصفارًا، فلا يُصنع صوتٌ ولا يُملأ فراغ.
 */
import { WAV_HEADER_BYTES, floatTo24, parseWavHeader, pcm24ToFloat, toDb, wavHeader24 } from '../src/lib/wav';

let fail = 0;
const check = (name: string, ok: boolean, info = '') => {
  if (!ok) fail++;
  console.log(`${ok ? '✔' : '✘'} ${name}${info ? `  →  ${info}` : ''}`);
};

// ١) الترويسة
for (const rate of [48000, 44100, 16000]) {
  const n = 12345;
  const h = wavHeader24(rate, n * 3);
  const p = parseWavHeader(h);
  check(
    `ترويسة ${rate} تُقرأ كما كُتبت`,
    h.length === WAV_HEADER_BYTES && p.ok && p.sampleRate === rate && p.bits === 24 && p.channels === 1 && p.dataBytes === n * 3 && p.riffBytes === 36 + n * 3,
    JSON.stringify(p),
  );
}
{
  const h = wavHeader24(48000, 300);
  h[0] = 0x58;
  check('ترويسة بوسمٍ تالف تُرفض', !parseWavHeader(h).ok);
  check('ترويسة قصيرة تُرفض', !parseWavHeader(h.slice(0, 20)).ok);
  const g = wavHeader24(48000, 300);
  g[20] = 3; // IEEE float بدل PCM
  check('صيغةٌ غير PCM تُرفض', !parseWavHeader(g).ok);
}

// ٢) الذهاب والإياب: موجةٌ وضجيجٌ في المدى كلّه
{
  const n = 48000;
  const src = new Float32Array(n);
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296) * 2 - 1;
  for (let i = 0; i < n; i++) src[i] = i < n / 2 ? 0.8 * Math.sin((2 * Math.PI * 440 * i) / 48000) : 0.999 * rnd();
  const out = new Uint8Array(n * 3);
  const clips = floatTo24(src, out);
  const back = pcm24ToFloat(out);
  let maxErr = 0;
  for (let i = 0; i < n; i++) maxErr = Math.max(maxErr, Math.abs(back[i] - src[i]));
  check('لا قصّ في إشارةٍ تحت الحدّ', clips === 0, `clips=${clips}`);
  check('أقصى فرقٍ ≤ نصف درجة 24-bit', maxErr <= 0.5 / 8388607 + 1e-12, `maxErr=${maxErr.toExponential(3)}`);
}

// ٣) القصّ يُعدّ ولا يُخفى
{
  const src = Float32Array.from([0.5, 1, -1, 1.7, -3, Number.NaN, 0.25, 0.9999999]);
  const out = new Uint8Array(src.length * 3);
  const clips = floatTo24(src, out);
  const back = pcm24ToFloat(out);
  check('±1.0 وما بعدها وNaN تُعدّ قصًّا (٥)', clips === 5, `clips=${clips}`);
  check('المقصوص يُكتب عند الحدّ', back[1] === 1 && back[2] === -1 && back[3] === 1 && back[4] === -1);
  check('NaN يُكتب صفرًا لا رقمًا مختلقًا', back[5] === 0);
  check('العيّنات السليمة لم تتغيّر', Math.abs(back[0] - 0.5) < 1e-7 && Math.abs(back[6] - 0.25) < 1e-7 && Math.abs(back[7] - 0.9999999) < 2e-7);
}

// إزاحة الكتابة داخل مخزنٍ أكبر
{
  const out = new Uint8Array(9);
  floatTo24(Float32Array.from([0.5]), out, 3);
  check('الكتابة عند إزاحة لا تمسّ ما قبلها وما بعدها', out[0] === 0 && out[1] === 0 && out[2] === 0 && out[6] === 0 && out[8] === 0 && out[5] !== 0);
}

// ٤) الصمت الرقمي
{
  const out = new Uint8Array(300).fill(0xaa);
  floatTo24(new Float32Array(100), out);
  check('الصمت يُكتب أصفارًا', out.every((b) => b === 0));
  check('مستوى الصفر محدود (−180 dB)', toDb(0) === -180 && Math.abs(toDb(1)) < 1e-9 && Math.abs(toDb(0.01) + 40) < 1e-9);
}

console.log(fail ? `\n✘ ${fail} فشل` : '\n✔ كلّ اختبارات WAV نجحت');
process.exit(fail ? 1 : 0);
