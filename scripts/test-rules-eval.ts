// TAHQĪQ — تقييمُ أحكام الأداء على مواضعَ مقيسةٍ محفوظة
//
// المواضعُ من تلاوات ثلاثةٍ من المتقنين (صحيحةٌ بيقين) ومن تلاوات صاحب
// التطبيق (صحيحةٌ ومتعمَّدةُ الخطأ، مع تصريحه بما تركه). والاختبارُ يقيس
// **لكلِّ حكمٍ على حِدَة**:
//   • الاتّهامَ الكاذب على الصحيح (يجب أن يبقى دون ١٪)
//   • كشفَ ما تُرك عمدًا (يجب أن يُكشف كلُّه إلا ما وُثِّق عجزُه)
//   • والامتناعَ حيث لا يُحكم (القلقلةُ الصغرى ومدُّ اللِّين)
// فأيُّ عتبةٍ تُغيَّر وتُفسد أحدَ هذه يُسقط الاختبار.
//
// والمواضعُ تُبنى بـ`npx tsx scripts/build-rule-fixture.ts`.
// التشغيل: npm run test:rules-eval

import fs from 'node:fs';
import { judgeSite } from '../src/lib/tajweed-acoustics';
import { RULE_LABEL } from '../src/lib/rule-measure';
import type { RuleName } from '../src/lib/rule-measure';

let fails = 0;
function check(name: string, cond: boolean, extra = '') {
  console.log(`${cond ? '✔' : '✘'} ${name}${extra ? `  →  ${extra}` : ''}`);
  if (!cond) fails++;
}

type Site = {
  src: string;
  truth: 'correct' | 'dropped' | 'other';
  kind: 'ghunna' | 'madd' | 'qalqala' | 'izhar';
  name: RuleName;
  word: string;
  ayah: number;
  symbols: number;
  ratio: number;
  prob: number;
  ms: number;
  dipDb?: number | null;
  dipRel?: number | null;
  kubra?: boolean;
};

/**
 * مواضعُ تُرِكت عمدًا ولا يكشفها المحرَّكُ بعد، بسببٍ موصوف. وكلُّ موضعٍ
 * يُضاف هنا نقصٌ معلومٌ مُوثَّق، لا نجاحٌ.
 */
const KNOWN_MISSES: Record<string, string> = {
  'fil-no-qalqala-sughra/یَجۡعَلۡ':
    'قلقلةٌ صغرى، ويُمتنع عنها بالتصميم. والتسجيلُ يُبيّن لِمَ: إطباقُها عند تركها ٤٤ د.ب وعند أدائها ٢١ — أي أعمقُ عند التركِ لا أضعف، لأنّ تاركَها يُطيل سكونَ الحرف بلا إطلاق',
  'quraysh-no-leen/قُرَیۡشٍ': 'مدُّ لِينٍ، ويُمتنع عنه. وما قِيس لا يفصل: الصحيحُ ١٫٠٠–٢٫٨٨ والمتروكُ ٠٫٦٣–١٫٣٨، ومنها موضعان لم يَقصُرا أصلًا',
  'quraysh-no-leen/وَٱلصَّیۡفِ': 'مدُّ لِينٍ، ويُمتنع عنه',
  'quraysh-no-leen/ٱلۡبَیۡتِ': 'مدُّ لِينٍ، ويُمتنع عنه',
  'kawthar-no-madd/إِنَّاۤ':
    'مدٌّ جائزٌ منفصل قُصِر إلى حركتين: وهو وجهٌ صحيحٌ عند حفص (القصرُ من طريق الطيّبة)، فلا يُتَّهم به — بتصريح صاحب التطبيق في ١١ ديسمبر',
  'quraysh-no-leen/خَوۡفِۭ': 'مدُّ لِينٍ، ويُمتنع عنه — وهذا الموضعُ طال فيه المدُّ لا قصُر (١٫٣٨ في مقابل ١٫٠٠ صحيحًا)',
};

/** أحكامٌ لم تُجرَّب عليها تلاوةٌ متعمَّدةُ الخطأ بعد: يُقاس فيها الاتّهامُ الكاذب وحده */
const NO_POSITIVES: RuleName[] = [];

const fx = JSON.parse(fs.readFileSync('scripts/fixtures/rule-sites.json', 'utf8')) as { sites: Site[] };
const judged = fx.sites.map((s) => ({ ...s, verdict: judgeSite(s).verdict }));
const accused = (r: { verdict: string }) => r.verdict === 'short' || r.verdict === 'missing' || r.verdict === 'long';
const q = (a: number[], p: number) => a[Math.min(a.length - 1, Math.floor((p / 100) * a.length))];

console.log('════════ ١) الاتّهامُ الكاذب على تلاواتٍ صحيحة — لكلِّ حكمٍ على حِدَة ════════');
const JUDGED_NAMES: RuleName[] = ['ikhfa', 'ikhfa-shafawi', 'idgham-ghunna', 'shadda-ghunna', 'madd', 'izhar'];
for (const name of JUDGED_NAMES) {
  const g = judged.filter((r) => r.truth === 'correct' && r.name === name);
  if (!g.length) {
    check(`${RULE_LABEL[name]}: لا مواضعَ محفوظة`, false);
    continue;
  }
  const bad = g.filter(accused);
  const rate = (100 * bad.length) / g.length;
  check(
    `${RULE_LABEL[name].padEnd(22)} الاتّهامُ الكاذب دون ١٪`,
    rate <= 1,
    `${bad.length}/${g.length} (${rate.toFixed(1)}٪)${bad.length ? ' · ' + bad.slice(0, 3).map((b) => `${b.src}:${b.word}`).join(' ') : ''}`,
  );
  const ok = g.filter((r) => r.verdict === 'ok').length;
  // والإظهارُ يُؤكَّد بنسبةٍ أعلى، فالاتّهامُ فيه بالزيادة لا بالنقص
  check(`${RULE_LABEL[name].padEnd(22)} ويُؤكَّد أكثرُ الصحيح`, ok / g.length >= 0.85, `${ok}/${g.length}`);
}

console.log('\n════════ ٢) القلقلةُ الكبرى ومعايرتُها ════════');
{
  const kubra = judged.filter((r) => r.kind === 'qalqala' && r.kubra && r.dipRel != null);
  const sughra = judged.filter((r) => r.kind === 'qalqala' && !r.kubra);
  check('الصغرى: يُمتنع عن الحكم فيها كلِّها', sughra.length > 0 && sughra.every((r) => r.verdict === 'unknown'), `${sughra.length} موضعًا`);
  const gk = kubra.filter((r) => r.truth === 'correct');
  const bad = gk.filter(accused);
  const rate = gk.length ? (100 * bad.length) / gk.length : 100;
  check('الكبرى: الاتّهامُ الكاذب دون ١٪', gk.length >= 100 && rate <= 1, `${bad.length}/${gk.length} (${rate.toFixed(1)}٪)`);
  const rel = gk.map((r) => r.dipRel as number).sort((a, b) => a - b);
  const dips = gk.map((r) => r.dipDb as number).sort((a, b) => a - b);
  console.log(`     كبرى صحيحة (n=${gk.length}): نسبةُ الإطباق أدنى ${rel[0]?.toFixed(2)} · p01 ${q(rel, 1)?.toFixed(2)} · p05 ${q(rel, 5)?.toFixed(2)} · وسيط ${q(rel, 50)?.toFixed(2)}`);
  console.log(`     والعمقُ المطلق (لا يُفصَل به): أدنى ${dips[0]?.toFixed(1)} · وسيط ${q(dips, 50)?.toFixed(1)} د.ب`);
  const dq = judged.filter((r) => r.kind === 'qalqala' && r.truth === 'dropped');
  console.log(`     متروكةٌ بتعمُّد: ${dq.map((d) => `${d.word} نسبة ${d.dipRel?.toFixed(2) ?? '—'} (${d.dipDb} د.ب) → ${d.verdict}`).join(' · ')}`);
}

console.log('\n════════ ٣) مدُّ اللِّين: رمزٌ مشترَكٌ يُمتنع عنه ════════');
{
  const leen = judged.filter((r) => r.name === 'madd-leen');
  check('مدُّ اللِّين: لا يُحكم عليه بعد', leen.length > 0 && leen.every((r) => r.verdict === 'unknown'), `${leen.length} موضعًا`);
}

console.log('\n════════ ٤) كشفُ ما تُرك عمدًا ════════');
{
  const dropped = judged.filter((r) => r.truth === 'dropped');
  const missed = dropped.filter((d) => !accused(d) && !(`${d.src}/${d.word}` in KNOWN_MISSES));
  check(
    'كلُّ المواضع المتعمَّدة مكشوفة إلا ما وُثِّق',
    dropped.length > 0 && missed.length === 0,
    `${dropped.filter(accused).length}/${dropped.length} مكشوف · ${Object.keys(KNOWN_MISSES).length} نقصٌ موثَّق${missed.length ? ' · فائتٌ غيرُ موثَّق: ' + missed.map((d) => `${d.src}:${d.word}`).join(' ') : ''}`,
  );
  for (const d of dropped) {
    const why = KNOWN_MISSES[`${d.src}/${d.word}`];
    const m = d.kind === 'qalqala' ? `إطباق ${d.dipDb?.toFixed(1)} د.ب (نسبة ${d.dipRel?.toFixed(2) ?? '—'})` : `نسبة ${d.ratio.toFixed(2)}`;
    console.log(`     ${d.src.padEnd(24)} ${d.word.padEnd(18)} ${d.name.padEnd(14)} ${d.ms} م.ث · ${m} → ${d.verdict}${!accused(d) && why ? `\n        ↳ نقصٌ موثَّق: ${why}` : ''}`);
  }
  for (const name of NO_POSITIVES) {
    const any = dropped.some((d) => d.name === name);
    if (any) console.log(`     (${RULE_LABEL[name]}: صار له موضعٌ متعمَّد — فيُرفع من NO_POSITIVES ويُقاس استدعاؤه)`);
  }
  if (NO_POSITIVES.length)
    console.log(`     استدعاءٌ لم يُقَس بعد (لا موضعَ متعمَّدًا): ${NO_POSITIVES.map((n) => RULE_LABEL[n]).join(' · ')}`);
  else console.log('     وكلُّ حكمٍ يُحكم به صار له موضعٌ متعمَّدٌ مصنَّف');
}

console.log('\n════════ ٥) الأرقام ════════');
for (const name of [...new Set(judged.map((r) => r.name))].sort()) {
  const g = judged.filter((r) => r.name === name);
  const c = (v: string) => g.filter((r) => r.verdict === v).length;
  const cor = g.filter((r) => r.truth === 'correct').map((r) => r.ratio).sort((a, b) => a - b);
  console.log(
    `   ${RULE_LABEL[name].padEnd(22)} n=${String(g.length).padStart(4)} · مؤكَّد ${c('ok')} · مقصور ${c('short')} · متروك ${c('missing')} · زائد ${c('long')} · لم يتبيّن ${c('unknown')}` +
      (cor.length ? ` · [صحيح: أدنى ${cor[0].toFixed(2)} وسيط ${q(cor, 50).toFixed(2)}]` : ''),
  );
}

console.log(fails ? `\nFAILED: ${fails}` : '\nALL PASS');
process.exit(fails ? 1 : 0);
