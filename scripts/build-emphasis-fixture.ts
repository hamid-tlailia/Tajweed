// TAHQĪQ — بناءُ مواضع التفخيم والترقيق المحفوظة من محاذياتٍ مخزَّنة
//
//   npx tsx scripts/build-emphasis-fixture.ts <مجلَّد محاذياتٍ ومعه .f32> …
//
// كلُّ مجلَّدٍ يحوي `<id>.json` (خَرْجُ المحاذاة على مستوى الحرف) و`<id>.f32`
// (العيّناتُ الخامّة ١٦ ك.هرتز). والتصنيفُ:
//   correct  من تلاوات المتقنين — فأيُّ اتّهامٍ فيه اتّهامٌ كاذب
//   dropped  موضعٌ صرَّح صاحبُ التطبيق بأنّه تركه عمدًا
//   other    باقي مواضع التلاوات المتعمَّدة

import fs from 'node:fs';
import path from 'node:path';
import { findRaaSites, measureEmphasis, neutralVowelF2, rulersFrom } from '../src/lib/emphasis';
import { raaExpectOf } from '../src/lib/tajweed';
import type { CharAlignment } from '../src/lib/char-align';

const toAlign = (d: Record<string, any>): CharAlignment => ({
  spans: d.spans.map((s: [number, string, number, number, number]) => ({
    pos: s[0], ch: s[1], from: 0, to: 0, startMs: s[2], endMs: s[3], prob: s[4],
  })),
  stepMs: 20, frames: 0, fit: d.fit,
});

const bare = (x: string) =>
  x
    .replace(/[ً-ْٰۖ-ۭـ]/g, '')
    .replace(/[ٱآأإ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^ء-ي]/g, '');

/** ما تُرك عمدًا في تلاوات صاحب التطبيق، بتصريحه: [الكلمةُ، رقمُ الآية] */
const ERRORS: Record<string, [string, number][]> = {
  'kawthar-raa-tarqiq': [
    ['ٱلۡكَوۡثَرَ', 1],
    ['وَٱنۡحَرۡ', 2],
  ],
};

const dirs = process.argv.slice(2);
if (!dirs.length) {
  console.error('usage: build-emphasis-fixture.ts <align-dir-with-f32> …');
  process.exit(2);
}
/**
 * المسطرةُ تُجمَع لكلِّ **قارئ** لا لكلِّ ملفّ: تلاواتُ المتقنين محفوظةٌ
 * آيةً آية من تلاوةٍ واحدةٍ متّصلة، والآيةُ الواحدةُ قد لا يكون فيها ثماني
 * حركاتٍ محيَّدة. وهذا هو حالُ التلاوة الطويلة في التطبيق: صوتٌ واحدٌ
 * ومايكٌ واحد. وتلاواتُ صاحب التطبيق كلُّ ملفٍّ منها سورةٌ كاملة، فمسطرتُه
 * من ملفِّه وحده.
 */
const reciterOf = (src: string) => (/^(husary|minshawi|abdulbasit)-/.test(src) ? src.split('-')[0] : src);

type Loaded = { src: string; dir: string; d: Record<string, any>; samples: Float32Array; align: CharAlignment };
const loaded: Loaded[] = [];
for (const dir of dirs) {
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    const src = f.replace('.json', '');
    const wav = path.join(dir, `${src}.f32`);
    if (!fs.existsSync(wav)) continue;
    const d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    if ((d.textCheck && d.textCheck !== 'ok') || d.fit > 0.35) continue;
    const b = fs.readFileSync(wav);
    const samples = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4);
    loaded.push({ src, dir, d, samples, align: toAlign(d) });
  }
}
// جمعُ الحركات المحيَّدة لكلِّ قارئ
const pool: Record<string, Record<string, number[]>> = {};
for (const L of loaded) {
  const key = reciterOf(L.src);
  const by = neutralVowelF2(L.align, L.d.script, L.samples);
  const tgt = (pool[key] ??= {});
  for (const [h, v] of Object.entries(by)) (tgt[h] ??= []).push(...v);
}
const RULERS: Record<string, Record<string, number>> = {};
for (const [k, v] of Object.entries(pool)) RULERS[k] = rulersFrom(v);

const out: Record<string, unknown>[] = [];
{
  for (const { src, d, samples, align } of loaded) {
    const sites = findRaaSites(d.script, d.words, d.optional ?? 0, (wi) =>
      raaExpectOf(d.targetWords?.[wi]?.word ?? ''),
    );
    const err = ERRORS[src] ?? [];
    for (const m of measureEmphasis(align, sites, d.script, samples, 16000, RULERS[reciterOf(src)])) {
      const tw = d.targetWords?.[m.wordIndex];
      const word = tw?.word ?? '?';
      const ayah = tw?.ayah ?? 0;
      const isErr = err.some(([w, a]) => bare(w) === bare(word) && a === ayah);
      out.push({
        src,
        truth: isErr ? 'dropped' : /correct|^(husary|minshawi|abdulbasit)-/.test(src) ? 'correct' : 'other',
        word,
        ayah,
        expect: m.expect,
        sakin: m.sakin,
        haraka: m.haraka,
        f2: m.f2,
        ruler: m.ruler,
        ratio: m.ratio,
        atEnd: m.atEnd,
        verdict: m.verdict,
      });
    }
  }
}
fs.writeFileSync(
  'scripts/fixtures/emphasis-sites.json',
  JSON.stringify({
    note: 'مواضعُ راءٍ مقيسةٌ بالصيغة الثانية منسوبةً إلى مسطرة حركتها — من تلاوات الحصري والمنشاوي وعبد الباسط ومن تلاوات صاحب التطبيق',
    fields: ['src', 'truth', 'word', 'ayah', 'expect', 'sakin', 'haraka', 'f2', 'ruler', 'ratio', 'atEnd', 'verdict'],
    sites: out,
  }),
);
const n = (t: string) => out.filter((r) => r.truth === t).length;
const byKey: Record<string, number> = {};
for (const r of out) {
  const k = `${r.expect}/${r.sakin ? 'ساكنة' : 'متحرّكة'}`;
  byKey[k] = (byKey[k] ?? 0) + 1;
}
for (const [k, v] of Object.entries(RULERS)) {
  console.log(`مسطرةُ ${k}: ${Object.entries(v).map(([h, x]) => `${h}=${Math.round(x)}`).join(' ') || 'لم تتبيّن'}`);
}
console.log(`sites=${out.length} correct=${n('correct')} dropped=${n('dropped')} other=${n('other')}`);
console.log(Object.entries(byKey).map(([k, v]) => `${k}=${v}`).join(' · '));
