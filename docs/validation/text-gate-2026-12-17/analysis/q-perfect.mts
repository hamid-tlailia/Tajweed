import fs from 'node:fs';
const APP='/home/claude/wt-raa';
const M = await import(APP+'/src/lib/match.ts');
const R = await import(APP+'/src/lib/rasm.ts');
const q = JSON.parse(fs.readFileSync(APP+'/public/quran.json','utf8'));
let n=0, fail:any[]=[], merged=0;
for (const s of q.surahs) for (const a of s.ayahs) {
  if (s.id!==1 && a.n===1 && s.id!==9) {} // basmala handled by matcher
  const t=a.text; const pred=M.matchTokens(t).join(' ');
  n++;
  const r=M.scoreTranscriptMatch(pred,t); const tc=M.textCheckOf(r);
  const mm=R.mergeMaddSplits(pred)!==pred;
  if (mm) merged++;
  if (tc!=='ok') fail.push({k:s.id+':'+a.n,tc,match:+r.match.toFixed(3),missing:r.missing.map((m:any)=>m.word),mm,words:M.matchTokens(t).length});
}
console.log(JSON.stringify({ayahs:n,merged,fail:fail.length}));
for (const f of fail) console.log(JSON.stringify(f,null,0));
console.log('---merged ayahs');
for (const s of q.surahs) for (const a of s.ayahs) {
  const pred=M.matchTokens(a.text).join(' '); const m=R.mergeMaddSplits(pred);
  if (m!==pred) { const r=M.scoreTranscriptMatch(pred,a.text); console.log(s.id+':'+a.n, M.textCheckOf(r), r.missing.length, M.matchTokens(a.text).length, '|', pred.split(' ').filter((w,i,arr)=>!m.split(' ').includes(w)||false).join(',')); }
}
