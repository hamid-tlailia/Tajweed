import fs from 'node:fs';
import { findRuleSites, measureSites } from '../src/lib/rule-measure';
import type { CharAlignment } from '../src/lib/char-align';
for (const spec of process.argv.slice(2)) {
  const [D, id] = spec.split('|');
  const d = JSON.parse(fs.readFileSync(`${D}/${id}.json`, 'utf8'));
  const b = fs.readFileSync(`${D}/${id}.f32`);
  const samples = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4);
  const sp = d.spans.map((s: any) => ({ pos: s[0], ch: s[1], startMs: s[2], endMs: s[3], prob: s[4], from: s[5] ?? 0, to: s[6] ?? 0 }));
  const align: CharAlignment = { spans: sp, stepMs: d.stepMs ?? 20, frames: d.frames ?? 0, fit: d.fit };
  const m = measureSites(align, findRuleSites(d.script, d.words, d.optional), { samples, words: d.words });
  if (!m) continue;
  for (const s of m.measures) {
    if (s.name !== 'izhar') continue;
    const w = d.targetWords?.[s.wordIndex]?.word ?? '?';
    const nx = align.spans.find((x) => x.pos === s.to + 1);
    const self = align.spans.find((x) => x.pos === s.to);
    const gap = nx && self ? Math.round(nx.startMs - self.endMs) : null;
    console.log(`${id.padEnd(24)} ${(w + '@' + (d.targetWords?.[s.wordIndex]?.ayah ?? 0)).padEnd(18)} زمن ${String(Math.round(s.ms)).padStart(4)} ثقة ${s.prob.toFixed(2)} فجوة ${String(gap).padStart(5)} م.ث طاقتُها ${s.gapDb ?? '—'} د.ب ${s.closureMs ? '(ضُمّت)' : ''}`);
  }
}
