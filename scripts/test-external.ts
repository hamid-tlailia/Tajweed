// TAHQĪQ — قياسُ المحرّك على قرّاءٍ لم يُعايَر عليهم
//
//   npm run test:external -- [مجلَّد المواضع]
//
// يقرأ `scripts/fixtures/external-*.json` — وكلٌّ منها مواضعُ تلاواتِ
// قارئٍ خارجيٍّ مصنَّفةً **تصنيفًا بشريًّا مستقلًّا** (انظر
// `docs/EXTERNAL-VALIDATION.md`) — فيُخرج لكلِّ حكمٍ ولكلِّ قارئ: الدقّةَ
// والاستدعاءَ والاتّهامَ الكاذب والفوتَ والامتناع، ومعها **صحّةُ الإسناد**:
// أصاب الحكمَ والكلمةَ معًا أم أصاب أحدهما.
//
// ولا يُعايَر على هذه المجموعة شيء. وإن تجاوز حكمٌ حدَّ الاتّهام الكاذب
// سقط الاختبارُ ووجب إيقافُ الحكم به — لا خفضُ عتبته.

import fs from 'node:fs';
import path from 'node:path';
import { RULE_LABEL } from '../src/lib/rule-measure';
import type { RuleName } from '../src/lib/rule-measure';
import { judgeSite, ruleState } from '../src/lib/tajweed-acoustics';

/** حدُّ القبول: الاتّهامُ الكاذب لكلِّ حكمٍ محكومٍ به */
const MAX_FALSE = 0.01;
/** وصحّةُ الإسناد: أن يُصيب الحكمَ والكلمة معًا */
const MIN_ATTRIBUTION = 0.95;

interface ExternalSite {
  reciter: string;
  src: string;
  /** صحيحٌ بإجماع المصنِّفَين · خاطئٌ بإجماعهما · مختلَفٌ فيه */
  truth: 'correct' | 'error' | 'disputed';
  name: RuleName;
  word: string;
  ayah: number;
  /** ما صنّفه البشرُ حكمًا للموضع الخاطئ — لقياس صحّة الإسناد */
  humanRule?: RuleName;
  humanWord?: string;
  [k: string]: unknown;
}

const DIR = process.argv[2] ?? 'scripts/fixtures';
const files = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => /^external-.*\.json$/.test(f)) : [];

let fail = 0;
const check = (name: string, ok: boolean, info = '') => {
  if (!ok) fail++;
  console.log(`${ok ? '✔' : '✘'} ${name}${info ? '  →  ' + info : ''}`);
};

if (!files.length) {
  console.log('════════ التحقّقُ الخارجيّ ════════');
  console.log('   لا مواضعَ بعد. والبروتوكولُ في docs/EXTERNAL-VALIDATION.md،');
  console.log('   والمجموعةُ تُبنى بـ npm run build:external-fixture.');
  console.log('\nSKIPPED');
  process.exit(0);
}

const sites: ExternalSite[] = [];
for (const f of files) sites.push(...(JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')).sites as ExternalSite[]));
const judged = sites.map((s) => {
  const v = judgeSite(s as never).verdict;
  return { ...s, verdict: v, state: ruleState(v) };
});
const accused = (s: { state: string }) => s.state === 'error';
const reciters = [...new Set(judged.map((s) => s.reciter))].sort();
const names = [...new Set(judged.map((s) => s.name))].sort() as RuleName[];

console.log(`════════ التحقّقُ الخارجيّ — ${reciters.length} قرّاء · ${sites.length} موضعًا ════════`);
console.log(`   القرّاء: ${reciters.join(' · ')}`);
const disputed = judged.filter((s) => s.truth === 'disputed').length;
console.log(`   مختلَفٌ فيه بين المصنِّفَين: ${disputed} (${((100 * disputed) / sites.length).toFixed(1)}٪) — وهو حدُّ ما يُنتظر من المحرّك`);

console.log('\n── لكلِّ حكم ──');
console.log(`${'الحكم'.padEnd(22)} ${'n'.padStart(5)} ${'كاذب'.padStart(10)} ${'دقّة'.padStart(9)} ${'استدعاء'.padStart(9)} ${'فوت'.padStart(8)} ${'امتناع'.padStart(8)} ${'إسناد'.padStart(8)}`);
for (const n of names) {
  const g = judged.filter((s) => s.name === n && s.truth !== 'disputed');
  if (!g.length) continue;
  const cor = g.filter((s) => s.truth === 'correct');
  const err = g.filter((s) => s.truth === 'error');
  const fp = cor.filter(accused).length;
  const tp = err.filter(accused).length;
  const fn = err.length - tp;
  const abst = g.filter((s) => s.state === 'insufficient').length;
  /** الإسناد: أصاب الحكمَ والكلمةَ معًا */
  const hit = err.filter((s) => accused(s) && (!s.humanRule || s.humanRule === s.name) && (!s.humanWord || s.humanWord === s.word)).length;
  const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(1)}٪` : '—');
  console.log(
    `${(RULE_LABEL[n] ?? n).padEnd(22)} ${String(g.length).padStart(5)} ${`${fp}/${cor.length}`.padStart(10)} ${pct(tp, tp + fp).padStart(9)} ${pct(tp, err.length).padStart(9)} ${String(fn).padStart(8)} ${pct(abst, g.length).padStart(8)} ${pct(hit, tp).padStart(8)}`,
  );
  check(`${RULE_LABEL[n] ?? n}: الاتّهامُ الكاذب ≤ ١٪`, cor.length === 0 || fp / cor.length <= MAX_FALSE, `${fp}/${cor.length}`);
  if (tp) check(`${RULE_LABEL[n] ?? n}: صحّةُ الإسناد ≥ ٩٥٪`, hit / tp >= MIN_ATTRIBUTION, `${hit}/${tp}`);
}

console.log('\n── لكلِّ قارئ ──');
for (const r of reciters) {
  const g = judged.filter((s) => s.reciter === r && s.truth !== 'disputed');
  const cor = g.filter((s) => s.truth === 'correct');
  const err = g.filter((s) => s.truth === 'error');
  const fp = cor.filter(accused).length;
  const tp = err.filter(accused).length;
  console.log(
    `   ${r.padEnd(18)} مواضع ${String(g.length).padStart(5)} · كاذب ${fp}/${cor.length} · مكشوف ${tp}/${err.length} · امتناع ${g.filter((s) => s.state === 'insufficient').length}`,
  );
  check(`${r}: الاتّهامُ الكاذب ≤ ١٪`, cor.length === 0 || fp / cor.length <= MAX_FALSE, `${fp}/${cor.length}`);
}

console.log(
  fail
    ? `\nFAILED: ${fail}\n   ومن تجاوز حدَّ الاتّهام الكاذب يُوقَف الحكمُ به حتّى يُعاد بناؤه — ولا تُخفَّض عتبتُه ولا يُوسَّع.`
    : '\nALL PASS',
);
process.exit(fail ? 1 : 0);
