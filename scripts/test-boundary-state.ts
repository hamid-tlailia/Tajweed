// الحالةُ المشتركة للحدود وعودةُ أحمر الغنّة — أمرُ صاحب المستودع، ١٦ ديسمبر ٢٠٢٦ ٢٢:٠٠.
//
// ثلاثةُ اختبارات بأمره، على أرقامٍ من المدوّنة لا صوت (scripts/fixtures/boundary-state-sites.json،
// يُخرجها docs/validation/boundary-state-2026-12-17/shared_ghunna.py):
//   (أ) الإنذاراتُ الكاذبة الثلاثة عند علامة الوقف (34:12، 66:3، 35:7) امتناع
//   (ب) الالتقاطاتُ الستّة الصحيحة التي سمعها أحمر
//   (ج) لا تقول طبقةٌ «وقف» وأخرى «وصل» في الحدّ الواحد
// ومعها: البنيةُ لا تغيّر رقمًا (٠٫٤٩٧ و٢٫٥٨١ و٣ مراجع)، والمخزنان يرفضان التالف.

import { readFileSync } from 'node:fs';
import {
  abstainAtUndecided,
  boundaryStates,
  siteBoundaryFlags,
  siteBoundaryIndex,
  stateAfter,
  stopsFromBoundary,
  type BoundaryState,
  emphasisAbstainAtUndecided,
} from '../src/lib/boundary';
import {
  GUARD_FLOOR_A,
  SELFREF_CUT,
  SELFREF_MIN_REFS,
  judgeGhunnaSelfRef,
  rememberSessionGhunna,
  resetSessionGhunna,
  sessionRefs,
} from '../src/lib/ghunna-selfref';
import { judgeSite } from '../src/lib/tajweed-acoustics';
import { engineHealth, engineHealthRates, recordEngineHealth, resetEngineHealth } from '../src/lib/engine-health';

let fails = 0;
function check(name: string, cond: boolean, extra = '') {
  console.log(`${cond ? '✔' : '✘'} ${name}${extra ? `  →  ${extra}` : ''}`);
  if (!cond) fails++;
}

interface Site {
  expect: 'catch' | 'abstain' | 'grammar';
  group: string;
  reader: string;
  ayah: string;
  rule: 'ikhfa' | 'idgham-ghunna';
  word: number;
  where: 'end' | 'start' | 'inner';
  boundaryAfter: number | null;
  mark: boolean;
  heard: boolean;
  ayahEnd: boolean;
  ms: number;
  refs: number[];
  sr: number;
}
const fx = JSON.parse(readFileSync(new URL('./fixtures/boundary-state-sites.json', import.meta.url), 'utf8')) as { sites: Site[] };

/** الحالةُ كما يبنيها engine.ts للموضع: علامةٌ وسماعٌ وآخرُ آية في الحدّ المعنيّ */
function stateOf(s: Site): BoundaryState | undefined {
  const site = { name: s.rule, wordIndex: s.word, atWordEnd: s.where === 'end', atWordStart: s.where === 'start' };
  const bi = siteBoundaryIndex(site);
  if (bi == null) return undefined;
  const n = Math.max(s.word, bi) + 3;
  const states = boundaryStates({
    nWords: n,
    marks: s.mark ? [bi] : [],
    heard: s.heard ? [bi] : [],
    ayahEnds: s.ayahEnd ? [bi] : [],
  });
  return stateAfter(states, bi);
}

console.log('— الأرقامُ لم تُمسّ —');
check('حدُّ المرجع الذاتيّ ٠٫٤٩٧', SELFREF_CUT === 0.497);
check('أرضُ الحارس ٢٫٥٨١', GUARD_FLOOR_A === 2.581);
check('ثلاثُ غنّاتٍ مرجعًا على الأقلّ', SELFREF_MIN_REFS === 3);

console.log('\n— (أ) الإنذاراتُ الكاذبةُ الثلاثة عند علامة الوقف: امتناع —');
const abst = fx.sites.filter((s) => s.expect === 'abstain');
check('في المثبَّت ثلاثةُ مواضع', abst.length === 3, abst.map((s) => `${s.reader} ${s.ayah}`).join('، '));
for (const s of abst) {
  const st = stateOf(s);
  const wasl = judgeGhunnaSelfRef({ ms: s.ms, boundary: 'wasl', refs: s.refs });
  const v = judgeGhunnaSelfRef({ ms: s.ms, boundary: st, refs: s.refs });
  check(`${s.reader} ${s.ayah}: لو عُدّ وصلًا لنُبّه عليه (فالاختبارُ يقيس شيئًا)`, wasl.kind === 'flag', `نسبتُه ${s.sr}`);
  check(`${s.reader} ${s.ayah}: الحدُّ غيرُ محسوم`, st === 'undecided');
  check(`${s.reader} ${s.ayah}: المرجعُ الذاتيّ يمتنع`, v.kind === 'boundary');
  const js = judgeSite({ kind: 'ghunna', name: s.rule, ratio: 0.1, prob: 0.99, symbols: 2, undecided: true } as never);
  check(`${s.reader} ${s.ayah}: والقياسُ على الحروف يمتنع كذلك`, js.verdict === 'unknown');
}

console.log('\n— (ب) الالتقاطاتُ الستّة الصحيحة: أحمر —');
const catches = fx.sites.filter((s) => s.expect === 'catch');
check('في المثبَّت ستّة', catches.length === 6, catches.map((s) => `${s.reader} ${s.ayah}`).join('، '));
for (const s of catches) {
  const st = stateOf(s);
  check(`${s.reader} ${s.ayah}: لا علامةَ وقفٍ عنده`, !s.mark);
  const v = judgeGhunnaSelfRef({ ms: s.ms, boundary: st, refs: s.refs });
  check(
    `${s.reader} ${s.ayah}: أحمر`,
    v.kind === 'flag' && v.by === 'selfref',
    v.kind === 'flag' ? `نسبتُه ${(v.sr ?? 0).toFixed(3)} من ${v.refs} مرجعًا` : v.kind,
  );
}
const g = fx.sites.find((s) => s.expect === 'grammar');
if (g) {
  const v = judgeGhunnaSelfRef({ ms: g.ms, boundary: stateOf(g), refs: g.refs });
  check(
    `${g.reader} ${g.ayah}: وقفٌ مسموعٌ بلا علامة ولا سكوتٍ في الطاقة — ما زال يُنبَّه عليه (للاختبار النحويّ)`,
    v.kind === 'flag' && !g.mark,
  );
}

console.log('\n— (ج) لا تناقضَ بين الطبقات في الحدّ الواحد —');
// كلُّ حالةٍ ممكنة، ولكلّ طبقة: ما تقوله في الحدّ
for (const st of ['waqf', 'wasl', 'undecided'] as const) {
  const states: BoundaryState[] = ['wasl', st, 'wasl', 'waqf'];
  const stops = stopsFromBoundary(states, states.length); // الطبقةُ الطيفيّة
  const f = siteBoundaryFlags(st, true); // القياسُ على الحروف
  const sr = judgeGhunnaSelfRef({ ms: 100, boundary: st, refs: [400, 400, 400] }); // الغنّة
  const coarse = [
    { index: 1, rule: 'qalqala', word: 'أ', verdict: 'missing', state: 'error', note: '' },
    { index: 2, rule: 'ghunna', word: 'ب', verdict: 'short', state: 'error', note: '' },
  ];
  abstainAtUndecided(coarse, states);
  const says = (waqf: boolean, abstain: boolean) => (abstain ? 'ممتنع' : waqf ? 'وقف' : 'وصل');
  const layers = {
    'الطبقة الطيفيّة': says(stops.has(1), coarse[0].state === 'insufficient' && coarse[0].verdict === 'unknown'),
    'القياس على الحروف': says(f.wordAtPause && f.atPause, f.undecided),
    'الغنّة بالمرجع الذاتيّ': says(sr.kind === 'boundary' && sr.state === 'waqf', sr.kind === 'boundary' && sr.state === 'undecided'),
    'الإدغام بعد الحدّ (الطيفيّة)': says(stops.has(1), coarse[1].state === 'insufficient'),
  };
  const vals = new Set(Object.values(layers));
  const want = st === 'waqf' ? 'وقف' : st === 'wasl' ? 'وصل' : 'ممتنع';
  check(`حدٌّ ${want}: الطبقاتُ كلُّها تقول «${want}»`, vals.size === 1 && vals.has(want), JSON.stringify(layers));
}
// والحدُّ على المدوّنة: علامةٌ وحدها غيرُ محسوم، والسماعُ وآخرُ الآية يحسمان
const b = boundaryStates({ nWords: 6, marks: [0, 1, 2], heard: [1], ayahEnds: [2] });
check('علامةٌ وحدها ← غيرُ محسوم', b[0] === 'undecided');
check('علامةٌ وسكوتٌ مسموع ← وقف', b[1] === 'waqf');
check('علامةٌ وآخرُ آية ← وقف', b[2] === 'waqf');
check('لا علامةَ ولا سكوت ← وصل', b[3] === 'wasl');
check('آخرُ المقروء ← وقف', b[5] === 'waqf');
check('مدخلاتٌ خارج المدى تُهمل', boundaryStates({ nWords: 2, marks: [-1, 7, 0.5 as number] }).every((x, i) => (i === 1 ? x === 'waqf' : x === 'wasl')));

console.log('\n— مخزنُ الجلسة: أزمنةٌ لا صوت، ويرفض التالف —');
resetSessionGhunna();
rememberSessionGhunna('a', [300, 320, Number.NaN, -5, 1e9, 340]);
check('لا يُحفظ إلّا زمنٌ معقول', sessionRefs('b').length === 3);
check('ولا يُعدّ التسجيلُ مرجعًا لنفسه', sessionRefs('a').length === 0);
rememberSessionGhunna('a', [500]);
check('إعادةُ تحليل التسجيل تستبدل غنّاته', sessionRefs('b').join() === '500');
resetSessionGhunna();

console.log('\n— صحّةُ المحرّك: الامتناعُ عند الحدود بجانب «لم يُقَس» —');
resetEngineHealth();
recordEngineHealth({ unmeasured: false, boundary: { sites: 10, undecided: 1, waqf: 2 } });
recordEngineHealth({ unmeasured: true });
const r = engineHealthRates();
check('نسبةُ «لم يُقَس» ١ من ٢', r.unmeasured === 0.5);
check('نسبةُ الامتناع عند الحدود ١ من ١٠', r.boundaryUndecided === 0.1);
recordEngineHealth({ unmeasured: false, boundary: { sites: -3, undecided: Number.NaN as number, waqf: 2 } });
const h = engineHealth();
check('عددٌ تالفٌ لا يُدخل', h.boundaryUndecided === 1 && h.boundarySites === 12 && h.boundaryWaqf === 4);
resetEngineHealth();


console.log('\n— التفخيمُ والترقيق من العامل: امتناعٌ عند الحدّ غير المحسوم فقط —');
{
  // طلبٌ فيه بسملةٌ جائزة (كلمتان) ثمّ ثلاثُ كلمات: «منذرٌ» ۖ «وما» «الله»
  // الرموز: [0,4) [4,8) بسملة · [8,14) منذر · [14,17) وما · [17,22) الله
  const words: [number, number][] = [[0, 4], [4, 8], [8, 14], [14, 17], [17, 22]];
  //            0123456789...
  const taf = '....' + '....' + '..r..r' + '...' + '.F...';
  const fl = (word: number, pos: number, letter: string, kind = 'tafkheem') => ({ kind, word, pos, letter });
  const raaEnd = fl(2, 13, 'ر'); // آخرُ مجموعةٍ في «منذر»
  const raaMid = fl(2, 10, 'ر'); // راءٌ بعدها مجموعةٌ في الكلمة نفسها
  const allah = fl(4, 18, 'ل');
  const vowel = fl(2, 13, 'ر', 'vowel');
  const flags = [raaEnd, raaMid, allah, vowel];
  const und = emphasisAbstainAtUndecided(flags, { states: ['undecided', 'wasl', 'waqf'], optional: 2, words, taf });
  check('راءٌ آخرَ كلمتها والحدُّ بعدها غيرُ محسوم ← امتناع', und.abstained.includes(raaEnd));
  check('راءٌ داخلَ الكلمة لا تمسّ', und.kept.includes(raaMid));
  check('غيرُ التفخيم لا يمسّ', und.kept.includes(vowel));
  check('لامُ الجلالة والحدُّ قبلها وصل ← تبقى', und.kept.includes(allah));
  const allahU = emphasisAbstainAtUndecided([allah], { states: ['wasl', 'undecided', 'waqf'], optional: 2, words, taf });
  check('لامُ الجلالة والحدُّ قبلها غيرُ محسوم ← امتناع', allahU.abstained.length === 1);
  for (const st of ['waqf', 'wasl'] as const) {
    const r = emphasisAbstainAtUndecided(flags, { states: [st, 'wasl', 'waqf'], optional: 2, words, taf });
    check(`حدٌّ ${st === 'waqf' ? 'وقف' : 'وصل'} ← لا امتناع، والأحكامُ كما هي`, r.abstained.length === 0 && r.kept.length === flags.length);
  }
  const bad = emphasisAbstainAtUndecided([fl(99, 3, 'ر'), fl(-1, 3, 'ر')], { states: ['undecided'], optional: 0, words, taf });
  check('كلمةٌ خارج الطلب تُترك كما هي', bad.kept.length === 2);
}

console.log(fails ? `\n✘ ${fails} فشل` : '\n✔ كلّها');
process.exit(fails ? 1 : 0);
