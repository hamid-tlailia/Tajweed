import fs from 'node:fs';
const G = await import('/home/claude/tajweed-exp/src/lib/gap-context.ts');
const T = await import('/home/claude/tajweed-exp/src/lib/tajweed.ts');
const quran = JSON.parse(fs.readFileSync('/home/claude/tajweed-exp/public/quran.json','utf8'));
const cnt:any = {}; const ex:any = {};
for (const s of quran.surahs) {
  const words:string[]=[], ay:number[]=[];
  for (const a of s.ayahs) for (const w of a.text.split(/\s+/).filter((x:string)=>/[ء-ي]/.test(x))) { words.push(w); ay.push(a.n); }
  const ctx = G.gapContexts(words, ay);
  const tj = T.analyzeWords(words,'hafs','tartil');
  ctx.forEach((c:any,i:number)=>{ if(!c) return;
    const labels = ((tj[i] as any).rules||[]).map((r:any)=>r.label).join('|');
    const kub = /كبرى/.test(labels);
    const k = c+(kub?' +qalqala-kubra-label':'');
    cnt[k]=(cnt[k]||0)+1; if(kub && (!ex[k]||ex[k].length<4)) (ex[k]=ex[k]||[]).push(`${s.id}:${ay[i]} ${words[i]} ${words[i+1]}`);
  });
}
console.log(cnt); console.log(ex);
