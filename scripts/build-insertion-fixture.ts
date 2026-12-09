// TAHQĪQ — بناءُ مواضع الفتِّ الموضعيِّ المحفوظة
//
//   npx tsx scripts/build-insertion-fixture.ts <مجلَّد المتقنين> <مجلَّد صاحب التطبيق>
//
// وكلُّ مجلَّدٍ يحوي لكلِّ تلاوة: `<id>.json` (النصُّ الصوتيُّ وحدودُ الرموز
// بالإطارات) و`<id>.fit` (بُعدُ كلِّ إطارٍ ×١٠٠، Int16) و`<id>.top` (أحسنُ
// رمزٍ يسمعه النموذجُ في كلِّ إطار، Int16).
//
// والتصنيف: correct من المتقنين (فأيُّ اتّهامٍ فيه كاذب) · dropped ما صرَّح
// صاحبُ التطبيق بتركه · other باقي مواضع تلاواته المتعمَّدة.

import fs from 'node:fs';
import { KUBRA_PAUSE_MS, findRuleSites } from '../src/lib/rule-measure';
import { siteFit } from '../src/lib/insertion';
import type { CharAlignment } from '../src/lib/char-align';

const bare = (x: string) =>
  x
    .replace(/[ً-ْٰۖ-ۭـ]/g, '')
    .replace(/[ٱآأإ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^ء-ي]/g, '');

/** ما تُرك عمدًا بتصريح صاحب التطبيق: [اسمُ الحكم، الكلمةُ مجرَّدةً، الآية] */
const ERRORS: Record<string, [string, string, number][]> = {
  'falaq-no-ikhfa': [
    ['ikhfa', 'من', 2],
    ['ikhfa', 'ومن', 3],
  ],
  'falaq-no-qalqala': [
    ['qalqala', 'الفلق', 1],
    ['qalqala', 'خلق', 2],
  ],
  'falaq-no-qalqala-ikhfa': [
    ['ikhfa', 'من', 2],
    ['qalqala', 'وقب', 3],
  ],
  'falaq-no-ghunna': [['shadda-ghunna', 'ٱلنَّفّـٰثَـٰتِ', 4]],
  'kawthar-no-madd': [['madd', 'انا', 1]],
};

function loadAlign(dir: string, id: string): { align: CharAlignment; d: Record<string, any> } | null {
  const jp = `${dir}/${id}.json`;
  if (!fs.existsSync(jp) || !fs.existsSync(`${dir}/${id}.fit`) || !fs.existsSync(`${dir}/${id}.top`)) return null;
  const d = JSON.parse(fs.readFileSync(jp, 'utf8'));
  const fb = fs.readFileSync(`${dir}/${id}.fit`);
  const tb = fs.readFileSync(`${dir}/${id}.top`);
  const q = new Int16Array(fb.buffer, fb.byteOffset, fb.byteLength / 2);
  const top = new Int16Array(tb.buffer, tb.byteOffset, tb.byteLength / 2);
  return {
    d,
    align: {
      spans: d.spans.map((s: [number, string, number, number, number]) => ({
        pos: s[0], ch: s[1], from: s[2], to: s[3], startMs: 0, endMs: 0, prob: s[4],
      })),
      stepMs: d.stepMs,
      frames: d.frames,
      fit: d.fit,
      frameFit: Float32Array.from(q, (x) => x / 100),
      freeTop: Int32Array.from(top),
    },
  };
}

function rows(dir: string) {
  const out: Record<string, unknown>[] = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    const id = f.replace('.json', '');
    const L = loadAlign(dir, id);
    if (!L) continue;
    const { align, d } = L;
    const spanAt = (pos: number) => align.spans.find((x) => x.pos === pos);
    for (const s of findRuleSites(d.script, d.words, d.optional)) {
      const lf = siteFit(align, s.from, s.to);
      if (!lf) continue;
      /**
       * موضعٌ وقف عليه القارئ: آخرُ الرموز لا يليه رمزٌ أو بينهما سكوتٌ
       * `KUBRA_PAUSE_MS`. ويُحسب بالإطارات لأنّ المحفوظَ إطاراتٌ لا ملي ثانية.
       */
      const self = spanAt(s.to);
      const nx = spanAt(s.to + 1);
      const atPause = !self || !nx || (nx.from - self.to) * d.stepMs >= KUBRA_PAUSE_MS;
      /**
       * وقفَ القارئُ على **كلمة** الموضع: فمدُّ آخرِ الآية عارضٌ للسكون
       * يُمَدُّ أطولَ من مرجعه، والتنوينُ عند الوقف يسقط — فالموضعُ كلُّه
       * خارجُ القياس وإن كان بعد رمزِه رمزٌ موصول.
       */
      const wi = (d.words as [number, number][]).findIndex(([x, y]) => s.to >= x && s.to < y);
      const wEnd = wi >= 0 ? spanAt((d.words as [number, number][])[wi][1] - 1) : null;
      const wNext = wi >= 0 ? spanAt((d.words as [number, number][])[wi][1]) : null;
      const wordAtPause = !wEnd || !wNext || (wNext.from - wEnd.to) * d.stepMs >= KUBRA_PAUSE_MS;
      out.push({
        src: id,
        name: s.name,
        word: d.targetWords?.[s.wordIndex]?.word ?? '?',
        ayah: d.targetWords?.[s.wordIndex]?.ayah ?? d.ayah ?? 0,
        frames: lf.frames,
        peak: lf.peak,
        fit: lf.fit,
        ...(atPause ? { atPause: true } : {}),
        ...(wordAtPause ? { wordAtPause: true } : {}),
        ...(lf.inserted.length ? { inserted: lf.inserted.map((x) => `${x.ch}×${x.frames}`) } : {}),
      });
    }
  }
  return out;
}

const [MASTERS, OWN] = process.argv.slice(2);
if (!MASTERS || !OWN) {
  console.error('usage: build-insertion-fixture.ts <masters-fit> <own-fit>');
  process.exit(2);
}
const sites: Record<string, unknown>[] = [];
for (const r of rows(MASTERS)) sites.push({ ...r, truth: 'correct' });
for (const r of rows(OWN)) {
  const err = ERRORS[r.src as string] ?? [];
  const isErr = err.some(([n, w, a]) => n === r.name && bare(w) === bare(r.word as string) && a === r.ayah);
  sites.push({ ...r, truth: isErr ? 'dropped' : (r.src as string).includes('correct') ? 'correct' : 'other' });
}
const declared = Object.values(ERRORS).flat().length;
const found = sites.filter((r) => r.truth === 'dropped').length;
if (found !== declared) {
  for (const [src, list] of Object.entries(ERRORS)) {
    for (const [n, w, a] of list) {
      const hit = sites.some(
        (r: any) => r.src === src && r.truth === 'dropped' && r.name === n && bare(r.word) === bare(w) && r.ayah === a,
      );
      if (!hit) console.error(`  لم يُوجد: ${src} · ${n} · ${w} · آية ${a}`);
    }
  }
  console.error(`خطأ: المصرَّحُ به ${declared} والموجودُ ${found} — رُوجِع جدولُ ERRORS`);
  process.exit(1);
}
fs.writeFileSync(
  'scripts/fixtures/insertion-sites.json',
  JSON.stringify({
    note: 'الفتُّ الموضعيُّ على مواضع الأحكام — بُعدُ إطارات الموضع عن أحسن ما يسمعه النموذجُ بلا إلزامٍ بالنصّ',
    fields: ['src', 'truth', 'name', 'word', 'ayah', 'frames', 'peak', 'fit', 'atPause', 'wordAtPause', 'inserted'],
    sites,
  }),
);
const n = (t: string) => sites.filter((r) => r.truth === t).length;
console.log(`sites=${sites.length} correct=${n('correct')} dropped=${n('dropped')} other=${n('other')}`);
