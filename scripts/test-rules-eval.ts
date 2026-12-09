// TAHQĪQ — تقييمُ أحكام الأداء على مواضعَ مقيسةٍ محفوظة
//
// المواضعُ من تلاوات ثلاثةٍ من المتقنين (صحيحةٌ بيقين) ومن تلاوات صاحب
// التطبيق (صحيحةٌ ومتعمَّدةُ الخطأ، مع تصريحه بما تركه). والاختبارُ يقيس:
//   • الاتّهامَ الكاذب على الصحيح (يجب أن يبقى دون ١٪)
//   • كشفَ ما تُرك عمدًا (يجب أن يُكشف كلُّه إلا ما وُثِّق عجزُه)
//   • وفصلَ القلقلة الكبرى عن المتروكة بعمق الإغلاق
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

type Site = { src: string; truth: 'correct' | 'dropped' | 'other'; kind: 'ghunna' | 'madd' | 'qalqala'; word: string; symbols: number; ratio: number; prob: number; ms: number; dipDb?: number | null; kubra?: boolean };

// مواضعُ تُرِكت عمدًا ولا يكشفها المحرَّكُ بعد، بسببٍ موصوف. وكلُّ موضعٍ
// يُضاف هنا نقصٌ معلومٌ مُوثَّق، لا نجاحٌ. (المصدر: word → السبب)
const KNOWN_MISSES: Record<string, string> = {
  'falaq-no-qalqala-ikhfa/وَقَبَ': 'الباءُ في آخر الكلمة وبعدها وقفٌ طويل، فانحدارُ الطاقة عند الوقف (٢٦ د.ب) لا يُفرَّق عن انحدار القلقلة',
};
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
  const missed = dropped.filter((d) => !accused(d) && !(`${d.src}/${d.word}` in KNOWN_MISSES));
  check('كلُّ المواضع المتعمَّدة مكشوفة إلا ما وُثِّق', dropped.length > 0 && missed.length === 0, `${dropped.filter(accused).length}/${dropped.length} مكشوف · ${Object.keys(KNOWN_MISSES).length} نقصٌ موثَّق${missed.length ? ' · فائتٌ غيرُ موثَّق: ' + missed.map((d) => `${d.src}:${d.word}`).join(' ') : ''}`);
  for (const d of dropped) {
    const why = KNOWN_MISSES[`${d.src}/${d.word}`];
    const m = d.kind === 'qalqala' ? `عمق ${d.dipDb?.toFixed(1)} د.ب` : `نسبة ${d.ratio.toFixed(2)}`;
    console.log(`     ${d.src.padEnd(24)} ${d.word.padEnd(18)} ${d.kind} ${d.ms} م.ث · ${m} → ${d.verdict}${!accused(d) && why ? `\n        ↳ نقصٌ موثَّق: ${why}` : ''}`);
  }
}

console.log('\n════════ ٣) القلقلة: الكبرى تُحكم والصغرى يُمتنع عنها ════════');
{
  const q = judged.filter((r) => r.kind === 'qalqala');
  const kubra = q.filter((r) => r.kubra && r.dipDb != null);
  const sughra = q.filter((r) => !r.kubra);
  check('الصغرى: يُمتنع عن الحكم فيها كلِّها', sughra.length > 0 && sughra.every((r) => r.verdict === 'unknown'), `${sughra.length} موضعًا`);

  const gk = kubra.filter((r) => r.truth === 'correct');
  const bad = gk.filter(accused);
  const rate = gk.length ? (100 * bad.length) / gk.length : 100;
  check('الكبرى: الاتّهامُ الكاذب دون ١٪', gk.length >= 100 && rate <= 1, `${bad.length}/${gk.length} (${rate.toFixed(1)}٪)`);

  const dips = gk.map((r) => r.dipDb as number).sort((a, b) => a - b);
  const pc = (p: number) => dips[Math.min(dips.length - 1, Math.floor((p / 100) * dips.length))];
  console.log(`     كبرى صحيحة: أدنى ${dips[0]?.toFixed(1)} · p01 ${pc(1)?.toFixed(1)} · p05 ${pc(5)?.toFixed(1)} · وسيط ${pc(50)?.toFixed(1)} د.ب`);
  const dq = judged.filter((r) => r.kind === 'qalqala' && r.truth === 'dropped');
  console.log(`     متروكة بتعمُّد: ${dq.map((d) => `${d.word} ${d.dipDb?.toFixed(1)} د.ب → ${d.verdict}`).join(' · ')}`);
}

console.log('\n════════ ٤) الأرقام ════════');
for (const kind of ['ghunna', 'madd', 'qalqala'] as const) {
  const g = judged.filter((r) => r.kind === kind);
  const c = (v: string) => g.filter((r) => r.verdict === v).length;
  console.log(`   ${kind}: n=${g.length} · مؤكَّد ${c('ok')} · مقصور ${c('short')} · متروك ${c('missing')} · لم يتبيّن ${c('unknown')}`);
}

console.log(fails ? `\nFAILED: ${fails}` : '\nALL PASS');
process.exit(fails ? 1 : 0);
