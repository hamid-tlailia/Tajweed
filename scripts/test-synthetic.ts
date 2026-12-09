// TAHQĪQ — قياسُ استدعاء الكواشف على أخطاءٍ معلومةٍ بيقين
//
//   npx tsx scripts/test-synthetic.ts <مجلَّد خرج المحاذاة للأخطاء الصناعيّة>…
//
// كلُّ تلاوةٍ هناك أصلُها لمتقنٍ، وقد قُصِّر فيها موضعُ حكمٍ واحدٌ (أو أُطيل
// في الإظهار) بمقدارٍ معلوم، وهو مسجَّلٌ في `truthSite`. فيُقاس أمران:
//
//   الاستدعاء   أيفزع الكاشفُ في الموضع المُحرَّف؟
//   الطهارة     أيسكت عن سائر مواضع التلاوة نفسِها؟ (فالتحريفُ موضعيّ،
//               فأيُّ اتّهامٍ في غيره اتّهامٌ كاذبٌ أحدثَه القياسُ لا القارئ)
//
// **وشاهدا الضبط**: الإخفاءُ والمشدَّد كشفُهما مقيسٌ على خطأٍ بشريٍّ مصرَّحٍ
// به، فإن خالفت النتيجةُ الصناعيّةُ البشريّةَ فالمنهجُ مردود.
//
// **والعبرةُ بالمقدار الواقع لا المقصود**: التحريفُ يُستهدف به مقدارٌ ثمّ
// تُعاد المحاذاةُ فيقع غيرُه أحيانًا — تُقصَّر غُنّةٌ مقدارُها ٨٫٧٥ حركةً
// إلى حركةٍ واحدةٍ فتقع ٢٫٥، لأنّ الغُنّةَ تمتدُّ خارجَ رموزها فتُستدرَك.
// فالتصنيفُ بما وقع: ما نزل عن حركتين فهو ناقصٌ بيقينٍ يجب كشفُه، وما بقي
// فوقهما فليس خطأً أصلًا ولا يُحتسب فوتًا.
//
// **والإظهارُ لا يُصنَع**: أُطيل موضعُه بتكرار صوت النون نفسِه، فوقع نونًا
// بيّنةً أطول لا غُنّةً — والمحاذاةُ لا تضمُّ الزيادةَ إلى رمز النون أصلًا
// (وقع المقدارُ ٠٫١٣–٠٫٤٢ وهو أقلُّ من أصله). فالغُنّةُ المزيدةُ لها جرسٌ
// آخرُ لا يُحاكى بالتكرار، وقياسُ الإظهار إنّما هو من تسجيلٍ بشريّ.

import fs from 'node:fs';
import { applyQalqalaRef, findRuleSites, measureSites } from '../src/lib/rule-measure';
import { RULE_LABEL } from '../src/lib/rule-measure';
import type { RuleName, SiteMeasure } from '../src/lib/rule-measure';
import { judgeSite } from '../src/lib/tajweed-acoustics';
import type { CharAlignment } from '../src/lib/char-align';

const ACCUSE = new Set(['missing', 'short', 'long']);

interface Row {
  base: string;
  name: RuleName;
  /** المقدارُ المطلوبُ من المسطرة بعد التحريف (الحقيقةُ المعلومة) */
  target: number;
  /** مقدارُه قبل التحريف */
  was: number;
  /** عددُ رموز الموضع (لحساب الواجب في المدّ) */
  symbols: number;
  hit: boolean;
  verdict: string;
  ratio: number;
  others: number;
}

function load(dir: string, id: string): { d: Record<string, any>; align: CharAlignment; samples?: Float32Array } | null {
  const d = JSON.parse(fs.readFileSync(`${dir}/${id}.json`, 'utf8'));
  if (!d.spans || !d.truthSite) return null;
  const align: CharAlignment = {
    spans: d.spans.map((s: number[] | (string | number)[]) => ({
      pos: s[0] as number,
      ch: s[1] as string,
      from: (s[5] as number) ?? 0,
      to: (s[6] as number) ?? 0,
      startMs: s[2] as number,
      endMs: s[3] as number,
      prob: s[4] as number,
    })),
    stepMs: d.stepMs ?? 20,
    frames: d.frames ?? 0,
    fit: d.fit ?? 0,
  };
  let samples: Float32Array | undefined;
  const w = `${dir}/${id}.f32`;
  if (fs.existsSync(w)) {
    const b = fs.readFileSync(w);
    samples = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4);
  }
  return { d, align, samples };
}

const rows: Row[] = [];
let skipped = 0;
for (const dir of process.argv.slice(2)) {
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
    const L = load(dir, f.replace('.json', ''));
    if (!L) continue;
    const { d, align, samples } = L;
    // المحاذاةُ بعد التحريف قد تفسد، فيُسقَط ما بَعُد فتُّه كما يُسقط في التطبيق
    if (d.fit > 0.35) {
      skipped++;
      continue;
    }
    const m = measureSites(align, findRuleSites(d.script, d.words, d.optional), { samples, words: d.words, script: d.script });
    if (!m) {
      skipped++;
      continue;
    }
    applyQalqalaRef(m.measures);
    const t = d.truthSite as { name: RuleName; from: number; to: number; targetRatio: number; wasRatio: number };
    const self = m.measures.find((x) => x.from === t.from && x.to === t.to);
    if (!self) {
      skipped++;
      continue;
    }
    const v = judgeSite(self);
    const others = m.measures.filter(
      (x) => !(x.from === t.from && x.to === t.to) && ACCUSE.has(judgeSite(x).verdict),
    ).length;
    rows.push({
      base: d.base,
      name: t.name,
      target: t.targetRatio,
      was: t.wasRatio,
      symbols: self.symbols,
      hit: ACCUSE.has(v.verdict),
      verdict: v.verdict,
      ratio: Math.round(self.ratio * 100) / 100,
      others,
    });
  }
}

let fail = 0;
const check = (name: string, ok: boolean, info = '') => {
  if (!ok) fail++;
  console.log(`${ok ? '✔' : '✘'} ${name}${info ? '  →  ' + info : ''}`);
};

/** المقدارُ الواجبُ من المسطرة: الغُنّةُ حركتان، والمدُّ بعدد رموزه */
const required = (r: Row) => (r.name === 'madd' ? r.symbols / 2 : 2);
/** ما وقع ناقصًا بيقين: دون الواجب */
const deficient = rows.filter((r) => r.name !== 'izhar' && r.ratio < required(r));
const failedEdit = rows.filter((r) => r.name !== 'izhar' && r.ratio >= required(r));
const izhar = rows.filter((r) => r.name === 'izhar');

console.log(`\n════════ ${rows.length} تحريفًا معلومًا (أُسقط ${skipped}) ════════`);
console.log(`   وقع ناقصًا بيقين: ${deficient.length} · لم ينقص فلا يُحتسب: ${failedEdit.length} · إظهارٌ لا يُصنَع: ${izhar.length}`);

const BANDS: [string, number, number][] = [
  ['دون ١', 0, 1],
  ['١–١٫٥', 1, 1.5],
  ['١٫٥–٢', 1.5, 2],
];
const names = [...new Set(deficient.map((r) => r.name))].sort();
console.log('\n   الاستدعاءُ بحسب ما وقع من المقدار:');
for (const n of names) {
  const g = deficient.filter((r) => r.name === n);
  const parts = BANDS.map(([lab, lo, hi]) => {
    const gg = g.filter((r) => r.ratio >= lo && r.ratio < hi);
    return gg.length ? `${lab}: ${gg.filter((r) => r.hit).length}/${gg.length}` : `${lab}: —`;
  });
  console.log(`   ${(RULE_LABEL[n] ?? n).padEnd(22)} ${parts.join(' · ')}`);
}

/** الطهارة: التحريفُ موضعيٌّ فلا يجوز أن يُحدث اتّهامًا في غيره */
const dirty = rows.filter((r) => r.others > 0);
check('لا يُحدث التحريفُ اتّهامًا في غير موضعه', dirty.length / Math.max(1, rows.length) <= 0.02, `${dirty.length}/${rows.length}`);

/**
 * شاهدا الضبط: الإخفاءُ والمشدَّد كُشف فيهما الخطأُ البشريُّ كاملًا، فيلزم
 * أن يُكشف الصناعيُّ الواقعُ دون حركةٍ ونصف.
 */
for (const n of ['ikhfa', 'shadda-ghunna'] as RuleName[]) {
  const g = deficient.filter((r) => r.name === n && r.ratio < 1.5);
  if (!g.length) continue;
  const hit = g.filter((r) => r.hit).length;
  check(`شاهدُ ضبطٍ: ${RULE_LABEL[n]} تُكشف دون حركةٍ ونصف`, hit / g.length >= 0.9, `${hit}/${g.length}`);
}

/** وما وقع ناقصًا ولم يُكشف: يُعرض صراحةً لا يُطوى */
for (const n of names) {
  const g = deficient.filter((r) => r.name === n);
  const miss = g.filter((r) => !r.hit);
  if (!miss.length) continue;
  const hi = Math.max(...miss.map((r) => r.ratio));
  console.log(`     فات في ${RULE_LABEL[n] ?? n}: ${miss.length}/${g.length} · أعلاها ${hi.toFixed(2)} حركة`);
}

console.log(fail ? `\nFAILED: ${fail}` : '\nALL PASS');
process.exit(fail ? 1 : 0);
