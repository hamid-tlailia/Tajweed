import fs from 'node:fs';
import { findRuleSites, measureSites, RULE_LABEL } from '../src/lib/rule-measure';
import type { CharAlignment } from '../src/lib/char-align';
const [D, id, ayahS] = process.argv.slice(2);
const d = JSON.parse(fs.readFileSync(`${D}/${id}.json`, 'utf8'));
const b = fs.readFileSync(`${D}/${id}.f32`);
const samples = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4);
const spans = d.spans.map((s: any) => ({ pos: s[0], ch: s[1], startMs: s[2], endMs: s[3], prob: s[4], from: s[5] ?? 0, to: s[6] ?? 0 }));
const align: CharAlignment = { spans, stepMs: d.stepMs ?? 20, frames: d.frames ?? 0, fit: d.fit };
const m = measureSites(align, findRuleSites(d.script, d.words, d.optional), { samples, words: d.words });
if (m) for (const s of m.measures) {
  const tw = d.targetWords?.[s.wordIndex];
  if (ayahS && String(tw?.ayah) !== ayahS) continue;
  const sp = spans.filter((x: any) => x.pos >= s.from && x.pos <= s.to);
  const a = Math.min(...sp.map((x: any) => x.startMs)), z = Math.max(...sp.map((x: any) => x.endMs));
  console.log(`${id.padEnd(22)} ${(RULE_LABEL[s.name] ?? s.name).padEnd(22)} ${(tw?.word ?? '?')}@${tw?.ayah}  رموز[${s.from}..${s.to}] ${Math.round(a)}–${Math.round(z + (s.closureMs ?? 0))} م.ث  نسبة ${s.ratio.toFixed(2)} ثقة ${s.prob.toFixed(2)}`);
}
