// TAHQĪQ — تقييمُ أحكام الأداء على مواضعَ مقيسةٍ محفوظة
//
// المواضعُ من تلاوات ثلاثةٍ من المتقنين (صحيحةٌ بيقين) ومن تلاوات صاحب
// التطبيق (صحيحةٌ ومتعمَّدةُ الخطأ، مع تصريحه بما تركه). والاختبارُ يقيس:
//   • الاتّهامَ الكاذب على الصحيح (يجب أن يبقى دون ١٪)
//   • كشفَ ما تُرك عمدًا (يجب أن يُكشف كلُّه)
//   • والامتناعَ حيث لا يُحكم بعد (القلقلة)
// فأيُّ عتبةٍ تُغيَّر وتُفسد أحدَ هذه يُسقط الاختبار.
//
// التشغيل: npm run test:rules-eval

import fs from 'node:fs';
import { judgeSite } from '../src/lib/tajweed-acoustics';

let fails = 0;
function check(name: string, cond: boolean, extra = '') {
  console.log(`${cond ? '✔' : '✘'} ${name}${extra ? `  →  ${extra}` : ''}`);
  if (!cond) fails++;
}

type Site = { src: string; truth: 'correct' | 'dropped' | 'other'; kind: 'ghunna' | 'madd' | 'qalqala'; word: string; symbols: number; ratio: number; prob: number; ms: number };
const fx = JSON.parse(fs.readFileSync('scripts/fixtures/rule-sites.json', 'utf8')) as { sites: Site[] };
const judged = fx.sites.map((s) => ({ ...s, verdict: judgeSite(s).verdict }));
const accused = (r: { verdict: string }) => r.verdict === 'short' || r.verdict === 'missing';

console.log('════════ ١) الاتّهامُ الكاذب على تلاواتٍ صحيحة ════════');
for (const kind of ['ghunna', 'madd'] as const) {
  const g = judged.filter((r) => r.truth === 'correct' && r.kind === kind);
  const bad = g.filter(accused);
  const rate = g.length ? (100 * bad.length) / g.length : 0;
  check(
    `${kind}: الاتّهامُ الكاذب دون ١٪`,
    rate <= 1,
    `${bad.length}/${g.length} (${rate.toFixed(1)}٪)${bad.length ? ' · ' + bad.slice(0, 3).map((b) => `${b.src}:${b.word}`).join(' ') : ''}`,
  );
  const ok = g.filter((r) => r.verdict === 'ok').length;
  check(`${kind}: ويُؤكَّد أكثرُ المواضع الصحيحة`, ok / Math.max(1, g.length) >= 0.85, `${ok}/${g.length}`);
}

console.log('\n════════ ٢) كشفُ ما تُرك عمدًا ════════');
{
  const dropped = judged.filter((r) => r.truth === 'dropped');
  check('كلُّ المواضع المتعمَّدة مكشوفة', dropped.length > 0 && dropped.every(accused), dropped.map((d) => `${d.word}[${d.kind}:${d.verdict}]`).join(' '));
  for (const d of dropped) {
    console.log(`     ${d.src.padEnd(24)} ${d.word.padEnd(18)} ${d.kind} ${d.ms} م.ث · نسبة ${d.ratio.toFixed(2)} → ${d.verdict}`);
  }
}

console.log('\n════════ ٣) ما لم يُبلَغ به حدُّ الحكم ════════');
{
  const q = judged.filter((r) => r.kind === 'qalqala');
  check('القلقلة: تُقاس ولا يُتَّهم بها بعد', q.length > 0 && q.every((r) => r.verdict === 'unknown'), `${q.length} موضعًا`);
}

console.log('\n════════ ٤) الأرقام ════════');
for (const kind of ['ghunna', 'madd', 'qalqala'] as const) {
  const g = judged.filter((r) => r.kind === kind);
  const c = (v: string) => g.filter((r) => r.verdict === v).length;
  console.log(`   ${kind}: n=${g.length} · مؤكَّد ${c('ok')} · مقصور ${c('short')} · متروك ${c('missing')} · لم يتبيّن ${c('unknown')}`);
}

console.log(fails ? `\nFAILED: ${fails}` : '\nALL PASS');
process.exit(fails ? 1 : 0);
