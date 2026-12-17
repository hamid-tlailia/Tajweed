import fs from 'node:fs';
const O = await import('/home/user/sbs-app/src/lib/match.ts');
const N = await import('/home/user/sbs-gate1/src/lib/match.ts');
const q = JSON.parse(fs.readFileSync('/home/user/sbs-app/public/quran.json','utf8'));
const all:any[]=[]; for (const s of q.surahs) for (const a of s.ayahs) all.push(a.text);
let diff=0, openOld=0, openNew=0, pairs=0; const ex:string[]=[];
for (let i=0;i<all.length-1;i++) for (const j of [i+1, (i*7919)%all.length]) {
  if (j===i) continue; pairs++;
  const pred=N.matchTokens(all[j]).join(' ');
  const a=O.textCheckOf(O.scoreTranscriptMatch(pred,all[i])), b=N.textCheckOf(N.scoreTranscriptMatch(pred,all[i]));
  if (a==='ok') openOld++; if (b==='ok') openNew++;
  if (a!==b) { diff++; if (ex.length<8) ex.push(i+'<-'+j+' '+a+'->'+b); }
}
console.log({pairs,diff,openOld,openNew}); console.log(ex.join('\n'));
