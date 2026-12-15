// Dumps the text layer's view of every mushaf boundary (class, ending, cues) to $WORK/cues.json.
// Run from the repo root: WORK=/some/dir npx tsx docs/boundary-text/validation/tools/dumpcues.mts
import { readFileSync, writeFileSync } from 'node:fs';
import { buildLexicon, mushafBoundaries } from '../../../../src/lib/boundary-text.ts';
const quran = JSON.parse(readFileSync(new URL('../../../../public/quran.json', import.meta.url), 'utf8'));
const all = mushafBoundaries(quran, buildLexicon(quran));
const out: Record<string, unknown> = {};
for (const b of all) out[b.id] = { word: b.word, next: b.next?.word ?? null, position: b.position, ending: b.ending, classes: b.classes,
  excluded: b.boundaryExcluded, sila: b.ending_.sila ?? null, nasal: b.ending_.nasal ?? null, assimilates: !!b.ending_.assimilates, vowel: b.ending_.vowel ?? null, tanween: b.ending_.tanween ?? null, raaFinal: !!b.ending_.raaFinal,
  cues: b.cues.map((c) => ({ cue: c.cue, family: c.family, role: c.role, caveat: c.caveat ?? null })) };
writeFileSync(process.env.WORK + '/cues.json', JSON.stringify(out));
console.log(all.length);
