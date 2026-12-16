// TAHQĪQ — تقريرُ الإسناد: أصحيحٌ ما يُنسَب إلى الموضع؟
//
//   npm run test:attribution
//
// كشفُ خللٍ صوتيٍّ شيءٌ، ونسبتُه إلى حكمٍ بعينه في موضعٍ بعينه شيءٌ آخر.
// وهذا الاختبارُ يفصل بينهما ويقيسهما على حِدَة، ويُراجع **كلَّ** اتّهامٍ
// وقع: في التلاوات الصحيحة (فكلُّه كاذب)، وفي المتعمَّدة (فما زاد على
// المصرَّح به يُراجَع بالمقارنة المزدوجة).
//
// ومصدرُه `scripts/fixtures/rule-sites.json` وحدَه، وفيه لكلِّ موضعٍ
// تصنيفُه:
//   correct         من المتقنين أو من تلاوةٍ صرَّح صاحبُها بصحّتها
//   dropped         صرَّح صاحبُ التطبيق بأنّه تركه عمدًا
//   reviewed-error  لم يُصرَّح به، وأثبتته المقارنةُ بنظيره من تلاوته
//                   الصحيحة خطأً واقعًا (قياسٌ لا حكم)
//   reviewed-same   لم يُصرَّح به، ونظيرُه في الصحيحة مقاربٌ له — فإن
//                   اتُّهم فهو اتّهامٌ مشبوه

import fs from 'node:fs';
import { RULE_LABEL, qalqalaAfterMadd } from '../src/lib/rule-measure';
import type { RuleName } from '../src/lib/rule-measure';
import { RULE_TH, ghunnaLabelOf, judgeSite, ruleState } from '../src/lib/tajweed-acoustics';
import { analyzeWords } from '../src/lib/tajweed';
import type { RuleState } from '../src/lib/tajweed-acoustics';

interface Site {
  src: string;
  truth: 'correct' | 'dropped' | 'reviewed-error' | 'reviewed-same';
  kind: 'ghunna' | 'qalqala' | 'madd' | 'izhar';
  name: RuleName;
  word: string;
  ayah: number;
  symbols: number;
  ratio: number;
  prob: number;
  ms: number;
  startMs: number;
  pairRatio?: number;
  dipDb?: number;
  dipRel?: number;
  fitPeak?: number;
  kubra?: boolean;
  afterMadd?: boolean;
  atPause?: boolean;
  aaridh?: boolean;
}

let fail = 0;
const check = (name: string, ok: boolean, info = '') => {
  if (!ok) fail++;
  console.log(`${ok ? '✔' : '✘'} ${name}${info ? '  →  ' + info : ''}`);
};

const fx = JSON.parse(fs.readFileSync('scripts/fixtures/rule-sites.json', 'utf8')) as { sites: Site[] };
/**
 * **القلقلةُ الكبرى بعد حرف مدّ** (`RuleSite.afterMadd`): يُحدَّد من الرسم الصوتيّ
 * وحده، والملفُّ المعتمد (sha 9a12513c) أقدمُ من هذا الحقل فلا يحمله. فيُؤخذ هنا
 * من النصّ الصوتيّ نفسِه بالدالّة نفسِها التي يستعملها المحرّك، ولا يُمسّ الملفّ.
 * وكلُّ موضعِ كبرى فيه آخرُ آيته؛ فإن جاء غيرُ ذلك سقط الاختبارُ صراحةً لا صمتًا.
 */
const OWN_SURAH: Record<string, number> = { falaq: 113, kawthar: 108, fatiha: 1, zalzala: 99, fil: 105, humaza: 104, quraysh: 106 };
const phoneticCache = new Map<number, Record<string, [string, number[]]>>();
const ayahScript = (src: string, ayah: number): string => {
  const [a, b] = src.split('-');
  const sid = OWN_SURAH[a] ?? Number(b);
  if (!Number.isInteger(sid)) throw new Error(`لا تُعرف سورةُ ${src}`);
  if (!phoneticCache.has(sid)) {
    const f = `public/data/phonetic/${String(sid).padStart(3, '0')}.json`;
    phoneticCache.set(sid, JSON.parse(fs.readFileSync(f, 'utf8')).a);
  }
  const row = phoneticCache.get(sid)?.[String(ayah)];
  if (!row) throw new Error(`لا نصَّ صوتيًّا لـ${src}@${ayah}`);
  return row[0];
};
const afterMaddOf = (s: Site): boolean => {
  if (s.kind !== 'qalqala' || !s.kubra) return false;
  const syms = [...ayahScript(s.src, s.ayah)];
  if (syms[syms.length - 1] !== 'ڇ') throw new Error(`كبرى ليست آخرَ آيتها: ${s.src} ${s.word}@${s.ayah}`);
  return qalqalaAfterMadd(syms, syms.length - 1);
};
const withVerdict = (s0: Site) => {
  const s = { ...s0, afterMadd: afterMaddOf(s0) };
  const v = judgeSite(s).verdict;
  return { ...s, verdict: v, state: ruleState(v) as RuleState };
};
const sites = fx.sites.map(withVerdict);
const accused = (s: { state: RuleState }) => s.state === 'error';
/** الضوابطُ الموجبةُ المستقلّة (انظر `positive-controls.json` و§٨ و§٩) */
const controls = JSON.parse(fs.readFileSync('scripts/fixtures/positive-controls.json', 'utf8')) as {
  controls: { id: string; site: Site }[];
};
const calibSrcs = new Set(fx.sites.map((s) => s.src));
const controlSites = controls.controls.map((c) => c.site).filter((s) => !calibSrcs.has(s.src)).map(withVerdict);
const OWN = /^(falaq|kawthar|fatiha|zalzala|fil|humaza|quraysh)-/;
const ownSites = sites.filter((s) => OWN.test(s.src));
const names = [...new Set(sites.map((s) => s.name))].sort() as RuleName[];

// ───────────────────────────────────────────────────────────────────
console.log('════════ ١) الحالاتُ الثلاثُ لا رابعَ لها ════════');
const byState = new Map<RuleState, number>();
for (const s of sites) byState.set(s.state, (byState.get(s.state) ?? 0) + 1);
check(
  'كلُّ موضعٍ في إحدى الثلاث',
  [...byState.keys()].every((k) => k === 'error' || k === 'correct' || k === 'insufficient'),
  [...byState.entries()].map(([k, v]) => `${k}=${v}`).join(' · '),
);
console.log('   خطأٌ مؤكَّد = نقصٌ أو زيادةٌ بدليل · أداءٌ صحيح = بدليل · غيرُ قادر = امتناعٌ مقصود\n');

// ───────────────────────────────────────────────────────────────────
console.log('════════ ١ب) اسمُ الحكم يُؤخذ من الرسم لا من الرمز ════════');
/**
 * الرمزُ ﻿«۾» للإقلاب والإخفاء الشفويِّ جميعًا، فاسمُ الحكم لا يُؤخذ منه.
 * وكان المحرَّكُ يسمّي إقلابَ ﴿لَيُنۢبَذَنَّ﴾ ﻿«غُنّةَ الإخفاء الشفويّ».
 */
const LABELS: [string[], RuleName, string][] = [
  [['لَيُنۢبَذَنَّ', 'فِی'], 'ikhfa-shafawi', 'غُنَّة الإقلاب'],
  [['لَيُنۢبَذَنَّ', 'فِی'], 'shadda-ghunna', 'غُنّة مَدِّية'],
  [['تَرۡمِیهِم', 'بِحِجَارَةࣲ'], 'ikhfa-shafawi', 'غُنَّة الإخفاء الشفوي'],
  [['مِن', 'شَرِّ'], 'ikhfa', 'غُنَّة الإخفاء'],
  [['مَن', 'یَعۡمَلۡ'], 'idgham-ghunna', 'غُنَّة الإدغام'],
];
for (const [w, n, want] of LABELS) {
  const got = ghunnaLabelOf(n, analyzeWords(w)[0]);
  check(`${w[0]} · ${n}`, got === want, `${got}`);
}

// ───────────────────────────────────────────────────────────────────
console.log('\n════════ ٢) مصفوفةُ الالتباس لكلِّ حكم ════════');
console.log(`${'الحكم'.padEnd(22)} ${'التصنيف'.padEnd(16)} ${'خطأ'.padStart(6)} ${'صحيح'.padStart(7)} ${'امتناع'.padStart(7)}`);
const TRUTHS: Site['truth'][] = ['correct', 'dropped', 'reviewed-error', 'reviewed-same'];
const TRUTH_AR: Record<string, string> = {
  correct: 'صحيحٌ بيقين',
  dropped: 'متروكٌ بتصريح',
  'reviewed-error': 'متروكٌ بمراجعة',
  'reviewed-same': 'غيرُ متبيَّن',
};
for (const n of names) {
  for (const t of TRUTHS) {
    const g = sites.filter((s) => s.name === n && s.truth === t);
    if (!g.length) continue;
    const e = g.filter((s) => s.state === 'error').length;
    const c = g.filter((s) => s.state === 'correct').length;
    const u = g.filter((s) => s.state === 'insufficient').length;
    const flag = (t === 'correct' && e) || (t === 'reviewed-same' && e) ? ' ←' : '';
    console.log(
      `${(RULE_LABEL[n] ?? n).padEnd(22)} ${TRUTH_AR[t].padEnd(16)} ${String(e).padStart(6)} ${String(c).padStart(7)} ${String(u).padStart(7)}${flag}`,
    );
  }
}

/** الدقّةُ والاستدعاءُ لا يُحسبان إلا حيث التصنيفُ معلوم */
console.log(`\n${'الحكم'.padEnd(22)} ${'دقّة'.padStart(14)} ${'استدعاء'.padStart(14)}`);
for (const n of names) {
  const known = sites.filter((s) => s.name === n && s.truth !== 'reviewed-same');
  const pos = known.filter((s) => s.truth !== 'correct');
  const tp = pos.filter(accused).length;
  const fp = known.filter((s) => s.truth === 'correct' && accused(s)).length;
  const prec = tp + fp ? `${tp}/${tp + fp}` : '—';
  const rec = pos.length ? `${tp}/${pos.length}` : '—';
  console.log(`${(RULE_LABEL[n] ?? n).padEnd(22)} ${prec.padStart(14)} ${rec.padStart(14)}`);
}

// ───────────────────────────────────────────────────────────────────
console.log('\n════════ ٣) الكشفُ مقابل تحديد الحكم والموضع ════════');
const positives = ownSites.filter((s) => s.truth === 'dropped' || s.truth === 'reviewed-error');
type Hit = 'موضعُه وحكمُه' | 'كلمتُه بحكمٍ آخر' | 'آيتُه فقط' | 'لم يُكشف';
const hits = new Map<Hit, number>();
const detail: string[] = [];
for (const p of positives) {
  const inSrc = ownSites.filter((s) => s.src === p.src && accused(s));
  let h: Hit = 'لم يُكشف';
  if (inSrc.some((s) => s.word === p.word && s.ayah === p.ayah && s.name === p.name && s.startMs === p.startMs)) h = 'موضعُه وحكمُه';
  else if (inSrc.some((s) => s.word === p.word && s.ayah === p.ayah)) h = 'كلمتُه بحكمٍ آخر';
  else if (inSrc.some((s) => s.ayah === p.ayah)) h = 'آيتُه فقط';
  hits.set(h, (hits.get(h) ?? 0) + 1);
  if (h !== 'موضعُه وحكمُه') detail.push(`     ${p.src} · ${p.word}@${p.ayah} · ${RULE_LABEL[p.name]} → ${h}`);
}
for (const [k, v] of hits) console.log(`   ${k.padEnd(20)} ${v} / ${positives.length}`);
for (const line of detail) console.log(line);
check(
  'كلُّ خطأٍ مكشوفٍ يُنسَب إلى موضعه وحكمه بعينه',
  (hits.get('كلمتُه بحكمٍ آخر') ?? 0) === 0 && (hits.get('آيتُه فقط') ?? 0) === 0,
  `${hits.get('موضعُه وحكمُه') ?? 0} / ${positives.length} · لم يُكشف ${hits.get('لم يُكشف') ?? 0}`,
);

// ───────────────────────────────────────────────────────────────────
console.log('\n════════ ٤) كلُّ اتّهامٍ في تلاواتٍ صحيحة ════════');
const fpAll = sites.filter((s) => s.truth === 'correct' && accused(s));
const fpOwn = fpAll.filter((s) => OWN.test(s.src));
check('لا اتّهامَ البتّة في تلاوات صاحب التطبيق الصحيحة', fpOwn.length === 0, `${fpOwn.length} من ${ownSites.filter((s) => s.truth === 'correct').length}`);
for (const s of fpOwn) console.log(`     ✘ ${s.src} · ${s.word}@${s.ayah} · ${RULE_LABEL[s.name]} · نسبة ${s.ratio}`);
console.log(`   وعند المتقنين: ${fpAll.length - fpOwn.length} من ${sites.filter((s) => s.truth === 'correct' && !OWN.test(s.src)).length}`);
for (const s of fpAll.filter((x) => !OWN.test(x.src)).slice(0, 10))
  console.log(`     · ${s.src} · ${s.word}@${s.ayah} · ${RULE_LABEL[s.name]} · نسبة ${s.ratio}`);

// ───────────────────────────────────────────────────────────────────
console.log('\n════════ ٥) كلُّ اتّهامٍ زائدٍ على ما صُرِّح به ════════');
const extra = ownSites.filter((s) => (s.truth === 'reviewed-error' || s.truth === 'reviewed-same') && accused(s));
console.log(`   عددُها ${extra.length}، ولكلٍّ منها نظيرٌ من تلاوته الصحيحة:`);
for (const s of extra) {
  const tag = s.truth === 'reviewed-error' ? 'خطأٌ واقعٌ لم يُصرَّح به' : '⚠ مشبوه';
  console.log(
    `     ${tag} · ${s.src} · ${s.word}@${s.ayah} · ${RULE_LABEL[s.name]} · ${s.ratio} في مقابل ${s.pairRatio ?? '—'} عنده صحيحًا`,
  );
}
const suspect = extra.filter((s) => s.truth === 'reviewed-same');
check('لا اتّهامَ زائدًا إلا وأثبتته المقارنةُ المزدوجة', suspect.length === 0, `مشبوه ${suspect.length}`);

// ───────────────────────────────────────────────────────────────────
console.log('\n════════ ٦) اتّهامان من إشارةٍ صوتيّةٍ واحدة ════════');
/**
 * حكمان مختلفان على موضعين متداخلين زمنيًّا (أو بينهما أقلُّ من
 * `NEAR_MS`) قد يكونان صدى إشارةٍ واحدة. والفصلُ الزمنيُّ هو الدليل:
 * فموضعا ﴿لَيُنۢبَذَنَّ﴾ — الإقلابُ والمشدَّد — بينهما ٤٠٠–٧٤٠ م.ث، ولمّا
 * قصُر أحدُهما في تلاوةٍ بقي الآخرُ وافيًا (١٫٦٣ في مقابل ٤٫٧٥)، فهما
 * حدثان مستقلّان لا صدًى واحد.
 */
const NEAR_MS = 150;
const pairs: string[] = [];
for (const src of new Set(ownSites.map((s) => s.src))) {
  const acc = ownSites.filter((s) => s.src === src && accused(s)).sort((a, b) => a.startMs - b.startMs);
  for (let i = 0; i < acc.length; i++) {
    for (let j = i + 1; j < acc.length; j++) {
      const a = acc[i];
      const b = acc[j];
      const gap = b.startMs - (a.startMs + a.ms);
      if (gap < NEAR_MS) {
        pairs.push(`     ${src} · ${RULE_LABEL[a.name]} ${a.word}@${a.ayah} و${RULE_LABEL[b.name]} ${b.word}@${b.ayah} · بينهما ${Math.round(gap)} م.ث`);
      }
    }
  }
}
const gaps: number[] = [];
for (const src of new Set(ownSites.map((s) => s.src))) {
  const acc = ownSites.filter((s) => s.src === src && accused(s)).sort((a, b) => a.startMs - b.startMs);
  for (let i = 1; i < acc.length; i++) gaps.push(acc[i].startMs - (acc[i - 1].startMs + acc[i - 1].ms));
}
check(
  'لا موضعَ يُتَّهم مرّتين تحت حكمين من إشارةٍ واحدة',
  pairs.length === 0,
  `${pairs.length} زوجًا · وأقربُ اتّهامين ${gaps.length ? Math.round(Math.min(...gaps)) : '—'} م.ث (الحدُّ ${NEAR_MS})`,
);
for (const p of pairs) console.log(p);
check('ولهذا الاختبار ما يمتحنه (اتّهامان فأكثرُ في تلاوةٍ واحدة)', gaps.length > 0, `${gaps.length} زوجًا متجاورًا`);

// ───────────────────────────────────────────────────────────────────
console.log('\n════════ ٧) أسبابُ الامتناع ════════');
for (const n of names) {
  const g = sites.filter((s) => s.name === n);
  const u = g.filter((s) => s.state === 'insufficient');
  if (!u.length) continue;
  const why = [
    ['وقف القارئُ عليه', u.filter((s) => s.atPause).length],
    ['ثقةُ المحاذاة ضعيفة', u.filter((s) => !s.atPause && s.prob < 0.6).length],
    ['المقدارُ بين العتبتين', u.filter((s) => !s.atPause && s.prob >= 0.6).length],
  ].filter(([, v]) => (v as number) > 0);
  console.log(`   ${(RULE_LABEL[n] ?? n).padEnd(22)} ${u.length}/${g.length} · ${why.map(([k, v]) => `${k}: ${v}`).join(' · ')}`);
}

// ───────────────────────────────────────────────────────────────────
/**
 * **خطُّ الأساس المجمَّد**: أرقامُ هذا التقرير يومَ أُقِرّ. وأيُّ تغييرٍ
 * بعده لا يجوز أن يُنقص دقّةً ولا استدعاءً ولا يزيد اتّهامًا كاذبًا —
 * فالاختبارُ يسقط. ويُرفَع الخطُّ عمدًا حين تُحسَّن القياسات، لا تلقائيًّا.
 *
 * **وقد أدّى عملَه مرّة**: كان للإخفاء الشفويِّ ثلاثةُ مواضعَ موجبة،
 * ثالثُها ﴿لَيُنۢبَذَنَّ﴾ في `humaza-lam-tarqiq` صنّفتها المقارنةُ
 * المزدوجةُ خطأً واقعًا. ثمّ أنكر صاحبُ التلاوة أنّه ترك الإقلابَ هناك،
 * فقِيس الرنينُ الأنفيُّ من الصوت الخامّ (`measure-nasal-span.ts`) فإذا
 * الغُنّةُ ٧٩٠ م.ث تامّة — وكان الاتّهامُ كاذبًا، وكانت المقارنةُ
 * المزدوجةُ قد قابلت رقمين خرجا من المقياس المعطوب نفسِه فأكّدت العطب.
 * فنزل الموجبُ إلى اثنين عمدًا، وهذا هو الوجهُ الذي يُخفَض فيه خطُّ
 * الأساس: أن يَثبُت أنّ الموجبَ لم يكن موجبًا.
 *
 * **ومثلُه في المدّ**: كان موجبُه اثنين، ثانيهما ﴿أَبَابِیلَ﴾ — فتبيّن
 * أنّه مدٌّ عارضٌ للسكون يجوز فيه القصر، وأنّ صائته ٣٧٠ م.ث مقيسًا من
 * الصوت الخامّ، أطولَ من موضعٍ آخرَ لم يُتَّهم (٣١٠). فنزل الموجبُ إلى
 * واحد، ونزل الاتّهامُ الكاذبُ من سبعةٍ إلى واحد.
 *
 * **ثمّ في المنفصل** (١١ ديسمبر): كان الموجبُ الباقي في المدّ ﴿إِنَّاۤ﴾ في
 * `kawthar-no-madd`، قُرئ قصرًا. فنصّ صاحبُ التطبيق على أنّ القصرَ والتوسّطَ
 * في المنفصل وجهان صحيحان في رواية حفص من طرقها، فصار المنفصلُ لا يُخطَّأ
 * ألبتّة (`judgeSite`). فليس ﴿إِنَّاۤ﴾ موجبًا، ونزل موجبُ المدّ إلى صفر.
 */
const BASELINE: Record<string, { fp: number; tp: number; pos: number }> = {
  'idgham-ghunna': { fp: 0, tp: 4, pos: 4 },
  ikhfa: { fp: 0, tp: 4, pos: 4 },
  'ikhfa-shafawi': { fp: 0, tp: 2, pos: 2 },
  izhar: { fp: 0, tp: 2, pos: 2 },
  madd: { fp: 0, tp: 0, pos: 0 },
  'madd-leen': { fp: 0, tp: 0, pos: 4 },
  qalqala: { fp: 0, tp: 3, pos: 4 },
  'shadda-ghunna': { fp: 0, tp: 2, pos: 2 },
};
console.log('\n════════ ٨) خطُّ الأساس: لا انحدار ════════');
for (const [n, b] of Object.entries(BASELINE)) {
  const known = [...sites, ...controlSites].filter((s) => s.name === n && s.truth !== 'reviewed-same');
  /** المنفصلُ المقصورُ ليس خطأً (وجهٌ في حفص)، فلا يُعدّ موجبًا */
  const pos = known.filter((s) => s.truth !== 'correct' && !(s as { munfasil?: boolean }).munfasil);
  const tp = pos.filter(accused).length;
  const fp = known.filter((s) => s.truth === 'correct' && accused(s)).length;
  const ok = fp <= b.fp && tp >= b.tp && pos.length >= b.pos;
  check(
    `${(RULE_LABEL[n as RuleName] ?? n).padEnd(22)} كاذب ≤ ${b.fp} · مكشوف ≥ ${b.tp}/${b.pos}`,
    ok,
    `كاذب ${fp} · مكشوف ${tp}/${pos.length}`,
  );
}

// ───────────────────────────────────────────────────────────────────
/**
 * **٩) ثباتُ عتبة المدّ مع تعريف قياسه** — ضمانةٌ طلبها صاحبُ التطبيق.
 *
 * العتبةُ معناها موضعٌ من توزيعٍ، لا رقمٌ قائمٌ بنفسه. فإن تغيّر تعريفُ
 * القياس تغيّر التوزيعُ ولزم أن تُراجَع العتبةُ معه. وهذا الاختبارُ يُمسك
 * الثلاثةَ معًا، فإن تحرّك أحدُها سقط ووجب عرضُ القياس قبل أيِّ تعديل:
 *
 *   أدنى ما قِيس عند المتقنين  >  العتبة  >  الخطأُ المصرَّحُ به
 *            ٠٫٦٨٨            >  ٠٫٦٥   >        ٠٫٦٢٥
 *
 * و٠٫٦٨٨ **أدنى ما رُصد** لا ضمانٌ بأنّ قارئًا لن ينزل عنه: هو حدُّ ما
 * شهدته ٤٣٧٢ موضعًا من ثلاثة متقنين، ولو وُسِّعت المجموعةُ فنزل، وجب خفضُ
 * العتبة بالقياس لا بالتقدير.
 */
console.log('\n════════ ٩) ثباتُ عتبة المدّ مع تعريف قياسه ════════');
/** مقدارُ المدِّ المنتظَر: العارضُ للسكون أدنى جائزه، وما سواه بقدر رموزه */
const maddExpected = (s: Site) => (s.aaridh ? Math.min(1, s.symbols / 2) : s.symbols / 2);
const maddRel = (s: Site) => s.ratio / Math.max(0.5, maddExpected(s));
/**
 * الأدنى يُحسب على **ما يُحكم فيه فعلًا** (أمرُ صاحب التطبيق، 16 ديسمبر 2026).
 * المنفصلُ وصلةُ الهاء الكبرى لا يُتَّهمان ألبتّة (`judgeSite`)، فحسابُ الأدنى
 * عليهما كان خطأً في الاختبار لا في التطبيق: أنزله ﴿بَلَىٰۤ﴾ (الحصري 84:15)
 * موقوفًا عليه ولا يُحكم فيه. فلا يُسقَطان من البيان: يُعرضان موسومَين
 * «ممتنعٌ عن الحكم فيه» ويُستثنيان من الأدنى، ويُفحص أنّ أحدًا منهما لا يُتَّهم.
 */
const maddJudgedPool = sites.filter((s) => s.name === 'madd' && s.truth === 'correct' && s.prob >= RULE_TH.MIN_PROB);
const abstains = (s: Site) => Boolean((s as { munfasil?: boolean }).munfasil);
const maddCorrect = maddJudgedPool.filter((s) => !abstains(s));
const maddAbstained = maddJudgedPool.filter(abstains);
const minCorrect = Math.min(...maddCorrect.map(maddRel));
const minAbstained = Math.min(...maddAbstained.map(maddRel));
console.log(
  `   ممتنعٌ عن الحكم فيه (المنفصل وصلة الهاء الكبرى): ${maddAbstained.length} موضعًا صحيحًا · أدناها ${minAbstained.toFixed(3)} · يُعرض ولا يُحسب في الأدنى`,
);
check('والممتنعُ عن الحكم فيه لا يُتَّهم منه موضع', maddAbstained.every((s) => !accused(s as never)), `${maddAbstained.filter((s) => accused(s as never)).length} من ${maddAbstained.length}`);
/**
 * **٩ب) القلقلةُ الكبرى بعد حرف مدّ: ممتنعٌ عن الحكم فيه** (أمرُ صاحب التطبيق،
 * 16 ديسمبر 2026، تنفيذًا لعاقبةٍ خُتمت قبل القياس: `docs/validation/qalqala-85-10/`).
 * تُعرض ولا يُحكم فيها، ويُفحص أنّ أحدًا منها لا يُتَّهم ولا يُؤكَّد. واتّهامُ ﴿ٱلۡحَرِیقِ﴾
 * 85:10 للحصريّ زال بهذا **بالامتناع لا بالإصلاح**.
 */
const qAbstained = [...sites, ...controlSites].filter((s) => s.kind === 'qalqala' && s.kubra && s.afterMadd);
const qAbstExpert = qAbstained.filter((s) => s.truth === 'correct' && !OWN.test(s.src));
const qKubraExpert = sites.filter((s) => s.kind === 'qalqala' && s.kubra && s.truth === 'correct' && !OWN.test(s.src));
console.log(
  `   ممتنعٌ عن الحكم فيه (القلقلة الكبرى بعد حرف مدّ): ${qAbstExpert.length} من ${qKubraExpert.length} موضعًا صحيحًا عند المتقنين · وفي المتروك عمدًا ${qAbstained.filter((s) => s.truth === 'dropped').length}`,
);
check('والقلقلةُ الممتنعُ فيها لا يُحكم فيها: لا اتّهامَ ولا تأكيد', qAbstained.every((s) => s.state === 'insufficient'), `${qAbstained.filter((s) => s.state !== 'insufficient').length} من ${qAbstained.length}`);
const hariq = sites.find((s) => s.src === 'husary-85-10' && s.kind === 'qalqala');
check('﴿ٱلۡحَرِیقِ﴾ 85:10 للحصريّ: زال اتّهامُه بالامتناع لا بالإصلاح', Boolean(hariq?.afterMadd) && hariq?.state === 'insufficient', `${hariq?.state ?? 'مفقود'}`);
/**
 * ﴿إِنَّاۤ﴾ ضابطٌ موجبٌ مستقلٌّ عن المعايرة: أُخرجت تلاوتُه منها حتى تُتحقَّق
 * هويّتُها، فحُفظ موضعُه المقيسُ في `positive-controls.json` لئلّا يبقى الضمانُ
 * بلا نفاذ (أمرُ صاحب التطبيق، 15 ديسمبر 2026). فإن عادت التلاوةُ إلى المعايرة
 * وجب أن يطابق موضعُها فيها هذا الضابط.
 */
const innaaRaw = controls.controls.find((c) => c.id === 'innaa-kawthar-qasr')?.site;
if (!innaaRaw) throw new Error('positive-controls.json: innaa-kawthar-qasr مفقود');
const innaa = withVerdict(innaaRaw);
const innaaInCalib = sites.find((s) => s.name === 'madd' && s.truth === 'dropped' && s.src === 'kawthar-no-madd');
if (innaaInCalib && (innaaInCalib.ratio !== innaa.ratio || innaaInCalib.startMs !== innaa.startMs))
  throw new Error('﴿إِنَّاۤ﴾ في المعايرة يخالف الضابطَ المستقلّ');
const innaaRel = innaa ? maddRel(innaa) : NaN;
/**
 * لقطةُ المعايرة — وتحرّكُها يعني أنّ تعريفَ القياس تغيّر.
 * أُعيد أخذُها في 16 ديسمبر 2026 لأنّ التعريفَ تغيّر **بأمرٍ مُعلَن** (الأدنى على ما
 * يُحكم فيه وحده). كانت على التعريف السابق: أدنى 0.688 على 4372 موضعًا.
 * ثمّ أُعيد أخذُها مرّةً ثانيةً في اليوم نفسِه بعد اعتماد المسطرة (الوسيط المُجمَّع)
 * بأمرٍ مُعلَن: أدنى 0.813 → 0.737 (موضعٌ واحد: عبد الباسط 32:10 ﴿لَفِى﴾)،
 * و﴿إِنَّاۤ﴾ 0.625 → 0.581. والرجوعُ عنها سطرٌ واحد.
 */
const SNAPSHOT = { minCorrect: 0.737, innaa: 0.581, n: 4139, tol: 0.02 };

check(
  'العتبةُ تحت أدنى ما قِيس عند المتقنين',
  minCorrect > RULE_TH.MADD_SHORT_REL,
  `أدنى ${minCorrect.toFixed(3)} > عتبة ${RULE_TH.MADD_SHORT_REL} (هامش ${(minCorrect - RULE_TH.MADD_SHORT_REL).toFixed(3)})`,
);
// و﴿إِنَّاۤ﴾ منفصلٌ قُرئ قصرًا: وجهٌ صحيحٌ في حفص، فلا يُتّهم وإن كان تحت العتبة.
// ويبقى رقمُه هنا مسطرةً لتعريف القياس (اللقطة أدناه)، لا موضعًا يُطلب كشفُه.
check(
  'والمنفصلُ المقصورُ في ﴿إِنَّاۤ﴾ لا يُتّهم (وجهٌ في حفص)',
  !accused(innaa as never),
  `${innaaRel.toFixed(3)} · الحكمُ ${(innaa as never as { verdict: string })?.verdict}`,
);
check(
  'ولم يتغيّر تعريفُ القياس عمّا عُويِرت عليه',
  Math.abs(minCorrect - SNAPSHOT.minCorrect) <= SNAPSHOT.tol && Math.abs(innaaRel - SNAPSHOT.innaa) <= SNAPSHOT.tol,
  `أدنى ${minCorrect.toFixed(3)} (لقطة ${SNAPSHOT.minCorrect}) · ﴿إِنَّاۤ﴾ ${innaaRel.toFixed(3)} (لقطة ${SNAPSHOT.innaa})`,
);
check('ومجموعةُ المعايرة لم تنقص', maddCorrect.length >= SNAPSHOT.n, `${maddCorrect.length} ≥ ${SNAPSHOT.n}`);

console.log(fail ? `\nFAILED: ${fail}` : '\nALL PASS');
process.exit(fail ? 1 : 0);
