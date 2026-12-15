import fs from 'node:fs';
import { RULE_TH, judgeSite, ruleState } from '../../../src/lib/tajweed-acoustics';
type S = Record<string, any>;
const OWN = /^(falaq|kawthar|fatiha|zalzala|fil|humaza|quraysh)-/;
const load = (p: string) => (JSON.parse(fs.readFileSync(p, 'utf8')).sites as S[]);
const base = load(process.argv[2]), alt = load(process.argv[3]);
const key = (s: S) => `${s.src}|${s.kind}|${s.name}|${s.word}|${s.startMs}`;
const altMap = new Map(alt.map((s) => [key(s), s]));
const st = (s: S) => ruleState(judgeSite(s as never).verdict) as string;
const maddRel = (s: S) => s.ratio / Math.max(0.5, s.aaridh ? Math.min(1, s.symbols / 2) : s.symbols / 2);
const q = (a: number[], p: number) => { const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.max(0, Math.floor(p * (b.length - 1) + 1e-9)))]; };
type Rule = { id: string; label: string; pick: (s: S) => boolean; val: (s: S) => number; dir: 'low' | 'high'; th: number; thName: string };
const G = RULE_TH.GHUNNA;
const rules: Rule[] = [
  ...(['ikhfa', 'idgham-ghunna', 'shadda-ghunna', 'ikhfa-shafawi'] as const).map((n) => ({
    id: n, label: n, pick: (s: S) => s.kind === 'ghunna' && s.name === n && !s.atPause && s.prob >= (process.env.LOWP ? -1 : RULE_TH.MIN_PROB) && (process.env.LOWP ? s.prob < RULE_TH.MIN_PROB : true), val: (s: S) => s.ratio, dir: 'low' as const, th: process.env.LOWP ? G[n].missing : G[n].short, thName: process.env.LOWP ? 'missing' : 'short',
  })),
  { id: 'izhar', label: 'izhar (ratio)', pick: (s) => s.kind === 'izhar' && !s.atPause && s.prob >= RULE_TH.IZHAR_MIN_PROB, val: (s) => s.ratio, dir: 'high', th: RULE_TH.IZHAR_LONG, thName: 'IZHAR_LONG' },
  { id: 'madd', label: 'madd (rel)', pick: (s) => s.kind === 'madd' && s.name !== 'madd-leen' && !s.munfasil && s.prob >= RULE_TH.MIN_PROB, val: maddRel, dir: 'low', th: RULE_TH.MADD_SHORT_REL, thName: 'MADD_SHORT_REL' },
  { id: 'qalqala', label: 'qalqala kubra (dB)', pick: (s) => s.kind === 'qalqala' && s.kubra && typeof s.dipDb === 'number', val: (s) => s.dipDb, dir: 'low', th: RULE_TH.QALQALA_MISSING_DB, thName: 'QALQALA_MISSING_DB' },
];
const experts = base.filter((s) => !OWN.test(s.src) && s.truth === 'correct');
let unmatched = 0, otherDiff = 0;
for (const s of experts) { const a = altMap.get(key(s)); if (!a) { unmatched++; continue; } if (a.prob !== s.prob || a.kubra !== s.kubra || a.atPause !== s.atPause || a.munfasil !== s.munfasil) otherDiff++; }
console.log(`experts correct ${experts.length}; unmatched in variant ${unmatched}; non-ratio field diffs ${otherDiff}`);
const out: S[] = [];
const ST = ['correct', 'insufficient', 'error'];
for (const r of rules) {
  const B = experts.filter(r.pick).filter((s) => altMap.has(key(s)));
  const A = B.map((s) => altMap.get(key(s))!);
  const ext = (xs: S[]) => { const v = xs.map(r.val); return r.dir === 'low' ? { ext: Math.min(...v), p5: q(v, 0.05) } : { ext: Math.max(...v), p5: q(v, 0.95) }; };
  const eb = ext(B), ea = ext(A);
  const margin = (e: number) => (r.dir === 'low' ? e - r.th : r.th - e);
  const moves: Record<string, number> = {};
  const all = experts.filter((s) => s.kind === (r.id === 'izhar' ? 'izhar' : r.id === 'madd' ? 'madd' : r.id === 'qalqala' ? 'qalqala' : 'ghunna') && (['izhar', 'madd', 'qalqala'].includes(r.id) || s.name === r.id) && altMap.has(key(s)));
  for (const s of all) { const f = st(s), t = st(altMap.get(key(s))!); if (f !== t) moves[`${f}→${t}`] = (moves[`${f}→${t}`] ?? 0) + 1; }
  const counts = (xs: S[]) => ST.map((k) => xs.filter((s) => st(s) === k).length);
  out.push({ rule: r.label, n: B.length, th: `${r.thName} ${r.th}`, base: { ...eb, margin: margin(eb.ext), marginP5: margin(eb.p5) }, ruler: { ...ea, margin: margin(ea.ext), marginP5: margin(ea.p5) }, states: { base: counts(all), ruler: counts(all.map((s) => altMap.get(key(s))!)) }, moves });
}
console.log(JSON.stringify(out, null, 1));
