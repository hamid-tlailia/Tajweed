/**
 * EXPERIMENTAL (branch claude/context-gap-experiment): regression tests for
 * the context-aware gap rule (Stage 2) and its narrow corrections.
 *
 * Every check here sends gapCtx (or the undecided boundaries that come from
 * it); the other suites never do, so their passing says nothing about it.
 *
 *   A  the boundary context read from the Uthmani text (gap-context.ts)
 *   B  invalid or mismatched context input (worker validGapCtx, harakat.ts)
 *   C  the worker's boundary decision, on made-up frames
 *   D  double evaluation and withheld findings, on stored frames of expert
 *      recordings (scripts/fixtures/gap-context-frames.json: derived model
 *      frames only, no audio; main = main's own worker on the same frames)
 *   E  the alignment fallback (measureRules) at undecided boundaries
 *   F  withheld findings never reach the result
 *   G  the character-level path at undecided boundaries
 *   H  repeated runs give the same output
 *
 * No recording of the app owner's voice is used anywhere in this file.
 * Run: npm run test:gap-context
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';
import {
  gapContextOf,
  gapContexts,
  holdIqlabGhunnaAtUndecided,
  undecidedBoundaries,
  type GapContext,
} from '../src/lib/gap-context';
import { measureRules, judgeSite } from '../src/lib/tajweed-acoustics';
import { analyzeWords } from '../src/lib/tajweed';
import { buildTarget, stripSurahBasmala } from '../src/lib/quran';
import { harakatRequestFor, LAHN_JALIY, type HarakatFlag } from '../src/lib/harakat';
import { runAlignment } from '../src/lib/alignment';
import { ctcForcedAlign } from '../src/lib/char-align';
import { findRuleSites, measureSites } from '../src/lib/rule-measure';
import type { SurahData } from '../src/lib/types';

let fail = 0;
let total = 0;
const check = (name: string, ok: boolean, info = '') => {
  total++;
  if (!ok) fail++;
  console.log(`${ok ? '✔' : '✘'} ${name}${info ? `  →  ${info}` : ''}`);
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const sorted = (a: number[]) => [...a].sort((x, y) => x - y);

// public files for code that fetches them (harakat.ts, corpus.ts)
(globalThis as any).fetch = async (u: string) => {
  const f = path.join('public', String(u));
  if (!fs.existsSync(f)) return { ok: false, json: async () => null } as any;
  return { ok: true, json: async () => JSON.parse(fs.readFileSync(f, 'utf8')) } as any;
};

const quran = JSON.parse(fs.readFileSync('public/quran.json', 'utf8'));
const surah = (id: number): SurahData => {
  const s = quran.surahs.find((x: any) => x.id === id);
  return stripSurahBasmala({
    id: s.id,
    meta: { id: s.id, name: s.name, englishName: '', englishNameTranslation: '', revelationType: '', numberOfAyahs: s.ayahs.length },
    ayahs: s.ayahs.map((a: any) => ({ number: a.n, numberInSurah: a.n, text: a.text })),
  } as SurahData);
};
const ayahWords = (sid: number, n: number): string[] => buildTarget(surah(sid), 'ayah', n).words.map((w) => w.word);

// The branch's worker, as in test-hidden-stop.ts (no model: check() only reads frames).
const wctx: any = { importScripts: () => {}, ort: { env: { wasm: {} } }, self: {}, navigator: {}, postMessage: () => {} };
vm.createContext(wctx);
vm.runInContext(fs.readFileSync('public/tajweed-worker.js', 'utf8') + '\n;globalThis.__t = { check, validGapCtx, ID };', wctx);
const { check: wcheck, validGapCtx, ID } = wctx.__t;
const run = (heard: any, req: any, gapCtx: unknown = null) =>
  JSON.parse(JSON.stringify(wcheck(heard, req.script, req.words, req.ends, req.judge, req.optional, false, null, 0.35, req.rules, gapCtx)));

// ---------- stored frames
const fx = JSON.parse(fs.readFileSync('scripts/fixtures/gap-context-frames.json', 'utf8'));
const raw = (s: string) => { const b = zlib.inflateRawSync(Buffer.from(s, 'base64')); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const heardOf = (c: any) => {
  const f = c.frames;
  return {
    lp: Float32Array.from(new Int16Array(raw(f.lp)), (v) => v / 100), T: f.T, V: f.V,
    taf: f.taf ? new Float32Array(raw(f.taf)) : null,
    rowTime: Array.from(new Float32Array(raw(f.rowTime))), loud: Array.from(new Float32Array(raw(f.loud))),
    energy: Array.from(new Float32Array(raw(f.energy))), band: f.band,
  };
};
const cases: Record<string, any> = {};
for (const c of fx.cases) cases[c.id] = c;
const fkey = (f: any) => `${f.word}:${f.pos}:${f.kind}`;

async function main() {
  // ════════════════════════════════════════════════════════════════════
  console.log('\n════════ A) السياق من النص ════════');
  {
    const w108 = ayahWords(108, 1), w67 = ayahWords(67, 13), w66 = ayahWords(66, 3), w23 = ayahWords(23, 18);
    check('A1 108:1 «إِنَّاۤ أَعۡطَیۡنَـٰكَ» منفصل', gapContextOf(w108[0], w108[1]) === 'munfasil', `${w108[0]} ${w108[1]}`);
    const i67 = w67.findIndex((w) => w.startsWith('بِهِۦۤ'));
    check('A2 67:13 «بِهِۦۤۖ إِنَّهُۥ» صلة كبرى (مع علامة الوقف)', i67 >= 0 && gapContextOf(w67[i67], w67[i67 + 1]) === 'silah', `${w67[i67]} ${w67[i67 + 1]}`);
    const i66 = w66.indexOf('عَنۢ');
    check('A3 66:3 «عَنۢ بَعۡضࣲۖ» إقلاب النون', i66 === 16 && gapContextOf(w66[16], w66[17]) === 'iqlab-nun', `${w66[16]} ${w66[17]}`);
    const g23 = gapContexts(w23);
    check('A4 23:18 «مَاۤءَۢ بِقَدَرࣲ» و«ذَهَابِۭ بِهِۦ» إقلاب التنوين', g23[3] === 'iqlab-tanween' && g23[10] === 'iqlab-tanween', `${w23[3]} / ${w23[10]}`);
    const i5 = i67 + 1; // «إِنَّهُۥ» then «عَلِیمُۢ»
    check('A5 «إِنَّهُۥ عَلِیمُۢ» صلة صغرى (التالية بلا همزة): لا سياق', i5 >= 0 && gapContextOf(w67[i5], w67[i5 + 1]) === null, `${w67[i5]} ${w67[i5 + 1]}`);
    const pair = [w108[0], w108[1]];
    check('A6 حدٌّ بين آيتين لا سياق له', same(gapContexts(pair, [1, 2]), [null, null]) && same(gapContexts(pair), ['munfasil', null]));
    // lafdh al-jalala before the stop (Maher 31:21 word 6; Alafasy 58:8 words 24 and 32)
    const j1 = ayahWords(31, 21), j2 = ayahWords(58, 8);
    check('A7 لفظ الجلالة قبل الوقف: لا سياق', [[j1, 6], [j2, 24], [j2, 32]].every(([ws, i]: any) => gapContextOf(ws[i], ws[i + 1]) === null),
      `${j1[6]} ${j1[7]} / ${j2[24]} ${j2[25]} / ${j2[32]} ${j2[33]}`);
    const count: Record<string, number> = { munfasil: 0, silah: 0, 'iqlab-nun': 0, 'iqlab-tanween': 0 };
    for (const s of quran.surahs) for (const a of s.ayahs) {
      for (const g of gapContexts(ayahWords(s.id, a.n))) if (g) count[g]++;
    }
    check('A8 العدّ في القرآن كله: 2659 منفصل، 321 صلة، 199 إقلاب نون، 292 إقلاب تنوين',
      count.munfasil === 2659 && count.silah === 321 && count['iqlab-nun'] === 199 && count['iqlab-tanween'] === 292, JSON.stringify(count));
  }

  // ════════════════════════════════════════════════════════════════════
  console.log('\n════════ B) صحة المدخل ════════');
  {
    const c = cases['ahmed_ibn_ali_al_ajamy-64-10'];
    const h = heardOf(c);
    const plain = run(h, c.req, null);
    check('B0 بلا gapCtx: الفرع يطابق main بايتًا بايتًا', same(plain, c.main));
    const bad: [string, unknown][] = [
      ['B1 gapCtx ليس مصفوفة', 'munfasil'],
      ['B2 طولٌ لا يساوي عدد الكلمات', c.gapCtx.slice(1)],
      ['B3 وسمٌ غير معروف', c.gapCtx.map((g: GapContext, i: number) => (i === 3 ? 'foo' : g))],
    ];
    for (const [name, g] of bad) {
      const r = run(h, c.req, g);
      check(`${name}: يُهمل والنتيجة مطابقة لـmain، بلا الحقول الثلاثة`, same(r, c.main) && !('uncertain' in r) && !('withheld' in r) && !('boundaries' in r));
    }
    check('B1b validGapCtx يردّ null لما ليس مصفوفة أو طولُه خطأ أو فيه وسمٌ مجهول',
      validGapCtx(null, c.req.words) === null && validGapCtx({}, c.req.words) === null && validGapCtx([null], c.req.words) === null);
    const r4 = run(h, c.req, c.req.words.map(() => null));
    const s4 = { ...r4 }; delete s4.uncertain; delete s4.boundaries; delete s4.withheld;
    check('B4 مصفوفةٌ كلّها null: النتيجة مطابقة لـmain، وuncertain = [] وwithheld = []', same(s4, c.main) && same(r4.uncertain, []) && same(r4.withheld, []));
    // B5/B6: the request the app builds
    const t67 = buildTarget(surah(67), 'ayah', 13);
    const req67: any = await harakatRequestFor(t67, '');
    check('B5a طلبٌ تطابق كلماتُه الهدف يحمل gapCtx بطوله', !!req67 && Array.isArray(req67.gapCtx) && req67.gapCtx.length === req67.words.length);
    const short = { ...t67, words: t67.words.slice(0, -1) };
    const reqShort: any = await harakatRequestFor(short as any, '');
    check('B5 طلبٌ لا تتطابق كلماتُه مع الهدف: لا يُرفق gapCtx', !reqShort || reqShort.gapCtx === undefined, reqShort ? `words ${reqShort.words.length} / target ${short.words.length}` : 'no request');
    const t1 = buildTarget(surah(67), 'ayah', 1);
    const req1: any = await harakatRequestFor(t1, '');
    const opt = req1?.optional ?? 0;
    check('B6 بسملةٌ اختيارية قبل الآية: gapCtx يبدأ بـnull بعددها', !!req1 && opt > 0 && req1.gapCtx.slice(0, opt).every((g: unknown) => g === null) && req1.gapCtx.length === req1.words.length, `optional=${opt}`);
    // B7: an ordinary boundary wrongly labelled munfasil
    for (const id of ['Maher_AlMuaiqly-57-23', 'hani_rifai-57-2']) {
      const k = cases[id];
      const g = k.gapCtx.slice(); g[k.stage1Waqf] = 'munfasil';
      const r = run(heardOf(k), k.req, g);
      const mainKeys = new Set(k.main.flags.map(fkey));
      check(`B7 حدٌّ عاديٌّ وُسم خطأً «منفصل» (${id}): لا وقفَ مؤكدٌ جديد ولا خطأٌ جديد`,
        r.pauses.every((p: number) => k.main.pauses.includes(p)) && same(sorted([...r.pauses, ...r.uncertain]), sorted(k.main.pauses)) && r.flags.every((f: any) => mainKeys.has(fkey(f))),
        `pauses ${JSON.stringify(r.pauses)} uncertain ${JSON.stringify(r.uncertain)}`);
    }
  }

  // ════════════════════════════════════════════════════════════════════
  console.log('\n════════ C) القرار عند الحدّ (إطاراتٌ مصنوعة) ════════');
  {
    // Made-up frames: each symbol two frames, then a blank; silence before
    // and after, and `gap` silent blank frames after word k.
    const base = cases['Maher_AlMuaiqly-42-24'].req;
    const V = 43;
    const make = (k: number, gap: number) => {
      const rows: number[] = [], loud: number[] = [], energy: number[] = [];
      const push = (id: number, n: number, sound: boolean) => { for (let i = 0; i < n; i++) { rows.push(id); loud.push(sound ? 1 : 0); energy.push(sound ? 0 : -60); } };
      const syms = [...base.script];
      push(0, 60, false);
      base.words.forEach(([a, b]: [number, number], w: number) => {
        for (let p = a; p < b; p++) { push(ID.get(syms[p]), 2, true); push(0, 1, true); }
        if (w === k) push(0, gap, false);
      });
      push(0, 60, false);
      const T = rows.length, lp = new Float32Array(T * V).fill(-20);
      rows.forEach((id, t) => { lp[t * V + id] = 0; });
      return { lp, T, V, taf: null, rowTime: rows.map((_, t) => t * 0.02), loud, energy, band: null };
    };
    const k = 10;
    const g = base.words.map(() => null) as GapContext[];
    g[k] = 'munfasil';
    const bnd = (r: any) => (r.boundaries ?? []).find((b: any) => b.prev === k);
    {
      const r = run(make(k, 20), base, g);
      check('C1 سياقٌ مستهدف وفجوةٌ قديمة فقط: غير محسوم وليس في pauses', r.uncertain.includes(k) && !r.pauses.includes(k) && bnd(r)?.cls === 'uncertain' && bnd(r)?.source === 'legacy', JSON.stringify(bnd(r)?.cls));
      const m = run(make(k, 20), base, null);
      check('C1b والإطاراتُ نفسها بلا gapCtx: وقفٌ كما في main', m.pauses.includes(k));
    }
    {
      const r = run(make(k, 40), base, g);
      check('C2 سياقٌ مستهدف وسكونٌ مخفيّ: وقفٌ مؤكد مصدره hidden', r.pauses.includes(k) && !r.uncertain.includes(k) && bnd(r)?.cls === 'waqf' && bnd(r)?.source === 'hidden');
    }
    {
      const r = run(make(k, 20), base, base.words.map(() => null));
      const m = run(make(k, 20), base, null);
      check('C3 سياقٌ عاديّ وفجوةٌ قديمة: وقفٌ مؤكد كما في main', r.pauses.includes(k) && m.pauses.includes(k) && bnd(r)?.cls === 'waqf' && bnd(r)?.source === 'legacy');
    }
    {
      const r = run(make(k, 0), base, g);
      check('C4 لا فجوة: وصل', !r.pauses.includes(k) && !r.uncertain.includes(k) && bnd(r)?.cls === 'wasl');
    }
    {
      // word k+1 carries no frames of its own: the boundary jumps from k to k+2
      const req = { ...base, words: base.words.map((w: [number, number], i: number) => (i === k + 1 ? [-1, -1] : w)) };
      const r = run(make(k, 20), req, g);
      const b = (r.boundaries ?? []).find((x: any) => x.prev === k);
      check('C5 الحدّ يقفز كلمة: السياق null والسلوك كما في main', b?.next === k + 2 && b?.ctx === null && b?.cls === 'waqf' && r.pauses.includes(k), JSON.stringify({ next: b?.next, ctx: b?.ctx, cls: b?.cls }));
    }
  }

  // ════════════════════════════════════════════════════════════════════
  console.log('\n════════ D) التقييم المزدوج (أزمنةٌ محفوظة لتسجيلات المتقنين) ════════');
  const results: Record<string, any> = {};
  for (const c of fx.cases) {
    const h = heardOf(c);
    const plain = run(h, c.req, null);
    const r = run(h, c.req, c.gapCtx);
    results[c.id] = r;
    const u: number[] = r.uncertain ?? [];
    const near = new Set<number>();
    for (const b of r.boundaries) if (u.includes(b.prev)) { near.add(b.prev); near.add(b.next); }
    const waqfHeld = r.withheld.filter((x: any) => x.reading === 'waqf').map((x: any) => fkey(x.flag));
    const lhs = sorted([...r.pauses, ...u]);
    const ok =
      same(plain, c.main) &&                                                       // no gapCtx = main
      same(lhs, sorted(c.main.pauses)) &&                                           // (a)
      r.pauses.every((p: number) => c.main.pauses.includes(p)) &&                   // (b)
      same([...r.flags.map(fkey), ...waqfHeld].sort(), c.main.flags.map(fkey).sort()) && // (c)
      r.withheld.every((x: any) => near.has(x.flag.word) && u.includes(x.boundary)) && // (d)
      ['judged', 'letters', 'fit', 'skipped', 'snr', 'narrow', 'noisy', 'band', 'times'].every((k) => same(r[k], c.main[k])) && // (e)
      same(r.flags.filter((f: any) => !near.has(f.word)), c.main.flags.filter((f: any) => !near.has(f.word))); // D8
    check(`D ${c.reciter} ${c.ref}: (أ)–(هـ) وD8`, ok, `main ${JSON.stringify(c.main.pauses)} → pauses ${JSON.stringify(r.pauses)} uncertain ${JSON.stringify(u)} withheld ${r.withheld.length}`);
  }
  const R = (id: string) => results[id];
  const bOf = (id: string, p: number) => R(id).boundaries.find((b: any) => b.prev === p);
  check('D1 منفصل، العجمي 64:10: الحدّ 3 غير محسوم ولا محجوب',
    same(R('ahmed_ibn_ali_al_ajamy-64-10').uncertain, [3]) && bOf('ahmed_ibn_ali_al_ajamy-64-10', 3).ctx === 'munfasil' && R('ahmed_ibn_ali_al_ajamy-64-10').withheld.length === 0);
  {
    const r = R('abu_bakr_ash-shaatree-67-13');
    check('D2 صلة، الشاطري 67:13: محجوبٌ واحد «مدّ» على قراءة الوصل، ولا يظهر',
      same(r.uncertain, [4]) && r.withheld.length === 1 && r.withheld[0].reading === 'wasl' && r.withheld[0].flag.kind === 'madd' && !r.flags.some((f: any) => fkey(f) === fkey(r.withheld[0].flag)));
  }
  check('D3 صلة، العفاسي 29:19 وماهر 42:33: 1 و2 محجوبة على قراءة الوصل',
    R('Alafasy-29-19').withheld.length === 1 && R('Maher_AlMuaiqly-42-33').withheld.length === 2 &&
    [...R('Alafasy-29-19').withheld, ...R('Maher_AlMuaiqly-42-33').withheld].every((x: any) => x.reading === 'wasl'));
  {
    const r = R('hani_rifai-66-3');
    check('D4 إقلاب النون، هاني 66:3: الحدّ 16 غير محسوم، ومحجوبٌ واحد «ربما»',
      r.uncertain.includes(16) && bOf('hani_rifai-66-3', 16).ctx === 'iqlab-nun' && r.withheld.length === 1 && r.withheld[0].flag.sure === false);
  }
  check('D5 إقلاب التنوين (تلاوات متقنين بدل تسجيلك): ماهر 42:24 الحدّ 19، هاني 64:4 الحدّ 11، ماهر 42:22 الحدّ 6 غير محسومة',
    same(R('Maher_AlMuaiqly-42-24').uncertain, [19]) && bOf('Maher_AlMuaiqly-42-24', 19).ctx === 'iqlab-tanween' &&
    same(R('hani_rifai-64-4').uncertain, [11]) && bOf('hani_rifai-64-4', 11).ctx === 'iqlab-tanween' &&
    same(R('Maher_AlMuaiqly-42-22').uncertain, [6]) && bOf('Maher_AlMuaiqly-42-22', 6).ctx === 'iqlab-tanween');
  {
    // every confirmed stop of main at a default-context boundary stays confirmed
    let kept = 0, all = 0;
    for (const c of fx.cases) for (const p of c.main.pauses) {
      const b = results[c.id].boundaries.find((x: any) => x.prev === p);
      if (b && b.ctx === null) { all++; if (results[c.id].pauses.includes(p)) kept++; }
    }
    check('D6 لفظ الجلالة (ماهر 31:21 الحدّ 6، العفاسي 58:8 الحدّان 24 و32) يبقى وقفًا مؤكدًا',
      R('Maher_AlMuaiqly-31-21').pauses.includes(6) && R('Alafasy-58-8').pauses.includes(24) && R('Alafasy-58-8').pauses.includes(32));
    check(`D6b كل وقفٍ لـmain في سياقٍ عاديّ يبقى مؤكدًا (${kept}/${all})`, kept === all && all > 0);
  }
  {
    const s1 = fx.cases.filter((c: any) => c.stage1Waqf != null);
    const ok = s1.every((c: any) => results[c.id].pauses.includes(c.stage1Waqf) && bOf(c.id, c.stage1Waqf).cls === 'waqf');
    check(`D7 حالات الوقف الـ${s1.length} من المرحلة الأولى: كلها وقفٌ مؤكد`, ok && s1.length === 11);
    check('D7b وقفٌ في سياقٍ مستهدف بالسكون المخفيّ يبقى مؤكدًا (عبد الباسط 58:1 الحدّ 17، ماهر 42:24 الحدّ 17)',
      bOf('abdul_basit-58-1', 17).cls === 'waqf' && bOf('abdul_basit-58-1', 17).source === 'hidden' && bOf('abdul_basit-58-1', 17).ctx === 'munfasil' &&
      bOf('Maher_AlMuaiqly-42-24', 17).cls === 'waqf' && bOf('Maher_AlMuaiqly-42-24', 17).source === 'hidden' && bOf('Maher_AlMuaiqly-42-24', 17).ctx === 'silah');
  }

  // ════════════════════════════════════════════════════════════════════
  console.log('\n════════ E) المسار الاحتياطي (measureRules) ════════');
  // Made-up audio for 23:18: a tone per word. Only the code path is under test.
  const w23 = ayahWords(23, 18);
  const tjs = analyzeWords(w23, 'hafs', 'tartil');
  const sr = 16000, wl = 600, gp = 300;
  const x = new Float32Array(Math.round((w23.length * (wl + gp) + 500) * sr / 1000));
  let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff - 0.5; };
  for (let i = 0; i < x.length; i++) x[i] = rnd() * 1e-3;
  const aw = w23.map((w, i) => {
    const s = i * (wl + gp) + 200;
    for (let t = Math.round(s * sr / 1000); t < Math.round((s + wl) * sr / 1000); t++) x[t] += 0.3 * Math.sin(2 * Math.PI * 180 * t / sr) + rnd() * 0.05;
    return { word: w, startMs: s, endMs: s + wl, status: 'ok', textHeard: true } as any;
  });
  const last = aw.length - 1;
  const mr = (stops: number[], undecided?: Map<number, GapContext>) =>
    measureRules(x, aw, tjs, { tempoScale: 1, audioQuality: 'good', stops: new Set([...stops, last]), ...(undecided ? { undecided } : {}) });
  const rowKey = (m: any) => `${m.index}:${m.rule}`;
  {
    const a = mr([3, 10]), b = mr([]);
    const diff = [...a.filter((m) => !b.some((n) => same(m, n))), ...b.filter((n) => !a.some((m) => same(m, n)))].map(rowKey);
    check('E1 stops الفرع ثم main: يختلفان في سطر القلقلة الكبرى لـ«ذَهَابِۭ» فقط', same(diff, ['10:qalqala']), JSON.stringify(diff));
    const all = [...a, ...b, ...mr([3, 10], new Map([[3, 'iqlab-tanween'], [10, 'iqlab-tanween']]))];
    check('E2 كل مخرجات measureRules «ok» أو «unknown» فقط', all.every((m) => m.verdict === 'ok' || m.verdict === 'unknown'));
  }
  {
    const und = new Map<number, GapContext>([[3, 'iqlab-tanween'], [10, 'iqlab-tanween']]);
    const before = mr([3, 10]), after = mr([3, 10], und);
    const g3b = before.find((m) => m.index === 3 && m.rule === 'ghunna'), g3a = after.find((m) => m.index === 3 && m.rule === 'ghunna');
    check('E4a غُنّة الإقلاب في «مَاۤءَۢ» عند حدٍّ غير محسوم: لا تُؤكَّد (ok ← unknown)', g3b?.verdict === 'ok' && g3a?.verdict === 'unknown', `${g3b?.verdict} → ${g3a?.verdict}`);
    check('E4b القلقلة الكبرى في «ذَهَابِۭ» عند حدٍّ غير محسوم: لا تُقاس ولو عُدّ وقفًا', !!before.find((m) => m.index === 10 && m.rule === 'qalqala') && !after.find((m) => m.index === 10 && m.rule === 'qalqala'));
    const rest = (l: any[]) => l.filter((m) => !(m.index === 3 && m.rule === 'ghunna') && !(m.index === 10 && m.rule === 'qalqala'));
    check('E4c وما سوى هذين السطرين مطابقٌ تمامًا', same(rest(before), rest(after)));
    const mun = mr([3, 10], new Map<number, GapContext>([[3, 'munfasil']]));
    check('E5 حدٌّ غير محسوم في غير الإقلاب: الغُنّة كما هي، والقلقلة الكبرى تُترك وحدها',
      same(mun.find((m) => m.index === 3 && m.rule === 'ghunna'), g3b) && same(mun.filter((m) => m.index !== 3), before.filter((m) => m.index !== 3)));
    check('E6 بلا قائمة، أو بقائمةٍ فارغة: مطابقٌ لما قبل التصحيح', same(mr([3, 10], new Map()), before) && same(mr([]), mr([], undefined)));
  }
  // E3 + E7: runAlignment itself, with a harakat result that has no char sites
  const t23 = buildTarget(surah(23), 'ayah', 18);
  const asr: any = {
    text: w23.join(' '), raw: w23.join(' '), regions: [], extras: [], confidence: 0.95, frames: 100,
    words: w23.map((w, i) => ({ text: w, start: (i * (wl + gp) + 200) / 1000, end: (i * (wl + gp) + 200 + wl) / 1000, conf: 0.95 })),
  };
  const opts: any = { tau: 0.8, modelSize: 'tiny', target: t23, tempo: 'tartil', fast: false, harakatCheck: true, ayahText: '', riwayah: 'hafs' };
  const outcome = (extra: any = {}) => ({ flags: [], judged: 30, letters: 40, pauses: [], fit: 0.05, offset: 0, narrow: false, noisy: false, ...extra });
  const und23 = { uncertain: [3, 10], boundaries: [{ prev: 3, next: 4, ctx: 'iqlab-tanween', cls: 'uncertain' }, { prev: 10, next: 11, ctx: 'iqlab-tanween', cls: 'uncertain' }] };
  // createdAt is the wall clock; everything else must match exactly
  const align = async (h: any) => {
    const r = JSON.parse(JSON.stringify(await runAlignment({ samples: x, demo: false, asr, harakat: h }, opts, { stage: () => {} })));
    delete r.createdAt;
    return r;
  };
  const plainA = await align(outcome());
  const undA = await align(outcome({ ...und23, withheld: [] }));
  {
    const rc = (r: any) => (r.ruleChecks ?? []).map((m: any) => `${m.index}:${m.rule}:${m.verdict}`);
    check('E7 runAlignment ← measureRules: غُنّة «مَاۤءَۢ» ok بلا حدٍّ معلّق وunknown معه، والباقي كما هو',
      rc(plainA).includes('3:ghunna:ok') && rc(undA).includes('3:ghunna:unknown') &&
      same(rc(plainA).filter((s: string) => !s.startsWith('3:ghunna')), rc(undA).filter((s: string) => !s.startsWith('3:ghunna'))), rc(undA).join(' '));
  }

  // ════════════════════════════════════════════════════════════════════
  console.log('\n════════ F) منع تسرّب المحجوب ════════');
  {
    const jaliyKind = [...LAHN_JALIY][0];
    const marker = 'WITHHELD-MARKER-7f3a';
    const fl: HarakatFlag & { note?: string } = { word: 4, pos: 20, kind: jaliyKind, llr: 9, sure: true, letter: 'ق', want: 'َ', heard: '', note: marker };
    const held = [{ boundary: 3, reading: 'waqf', flag: fl }, { boundary: 3, reading: 'wasl', flag: { ...fl, pos: 0, word: 0 } }];
    const withHeld = await align(outcome({ ...und23, withheld: held }));
    const shown = await align(outcome({ ...und23, withheld: [], flags: [fl] }));
    const js = JSON.stringify(withHeld);
    check('F1 عنصرٌ محجوب «مؤكد» من اللحن الجليّ: لا يرد في lahn، وjaliy = 0، ونصّه غائب',
      !js.includes(marker) && withHeld.harakat?.jaliy === 0 && !(withHeld.words?.[4]?.lahn?.length));
    check('F1b والعنصرُ نفسه في flags يظهر (فالاختبار يرى الظهور لو وقع)', shown.harakat?.jaliy === 1 && (shown.words?.[4]?.lahn?.length ?? 0) > 0);
    check('F1c الدرجة لا تتغيّر بالمحجوب', withHeld.overallScore === undA.overallScore, `${withHeld.overallScore} / ${undA.overallScore}`);
    const EIGHT = ['judged', 'letters', 'jaliy', 'vowels', 'fit', 'narrow', 'noisy', 'skipped'];
    check('F2 مفاتيح harakatSummary من الثمانية المعروفة وحدها، وليس منها الحقول التجريبية',
      Object.keys(withHeld.harakat).every((k) => EIGHT.includes(k)) && !['withheld', 'uncertain', 'boundaries'].some((k) => k in withHeld.harakat), Object.keys(withHeld.harakat).join(','));
    check('F4 عنصران محجوبان (على الوقف عند الكلمة 4، وعلى الوصل عند أوّل حرف) لا يغيّران شيئًا في النتيجة', same(withHeld, undA));
    // F3: where the experimental fields can be read at all
    const files: string[] = [];
    const walk = (d: string) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(ts|tsx|js)$/.test(e.name)) files.push(p); } };
    walk('src'); for (const f of fs.readdirSync('public')) if (f.endsWith('.js')) files.push(path.join('public', f));
    const hits = (re: RegExp) => files.filter((f) => re.test(fs.readFileSync(f, 'utf8'))).map((f) => f.replace(/\\/g, '/')).sort();
    check('F3a «withheld» لا يرد إلا في العامل وharakat.ts', same(hits(/withheld/), ['public/tajweed-worker.js', 'src/lib/harakat.ts']), hits(/withheld/).join(', '));
    const readers = hits(/\.(uncertain|boundaries)\b|\b(uncertain|boundaries)\s*[:?]/);
    check('F3b الحقلان uncertain وboundaries لا يُقرآن إلا في العامل وharakat.ts وgap-context.ts',
      same(readers, ['public/tajweed-worker.js', 'src/lib/gap-context.ts', 'src/lib/harakat.ts']), readers.join(', '));
  }

  // ════════════════════════════════════════════════════════════════════
  console.log('\n════════ G) طبقة الحرف عند الحدود غير المحسومة ════════');
  {
    let mund = 0, mundBad = 0, held = 0, heldOk = 0, otherSame = true, iqlabSites = 0;
    const iqlabCases = ['hani_rifai-66-3', 'Maher_AlMuaiqly-42-24', 'hani_rifai-64-4', 'Maher_AlMuaiqly-42-22'];
    for (const c of fx.cases) {
      const h = heardOf(c);
      const al = ctcForcedAlign(h.lp, h.T, h.V, c.req.script, { stepMs: 20, startMs: 0 });
      if (!al || al.fit > 0.35) continue;
      const sites = findRuleSites(c.req.script, c.req.words, c.req.optional);
      const m = measureSites(al, sites, { words: c.req.words, script: c.req.script });
      if (!m) continue;
      const und = undecidedBoundaries(results[c.id]);
      // G1: madd munfasil/silah sites are never accused
      for (const s of m.measures) if (s.kind === 'madd' && s.munfasil) { mund++; const v = judgeSite(s).verdict; if (v !== 'ok' && v !== 'unknown') mundBad++; }
      const before = JSON.parse(JSON.stringify(m.measures));
      const n = holdIqlabGhunnaAtUndecided(m.measures, und, c.req.words, c.req.optional);
      held += n;
      m.measures.forEach((s: any, i: number) => {
        const changed = !same(s, before[i]);
        if (changed) {
          const ctx = und.get(s.wordIndex + c.req.optional);
          const ok = s.kind === 'ghunna' && (ctx === 'iqlab-nun' || ctx === 'iqlab-tanween') && s.to === c.req.words[s.wordIndex + c.req.optional][1] - 1 && judgeSite(s).verdict === 'unknown';
          if (ok) heldOk++;
          else otherSame = false;
        }
      });
      if (iqlabCases.includes(c.id)) for (const [w, ctx] of und) if (ctx === 'iqlab-nun' || ctx === 'iqlab-tanween') {
        const s = m.measures.find((x: any) => x.kind === 'ghunna' && x.wordIndex + c.req.optional === w && x.to === c.req.words[w][1] - 1);
        if (s) { iqlabSites++; if (judgeSite(s).verdict !== 'unknown') otherSame = false; }
      }
    }
    check(`G1 مدّ المنفصل والصلة (${mund} موضعًا): «ok» أو «unknown» دائمًا`, mund > 0 && mundBad === 0);
    check(`G2 غُنّة الإقلاب عند حدٍّ غير محسوم: «unknown» (${iqlabSites} موضعًا في 4 تلاوات، عُلّم منها ${held})`, iqlabSites >= 4 && held === heldOk && otherSame);
    // G3: the hold itself, on its own
    const ms: any[] = [
      { kind: 'ghunna', name: 'ikhfa-shafawi', wordIndex: 3, from: 37, to: 39, atPause: false },
      { kind: 'ghunna', name: 'ikhfa-shafawi', wordIndex: 3, from: 30, to: 31, atPause: false },  // not at the word's end
      { kind: 'ghunna', name: 'shadda-ghunna', wordIndex: 5, from: 50, to: 51, atPause: false },  // another rule
      { kind: 'madd', name: 'madd', wordIndex: 3, from: 33, to: 36, atPause: false },
      { kind: 'ghunna', name: 'ikhfa', wordIndex: 6, from: 69, to: 71, atPause: false },          // munfasil boundary
    ];
    const words: [number, number][] = Array.from({ length: 8 }, (_, i) => [i * 10 + 10, i * 10 + 20] as [number, number]);
    words[3] = [30, 40]; words[5] = [45, 60]; words[6] = [62, 72];
    const und = new Map<number, GapContext>([[3, 'iqlab-tanween'], [6, 'munfasil']]);
    const n = holdIqlabGhunnaAtUndecided(ms, und, words, 0);
    check('G3 لا يُعلَّم إلا موضعُ غُنّةٍ في آخر الكلمة عند حدّ إقلابٍ غير محسوم',
      n === 1 && ms[0].atPause === true && ms.slice(1).every((m) => m.atPause === false) && holdIqlabGhunnaAtUndecided(ms, new Map(), words, 0) === 0);
    check('G4 undecidedBoundaries: فارغةٌ بلا uncertain، وتتجاهل المدخل الفاسد',
      undecidedBoundaries(null).size === 0 && undecidedBoundaries({ flags: [] } as any).size === 0 &&
      same([...undecidedBoundaries({ uncertain: [2, 'x', -1, 5], boundaries: [{ prev: 2, ctx: 'iqlab-nun', cls: 'uncertain' }, { prev: 5, ctx: 'foo', cls: 'uncertain' }, null] })], [[2, 'iqlab-nun'], [5, null]]));
  }

  // ════════════════════════════════════════════════════════════════════
  console.log('\n════════ H) الثبات ════════');
  {
    let same2 = true;
    // every recording with an undecided boundary or a withheld finding (the slow part: ~15 s each)
    const again = fx.cases.filter((c: any) => results[c.id].uncertain.length || results[c.id].withheld.length);
    for (const c of again) if (!same(run(heardOf(c), c.req, c.gapCtx), results[c.id])) same2 = false;
    check(`H2 تشغيلٌ ثانٍ على ${again.length} تسجيلاتٍ فيها حدٌّ غير محسوم: مخرجٌ متطابق`, same2 && again.length >= 9);
    check('H2b runAlignment مرتين بالمدخل نفسه: مخرجٌ متطابق', same(await align(outcome({ ...und23, withheld: [] })), undA));
    console.log('   (H1: نتائج الاختبارات الـ26 الحالية تُقارَن بسجلّاتها قبل التعديل خارج هذا الملف)');
  }

  console.log(`\n${total - fail}/${total} ${fail ? `FAILED: ${fail}` : 'OK'}`);
  process.exit(fail ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
