// TAHQĪQ — بناءُ مواضع التحقّق الخارجيِّ من تصنيفٍ بشريٍّ مستقلّ
//
//   npm run build:external-fixture -- <مجلَّد المحاذيات> <ملفّ التصنيف>
//
// `مجلَّد المحاذيات`: خَرجُ تمرير تسجيلات القارئ على المحرّك (`<id>.json`
// ومعه `<id>.f32`) كما تُخرجه أدواتُ الدفعات.
//
// `ملفّ التصنيف`: JSON كتبه **البشرُ لا المحرّك**، فيه لكلِّ تسجيل ما
// صنّفه قارئُه وما صنّفه المقرئُ الثاني سماعًا:
//
// {
//   "reciter": "qari-a",
//   "files": {
//     "qari-a-113-err": {
//       "byReciter": [{ "rule": "ikhfa", "word": "مِن", "ayah": 2 }],
//       "byAnnotator": [{ "rule": "ikhfa", "word": "مِن", "ayah": 2 }]
//     },
//     "qari-a-113-correct": { "byReciter": [], "byAnnotator": [] }
//   }
// }
//
// وما اتّفقا عليه خطأٌ، وما اتّفقا على خلوّه صحيح، وما اختلفا فيه
// `disputed` فلا يُحتسب لا له ولا عليه — ويُعرض عددُه، فنسبةُ اختلافهما
// حدُّ ما يُنتظر من المحرّك.
//
// **ولا يُبنى بهذه المجموعة شيءٌ من المعايرة**: هي مجموعةُ امتحانٍ لا
// تدريب، وإلّا صار المحرَّكُ شاهدَ نفسه.

import fs from 'node:fs';
import { applyQalqalaRef, findRuleSites, measureSites } from '../src/lib/rule-measure';
import { siteFit } from '../src/lib/insertion';
import type { CharAlignment } from '../src/lib/char-align';

interface HumanMark {
  rule: string;
  word: string;
  ayah: number;
}
interface HumanFile {
  byReciter: HumanMark[];
  byAnnotator: HumanMark[];
}

const bare = (x: string) =>
  x
    .replace(/[ً-ْٰۖ-ۭـ]/g, '')
    .replace(/[ٱآأإ]/g, 'ا')
    .replace(/[ىی]/g, 'ي')
    .replace(/ک/g, 'ك')
    .replace(/ة/g, 'ه')
    .replace(/[^ء-ي]/g, '');

const toAlign = (d: Record<string, unknown>): CharAlignment => ({
  spans: (d.spans as (string | number)[][]).map((s) => ({
    pos: s[0] as number,
    ch: s[1] as string,
    from: (s.length > 5 ? s[5] : 0) as number,
    to: (s.length > 5 ? s[6] : 0) as number,
    startMs: s[2] as number,
    endMs: s[3] as number,
    prob: s[4] as number,
  })),
  stepMs: (d.stepMs as number) ?? 20,
  frames: (d.frames as number) ?? 0,
  fit: d.fit as number,
});

const [ALIGN, MARKS] = process.argv.slice(2);
if (!ALIGN || !MARKS) {
  console.error('usage: build-external-fixture.ts <align-dir> <human-marks.json>');
  process.exit(2);
}
const human = JSON.parse(fs.readFileSync(MARKS, 'utf8')) as { reciter: string; files: Record<string, HumanFile> };
const sites: Record<string, unknown>[] = [];
let skipped = 0;

for (const f of fs.readdirSync(ALIGN).filter((x) => x.endsWith('.json')).sort()) {
  const id = f.replace('.json', '');
  const marks = human.files[id];
  if (!marks) {
    skipped += 1;
    continue;
  }
  const d = JSON.parse(fs.readFileSync(`${ALIGN}/${f}`, 'utf8'));
  if ((d.textCheck && d.textCheck !== 'ok') || d.fit > 0.35) {
    skipped += 1;
    continue;
  }
  let samples: Float32Array | undefined;
  if (fs.existsSync(`${ALIGN}/${id}.f32`)) {
    const b = fs.readFileSync(`${ALIGN}/${id}.f32`);
    samples = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4);
  }
  const align = toAlign(d);
  const m = measureSites(align, findRuleSites(d.script, d.words, d.optional), { samples, words: d.words, script: d.script });
  if (!m) {
    skipped += 1;
    continue;
  }
  applyQalqalaRef(m.measures);
  if (align.frameFit) for (const x of m.measures) x.fitPeak = siteFit(align, x.from, x.to)?.peak;

  const hit = (list: HumanMark[], name: string, word: string, ayah: number) =>
    list.find((k) => k.rule === name && k.ayah === ayah && bare(k.word) === bare(word));

  for (const s of m.measures) {
    const tw = d.targetWords?.[s.wordIndex];
    const word = tw?.word ?? '?';
    const ayah = tw?.ayah ?? d.ayah ?? 0;
    const a = hit(marks.byReciter, s.name, word, ayah);
    const b = hit(marks.byAnnotator, s.name, word, ayah);
    /** اتّفقا على الخطأ · اتّفقا على الصواب · اختلفا */
    const truth = a && b ? 'error' : !a && !b ? 'correct' : 'disputed';
    sites.push({
      reciter: human.reciter,
      src: id,
      truth,
      kind: s.kind,
      name: s.name,
      word,
      ayah,
      symbols: s.symbols,
      ratio: Math.round(s.ratio * 1000) / 1000,
      prob: Math.round(s.prob * 1000) / 1000,
      ms: Math.round(s.ms),
      ...(s.dipDb != null ? { dipDb: s.dipDb } : {}),
      ...(s.dipRel != null ? { dipRel: s.dipRel } : {}),
      ...(s.kubra != null ? { kubra: s.kubra } : {}),
      ...(s.fitPeak != null ? { fitPeak: s.fitPeak } : {}),
      ...(s.atPause ? { atPause: true } : {}),
      ...(s.wordAtPause ? { wordAtPause: true } : {}),
      ...(s.aaridh ? { aaridh: true } : {}),
      ...(b ? { humanRule: b.rule, humanWord: b.word } : {}),
    });
  }
}

const out = `scripts/fixtures/external-${human.reciter}.json`;
fs.writeFileSync(
  out,
  JSON.stringify({
    note: 'مواضعُ تحقّقٍ خارجيٍّ مصنَّفةٌ تصنيفًا بشريًّا مستقلًّا — مجموعةُ امتحانٍ لا تُعايَر عليها عتبة',
    reciter: human.reciter,
    sites,
  }),
);
const n = (t: string) => sites.filter((s) => s.truth === t).length;
console.log(`${out}: ${sites.length} موضعًا · صحيح ${n('correct')} · خطأ ${n('error')} · مختلَفٌ فيه ${n('disputed')} · أُسقط ${skipped} تسجيلًا`);
