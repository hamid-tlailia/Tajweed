import fs from 'node:fs';
const O = await import('/home/user/sbs-app/src/lib/match.ts');
const N = await import('/home/user/sbs-gate1/src/lib/match.ts');
const q = JSON.parse(fs.readFileSync('/home/user/sbs-app/public/quran.json','utf8'));
const ch:any[]=[]; let n=0;
for (const f of process.argv.slice(2)) for (const l of fs.readFileSync(f,'utf8').split('\n')) {
  if (!l.startsWith('GT ')) continue; const r=JSON.parse(l.slice(3)); n++;
  const s=q.surahs.find((x:any)=>x.id===r.sid); const t=r.ayahs.map((k:number)=>s.ayahs.find((a:any)=>a.n===k).text).join(' ');
  const a=O.textCheckOf(O.scoreTranscriptMatch(r.raw||r.transcript||'',t)), b=N.textCheckOf(N.scoreTranscriptMatch(r.raw||r.transcript||'',t));
  if (a!==b) ch.push([r.c,a,b,r.textCheck]);
}
console.log('rows',n,'changed',ch.length); for (const c of ch) console.log(c.join(' '));
