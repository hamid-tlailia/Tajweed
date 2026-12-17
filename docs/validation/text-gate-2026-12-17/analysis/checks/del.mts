// Whole Quran, text only: a perfect transcript with one word left out. Does fix A still report it missing?
import fs from 'node:fs';
const O = await import('/home/claude/wt-raa/src/lib/match.ts'), N = await import('/home/claude/wt-tg/src/lib/match.ts');
const Q = await import('/home/claude/wt-raa/src/lib/quran.ts');
const qj = JSON.parse(fs.readFileSync('/home/claude/wt-raa/public/quran.json', 'utf8'));
const gex: string[] = []; let cases = 0, oDet = 0, nDet = 0, lost: string[] = [], gained: string[] = [], gateDiff = 0;
for (const s of qj.surahs) for (const a of s.ayahs) {
  const t = Q.buildTarget({ id: s.id, meta: { name: s.name }, ayahs: [{ numberInSurah: a.n, text: a.text }] } as any, 'ayah', a.n);
  const target = Q.targetTextOf(t); const w = target.split(' ');
  for (let i = 0; i < w.length; i++) {
    const pred = [...w.slice(0, i), ...w.slice(i + 1)].join(' '); cases++;
    const so = O.scoreTranscriptMatch(pred, target), sn = N.scoreTranscriptMatch(pred, target);
    const d = (sc: any) => sc.missing.some((m: any) => m.index === i) || !sc.targetHit[i];
    const a1 = d(so), b1 = d(sn); if (a1) oDet++; if (b1) nDet++;
    if (a1 && !b1) lost.push(`${s.id}:${a.n} w${i} ${w[i]}`); if (!a1 && b1) gained.push(`${s.id}:${a.n} w${i} ${w[i]}`);
    if (O.textCheckOf(so) !== N.textCheckOf(sn)) { gateDiff++; const k = O.textCheckOf(so) + ">" + N.textCheckOf(sn); (globalThis as any).G = (globalThis as any).G || {}; (globalThis as any).G[k] = ((globalThis as any).G[k] || 0) + 1; if (gex.length < 12) gex.push(`${s.id}:${a.n} w${i} ${w[i]} ${k} miss ${so.missing.map((m:any)=>m.word)} | ${sn.missing.map((m:any)=>m.word)}`); }
  }
}
console.log(JSON.stringify({ cases, oDet, nDet, lost: lost.length, gained: gained.length, gateDiff, lostEx: lost.slice(0, 30), gainedEx: gained.slice(0, 30), dirs: (globalThis as any).G, gex }, null, 1));
