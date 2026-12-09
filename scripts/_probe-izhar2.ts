import fs from 'node:fs';
import { findRuleSites, measureSites, GAP_VOICED_DB } from '../src/lib/rule-measure';
import type { CharAlignment } from '../src/lib/char-align';
const D = process.argv[2];
const vals: number[] = [];
for (const f of fs.readdirSync(D).filter((x) => x.endsWith('.json'))) {
  const id = f.replace('.json', '');
  if (!fs.existsSync(`${D}/${id}.f32`)) continue;
  const d = JSON.parse(fs.readFileSync(`${D}/${f}`, 'utf8'));
  if ((d.textCheck && d.textCheck !== 'ok') || d.fit > 0.35) continue;
  const b = fs.readFileSync(`${D}/${id}.f32`);
  const samples = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4);
  const sp = d.spans.map((s: any) => ({ pos: s[0], ch: s[1], startMs: s[2], endMs: s[3], prob: s[4], from: 0, to: 0 }));
  const align: CharAlignment = { spans: sp, stepMs: 20, frames: 0, fit: d.fit };
  const m = measureSites(align, findRuleSites(d.script, d.words, d.optional), { samples, words: d.words });
  if (!m) continue;
  for (const s of m.measures) {
    if (s.name !== 'izhar' || s.atPause) continue;
    const self = align.spans.find((x) => x.pos === s.to);
    const nx = align.spans.find((x) => x.pos === s.to + 1);
    if (!self || !nx) continue;
    const gap = nx.startMs - self.endMs;
    const voiced = gap >= 120 && typeof s.gapDb === 'number' && s.gapDb >= GAP_VOICED_DB;
    vals.push((s.ms + (voiced ? gap : 0)) / m.madd2Ms);
  }
}
vals.sort((a, b) => a - b);
const q = (p: number) => vals[Math.floor(p * (vals.length - 1))].toFixed(2);
console.log(`الإظهارُ مع الإطباق المجهور · n=${vals.length} · وسيط ${q(0.5)} · p90 ${q(0.9)} · p95 ${q(0.95)} · p99 ${q(0.99)} · أقصى ${q(1)}`);
console.log(`فوق ٢٫٥: ${vals.filter((x) => x > 2.5).length} · فوق ٢٫٨: ${vals.filter((x) => x > 2.8).length} · فوق ٣: ${vals.filter((x) => x > 3).length}`);
