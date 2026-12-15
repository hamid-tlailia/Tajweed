// Read-only reproduction of alignment.ts stopWords -> measureRules (fallback path).
import fs from 'node:fs';
const APP = '/home/claude/tajweed-exp';
const TA = await import(APP + '/src/lib/tajweed-acoustics.ts');
const TJ = await import(APP + '/src/lib/tajweed.ts');
const quran = JSON.parse(fs.readFileSync(APP + '/public/quran.json', 'utf8'));
const text = quran.surahs.find((s: any) => s.id === 23).ayahs.find((a: any) => a.n === 18).text;
const words: string[] = text.split(/\s+/).filter((w: string) => /[ء-ي]/.test(w));
const tjs = TJ.analyzeWords(words, 'hafs', 'tartil');
// Synthetic audio: a tone per word, 600 ms each, 300 ms gaps. Only the code path is under test.
const sr = 16000, wl = 600, gap = 300;
const total = words.length * (wl + gap) + 500;
const x = new Float32Array(Math.round(total * sr / 1000));
let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff - 0.5; };
for (let i = 0; i < x.length; i++) x[i] = rnd() * 1e-3;
const aw = words.map((w, i) => {
  const s = i * (wl + gap) + 200;
  for (let t = Math.round(s * sr / 1000); t < Math.round((s + wl) * sr / 1000); t++) x[t] += 0.3 * Math.sin(2 * Math.PI * 180 * t / sr) + rnd() * 0.05;
  return { word: w, startMs: s, endMs: s + wl, status: 'ok', textHeard: true } as any;
});
// alignment.ts:724-729, with the pauses the worker returned for the owner's recording of 23:18
const stopWordsOf = (pauses: number[], offset = 0) => { const s = new Set<number>(pauses.map((w) => w - offset)); s.add(aw.length - 1); return s; };
const main = stopWordsOf([3, 10]);   // main 79ed7fc: pauses [3, 10]
const exp = stopWordsOf([]);         // branch 5cbe712: pauses [], uncertain [3, 10]
const show = (tag: string, stops: Set<number>) => {
  const r = TA.measureRules(x, aw, tjs, { tempoScale: 1, audioQuality: 'good', stops });
  console.log(`${tag}: stops=[${[...stops].join(',')}]`);
  for (const m of r) if ([3, 4, 10, 11].includes(m.index)) console.log(`  word ${m.index} ${m.word}  ${m.rule}  «${m.label}»  verdict=${m.verdict}`);
  console.log(`  all verdicts: ${[...new Set(r.map((m: any) => m.verdict))].join(',')}`);
};
console.log('words 3,4,10,11:', words[3], '|', words[4], '|', words[10], '|', words[11]);
show('main (uncertain counted as stop)', main);
show('branch (uncertain left out of pauses)', exp);
