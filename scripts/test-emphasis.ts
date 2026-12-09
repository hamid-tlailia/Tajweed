// TAHQĪQ — اختبارُ قياس التفخيم والترقيق
//
// يتحقّق من ثلاثة:
//   ١) أنّ `formantsAt` تستخرج الصيغتين من صوتٍ مُصطنَعٍ معلومِ الصيغ
//   ٢) أنّ حكمَ الراء يُستخرج من الرسم على وجهه (مفخَّمة · مرقَّقة · وجهان)
//   ٣) أنّ مواضعَ الراء تُوصل بالرسم الصوتيّ وتُستثنى عند اختلاف العدد
//
// التشغيل: npm run test:emphasis

import fs from 'node:fs';
import { formantsAt } from '../src/lib/dsp';
import { EMPH_TARQEEQ_ERR, findRaaSites } from '../src/lib/emphasis';
import { raaExpectOf } from '../src/lib/tajweed';

let fails = 0;
function check(name: string, cond: boolean, extra = '') {
  console.log(`${cond ? '✔' : '✘'} ${name}${extra ? `  →  ${extra}` : ''}`);
  if (!cond) fails++;
}

/** صوتُ حركةٍ مُصطنَع: قطارُ نبضاتٍ حنجريٌّ يمرُّ برنّانَين */
function synthVowel(f1: number, f2: number, ms: number, sr = 16000, f0 = 120): Float32Array {
  const n = Math.round((ms / 1000) * sr);
  const src = new Float64Array(n);
  const period = Math.round(sr / f0);
  for (let i = 0; i < n; i += period) src[i] = 1;
  const reson = (x: Float64Array, f: number, bw: number) => {
    const r = Math.exp((-Math.PI * bw) / sr);
    const theta = (2 * Math.PI * f) / sr;
    const a1 = 2 * r * Math.cos(theta);
    const a2 = -r * r;
    const g = 1 - a1 - a2;
    const y = new Float64Array(x.length);
    for (let i = 0; i < x.length; i++) y[i] = g * x[i] + a1 * (y[i - 1] ?? 0) + a2 * (y[i - 2] ?? 0);
    return y;
  };
  const y = reson(reson(src, f1, 70), f2, 110);
  let peak = 0;
  for (const v of y) peak = Math.max(peak, Math.abs(v));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = (y[i] / (peak || 1)) * 0.5;
  return out;
}

console.log('════════ ١) استخراجُ الصيغتين من صوتٍ معلوم ════════');
for (const [f1, f2] of [[600, 1200], [550, 1700], [400, 2200], [450, 1050]] as [number, number][]) {
  const x = synthVowel(f1, f2, 120);
  const got = formantsAt(x, 60);
  const e1 = Math.abs(got.f1 - f1);
  const e2 = Math.abs(got.f2 - f2);
  check(`ف١=${f1} ف٢=${f2}`, e1 <= 90 && e2 <= 140, `قِيس ف١=${got.f1} ف٢=${got.f2} (خطأ ${e1} و${e2} هرتز)`);
}
{
  // صمتٌ: يجب أن يمتنع لا أن يخترع قمّة
  const q = new Float32Array(2000);
  check('الصمتُ لا يُقاس', formantsAt(q, 60).f2 === 0);
  check('المقطعُ الأقصرُ من النافذة لا يُقاس', formantsAt(synthVowel(600, 1200, 10), 5).f2 === 0);
}

console.log('\n════════ ٢) حكمُ الراء من الرسم ════════');
const CASES: [string, 'tafkheem' | 'tarqeeq' | 'both' | null][] = [
  ['شَرِّ', 'tarqeeq'],                                        // شَرِّ — مكسورة
  ['الكَوْثَرَ', 'tafkheem'],          // ٱلكَوۡثَرَ — مفتوحة
  ['وَانْحَرْ', 'tafkheem'],                // وَٱنۡحَرۡ — ساكنةٌ بعد فتح
  ['رُسل', 'tafkheem'],                                              // رُسل — مضمومة
  ['خَيْرٌ', 'both'],                                      // خَيۡرٌ — بعد ياءٍ ساكنة
  ['قُلْ', null],                                                    // قُلۡ — لا راءَ فيها
];
for (const [w, want] of CASES) {
  const got = raaExpectOf(w);
  check(`«${w}» → ${want ?? 'لا حكم'}`, (got?.expect ?? null) === want, `قِيس ${got?.expect ?? 'لا حكم'}`);
}

console.log('\n════════ ٣) وصلُ حكم الراء بالرسم الصوتيّ ════════');
{
  // «بِرَببِ» راءٌ متحرّكة، و«وَنحَر» راءٌ ساكنة
  const script = 'بِرَببِوَنحَر';
  const words: [number, number][] = [[0, 7], [7, 13]];
  const sites = findRaaSites(script, words, 0, (wi) =>
    wi === 0 ? { expect: 'tafkheem', raaCount: 1 } : { expect: 'tafkheem', raaCount: 1 },
  );
  check('موضعان', sites.length === 2, sites.map((s) => `${s.pos}${s.sakin ? ' ساكنة' : ' متحرّكة'}`).join(' · '));
  check('الأولى متحرّكةٌ فتُقاس الحركةُ بعدها', !sites[0]?.sakin && sites[0]?.segPos === 3);
  check('الثانيةُ ساكنةٌ فتُقاس الحركةُ قبلها', !!sites[1]?.sakin && sites[1]?.segPos === 11);
  const none = findRaaSites(script, words, 0, () => ({ expect: 'tafkheem', raaCount: 2 }));
  check('اختلافُ عدد الراءات يُسقط الموضع (إدغام)', none.length === 0);
  const skipped = findRaaSites(script, words, 1, (wi) => (wi === 0 ? { expect: 'tarqeeq', raaCount: 1 } : null));
  check('البسملةُ الجائزةُ لا يُحكم عليها', skipped.length === 1 && skipped[0].wordIndex === 0);
}

console.log('\n════════ ٤) المواضعُ المقيسة المحفوظة ════════');
{
  type Site = {
    src: string;
    truth: 'correct' | 'dropped' | 'other';
    word: string;
    expect: 'tafkheem' | 'tarqeeq' | 'both';
    sakin: boolean;
    haraka: string;
    ratio: number;
    atEnd: boolean;
    verdict: 'ok' | 'long' | 'unknown';
  };
  const fx = JSON.parse(fs.readFileSync('scripts/fixtures/emphasis-sites.json', 'utf8')) as { sites: Site[] };
  const q = (a: number[], p: number) => a[Math.min(a.length - 1, Math.floor((p / 100) * a.length))];

  /** الموضعُ الوحيد الذي يُتَّهم فيه: راءٌ متحرّكةٌ مفتوحةٌ في الوصل */
  const judgeable = fx.sites.filter((s) => !s.sakin && !s.atEnd && s.haraka === '\u064E' && s.expect === 'tafkheem');
  const cor = judgeable.filter((s) => s.truth === 'correct');
  const bad = cor.filter((s) => s.verdict === 'long');
  check(
    'الاتّهامُ الكاذب في موضع الحكم دون ١٪',
    cor.length >= 40 && bad.length / Math.max(1, cor.length) <= 0.01,
    `${bad.length}/${cor.length}`,
  );
  const r = cor.map((s) => s.ratio).sort((a, b) => a - b);
  check('وتوزيعُه منفصلٌ عن حدِّ الاتّهام', r[r.length - 1] < EMPH_TARQEEQ_ERR, `المدى ${r[0].toFixed(2)}–${r[r.length - 1].toFixed(2)} والحدُّ ${EMPH_TARQEEQ_ERR}`);
  console.log(`     صحيحٌ بيقين n=${cor.length} · أدنى ${r[0].toFixed(2)} · وسيط ${q(r, 50).toFixed(2)} · أقصى ${r[r.length - 1].toFixed(2)}`);

  /** ولا يُتَّهم في غيره البتّة */
  const elsewhere = fx.sites.filter((s) => !judgeable.includes(s) && s.verdict === 'long');
  check('لا اتّهامَ خارج موضع الحكم', elsewhere.length === 0, `${elsewhere.length}`);

  /** الساكنةُ والواقفةُ يُمتنع عن اتّهامهما، وتُذكر أرقامُهما للتوثيق */
  for (const [name, sel] of [
    ['ساكنةٌ مفخَّمة', (s: Site) => s.sakin && s.expect === 'tafkheem' && s.haraka === '\u064E'],
    ['مرقَّقةٌ متحرّكة', (s: Site) => !s.sakin && s.expect === 'tarqeeq'],
  ] as [string, (s: Site) => boolean][]) {
    const g = fx.sites.filter((s) => s.truth === 'correct' && sel(s)).map((s) => s.ratio).sort((a, b) => a - b);
    if (!g.length) continue;
    console.log(`     ${name}: n=${g.length} · ${g[0].toFixed(2)}–${g[g.length - 1].toFixed(2)} · وسيط ${q(g, 50).toFixed(2)} (يُمتنع عن اتّهامها)`);
  }

  const dropped = fx.sites.filter((s) => s.truth === 'dropped');
  console.log(
    `     متعمَّدةُ الترقيق: ${dropped.map((s) => `${s.word} ${s.ratio.toFixed(2)} (${s.atEnd ? 'عند وقف' : 'وصل'} · ${s.verdict})`).join(' · ')}`,
  );
  console.log('     واستدعاءُ الكاشف لم يُقَس بعد: ليس في المواضع المصنَّفة ترقيقٌ متعمَّدٌ لراءٍ متحرّكةٍ في الوصل.');
}

console.log(fails ? `\nFAILED: ${fails}` : '\nALL PASS');
process.exit(fails ? 1 : 0);
