/**
 * اختبارُ الانحدار للمحرّك الهجين — على تلاوات صاحب التطبيق الخمسِ والعشرين
 * (٢٣ منها لها مفتاحُ إجابة): ستٌّ صحيحة، والباقي فيها أخطاءٌ متعمَّدة.
 *
 * ما في `fixtures/hybrid-regression.json` أرقامٌ مشتقّة لا صوت فيها: قياسُ كلّ
 * موضعِ حكم (النسبة، الثقة، الوقف، المنفصل…) وما رفعه نموذجُ التلاوة من لحن،
 * ومفتاحُ الإجابة المصحَّح (٣٢ موضعًا). فيُعاد هنا **حكمُ** كلّ موضعٍ بعتبات
 * المحرّك الحالية، وتُحسب درجةُ الحكم الأربع، ثمّ:
 *
 *   ١) لا يُتّهم القارئُ في التلاوات الصحيحة بشيءٍ ألبتّة
 *   ٢) ولا تزيد الاتهاماتُ الكاذبةُ في غيرها على خطّ الأساس
 *   ٣) ولا ينقص ما يُكشف من الأخطاء المتعمَّدة عن خطّ الأساس
 *   ٤) والمنفصلُ لا يُخطَّأ (القصرُ والتوسّط وجهان في رواية حفص)
 *   ٥) واللازمُ لا يُقال «موفًّى» دون ضعفِ المنتظَر
 *   ٦) ويُطبع لكلّ حكمٍ: الاستدعاءُ والاتهامُ الكاذب ونسبتُه والدقّة
 *
 * ولا يُعيد هذا الاختبارُ تشغيلَ نموذج التلاوة نفسه (لا صوت هنا)؛ فذلك في
 * المقياس المحليّ الكامل على التسجيلات، ويُعاد بناءُ هذا الملف منه.
 */
import fs from 'node:fs';
import path from 'node:path';
import { confidenceOf, supportOf, type Confidence } from '../src/lib/findings';
import { judgeSite, ruleState } from '../src/lib/tajweed-acoustics';

let fail = 0;
const check = (name: string, ok: boolean, info = '') => {
  if (!ok) fail++;
  console.log(`${ok ? '✔' : '✘'} ${name}${info ? `  →  ${info}` : ''}`);
};

type Site = {
  kind: 'ghunna' | 'qalqala' | 'madd' | 'izhar';
  name: string;
  wordIndex: number;
  symbols: number;
  ratio: number;
  prob: number;
  dipDb?: number;
  dipRel?: number;
  kubra?: boolean;
  fitPeak?: number;
  aaridh?: boolean;
  atPause?: boolean;
  munfasil?: boolean;
};
type Flag = { word: number; kind: string; sure?: boolean; llr?: number; letter?: string; want?: string; heard?: string };
type Rec = {
  take: 'correct' | 'deliberate';
  nWords: number;
  sites: Site[];
  flags: Flag[];
  emph: { wordIndex: number; verdict: string }[];
  errors: { rule: string; words: number[]; accept: string[] }[];
  realExtra: number[];
  valid: number[];
};

const FX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/hybrid-regression.json'), 'utf8')) as { recordings: Record<string, Rec> };

/**
 * خطُّ الأساس — المحرّكُ الهجين يوم ١١ ديسمبر (المقياس المحليّ الكامل):
 * كلُّ الدرجات ٢٨/٣٧ والمؤكَّدُ وحده ٢٠/٣٧، ولا كلمةَ تُتّهم خارج المفتاح.
 * وقد سمع القارئُ تسجيلَيه فأكّد أمرين: الضادُ في «المغضوب» قالها ظاءً (خطأٌ
 * حقيقيّ، فهو في realExtra)، وراءُ «الأبتر» فخّمها (فاتّهامُها كان كاذبًا،
 * وأُصلح في العامل: لا يُنسب إلى الراء الموقوف عليها ما سُمع بعدها).
 * وأكّد ما في «الفاتحة الخاطئة»: كسرُ الهاء في «الله» والباء في «ربّ» ضمًّا، والصادُ
 * زايًا في «الصراط» و«صراط»، وقصرُ اللازم في «الضالين» — فدخلت المفتاحَ خمسةُ مواضع.
 * ويوم ١٢ ديسمبر خُفِّض «كلُّ الدرجات» إلى ٢٧ بعلّةٍ مكتوبة: الراءُ المفخَّمةُ في آخر
 * الكلمة عند الوقف لم تعُد تُتّهم بالترقيق، لأنّ نموذجَ التلاوة سمعها مرقَّقةً عند
 * ١٤ قارئًا متقنًا في ٧١ تلاوةً صحيحة من ١٢٢٠، ولا تفصلها الصيغةُ الثانية. فذهب
 * كشفُ «وانحر» المرقَّقة عمدًا (كان «ممكنًا» لا مؤكَّدًا، فالمؤكَّدُ باقٍ ٢٠).
 * فإن تحسّن المحرّكُ رُفعت هذه الأرقامُ، ولا تُخفَّض إلا بعلّةٍ مكتوبة.
 */
/** حدُّ اللازم ثابتٌ هنا عمدًا لا يُقرأ من العتبات، فلا يُرخَّص فيه بتغييرها:
 *  أقصرُ لازمٍ عند المتقنين في المقياس ضعفا المنتظَر فأكثر إلا موضعًا واحدًا (٢٫٠) */
const LAZIM_FLOOR = 2;
// ١٢ ديسمبر (ثانيًا): ٣١ — تفخيمُ الراء المرقَّقة في «شَرِّ» يُكشف ٤ من ٤ (`judgeHeavy` في emphasis.ts)
const BASE = { recallAll: 31, recallConfirmed: 20, falseAll: 0, falseConfirmed: 0 };

/** مقابلُ الأبواب في مفتاح الإجابة */
const SITE_CAT: Record<string, string> = {
  ikhfa: 'ikhfa',
  'ikhfa-shafawi': 'ikhfa_shafawi',
  'idgham-ghunna': 'idgham',
  'shadda-ghunna': 'ghunna_shadda',
  izhar: 'ghunna_extra',
  madd: 'madd_short',
  'madd-leen': 'leen',
  qalqala: 'qalqala',
};
const FLAG_CAT: Record<string, string> = {
  tafkheem: 'raa_tafkheem',
  leen: 'leen',
  qalqala: 'qalqala',
  letter: 'letter',
  vowel: 'vowel',
  harakah: 'vowel',
  lengthen: 'madd_added',
  madd: 'madd_short',
  shadda: 'shadda',
  del: 'letter',
  letterFar: 'letter',
};
/** كما في `alignment.ts`: ما رفعه النموذجُ من التفخيم واللين والقلقلة تجريبيّ */
const EXPERIMENTAL_FLAG = new Set(['tafkheem', 'leen', 'qalqala']);
const ISTILA = new Set(['ض', 'ط', 'ص', 'ظ']);

type Hit = { word: number; cat: string; confidence: Confidence };

function judge(rec: Rec): { hits: Hit[]; verdicts: { site: Site; verdict: string; expectedRatio: number }[] } {
  const hits: Hit[] = [];
  const verdicts = rec.sites.map((site) => ({ site, ...judgeSite(site) }));
  for (const { site, verdict } of verdicts) {
    const confidence = confidenceOf({ state: ruleState(verdict as never), support: supportOf(site.kind) });
    if (confidence === 'confirmed' || confidence === 'possible') hits.push({ word: site.wordIndex, cat: SITE_CAT[site.name], confidence });
  }
  for (const e of rec.emph) {
    // `long` ترقيقُ مفخَّمة و`heavy` تفخيمُ مرقَّقة: كلاهما من باب الراء في مفتاح الإجابة
    if (e.verdict === 'long' || e.verdict === 'heavy') hits.push({ word: e.wordIndex, cat: 'raa_tafkheem', confidence: confidenceOf({ state: 'error', support: supportOf('emphasis') }) });
  }
  for (const f of rec.flags) {
    let cat = FLAG_CAT[f.kind] ?? f.kind;
    if (f.kind === 'letter' && ISTILA.has(f.want ?? '')) cat = ['د', 'ت', 'س', 'ذ', 'ز'].includes(f.heard ?? '') ? 'istila' : 'letter';
    const support = EXPERIMENTAL_FLAG.has(f.kind) ? 'experimental' : supportOf(f.kind === 'lengthen' || f.kind === 'madd' ? 'madd' : f.kind === 'vowel' ? 'harakah' : 'letter');
    hits.push({ word: f.word, cat, confidence: confidenceOf({ state: 'error', support, sure: f.sure }) });
  }
  return { hits, verdicts };
}

type Tally = { tp: number; n: number; fp: number; opp: number };
const levels = { all: new Set<Confidence>(['confirmed', 'possible']), confirmed: new Set<Confidence>(['confirmed']) };
const per: Record<keyof typeof levels, Record<string, Tally>> = { all: {}, confirmed: {} };
const tally = (lv: keyof typeof levels, c: string) => (per[lv][c] ??= { tp: 0, n: 0, fp: 0, opp: 0 });
const falseWords: Record<keyof typeof levels, string[]> = { all: [], confirmed: [] };
let correctTakeFlags = 0;
let munfasilAccused = 0;
let munfasilSites = 0;
const lazim: string[] = [];
let words = 0;
let deliberateWords = 0;

for (const [fn, rec] of Object.entries(FX.recordings)) {
  const { hits, verdicts } = judge(rec);
  words += rec.nWords;
  const keyed = new Set(rec.errors.flatMap((e) => e.words));
  deliberateWords += rec.errors.length;

  for (const { site, verdict, expectedRatio } of verdicts) {
    const c = SITE_CAT[site.name];
    for (const lv of Object.keys(levels) as (keyof typeof levels)[]) tally(lv, c).opp++;
    if (site.munfasil) {
      munfasilSites++;
      if (ruleState(verdict as never) === 'error') munfasilAccused++;
    }
    if (site.kind === 'madd' && site.symbols >= 6 && !site.aaridh && verdict === 'ok' && site.ratio < LAZIM_FLOOR * expectedRatio)
      lazim.push(`${fn}#${site.wordIndex} ${site.ratio.toFixed(1)}`);
  }

  if (rec.take === 'correct') correctTakeFlags += hits.length;

  for (const lv of Object.keys(levels) as (keyof typeof levels)[]) {
    const mine = hits.filter((h) => levels[lv].has(h.confidence));
    for (const e of rec.errors) {
      const t = tally(lv, e.rule);
      t.n++;
      if (mine.some((h) => e.words.includes(h.word) && e.accept.includes(h.cat))) t.tp++;
    }
    const bad = new Map<number, string[]>();
    for (const h of mine) {
      if (keyed.has(h.word) || rec.realExtra.includes(h.word)) continue;
      bad.set(h.word, [...(bad.get(h.word) ?? []), h.cat]);
    }
    for (const [w, cats] of bad) {
      falseWords[lv].push(`${fn}#${w} ${cats.join('+')}`);
      for (const c of new Set(cats)) tally(lv, c).fp++;
    }
  }
}

/* ────────────────────────────────────────────────────────── */
const sum = (lv: keyof typeof levels) => Object.values(per[lv]).reduce((a, t) => ({ tp: a.tp + t.tp, n: a.n + t.n }), { tp: 0, n: 0 });
const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(1)}%` : '-');

console.log(`════════ ${Object.keys(FX.recordings).length} تسجيلًا · ${words} كلمة · ${deliberateWords} خطأً متعمَّدًا ════════`);
for (const lv of ['all', 'confirmed'] as const) {
  const s = sum(lv);
  const fp = falseWords[lv].length;
  console.log(
    `\n── ${lv === 'all' ? 'كلُّ الدرجات (مؤكَّدٌ ومحتمل)' : 'المؤكَّد وحده'}: الاستدعاء ${s.tp}/${s.n} (${pct(s.tp, s.n)}) · ` +
      `كلماتٌ اتُّهمت كذبًا ${fp}/${words - deliberateWords} (${pct(fp, words - deliberateWords)}) · الدقّة ${s.tp}/${s.tp + fp} (${pct(s.tp, s.tp + fp)})`,
  );
  console.log('   الحكم               الاستدعاء   اتهامٌ كاذب (نسبتُه)   الدقّة');
  for (const [c, t] of Object.entries(per[lv]).sort()) {
    if (!t.n && !t.fp) continue;
    const opp = t.opp || words;
    console.log(
      `   ${c.padEnd(18)} ${(t.n ? `${t.tp}/${t.n}` : '-').padStart(7)}   ${`${t.fp} (${pct(t.fp, opp)})`.padStart(14)}        ${pct(t.tp, t.tp + t.fp)}`,
    );
  }
  for (const w of falseWords[lv]) console.log(`   ✗ ${w}`);
}
console.log('');

check('التلاواتُ الصحيحة: لا يُتّهم القارئُ بشيءٍ ألبتّة', correctTakeFlags === 0, `${correctTakeFlags}`);
check(`المؤكَّد: الاتهامُ الكاذبُ لا يزيد على ${BASE.falseConfirmed}`, falseWords.confirmed.length <= BASE.falseConfirmed, `${falseWords.confirmed.length}`);
check(`كلُّ الدرجات: الاتهامُ الكاذبُ لا يزيد على ${BASE.falseAll}`, falseWords.all.length <= BASE.falseAll, `${falseWords.all.length}`);
check(`المؤكَّد: يُكشف ${BASE.recallConfirmed} فأكثر من الأخطاء المتعمَّدة`, sum('confirmed').tp >= BASE.recallConfirmed, `${sum('confirmed').tp}`);
check(`كلُّ الدرجات: يُكشف ${BASE.recallAll} فأكثر`, sum('all').tp >= BASE.recallAll, `${sum('all').tp}`);
check('المنفصلُ لا يُخطَّأ قصرًا ولا توسّطًا (وجهان في حفص)', munfasilSites > 0 && munfasilAccused === 0, `${munfasilSites} موضعًا · مُتّهم ${munfasilAccused}`);
const validHit = Object.values(FX.recordings).some((r) => judge(r).hits.some((h) => r.valid.includes(h.word)));
check('وقصرُ «إنّا» في تسجيل الكوثر لا يُتّهم', !validHit);
{
  // ما أكّده القارئُ بأذنه يوم ١١ ديسمبر
  const fat = FX.recordings['fatiha-extra-madd-short-lazim-sirat-ta'];
  const kaw = FX.recordings['kawthar-raa-tarqiq'];
  const ABTAR = 9; // ٱلۡأَبۡتَرُ: آخرُ كلمات السورة
  check('الضادُ في «المغضوب» ظاءً تُكشف (خطأٌ حقيقيّ أكّده القارئ)', !!fat && judge(fat).hits.some((h) => fat.realExtra.includes(h.word) && h.cat === 'letter'));
  check('وراءُ «الأبتر» المفخَّمة لا تُتّهم بالترقيق', !!kaw && !judge(kaw).hits.some((h) => h.word === ABTAR));
  const heavy = FX.recordings['falaq-raa-tafkheem'];
  const SHARR = [5, 9, 14, 19]; // «شَرِّ» في الآيات ٢–٥ فخّمها القارئُ عمدًا
  check('وراءُ «شَرِّ» المرقَّقة إذا فُخِّمت تُكشف في مواضعها الأربعة', !!heavy && SHARR.every((w) => judge(heavy).hits.some((h) => h.word === w && h.cat === 'raa_tafkheem')));
  const fal = FX.recordings['falaq-correct'];
  check('ولا تُتّهم في التلاوة الصحيحة', !!fal && !judge(fal).hits.some((h) => SHARR.includes(h.word)));
}
check('اللازمُ لا يُقال «موفًّى» دون ضعفِ المنتظَر', lazim.length === 0, lazim.join(' · ') || 'لا شيء');
check('والنسبةُ ٣٫٦ في التلاوة المقصورة ليست «موفّاة»', (() => {
  const r = FX.recordings['fatiha-extra-madd-short-lazim-sirat-ta'];
  const s = r?.sites.find((x) => x.kind === 'madd' && x.symbols >= 6 && !x.aaridh);
  return !!s && judgeSite(s).verdict !== 'ok';
})());

console.log(fail ? `\nFAILED: ${fail}` : '\nALL PASS');
process.exit(fail ? 1 : 0);
