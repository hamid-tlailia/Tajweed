// TAHQĪQ — صناعةُ أخطاءٍ معلومةٍ بيقينٍ من صوت المتقنين أنفسِهم
//
//   npx tsx scripts/make-synthetic-errors.ts <مجلَّد محاذياتٍ ومعه .f32> <مجلَّد الخرج> [اسمُ الحكم…]
//
// **لِمَ**: أحكامٌ في المحرَّك اتّهامُها الكاذبُ مقيسٌ بصفرٍ على مئات
// المواضع، و**كشفُها غيرُ مقيسٍ** لأنّه لا موضعَ تُرك فيه الحكمُ عمدًا:
// غُنّةُ الإدغام، والإخفاءُ الشفويّ، والإظهار. فانتظارُ تسجيلاتٍ بشريّةٍ
// يُعطِّل القياس، وهذا لا يُعطِّله: يُؤخذ موضعٌ صحيحٌ بيقينٍ من تلاوة متقنٍ،
// ويُجعل زمنُه **مقدارًا معلومًا ناقصًا عن الواجب**، فإن لم يفزع الكاشفُ
// فالعلّةُ في المقياس لا في البيانات.
//
// **والهدفُ مقدارٌ مطلقٌ لا نسبةٌ من الأصل** — وهذا تصحيحٌ لازم: قُصِّرت
// غُنَنُ المشدَّد أوّلًا إلى ٣٥٪ من أصلها فلم تُكشف ١٤ منها، ولم يكن ذلك
// فوتًا: وسيطُ غُنّة عبد الباسط ٥٫٥ حركة، فثلثُها ٢٫٩ حركةٍ وهي **غُنّةٌ
// وافية**. فالخطأُ المصنوعُ يجب أن يكون خطأً في ذاته: زمنٌ أقلُّ من الواجب
// منسوبًا إلى مسطرة التلاوة نفسِها (`paceUnit`)، لا أقلُّ من أصله.
//
// **وحدُّه مصرَّحٌ به**: هذا يقيس استدعاءَ **المقياس** (هل يكشف غُنّةً
// حركةً واحدةً مكانَ حركتين؟) لا استدعاءَه على قارئٍ يُخطئ طبيعيًّا —
// فالقارئُ قد يُخطئ بغير القصر (بحبسِ الأنف مع بقاء الزمن). فهو حدٌّ أدنى
// معلومٌ، لا بديلٌ عن تسجيلٍ بشريّ.
//
// **وكيف**: يُقطع من **وسط** نافذة الحكم قَدْرٌ معلوم (أو يُكرَّر وسطُها في
// الإظهار)، ويُلحَم الطرفان بتلاشٍ متقاطعٍ قصير. فالنبرةُ والجرسُ والمايكُ
// كما هي، والزمنُ وحدَه يتغيَّر — وهذا عينُ ما يفعله من يترك الغُنّة. ولا
// يُقطع بإسقاط العيّنات (فترتفع درجةُ الصوت) ولا بإعادة التشكيل.

import fs from 'node:fs';
import { findRuleSites, measureSites } from '../src/lib/rule-measure';
import type { RuleName } from '../src/lib/rule-measure';

/** زمنُ التلاشي المتقاطع عند اللحام (م.ث) */
export const XFADE_MS = 5;

/**
 * المقاديرُ المطلوبةُ من كلِّ حكم، منسوبةً إلى مسطرة الحركتين:
 * فالغُنّةُ حركتان، فـ١٫٠ و١٫٨ خطآن بيقين (والعتبةُ ٢٫٤). والإظهارُ لا
 * غُنّةَ فيه وأقصى ما قِيس عند المتقنين ٠٫٨٣، فـ١٫٨ و٢٫٥ زيادةٌ بيقين
 * (والعتبةُ ١٫٥). وأمّا المدُّ فمقدارُه من رموزه، فالهدفُ كسرٌ منه.
 */
const TARGETS: Partial<Record<RuleName, number[]>> = {
  ikhfa: [1.0, 1.8],
  'ikhfa-shafawi': [1.0, 1.8],
  'idgham-ghunna': [1.0, 1.8],
  'shadda-ghunna': [1.0, 1.8],
  izhar: [1.8, 2.5],
};
/** المدُّ: كسرٌ من مقداره المرجعيّ (العتبةُ ٠٫٦ نسبيّة) */
const MADD_FRAC = [0.3, 0.45];

const SR = 16000;

/** يقطع من وسط `[aMs..bMs]` حتّى يصير زمنُه `targetMs`، بتلاشٍ متقاطع */
export function shortenWindow(x: Float32Array, aMs: number, bMs: number, targetMs: number): Float32Array {
  const a = Math.max(0, Math.round((aMs / 1000) * SR));
  const b = Math.min(x.length, Math.round((bMs / 1000) * SR));
  const span = b - a;
  const xf = Math.round((XFADE_MS / 1000) * SR);
  const cut = span - Math.round((targetMs / 1000) * SR);
  if (span <= 2 * xf || cut <= xf) return x;
  const mid = a + Math.round(span / 2);
  const c0 = Math.max(a + xf, mid - Math.round(cut / 2));
  const c1 = Math.min(b - xf, c0 + cut);
  if (c1 <= c0) return x;
  const n = x.length - (c1 - c0);
  const y = new Float32Array(n);
  y.set(x.subarray(0, c0), 0);
  y.set(x.subarray(c1), c0);
  for (let i = 0; i < xf && c0 - xf + i >= 0 && c0 + i < n; i++) {
    const w = (i + 1) / (xf + 1);
    y[c0 - xf + i] = x[c0 - xf + i] * (1 - w) + (x[c1 + i] ?? 0) * w;
  }
  return y;
}

/** يُطيل `[aMs..bMs]` إلى `targetMs` بتكرار وسطِه، بتلاشٍ متقاطعٍ على اللحمة */
export function lengthenWindow(x: Float32Array, aMs: number, bMs: number, targetMs: number): Float32Array {
  const a = Math.max(0, Math.round((aMs / 1000) * SR));
  const b = Math.min(x.length, Math.round((bMs / 1000) * SR));
  const span = b - a;
  const xf = Math.round((XFADE_MS / 1000) * SR);
  const add = Math.round((targetMs / 1000) * SR) - span;
  if (span <= 4 * xf || add <= xf) return x;
  const core = Math.max(xf * 2, Math.round(span / 2));
  const y = new Float32Array(x.length + add);
  y.set(x.subarray(0, b), 0);
  let w = b;
  let left = add;
  while (left > 0) {
    const take = Math.min(core, left);
    for (let i = 0; i < take; i++) y[w + i] = x[b - core + i];
    for (let i = 0; i < xf && w - xf + i < y.length; i++) {
      const g = (i + 1) / (xf + 1);
      y[w - xf + i] = y[w - xf + i] * (1 - g) + x[b - core + i] * g;
    }
    w += take;
    left -= take;
  }
  y.set(x.subarray(b), w);
  return y;
}

const [SRC, OUT, ...only] = process.argv.slice(2);
if (!SRC || !OUT) {
  console.error('usage: make-synthetic-errors.ts <src-align-dir> <out-dir> [rule-name…]');
  process.exit(2);
}
fs.mkdirSync(OUT, { recursive: true });
const want = new Set<string>(only.length ? only : Object.keys(TARGETS).concat('madd'));

let made = 0;
const perRule = new Map<string, number>();
for (const f of fs.readdirSync(SRC).filter((x) => x.endsWith('.json')).sort()) {
  const id = f.replace('.json', '');
  const wav = `${SRC}/${id}.f32`;
  if (!fs.existsSync(wav)) continue;
  const d = JSON.parse(fs.readFileSync(`${SRC}/${f}`, 'utf8'));
  if ((d.textCheck && d.textCheck !== 'ok') || d.fit > 0.35) continue;
  const buf = fs.readFileSync(wav);
  const x = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
  const align = {
    spans: d.spans.map((s: [number, string, number, number, number]) => ({
      pos: s[0], ch: s[1], from: 0, to: 0, startMs: s[2], endMs: s[3], prob: s[4],
    })),
    stepMs: 20,
    frames: 0,
    fit: d.fit,
  };
  const m = measureSites(align, findRuleSites(d.script, d.words, d.optional), { samples: x, words: d.words, script: d.script });
  if (!m || !m.madd2Ms) continue;

  for (const site of m.measures) {
    if (!want.has(site.name)) continue;
    // النافذةُ هي ما يُقاس به الحكمُ نفسُه — ومنه زمنُ الإطباق المجهور في
    // الإخفاء الشفويّ، فقطعُ رموزِه وحدَها لا يُنقص الغُنّةَ شيئًا يُذكر.
    const sp = align.spans.filter((z: { pos: number }) => z.pos >= site.from && z.pos <= site.to);
    if (!sp.length) continue;
    const aMs = Math.min(...sp.map((z: { startMs: number }) => z.startMs));
    const bMs = aMs + site.ms;
    if (site.ms < 60) continue;
    const targets =
      site.name === 'madd'
        ? MADD_FRAC.map((fr) => fr * (site.symbols / 2) * m.madd2Ms)
        : (TARGETS[site.name] ?? []).map((r) => r * m.madd2Ms);
    for (const targetMs of targets) {
      const grow = site.name === 'izhar';
      const y = grow ? lengthenWindow(x, aMs, bMs, targetMs) : shortenWindow(x, aMs, bMs, targetMs);
      if (y.length === x.length) continue;
      const ratio = Math.round((targetMs / m.madd2Ms) * 100) / 100;
      const tag = `${id}__${site.name}__w${site.wordIndex}__r${String(ratio).replace('.', '')}`;
      fs.writeFileSync(`${OUT}/${tag}.f32`, Buffer.from(y.buffer, y.byteOffset, y.byteLength));
      fs.writeFileSync(
        `${OUT}/${tag}.json`,
        JSON.stringify({
          id: tag,
          base: id,
          script: d.script,
          words: d.words,
          optional: d.optional,
          targetWords: d.targetWords,
          textCheck: 'ok',
          fit: 0,
          /** الحقيقةُ المعلومةُ بيقين: هذا الموضعُ صار مقدارُه هذا من المسطرة */
          truthSite: {
            name: site.name,
            wordIndex: site.wordIndex,
            from: site.from,
            to: site.to,
            targetRatio: ratio,
            wasRatio: Math.round(site.ratio * 100) / 100,
            origMs: Math.round(site.ms),
            targetMs: Math.round(targetMs),
            symbols: site.symbols,
          },
        }),
      );
      made++;
      perRule.set(site.name, (perRule.get(site.name) ?? 0) + 1);
    }
  }
}
console.log(`صُنع ${made} موضعًا:`, [...perRule.entries()].map(([k, v]) => `${k}=${v}`).join(' · '));
