import fs from 'node:fs';
import { judgeSite, ruleState } from '../../../src/lib/tajweed-acoustics';
const L = (p: string) => JSON.parse(fs.readFileSync(p, 'utf8')).sites as any[];
const b = L(process.argv[2]), a = L(process.argv[3]);
const k = (s: any) => `${s.src}|${s.kind}|${s.name}|${s.word}|${s.startMs}`;
const m = new Map(a.map((s) => [k(s), s]));
const st = (s: any) => ruleState(judgeSite(s).verdict);
const pos = b.filter((s) => s.truth === 'dropped' || s.truth === 'reviewed-error');
for (const s of pos) { const t = m.get(k(s)); console.log(s.src, s.name, s.word, st(s), '→', t ? st(t) : 'MISSING'); }
const ownC = b.filter((s) => /^(falaq|kawthar|fatiha|zalzala|fil|humaza|quraysh)-/.test(s.src) && s.truth === 'correct');
let mv: Record<string, number> = {}; for (const s of ownC) { const t = m.get(k(s)); if (!t) { mv.missing = (mv.missing ?? 0) + 1; continue; } const x = `${st(s)}→${st(t)}`; if (st(s) !== st(t)) mv[x] = (mv[x] ?? 0) + 1; }
console.log('own correct', ownC.length, JSON.stringify(mv));
