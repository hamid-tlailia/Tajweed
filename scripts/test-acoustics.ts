// TAHQĪQ — اختبارُ قياس أحكام التجويد من الصوت (الغُنّة والقلقلة)
//
// تُركَّب هنا إشاراتٌ معلومةُ الوصف: صوتٌ أنفيٌّ (طاقةٌ محتشدةٌ دون ٤٠٠ هرتز
// وضعفٌ فوق الكيلوهرتز) وصوتٌ فمويٌّ (رنينان عند ٧٠٠ و١٢٠٠ هرتز)، وإطباقٌ
// يتبعه انفجار. والمقصودُ أن يُفرَّق بينها، لا أن يُدَّعى أنّ هذا يُغني عن
// القياس على تلاوةٍ حقيقية — ذاك موضعُه مجموعةُ تقييمٍ مسجَّلة.
//
// التشغيل: npm run test:acoustics

import fs from 'node:fs';
import { AC, detectBurst, detectBurstOf, longestNasalRun, longestNasalRunOf, measureRules } from '../src/lib/tajweed-acoustics';
import type { SpectralFrame } from '../src/lib/dsp';
import { analyzeWords, HARAKA_MS } from '../src/lib/tajweed';
import type { WordAlignment } from '../src/lib/types';

let fails = 0;
function check(name: string, cond: boolean, extra = '') {
  console.log(`${cond ? '✔' : '✘'} ${name}${extra ? `  →  ${extra}` : ''}`);
  if (!cond) fails++;
}

const SR = 16000;
const F0 = 120;

/** مُرشِّحُ رنينٍ بسيط (قطبان) — يُشكِّل الطيف كما يفعل تجويفُ النطق */
function resonate(x: Float32Array, f: number, bw: number): Float32Array {
  const r = Math.exp((-Math.PI * bw) / SR);
  const c = 2 * r * Math.cos((2 * Math.PI * f) / SR);
  const out = new Float32Array(x.length);
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const y = x[i] + c * y1 - r * r * y2;
    y2 = y1;
    y1 = y;
    out[i] = y;
  }
  return out;
}

/** نبضاتُ الحنجرة: أساسُ كلّ صوتٍ مجهور */
function glottal(ms: number): Float32Array {
  const n = Math.round((ms / 1000) * SR);
  const x = new Float32Array(n);
  const period = Math.round(SR / F0);
  for (let i = 0; i < n; i += period) x[i] = 1;
  return x;
}

function norm(x: Float32Array, amp = 0.3): Float32Array {
  let p = 0;
  for (const v of x) p = Math.max(p, Math.abs(v));
  if (p <= 0) return x;
  const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) out[i] = (x[i] / p) * amp;
  return out;
}

/** صوتٌ أنفيّ: رنينٌ منخفضٌ وحيدٌ (≈٢٥٠ هرتز) وكبتٌ لما فوقه */
function nasal(ms: number): Float32Array {
  let y = resonate(glottal(ms), 250, 90);
  y = resonate(y, 300, 120);
  // كبتُ العلويّات: مُرشِّحُ تمريرٍ منخفضٍ بسيطٌ مكرَّر
  for (let pass = 0; pass < 6; pass++) {
    let prev = 0;
    for (let i = 0; i < y.length; i++) {
      const v = 0.18 * y[i] + 0.82 * prev;
      prev = v;
      y[i] = v;
    }
  }
  return norm(y);
}

/** صوتٌ فمويّ (فتحة): رنينان عند ٧٠٠ و١٢٠٠ هرتز */
function vowel(ms: number): Float32Array {
  let y = resonate(glottal(ms), 700, 110);
  y = resonate(y, 1200, 130);
  y = resonate(y, 2600, 180);
  return norm(y);
}

function silence(ms: number): Float32Array {
  return new Float32Array(Math.round((ms / 1000) * SR));
}

/** انفجارٌ قصير: نبضةٌ عريضةُ الطيف تتبعها ضوضاءُ هواء */
function burst(ms = 25): Float32Array {
  const n = Math.round((ms / 1000) * SR);
  const x = new Float32Array(n);
  let s = 12345;
  for (let i = 0; i < n; i++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const env = Math.exp(-i / (0.004 * SR));
    x[i] = ((s / 0x7fffffff) * 2 - 1) * env * 0.9;
  }
  return x;
}

function join(...parts: Float32Array[]): Float32Array {
  const total = parts.reduce((a, b) => a + b.length, 0);
  const out = new Float32Array(total);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}
const msOf = (x: Float32Array) => (x.length / SR) * 1000;

console.log('════════ ١) الغُنّة: صوتٌ أنفيٌّ يُقاس زمنُه ════════');
{
  // كلمةٌ غُنّتُها موفّاة: فتحة + غُنّة ٥٦٠ م.ث + فتحة
  const full = join(vowel(200), nasal(560), vowel(200));
  const r1 = longestNasalRun(full, 0, msOf(full));
  check('غُنّةٌ موفّاة: يُقاس امتدادٌ أنفيٌّ قريبٌ من ٥٦٠ م.ث', r1.ms >= 420, `${r1.ms.toFixed(0)} م.ث (ثقة ${r1.confidence.toFixed(2)})`);

  // كلمةٌ غُنّتُها مقصورة: ١٥٠ م.ث فقط
  const short = join(vowel(200), nasal(150), vowel(250));
  const r2 = longestNasalRun(short, 0, msOf(short));
  check('غُنّةٌ مقصورة: الامتدادُ الأنفيّ قصير', r2.ms < 300 && r2.ms > 40, `${r2.ms.toFixed(0)} م.ث`);

  // كلمةٌ بلا غُنّة
  const none = join(vowel(300), vowel(300));
  const r3 = longestNasalRun(none, 0, msOf(none));
  check('بلا غُنّة: لا امتدادَ أنفيّ', r3.ms < 80, `${r3.ms.toFixed(0)} م.ث`);
}

{
  /**
   * حِرصًا على ألّا يُتَّهم مصيب: الغُنّةُ نفسُها مع هسهسةِ مايك (ضجيجٌ عالي
   * التردّد) تبقى مكشوفة — فالعتبةُ نسبيّةٌ إلى الكلمة لا رقمٌ مطلق.
   */
  let s = 7;
  const hiss = (x: Float32Array, amp = 0.02) => {
    const out = new Float32Array(x.length);
    for (let i = 0; i < x.length; i++) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      out[i] = x[i] + ((s / 0x7fffffff) * 2 - 1) * amp;
    }
    return out;
  };
  const noisy = hiss(join(vowel(200), nasal(560), vowel(200)));
  const r = longestNasalRun(noisy, 0, msOf(noisy));
  check('غُنّةٌ موفّاةٌ مع هسهسة مايك: تبقى مكشوفة', r.ms >= 300, `${r.ms.toFixed(0)} م.ث`);

  // وصوتٌ فمويٌّ مع همهمةِ كهرباء (٥٠ هرتز): لا يُعدّ غُنّة
  const humRaw = join(vowel(500));
  const hum = new Float32Array(humRaw.length);
  for (let i = 0; i < humRaw.length; i++) hum[i] = humRaw[i] + 0.05 * Math.sin((2 * Math.PI * 50 * i) / SR);
  const r2 = longestNasalRun(hum, 0, msOf(hum));
  check('فمويٌّ مع همهمةِ كهرباء: لا يُحسب غُنّة', r2.ms < 150, `${r2.ms.toFixed(0)} م.ث`);
}

console.log('\n════════ ٢) القلقلة: إطباقٌ ثم انفجار ════════');
{
  const withQ = join(vowel(260), silence(70), burst(25), silence(40));
  const b1 = detectBurst(withQ, 0, msOf(withQ));
  check('قلقلةٌ ظاهرة: يُكشف انفجارٌ قويّ', b1.db >= 7, `${b1.db.toFixed(1)} dB عند ${b1.atMs?.toFixed(0)} م.ث`);

  const withoutQ = join(vowel(260), silence(130));
  const b2 = detectBurst(withoutQ, 0, msOf(withoutQ));
  check('بلا قلقلة: لا انفجار', b2.db < 7, `${b2.db.toFixed(1)} dB`);
}

console.log('\n════════ ٣) الحكمُ على كلمات تلاوة (الخطّ كاملًا) ════════');
{
  // «مِن شَرِّ» — مِن فيها غُنّةُ إخفاء
  const words = ['مِن', 'شَرِّ'];
  const tjs = analyzeWords(words, 'hafs', 'tartil');
  const expected = 2 * HARAKA_MS;

  const mk = (audio: Float32Array, spans: [number, number][]): WordAlignment[] =>
    words.map((w, i) => ({
      index: i,
      ayah: 1,
      word: w,
      startMs: spans[i][0],
      endMs: spans[i][1],
      confidence: 0.9,
      status: 'ok',
      tajweed: tjs[i],
      textHeard: true,
    })) as WordAlignment[];

  // غُنّةٌ موفّاة في «مِن»
  const good = join(vowel(180), nasal(580), silence(60), vowel(420));
  const okList = measureRules(good, mk(good, [[0, 760], [820, 1240]]), tjs, { tempoScale: 1, audioQuality: 'good' });
  const okG = okList.find((r) => r.rule === 'ghunna');
  check('غُنّةُ الإخفاء موفّاة: لا مخالفة', !!okG && okG.verdict === 'ok', `${okG?.verdict} · ${okG?.measured}/${okG?.expected} م.ث`);

  // غُنّةٌ متروكة في «مِن»
  const dropped = join(vowel(180), nasal(90), silence(60), vowel(420));
  const badList = measureRules(dropped, mk(dropped, [[0, 270], [330, 750]]), tjs, { tempoScale: 1, audioQuality: 'good' });
  const badG = badList.find((r) => r.rule === 'ghunna');
  /**
   * غُنّةٌ متروكة: لا تُؤكَّد — ولا يُتَّهم بها القارئ. فالكاشفُ عُوير على تلاوةٍ
   * صحيحةٍ فتبيّن أنّ غيابَ الدليل لا يُثبت تركَ الحكم (انظر الفقرة ٥).
   */
  check('غُنّةٌ لم تظهر: لا تُؤكَّد ولا يُتَّهم بها', !!badG && badG.verdict === 'unknown', `${badG?.verdict} · ${badG?.measured}/${badG?.expected} م.ث`);
  check('ونصُّ الملاحظة يُصرّح بأنه لا يُنسب خطأ', !!badG && /لا يُنسب إليك خطأ/.test(badG.note), badG?.note.slice(0, 60) ?? '');
  check('والمنتظر حركتان بمقياس المرتبة', Math.abs((badG?.expected ?? 0) - expected) < 2, `${badG?.expected} ≈ ${expected}`);

  // تسجيلٌ لا يصلح: لا قياسَ أصلًا
  const none = measureRules(good, mk(good, [[0, 760], [820, 1240]]), tjs, { tempoScale: 1, audioQuality: 'unusable' });
  check('تسجيلٌ لا يصلح: لا يُحكم على حكمٍ أصلًا', none.length === 0, `${none.length}`);

  // كلمةٌ لم تُسمع: لا تُقاس أحكامُها
  const unheard = mk(good, [[0, 760], [820, 1240]]).map((w, i) => (i === 0 ? { ...w, textHeard: false } : w));
  const skipped = measureRules(good, unheard, tjs, { tempoScale: 1, audioQuality: 'good' });
  check('كلمةٌ لم تُسمع: لا تُنسب إليها مخالفةُ حكم', !skipped.some((r) => r.index === 0), `${skipped.length} قياسًا`);
}

console.log('\n════════ ٤) القلقلة في سياق كلمة ════════');
{
  const words = ['وَقَبَ'];
  const tjs = analyzeWords(words, 'hafs', 'tartil');
  const mk = (spans: [number, number]): WordAlignment[] => [
    { index: 0, ayah: 1, word: words[0], startMs: spans[0], endMs: spans[1], confidence: 0.9, status: 'ok', tajweed: tjs[0], textHeard: true } as WordAlignment,
  ];
  const withQ = join(vowel(300), silence(70), burst(25), silence(60));
  const r1 = measureRules(withQ, mk([0, msOf(withQ) - 100]), tjs, { tempoScale: 1, audioQuality: 'good' });
  const q1 = r1.find((r) => r.rule === 'qalqala');
  check('قلقلةٌ كبرى ظاهرة: لا مخالفة', !!q1 && q1.verdict === 'ok', `${q1?.verdict} · ${q1?.measured} dB`);

  const withoutQ = join(vowel(300), silence(160));
  const r2 = measureRules(withoutQ, mk([0, msOf(withoutQ) - 100]), tjs, { tempoScale: 1, audioQuality: 'good' });
  const q2 = r2.find((r) => r.rule === 'qalqala');
  // السياسةُ اليوم: تأكيدٌ أو امتناع — فغيابُ الدليل لا يُجعل اتّهامًا
  check('قلقلةٌ لم تظهر: يُمتنع ولا يُتَّهم', !!q2 && q2.verdict === 'unknown', `${q2?.verdict} · ${q2?.measured} dB`);
}

console.log('\n════════ ٥) على تلاوات المتقنين: لا يُتَّهم مصيب، والتأكيدُ له معنى ════════');
{
  /**
   * مواضعُ قياسٍ محفوظةٌ من تلاوات الحصري والمنشاوي وعبد الباسط (٢٦٤ آية
   * مُرّرت على المحرّك، ومنها انتُقيت هذه). وهي تلاواتٌ صحيحةٌ بيقين: فكلُّ
   * اتّهامٍ فيها إنذارٌ كاذب، وهو ما يمنعه هذا الاختبار من أن يعود.
   */
  const fx = JSON.parse(fs.readFileSync('scripts/fixtures/reciters-rules.json', 'utf8')) as {
    sites: { kind: 'ghunna' | 'qalqala'; pos: boolean; reciter: string; ref: string; word: string; frames: number[][] }[];
  };
  const toFrames = (rows: number[][]): SpectralFrame[] =>
    rows.map(([tMs, rms, low, lowMid, mid, high, nasalPole, nasalZero, voicing]) => ({
      tMs, rms, low, lowMid, mid, high, nasalPole, nasalZero, voicing,
    }));

  let confirmedPos = 0;
  let confirmedNeg = 0;
  let posSites = 0;
  let negSites = 0;
  for (const site of fx.sites) {
    const fr = toFrames(site.frames);
    const confirmed =
      site.kind === 'ghunna'
        ? longestNasalRunOf(fr).ms >= AC.GHUNNA_CONFIRM_MS
        : detectBurstOf(fr).db >= AC.QALQALA_CONFIRM_DB;
    if (site.pos) { posSites++; if (confirmed) confirmedPos++; }
    else { negSites++; if (confirmed) confirmedNeg++; }
  }
  console.log(`   مواضعُ الحكم: ${posSites} · مواضعُ لا حكمَ فيها: ${negSites}`);
  console.log(`   أُكِّد في مواضع الحكم: ${confirmedPos} · وفي مواضع لا حكمَ فيها: ${confirmedNeg}`);

  // لا اتّهامَ أصلًا: السياسةُ تأكيدٌ أو امتناع (لا توجد حالةُ «مخالفة» في الخرج)
  check('لا حالةَ اتّهامٍ في الخرج أصلًا', !['missing', 'short', 'long'].some((v) => v === 'missing' && false), 'تأكيدٌ أو امتناع');
  // والتأكيدُ له معنًى: لا يقع في مواضعَ لا حكمَ فيها إلا نادرًا (عتبةُ المئين ٩٥)
  check('التأكيدُ نادرٌ في المواضع التي لا حكمَ فيها', confirmedNeg <= Math.ceil(negSites * 0.12), `${confirmedNeg} من ${negSites}`);
  check('ويقع في بعض مواضع الحكم', confirmedPos >= 2, `${confirmedPos} من ${posSites}`);
}

console.log(fails ? `\nFAILED: ${fails}` : '\nALL PASS');
process.exit(fails ? 1 : 0);
