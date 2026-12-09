import fs from 'node:fs';
import { applyQalqalaRef, findRuleSites, measureSites, RULE_LABEL } from '../src/lib/rule-measure';
import { judgeSite } from '../src/lib/tajweed-acoustics';
import { siteFit } from '../src/lib/insertion';
import type { CharAlignment } from '../src/lib/char-align';
const D = process.argv[2];
const WANT = new Set(process.argv.slice(3));
for (const f of fs.readdirSync(D).filter((x) => x.endsWith('.json')).sort()) {
  const id = f.replace('.json', '');
  if (WANT.size && !WANT.has(id)) continue;
  const d = JSON.parse(fs.readFileSync(`${D}/${f}`, 'utf8'));
  const b = fs.readFileSync(`${D}/${id}.f32`);
  const samples = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4);
  const fb = fs.readFileSync(`${D}/${id}.fit`), tb = fs.readFileSync(`${D}/${id}.top`);
  const q16 = new Int16Array(fb.buffer, fb.byteOffset, fb.byteLength / 2);
  const top = new Int16Array(tb.buffer, tb.byteOffset, tb.byteLength / 2);
  const align: CharAlignment = {
    spans: d.spans.map((s: any) => ({ pos: s[0], ch: s[1], startMs: s[2], endMs: s[3], prob: s[4], from: s[5], to: s[6] })),
    stepMs: d.stepMs, frames: d.frames, fit: d.fit,
    frameFit: Float32Array.from(q16, (x) => x / 100), freeTop: Int32Array.from(top),
  };
  const m = measureSites(align, findRuleSites(d.script, d.words, d.optional), { samples, words: d.words });
  if (!m) { console.log(id, 'no-measure'); continue; }
  applyQalqalaRef(m.measures);
  console.log(`\n── ${id}  (مسطرة الحركتين ${Math.round(m.madd2Ms)} م.ث)`);
  for (const s of m.measures) {
    const v = judgeSite(s);
    const lf = siteFit(align, s.from, s.to);
    const w = d.targetWords?.[s.wordIndex]?.word ?? '?';
    const a = d.targetWords?.[s.wordIndex]?.ayah ?? 0;
    const mark = ['missing', 'short', 'long'].includes(v.verdict) ? '✘' : v.verdict === 'ok' ? '·' : '؟';
    if (process.env.ALL !== '1' && v.verdict === 'ok' && (!lf || lf.peak < 3)) continue;
    console.log(`  ${mark} ${(RULE_LABEL[s.name] ?? s.name).padEnd(22)} ${(w + '@' + a).padEnd(22)} نسبة ${s.ratio.toFixed(2).padStart(5)} ثقة ${s.prob.toFixed(2)} ${s.atPause ? 'وقف ' : '    '}→ ${v.verdict.padEnd(8)} فتّ ${lf ? lf.peak.toFixed(1) : '—'}${lf && lf.inserted.length ? ' زائد:' + lf.inserted.map((x) => x.ch + '×' + x.frames).join(' ') : ''}`);
  }
}
