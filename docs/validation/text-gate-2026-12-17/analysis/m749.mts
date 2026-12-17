import fs from 'node:fs';
const APP='/home/claude/wt-raa';
const M = await import(APP+'/src/lib/match.ts');
const q = JSON.parse(fs.readFileSync(APP+'/public/quran.json','utf8'));
const s = q.surahs.find((x:any)=>x.id===74);
const t = s.ayahs.find((a:any)=>a.n===9).text;
console.log(JSON.stringify(t), [...t].map(c=>c.codePointAt(0)!.toString(16)).join(' '));
console.log('norm:', M.matchTokens(t));
for (const pred of ['فذلك يوميذ يوم عسير','فذلك يومئذ يوم عسير']) {
  const r = M.scoreTranscriptMatch(pred, t);
  console.log(pred, r.match, JSON.stringify(r.missing), r.targetHit, r.predWords.map((w:any)=>w.word+':'+w.ok).join(' '), M.textCheckOf(r));
}
console.log(M.wordsMatch('يَوۡمَئِذࣲ','يوميذ',M.normalizeForMatch('يَوۡمَئِذࣲ'),M.normalizeForMatch('يوميذ')), M.editClose(M.normalizeForMatch('يَوۡمَئِذࣲ'),'يوميذ'));
