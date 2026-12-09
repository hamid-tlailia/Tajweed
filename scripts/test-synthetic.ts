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
    const m = measureSites(align, findRuleSites(d.script, d.words, d.optional), { samples, words: d.words });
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

console.log(`\n════════ الاستدعاء على ${rows.length} خطأً معلومًا (أُسقط ${skipped}) ════════`);
const names = [...new Set(rows.map((r) => r.name))].sort();
for (const n of names) {
  const g = rows.filter((r) => r.name === n);
  const byT = [...new Set(g.map((r) => r.target))].sort((a, b) => a - b);
  const parts = byT.map((k) => {
    const gg = g.filter((r) => r.target === k);
    return `${k} حركة: ${gg.filter((r) => r.hit).length}/${gg.length}`;
  });
  console.log(`   ${(RULE_LABEL[n] ?? n).padEnd(22)} ${parts.join(' · ')}`);
}

/** الطهارة: التحريفُ موضعيٌّ فلا يجوز أن يُحدث اتّهامًا في غيره */
const dirty = rows.filter((r) => r.others > 0);
check(
  'لا يُحدث التحريفُ اتّهامًا في غير موضعه',
  dirty.length / Math.max(1, rows.length) <= 0.02,
  `${dirty.length}/${rows.length}`,
);

/**
 * شاهدا الضبط: الإخفاءُ والمشدَّد كُشف فيهما الخطأُ البشريُّ المصرَّحُ به
 * كاملًا، فيلزم أن يُكشف الصناعيُّ الأشدُّ (يبقى ٣٥٪) كذلك.
 */
for (const n of ['ikhfa', 'shadda-ghunna'] as RuleName[]) {
  const g = rows.filter((r) => r.name === n && r.target <= 1.0);
  if (!g.length) continue;
  const hit = g.filter((r) => r.hit).length;
  check(`شاهدُ ضبطٍ: ${RULE_LABEL[n]} تُكشف غُنّةُ حركةٍ واحدة`, hit / g.length >= 0.9, `${hit}/${g.length}`);
}

for (const n of names) {
  const g = rows.filter((r) => r.name === n && (n === 'izhar' ? r.target >= 2.5 : r.target <= 1.0));
  if (!g.length) continue;
  const miss = g.filter((r) => !r.hit);
  if (miss.length) {
    console.log(`     ما فات في ${RULE_LABEL[n] ?? n} (الأشدّ): ${miss.length}/${g.length}`);
    for (const r of miss.slice(0, 4)) console.log(`        ${r.base} · كان ${r.was} فصار ${r.ratio} → ${r.verdict}`);
  }
}

console.log(fail ? `\nFAILED: ${fail}` : '\nALL PASS');
process.exit(fail ? 1 : 0);
