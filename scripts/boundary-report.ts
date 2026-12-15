// تقريرُ الطبقة النصّية لحالة الحدّ (المرحلة ١) — نصٌّ محض، بلا صوتٍ ولا حكم.
//
//   npm run boundary:report                 العدّ على المصحف، ومصفوفة القبول، والعيّنة
//   npm run boundary:report -- --items F    ومعه المُخرَج الأوّل من نتائج محرّك main
//                                           على التسجيلات (ملفٌّ خارج المستودع)
//   npm run boundary:report -- --full DIR   ويكتب قائمةَ كلّ مواضع «ينتظر المختصّ» في DIR
//
// يكتب في docs/boundary-text/ ولا يمسّ شيئًا آخر.

import { identityOf } from './boundary-report-identity';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import {
  boundariesOf,
  basmalaTokens,
  buildLexicon,
  CLASS_LABEL,
  CLASS_PRECEDENCE,
  mushafBoundaries,
  POSITION_LABEL,
  SPECIALIST,
  type BoundaryText,
  type EndingClass,
  type SpecialistId,
} from '../src/lib/boundary-text';
import {
  acceptanceMatrix,
  BOUNDARY_RULES,
  DEPENDENCY_LABEL,
  INTERIOR_RULES,
  itemDependency,
  RULES,
  rulesAt,
  STATES,
  type ItemCategory,
  type RuleClass,
  type Zone,
} from '../src/lib/boundary-deps';

const args = process.argv.slice(2);
const argOf = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
const OUT = new URL('../docs/boundary-text/', import.meta.url);
mkdirSync(OUT, { recursive: true });

const quran = JSON.parse(readFileSync(new URL('../public/quran.json', import.meta.url), 'utf8'));
const lex = buildLexicon(quran);
const all = mushafBoundaries(quran, lex);

const count = <T extends string>(xs: T[]) => xs.reduce((m, x) => ((m[x] = (m[x] ?? 0) + 1), m), {} as Record<string, number>);

// ── العدُّ على المصحف
const byClass = count(all.map((b) => b.ending));
const memberOf: Record<string, number> = {};
for (const b of all) for (const c of b.classes) memberOf[c] = (memberOf[c] ?? 0) + 1;
const byPosition = count(all.map((b) => b.position));
const classByPosition: Record<string, Record<string, number>> = {};
for (const b of all) ((classByPosition[b.ending] ??= {})[b.position] = (classByPosition[b.ending][b.position] ?? 0) + 1);
const qCount: Record<string, number> = {};
for (const b of all) for (const q of new Set(b.specialist.map((t) => t.q))) qCount[q] = (qCount[q] ?? 0) + 1;
const ruleSites: Record<string, number> = {};
for (const b of all) for (const r of rulesAt(b)) ruleSites[r] = (ruleSites[r] ?? 0) + 1;
const unclassified = all
  .filter((b) => b.ending === 'unclassified')
  .map((b) => ({ id: b.id, word: b.word, next: b.next?.word ?? null, reason: b.unresolved }));
const excludedBoundaries = all.filter((b) => b.boundaryExcluded).length;

// تسجيلٌ يبدأ بالبسملة: حدودُ البسملة وحدّها مع أوّل السورة (مثالُ الإخلاص)
const basmalaDemo = boundariesOf([...basmalaTokens(quran, 112), ...all.filter((b) => b.surah === 112).map((b) => ({ surah: b.surah, ayah: b.ayah, index: b.index, word: b.word }))], lex);

const mushaf = {
  source: 'public/quran.json (ar.quran-uthmani)',
  boundaries: all.length,
  identity: identityOf(all),
  byClass: Object.fromEntries(CLASS_PRECEDENCE.map((c) => [c, { label: CLASS_LABEL[c], primary: byClass[c] ?? 0, member: memberOf[c] ?? 0, byPosition: classByPosition[c] ?? {} }])),
  byPosition: Object.fromEntries(Object.entries(byPosition).map(([k, v]) => [k, { label: POSITION_LABEL[k as keyof typeof POSITION_LABEL], count: v }])),
  ruleSites: Object.fromEntries((Object.keys(RULES) as RuleClass[]).filter((r) => RULES[r].dep !== 'independent').map((r) => [r, { label: RULES[r].label, dep: RULES[r].dep, sites: ruleSites[r] ?? 0 }])),
  specialist: Object.fromEntries((Object.keys(SPECIALIST) as SpecialistId[]).map((q) => [q, { title: SPECIALIST[q].title, boundaries: qCount[q] ?? 0, stage1Blocker: SPECIALIST[q].stage1Blocker, excluded: SPECIALIST[q].excluded }])),
  boundaryExcluded: excludedBoundaries,
  unclassified,
  basmalaDemo: basmalaDemo.slice(0, 5).map((b) => ({ id: b.id, word: b.word, next: b.next?.word, position: b.position, class: b.ending })),
};
writeFileSync(new URL('mushaf-counts.json', OUT), JSON.stringify(mushaf, null, 1) + '\n');

// ── المُخرَج الثاني: خاناتُ مصفوفة القبول
const allRules = Object.keys(RULES) as RuleClass[];
const judgedToday = new Set<RuleClass>(); // يُملأ من المُخرَج الأوّل إن وُجد
const matrix = {
  formula: 'أصناف الأحكام × حال الحدّ (٣) × السرعة (٣) × الجهاز (٢)، ثمّ حذفُ المستحيل نصًّا؛ والفرص = الخانات × ٣٠٠ (قاعدة الثلاثة: ٣ ÷ ١٪)',
  all: acceptanceMatrix(allRules),
  boundaryOnly: acceptanceMatrix(BOUNDARY_RULES),
  interiorOnly: acceptanceMatrix(INTERIOR_RULES),
  /** الأحكام المستقلّة لا تتأثّر بحال الحدّ: خانةُ حالٍ واحدةٍ تكفيها */
  collapsedIndependent: (() => {
    const b = acceptanceMatrix(BOUNDARY_RULES);
    const i = acceptanceMatrix(INTERIOR_RULES, ['waqf']);
    return { cells: b.cells + i.cells, opportunities: (b.cells + i.cells) * 300 };
  })(),
  /** مع ظرف التسجيل (٣) كما في ١٠٫٤ */
  withRecordingCondition: (() => {
    const a = acceptanceMatrix(allRules);
    return { cells: a.cells * 3, opportunities: a.cells * 3 * 300 };
  })(),
  exactClopperPearson: 299,
  impossible: allRules.flatMap((r) => STATES.filter((s) => (RULES[r].dep === 'waslOnly' && s === 'waqf') || (RULES[r].dep === 'waqfOnly' && s === 'wasl')).map((s) => `${r}×${s}`)),
  rules: allRules.map((r) => ({ rule: r, label: RULES[r].label, dep: RULES[r].dep, depLabel: DEPENDENCY_LABEL[RULES[r].dep], pending: RULES[r].pending ?? null, mushafSites: RULES[r].dep === 'independent' ? null : ruleSites[r] ?? 0 })),
  judgedToday: [] as string[],
  judgedTodayMatrix: null as ReturnType<typeof acceptanceMatrix> | null,
};

// ── العيّنة العشوائيّة للمختصّ: ٢٠ موضعًا من كلّ صنف، ببذرةٍ ثابتة
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const SEED = 20261215;
const rand = mulberry32(SEED);
const tsv = (xs: (string | number | null | undefined)[]) => xs.map((x) => String(x ?? '').replace(/[\t\n]/g, ' ')).join('\t');
const header = ['الموضع', 'الكلمة', 'التالية', 'موضع الحدّ', 'الصنف', 'الأصناف الأخرى', 'شكل الوصل', 'ملاحظة الوصل', 'شكل الوقف', 'ملاحظة الوقف', 'الأحكام المتعلّقة بالحدّ', 'ينتظر المختصّ', 'صحيح؟ (للمختصّ)', 'تصحيح المختصّ'];
const rowOf = (b: BoundaryText) =>
  tsv([
    b.id,
    b.word,
    b.next?.word ?? '',
    POSITION_LABEL[b.position],
    CLASS_LABEL[b.ending],
    b.classes.slice(1).map((c) => CLASS_LABEL[c]).join('، '),
    b.wasl.form,
    b.wasl.note,
    b.waqf.form,
    b.waqf.note,
    rulesAt(b).map((r) => RULES[r].label).join('، '),
    [...new Set(b.specialist.map((t) => t.q))].join(' '),
    '',
    '',
  ]);
const sampleLines = [tsv(header)];
const sampleIds: Record<string, string[]> = {};
for (const c of CLASS_PRECEDENCE) {
  const pool = all.filter((b) => b.ending === c);
  const chosen: BoundaryText[] = [];
  const idx = pool.map((_, i) => i);
  for (let i = 0; i < Math.min(20, pool.length); i++) {
    const j = i + Math.floor(rand() * (idx.length - i));
    [idx[i], idx[j]] = [idx[j], idx[i]];
    chosen.push(pool[idx[i]]);
  }
  sampleIds[c] = chosen.map((b) => b.id);
  for (const b of chosen) sampleLines.push(rowOf(b));
}
writeFileSync(new URL('sample-specialist.tsv', OUT), sampleLines.join('\n') + '\n');

// ── مواضعُ «ينتظر المختصّ» المحدّدة بالموضع (الأسئلة التي تخصّ كلماتٍ بعينها)
const SITE_Q: SpecialistId[] = ['Q1', 'Q2', 'Q3', 'Q4', 'Q10', 'Q11', 'Q12', 'Q14'];
const siteLines = [tsv(['المسألة', 'الموضع', 'الكلمة', 'التالية', 'الصنف', 'سبب الوسم', 'المستثنى من الحكم', 'المرجع المطلوب', 'الحالة'])];
for (const q of SITE_Q)
  for (const b of all)
    for (const t of b.specialist.filter((x) => x.q === q)) siteLines.push(tsv([q, b.id, b.word, b.next?.word ?? '', CLASS_LABEL[b.ending], t.note, t.excluded, t.reference, t.status]));
writeFileSync(new URL('specialist-sites.tsv', OUT), siteLines.join('\n') + '\n');

const full = argOf('--full');
if (full) {
  mkdirSync(full, { recursive: true });
  const lines = [tsv(['الموضع', 'الكلمة', 'التالية', 'الصنف', 'المسائل'])];
  for (const b of all) if (b.specialist.length) lines.push(tsv([b.id, b.word, b.next?.word ?? '', CLASS_LABEL[b.ending], [...new Set(b.specialist.map((t) => t.q))].join(' ')]));
  writeFileSync(`${full}/specialist-all.tsv`, lines.join('\n') + '\n');
}

// ── المُخرَج الأوّل: ما يُعرض اليوم للقارئ ويتوقّف على حدٍّ لم يُحسم
const itemsPath = argOf('--items');
let output1: unknown = null;
if (itemsPath) output1 = itemsReport(JSON.parse(readFileSync(itemsPath, 'utf8')));
if (output1) {
  matrix.judgedToday = [...judgedToday];
  matrix.judgedTodayMatrix = acceptanceMatrix([...judgedToday]);
  writeFileSync(new URL('output1-items.json', OUT), JSON.stringify(output1, null, 1) + '\n');
}
writeFileSync(new URL('matrix.json', OUT), JSON.stringify(matrix, null, 1) + '\n');

console.log(JSON.stringify({ boundaries: all.length, identity: mushaf.identity, unclassified: unclassified.length, matrix: matrix.all, sampleSeed: SEED, output1: !!output1 }, null, 1));

// ─────────────────────────── المُخرَج الأوّل ───────────────────────────

/**
 * يقرأ نتائجَ محرّك main على التسجيلات (علاماتُ العامل، ومواضعُ المسار
 * الحرفيّ، والراء) ويضع كلَّ حكمٍ معروضٍ في منطقته من كلمته، ثمّ يسأل الطبقةَ
 * الثالثة عن تبعيّته للحدّ. لا يغيّر شيئًا ممّا يُعرض.
 */
function itemsReport(recs: any[]) {
  const VOWELS = new Set(['َ', 'ُ', 'ِ']);
  const MADD = new Set(['ا', 'ۥ', 'ۦ']);
  const MARKERS = new Set(['ں', '۾', 'ڇ']);
  const isCons = (ch: string) => !!ch && !VOWELS.has(ch) && !MADD.has(ch) && !MARKERS.has(ch) && ch !== ' ';
  const byId = new Map(all.map((b) => [b.id, b]));
  const rows: any[] = [];
  let recordings = 0;
  let idMismatch = 0;
  const skipped: Record<string, number> = {};
  // المسار الاحتياطيّ (measureRules على محاذاة السماع) لا يُعاد هنا بلا نموذج السماع؛
  // فيُعدّ نصًّا ما يتوقّف على الحدّ من مواضع الأحكام في تلك التسجيلات: حدٌّ أعلى لا عددُ ما عُرض
  const fb = { recordings: 0, reasons: {} as Record<string, number>, boundaries: 0, ruleSites: 0, dependent: 0, byDep: {} as Record<string, number>, byRule: {} as Record<string, number> };
  const fallbackTally = (r: any, reason: string) => {
    fb.recordings++;
    fb.reasons[reason] = (fb.reasons[reason] ?? 0) + 1;
    const ord: Record<number, number> = {};
    const n = (r.words ?? []).length;
    for (let i = 0; i < n; i++) {
      const a = r.aw[i];
      const k = (ord[a] = (ord[a] ?? -1) + 1);
      if (i === n - 1) continue; // آخر التسجيل وقفٌ لا محالة
      const b = byId.get(`${r.sid}:${a}:${k}`);
      if (!b) continue;
      fb.boundaries++;
      for (const rule of rulesAt(b)) {
        fb.ruleSites++;
        const dep = RULES[rule].dep;
        if (dep === 'independent') continue;
        fb.dependent++;
        fb.byDep[dep] = (fb.byDep[dep] ?? 0) + 1;
        fb.byRule[rule] = (fb.byRule[rule] ?? 0) + 1;
      }
    }
  };
  for (const r of recs) {
    if (r.err || r.noreq) {
      skipped[r.err ? 'error' : 'noRequest'] = (skipped[r.err ? 'error' : 'noRequest'] ?? 0) + 1;
      continue;
    }
    if (r.skipped || r.noresult) {
      skipped[r.skipped ? 'harakatSkipped:' + r.skipped : 'noResult'] = (skipped[r.skipped ? 'harakatSkipped:' + r.skipped : 'noResult'] ?? 0) + 1;
      if (r.skipped) fallbackTally(r, 'harakatSkipped:' + r.skipped);
      continue;
    }
    if (r.sites === undefined) fallbackTally(r, r.alignFit == null ? 'noCharAlignment' : 'charAlignFit>0.35');
    recordings++;
    const opt: number = r.optional ?? 0;
    const spans: [number, number][] = r.spans;
    const script: string = r.script;
    const wt: string[] = r.words;
    const aw: number[] = r.aw;
    // خريطةُ كلمات الهدف إلى حدود المصحف: الكلمة i في الآية aw[i]، وترتيبُها فيها
    const ids: string[] = [];
    const ord: Record<number, number> = {};
    for (let i = 0; i < wt.length; i++) {
      const a = aw[i];
      const k = (ord[a] = (ord[a] ?? -1) + 1);
      ids.push(`${r.sid}:${a}:${k}`);
    }
    const nT = wt.length;
    for (let i = 0; i < nT; i++) {
      const b = byId.get(ids[i]);
      if (!b || b.word !== wt[i]) idMismatch++;
    }
    // حالُ كلّ حدٍّ في main: وقفةٌ اكتشفها العامل، أو آخرُ آيةٍ يُفترض وقفًا، أو وصلٌ مفترض
    const pauses = new Set<number>((r.pauses ?? []).map((p: number) => p - opt));
    const stateAt = (i: number): string => {
      if (i === nT - 1) return 'recordingEnd';
      if (pauses.has(i)) return 'workerPause';
      if (aw[i] !== aw[i + 1]) return 'ayahEndAssumedWaqf';
      return 'assumedWasl';
    };
    const zoneOf = (wi: number, pos: number): Zone => {
      const [a, b] = spans[wi + opt] ?? [0, 0];
      if (pos < a || pos >= b) return 'interior';
      let lastC = b - 1;
      while (lastC > a && !isCons(script[lastC])) lastC--;
      let endFrom = lastC;
      while (endFrom > a && script[endFrom - 1] === script[lastC]) endFrom--; // الحرف المضعَّف
      let k = endFrom - 1;
      while (k > a && (MADD.has(script[k]) || VOWELS.has(script[k]) || MARKERS.has(script[k]))) k--; // المدّ والحركة قبله
      if (k < endFrom - 1) endFrom = k + 1;
      if (pos >= endFrom) return 'end';
      let firstC = a;
      while (firstC < b && !isCons(script[firstC])) firstC++;
      let startTo = firstC;
      while (startTo + 1 < b && script[startTo + 1] === script[firstC]) startTo++;
      while (startTo + 1 < b && (VOWELS.has(script[startTo + 1]) || MADD.has(script[startTo + 1]))) startTo++;
      if (pos <= startTo) return 'start';
      return 'interior';
    };
    const add = (path: 'char' | 'worker', category: ItemCategory, wi: number, pos: number, state: string, extra: any = {}) => {
      if (wi < 0 || wi >= nT) {
        rows.push({ path, category, zone: 'basmala', dep: 'independent', rule: 'basmala', boundaryState: 'n/a', cls: 'n/a', position: 'n/a', judgment: state, ...extra });
        return;
      }
      const zone = zoneOf(wi, pos);
      const before = zone === 'end' ? byId.get(ids[wi]) ?? null : null;
      const after = zone === 'start' && wi > 0 ? byId.get(ids[wi - 1]) ?? null : null;
      // كلمةٌ أولى في التسجيل: حدُّها السابق هو بدايةُ التسجيل، فهو محسوم
      const startOfRecording = zone === 'start' && wi === 0;
      const d = itemDependency(category, zone, before, after);
      judgedToday.add(d.rule);
      const bnd = before ?? after;
      const bIdx = zone === 'end' ? wi : wi - 1;
      rows.push({
        path,
        category,
        zone: startOfRecording ? 'recordingStart' : zone,
        rule: d.rule,
        dep: startOfRecording ? 'independent' : d.dep,
        pending: d.pending ?? null,
        boundary: bnd?.id ?? null,
        cls: bnd ? bnd.ending : 'n/a',
        position: bnd ? (bIdx === nT - 1 ? 'recordingEnd' : bnd.position) : 'n/a',
        boundaryState: bnd ? stateAt(bIdx) : 'n/a',
        judgment: state,
        ...extra,
      });
    };
    for (const f of r.flags ?? []) {
      if (f.pos < (r.head ?? 0)) continue;
      add('worker', f.kind, f.word - opt, f.pos, 'error', { sure: !!f.sure });
    }
    for (const s of r.sites ?? []) add('char', ('site:' + s.name) as ItemCategory, s.w, s.to, s.state, { verdict: s.verdict });
    for (const e of r.emphasis ?? []) add('char', 'emphasis', e.w, e.pos, e.state, { verdict: e.verdict });
  }
  const shown = rows;
  if (process.env.BOUNDARY_ROWS) writeFileSync(process.env.BOUNDARY_ROWS, JSON.stringify(rows)); // للفحص اليدويّ فقط
  const dependent = shown.filter((x) => x.dep !== 'independent');
  // آخرُ التسجيل وقفٌ لا محالة فهو محسوم؛ وما سواه لا حدَّ محسومٌ فيه بمعنى المواصفة (٧٫٢):
  // وقفاتُ العامل وافتراضُ الوقف آخرَ الآية والوصلِ داخلَها كلُّها غيرُ مُتحقَّقٍ منها
  const atRecordingEnd = dependent.filter((x) => x.boundaryState === 'recordingEnd');
  const undecided = dependent.filter((x) => x.boundaryState !== 'recordingEnd');
  const tab = (key: string, xs = undecided) => {
    const m: Record<string, { n: number; pctOfShown: number }> = {};
    for (const x of xs) m[x[key]] = { n: (m[x[key]]?.n ?? 0) + 1, pctOfShown: 0 };
    for (const k in m) m[k].pctOfShown = Math.round((m[k].n / shown.length) * 10000) / 100;
    return Object.fromEntries(Object.entries(m).sort((a, b) => b[1].n - a[1].n));
  };
  return {
    recordings,
    wordIdMismatches: idMismatch,
    skippedRecordings: skipped,
    shown: shown.length,
    shownByJudgment: count(shown.map((x) => x.judgment)),
    shownByPath: count(shown.map((x) => x.path)),
    dependentAll: dependent.length,
    dependentAtRecordingEnd: atRecordingEnd.length,
    dependentOnUndecided: undecided.length,
    undecidedByJudgment: count(undecided.map((x) => x.judgment)),
    fallbackPath: fb,
    pct: Math.round((undecided.length / shown.length) * 10000) / 100,
    errorsOnly: { shown: shown.filter((x) => x.judgment === 'error').length, dependent: undecided.filter((x) => x.judgment === 'error').length },
    byDependency: tab('dep'),
    byRule: tab('rule'),
    byCategory: tab('category'),
    byClass: tab('cls'),
    byPosition: tab('position'),
    byPath: tab('path'),
    byMainState: tab('boundaryState'),
    byZone: tab('zone', shown),
    pendingSpecialist: tab('pending'),
    crossPathState: (() => {
      const m: Record<string, number> = {};
      for (const x of undecided) m[`${x.path}|${x.boundaryState}`] = (m[`${x.path}|${x.boundaryState}`] ?? 0) + 1;
      return m;
    })(),
  };
}
