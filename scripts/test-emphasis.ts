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
import { EMPH_HEAVY_ERR, EMPH_HEAVY_ERR_KASRA, EMPH_TARQEEQ_ERR, findRaaSites, judgeHeavy, judgeHeavyKasra, type EmphasisSite } from '../src/lib/emphasis';
import { raaExpectOf, raaWaqfExpectOf } from '../src/lib/tajweed';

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


console.log('\n════════ ٥) حكمُ الراء الأخيرة وقفًا ووصلًا ════════');
{
  // [الكلمة، حكمُها وصلًا، حكمُها وقفًا] على رواية حفص
  const W: [string, string | null, string | null][] = [
    ['شَرِّ', 'tarqeeq', 'tafkheem'],             // وصلًا مكسورة، ووقفًا ساكنةٌ بعد فتح
    ['ٱلۡفَجۡرِ', 'tarqeeq', 'tafkheem'],        // ساكنٌ قبلها فتحٌ
    ['خُسۡرٍ', 'tarqeeq', 'tafkheem'],
    ['قُدِرَ', 'tafkheem', 'tarqeeq'],            // مفتوحةٌ وصلًا، ووقفًا بعد كسرٍ
    ['مُّنۡهَمِرࣲ', 'tarqeeq', 'tarqeeq'],
    ['فَطَهِّرۡ', 'tarqeeq', 'tarqeeq'],
    ['ٱلۡمُدَّثِّرُ', 'tafkheem', 'tarqeeq'],
    ['نَصِیرࣰا', null, null],                        // تنوينُ فتحٍ: يُوقف بالألف فليست آخرَ الكلمة
  ];
  for (const [w, wasl, waqf] of W) {
    const a = raaExpectOf(w)?.expect ?? null;
    const b = raaWaqfExpectOf(w)?.expect ?? null;
    check(`«${w}» وصلًا ${wasl ?? '—'} · وقفًا ${waqf ?? '—'}`, (wasl === null || a === wasl) && b === waqf, `قِيس ${a ?? '—'} · ${b ?? '—'}`);
  }
  // «شَرِّ» في الرسم الصوتيّ «شَررِ»: المشدَّدةُ راءان، وقبلها فتحةٌ على الشين، وهي آخرُ الكلمة
  const sites = findRaaSites('شَررِمِن', [[0, 5], [5, 8]], 0, (wi) => (wi === 0 ? raaExpectOf('شَرِّ') : null), (wi) =>
    wi === 0 ? raaWaqfExpectOf('شَرِّ') : null,
  );
  const s0 = sites[0];
  check('الموضعُ آخرُ الكلمة وقبله فتحةٌ على الشين', !!s0?.final && s0.prevVowel === '\u064E' && s0.prevCons === 'ش', JSON.stringify(s0));
  check('وحكمُه وقفًا التفخيم', s0?.waqfExpect === 'tafkheem');
  check('والمشدَّدةُ تُعدّ راءً واحدة', sites.length === 1 && s0?.pos === 2 && s0.expect === 'tarqeeq');
}

console.log('\n════════ ٦) متى يُتّهم بتفخيم المرقَّقة ════════');
{
  const base: EmphasisSite = { wordIndex: 0, pos: 2, segPos: 3, haraka: '\u0650', sakin: false, expect: 'tarqeeq', prevVowel: '\u064E', prevCons: 'ش', final: true, waqfExpect: 'tafkheem' };
  check('وصلًا بعد فتحةٍ منخفضة: يُتّهم', judgeHeavy(base, 'tarqeeq', 0.62));
  check('والقياسُ فوق الحدّ: لا يُتّهم', !judgeHeavy(base, 'tarqeeq', EMPH_HEAVY_ERR + 0.01));
  check('وقفًا وحكمُها التفخيم: لا يُتّهم', !judgeHeavy(base, 'tafkheem', 0.5));
  check('بعد كسرةٍ: لا يُتّهم (التوزيعان متداخلان)', !judgeHeavy({ ...base, prevVowel: '\u0650' }, 'tarqeeq', 0.4));
  check('بعد حرف استعلاء: لا يُتّهم', !judgeHeavy({ ...base, prevCons: 'ق' }, 'tarqeeq', 0.4));
  check('بعد راءٍ: لا يُتّهم', !judgeHeavy({ ...base, prevCons: 'ر' }, 'tarqeeq', 0.4));
  check('بلا حركةٍ قبلها (بعد ياءٍ ساكنة): لا يُتّهم', !judgeHeavy({ ...base, prevVowel: undefined, prevCons: undefined }, 'tarqeeq', 0.4));
}


console.log('\n════════ ٧) التحقّق المقيس: متقنون وتلاواتٌ صحيحةٌ وخاطئةٌ ومشوَّهة ════════');
{
  type R = { src: string; word: string; expect: string; expectHere: 'tarqeeq' | 'tafkheem'; atEnd: boolean; final: boolean; ratio: number; truth: 'correct' | 'heavy-deliberate' | 'other' };
  const fx = JSON.parse(fs.readFileSync('scripts/fixtures/raa-heavy-sites.json', 'utf8')) as { sites: R[] };
  // المواضعُ في المقياس كلُّها بعد فتحةٍ ولا استعلاءَ ولا راءَ قبلها
  const site: EmphasisSite = { wordIndex: 0, pos: 2, segPos: 1, haraka: '\u064E', sakin: true, expect: 'tarqeeq', prevVowel: '\u064E', prevCons: 'ب' };
  const accused = (r: R) => judgeHeavy(site, r.expectHere, r.ratio);
  const of = (pre: string, truth: R['truth'], here?: R['expectHere']) =>
    fx.sites.filter((r) => r.src.startsWith(pre + ':') && r.truth === truth && (!here || r.expectHere === here));

  const exL = of('expert', 'correct', 'tarqeeq');
  const exBad = exL.filter(accused);
  check('١٤ متقنًا: لا اتّهامَ لراءٍ مرقَّقةٍ صحيحة', exL.length >= 200 && exBad.length === 0, `${exBad.length}/${exL.length} · أدنى نسبة ${Math.min(...exL.map((r) => r.ratio)).toFixed(2)} والحدّ ${EMPH_HEAVY_ERR}`);

  const exH = of('expert', 'correct', 'tafkheem');
  const seen = exH.filter((r) => r.ratio < EMPH_HEAVY_ERR).length;
  check('والراءُ المفخَّمةُ حقًّا عندهم تقع تحت الحدّ في أغلبها (حساسيةُ القياس للمخرج)', seen / exH.length >= 0.7, `${seen}/${exH.length} (${Math.round((100 * seen) / exH.length)}٪)`);

  const waqf = exH.filter((r) => r.atEnd && r.final && r.expect === 'tarqeeq');
  const wouldWasl = waqf.filter((r) => r.ratio < EMPH_HEAVY_ERR).length;
  check('والوقفُ على مثل «البشرِ» و«القمرِ» يُحكم بالتفخيم فلا يُتّهم', waqf.length >= 30 && waqf.filter(accused).length === 0, `${waqf.length} موضعًا · كان حكمُ الوصل سيظلم ${wouldWasl} منها`);

  const owL = of('owner', 'correct', 'tarqeeq');
  const owH = of('owner', 'heavy-deliberate');
  check('تلاواتُ صاحب التطبيق الصحيحة: لا اتّهام', owL.length >= 10 && owL.filter(accused).length === 0, `${owL.filter(accused).length}/${owL.length}`);
  check('و«شَرِّ» التي فخّمها عمدًا: تُكشف كلُّها', owH.length === 4 && owH.every(accused), `${owH.filter(accused).length}/${owH.length} · ${owH.map((r) => r.ratio.toFixed(2)).join(' ')}`);

  const dgL = of('owner-degraded', 'correct');
  const dgH = of('owner-degraded', 'heavy-deliberate');
  const dgBad = dgL.filter((r) => r.expectHere === 'tarqeeq' && accused(r));
  check('النسخُ المشوَّهة (ضجيجٌ، هاتف، خفوت، صدى، طبقةٌ ±٦٪): لا اتّهام للصحيح', dgBad.length === 0, `${dgBad.length}/${dgL.filter((r) => r.expectHere === 'tarqeeq').length}`);
  check('والخطأُ يُكشف حيث قِيس', dgH.length >= 10 && dgH.filter(accused).length / dgH.length >= 0.9, `${dgH.filter(accused).length}/${dgH.length}`);
}

console.log('\n════════ ٨) الراءُ المرقَّقة بعد كسرة: الحدّ من تلاوات المتقنين وحدها ════════');
{
  const K = '\u0650';
  const site: EmphasisSite = { wordIndex: 0, pos: 4, segPos: 3, haraka: K, sakin: true, expect: 'tarqeeq', prevVowel: K, prevCons: 'ذ' };
  const m = (v: number) => ({ app: v, late: v, drop: v, f2: 1200 });
  check('بعد كسرةٍ والمقاييسُ الثلاثة تحت الحدّ: يُتّهم', judgeHeavyKasra(site, 'tarqeeq', m(0.5)));
  check('وأحدُها فوق الحدّ: لا يُتّهم (لا يكفي مقياسٌ واحد)', !judgeHeavyKasra(site, 'tarqeeq', { app: 0.5, late: 0.5, drop: 0.9, f2: 1200 }));
  check('وحكمُها التفخيم (مثل مرصاد): لا يُتّهم', !judgeHeavyKasra(site, 'tafkheem', m(0.4)));
  check('بعد حرف استعلاء: لا يُتّهم', !judgeHeavyKasra({ ...site, prevCons: 'ظ' }, 'tarqeeq', m(0.4)));
  check('بعد فتحة: ليس من هذا الباب', !judgeHeavyKasra({ ...site, prevVowel: '\u064E' }, 'tarqeeq', m(0.4)));
  check('مقياسٌ ناقص: امتناع', !judgeHeavyKasra(site, 'tarqeeq', { app: 0.4, late: 0, drop: 0.4, f2: 1200 }));

  type S = { rec: string; ayah: string; word: string; expectHere: 'tarqeeq' | 'tafkheem'; sakin: boolean; prevCons: string; app: number; late: number; drop: number };
  const fx = JSON.parse(fs.readFileSync('scripts/fixtures/raa-kasra-sites.json', 'utf8')) as S[];
  const as = (r: S): EmphasisSite => ({ ...site, sakin: r.sakin, prevCons: r.prevCons });
  const acc = (r: S) => judgeHeavyKasra(as(r), r.expectHere, { app: r.app, late: r.late, drop: r.drop, f2: 0 });
  const L = fx.filter((r) => r.expectHere === 'tarqeeq' && !'خصضطظغقر'.includes(r.prevCons));
  const lo = Math.min(...L.map((r) => Math.max(r.app, r.late, r.drop)));
  check('١٤ متقنًا: لا اتّهامَ لراءٍ مرقَّقةٍ صحيحةٍ بعد كسرة', L.length >= 90 && L.filter(acc).length === 0 && new Set(L.map((r) => r.rec)).size === 14, `${L.filter(acc).length}/${L.length} · أدناها ${lo.toFixed(3)} والحدّ ${EMPH_HEAVY_ERR_KASRA}`);
  check('والحدُّ تحت أدناهم بهامش', EMPH_HEAVY_ERR_KASRA <= lo - 0.02);
  const H = fx.filter((r) => r.expectHere === 'tafkheem' && r.sakin);
  const below = H.filter((r) => Math.max(r.app, r.late, r.drop) < EMPH_HEAVY_ERR_KASRA).length;
  check('والراءُ المفخَّمةُ حقًّا بعد كسرةٍ عندهم (مثل مرصاد) لا تقع تحته: يُكشف الظاهرُ وحده', H.length >= 10 && below === 0, `${below}/${H.length}`);
}

console.log(fails ? `\nFAILED: ${fails}` : '\nALL PASS');
process.exit(fails ? 1 : 0);
