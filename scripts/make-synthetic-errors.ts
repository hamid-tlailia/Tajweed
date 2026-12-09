// TAHQĪQ — صناعةُ أخطاءٍ معلومةٍ بيقينٍ من صوت المتقنين أنفسِهم
//
//   npx tsx scripts/make-synthetic-errors.ts <مجلَّد محاذياتٍ ومعه .f32> <مجلَّد الخرج> [اسمُ الحكم…]
//
// **لِمَ**: أربعةُ أحكامٍ في المحرَّك اتّهامُها الكاذبُ مقيسٌ بصفرٍ على مئات
// المواضع، و**كشفُها غيرُ مقيسٍ البتّة** لأنّه لا موضعَ تُرك فيه الحكمُ
// عمدًا: غُنّةُ الإدغام، والإخفاءُ الشفويّ، والإظهار، والتفخيم. فإنتظارُ
// تسجيلاتٍ بشريّةٍ يُعطِّل القياس، وهذا المنهجُ لا يُعطِّله: يُؤخذ موضعٌ
// صحيحٌ بيقينٍ من تلاوة متقنٍ، ويُقصَّر زمنُه قصرًا **معلومَ المقدار**، فإن
// لم يفزع الكاشفُ فالعلّةُ في المقياس لا في البيانات.
//
// **وحدُّه مصرَّحٌ به**: هذا يقيس استدعاءَ **المقياس** (هل يكشف غُنّةً
// نصفَ مقدارها؟) لا استدعاءَه على قارئٍ يخطئ طبيعيًّا — فالقارئُ قد يُخطئ
// بغير القصر (بحبسِ الأنف مع بقاء الزمن مثلًا). فهو حدٌّ أدنى معلومٌ، لا
// بديلٌ عن تسجيلٍ بشريّ.
//
// **وكيف**: يُقطع من **وسط** الموضع قَدْرٌ معلوم، ويُلحَم الطرفان بتلاشٍ
// متقاطعٍ قصير (`XFADE_MS`). فالنبرةُ والجرسُ والمايكُ كما هي، والزمنُ
// وحدَه ينقص — وهذا عينُ ما يفعله من يترك الغُنّةَ أو يقصُر المدّ. ولا
// يُقطع بإسقاط العيّنات (فيرتفع الصوتُ درجةً) ولا بإعادة التشكيل.

import fs from 'node:fs';
import { findRuleSites } from '../src/lib/rule-measure';
import type { RuleName } from '../src/lib/rule-measure';

/** زمنُ التلاشي المتقاطع عند اللحام (م.ث) */
export const XFADE_MS = 5;
/** نسبةُ ما يبقى من زمن الموضع بعد القصر */
const KEEP = [0.5, 0.35] as const;

const SR = 16000;

/**
 * يقطع من وسط `[aMs..bMs]` ما يجعل زمنَه `keep` من أصله، بتلاشٍ متقاطع.
 */
export function shortenWindow(x: Float32Array, aMs: number, bMs: number, keep: number): Float32Array {
  const a = Math.max(0, Math.round((aMs / 1000) * SR));
  const b = Math.min(x.length, Math.round((bMs / 1000) * SR));
  const span = b - a;
  const xf = Math.round((XFADE_MS / 1000) * SR);
  const cut = Math.round(span * (1 - keep));
  if (span <= 2 * xf || cut <= xf) return x;
  // يُقطع من الوسط: [mid − cut/2 .. mid + cut/2)
  const mid = a + Math.round(span / 2);
  const c0 = Math.max(a + xf, mid - Math.round(cut / 2));
  const c1 = Math.min(b - xf, c0 + cut);
  const n = x.length - (c1 - c0);
  const y = new Float32Array(n);
  y.set(x.subarray(0, c0), 0);
  y.set(x.subarray(c1), c0);
  // تلاشٍ متقاطعٌ على اللحمة: نهايةُ ما قبلها تخبو وبدايةُ ما بعدها تنمو
  for (let i = 0; i < xf && c0 - xf + i >= 0 && c0 + i < n; i++) {
    const w = (i + 1) / (xf + 1);
    const before = x[c0 - xf + i];
    const after = x[c1 + i] ?? 0;
    y[c0 - xf + i] = before * (1 - w) + after * w;
  }
  return y;
}

const [SRC, OUT, ...only] = process.argv.slice(2);
if (!SRC || !OUT) {
  console.error('usage: make-synthetic-errors.ts <src-align-dir> <out-dir> [rule-name…]');
  process.exit(2);
}
fs.mkdirSync(OUT, { recursive: true });
const want = new Set<string>(only.length ? only : ['idgham-ghunna', 'ikhfa-shafawi', 'izhar', 'ikhfa', 'shadda-ghunna', 'madd']);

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
  const spanAt = (pos: number) => d.spans.find((s: [number, string, number, number, number]) => s[0] === pos);

  for (const s of findRuleSites(d.script, d.words, d.optional)) {
    if (!want.has(s.name)) continue;
    // الإظهارُ حكمُه ألّا تُمسَك الغُنّة، فخطؤه زيادةٌ لا نقص — ولا يُصنَع بالقصر
    if (s.name === ('izhar' as RuleName)) continue;
    const from = spanAt(s.from);
    const to = spanAt(s.to);
    if (!from || !to) continue;
    const aMs = from[2];
    const bMs = to[3];
    if (bMs - aMs < 60) continue;
    for (const keep of KEEP) {
      const y = shortenWindow(x, aMs, bMs, keep);
      if (y.length === x.length) continue;
      const tag = `${id}__${s.name}__w${s.wordIndex}__k${Math.round(keep * 100)}`;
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
          /** الحقيقةُ المعلومةُ بيقين: هذا الموضعُ قُصِّر إلى هذه النسبة */
          truthSite: { name: s.name, wordIndex: s.wordIndex, from: s.from, to: s.to, keep, origMs: Math.round(bMs - aMs) },
        }),
      );
      made++;
      perRule.set(s.name, (perRule.get(s.name) ?? 0) + 1);
    }
  }
}
console.log(`صُنع ${made} موضعًا:`, [...perRule.entries()].map(([k, v]) => `${k}=${v}`).join(' · '));
