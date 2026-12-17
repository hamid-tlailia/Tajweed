import fs from 'node:fs';
const APP='/home/claude/wt-raa';
const M = await import(APP+'/src/lib/match.ts');
const R = await import(APP+'/src/lib/rasm.ts');
const q = JSON.parse(fs.readFileSync(APP+'/public/quran.json','utf8'));
const files=(process.env.LOGS||'logs-gate0.txt logs-gate1.txt logs-gate2.txt logs-gate3.txt').split(' ');
const rows:any[]=[];
for (const f of files) for (const l of fs.readFileSync(f,'utf8').split('\n')) if (l.startsWith('GT ')) rows.push(JSON.parse(l.slice(3)));
const reader=(r:any)=>{const c=r.c.split('|')[1].toLowerCase(); return c.startsWith('husary')?'Husary':c.startsWith('abdul_basit')?'Abdul Basit':c.startsWith('alafasy')?'Alafasy':c.startsWith('maher')?'Maher':c.startsWith('saood')?'Shuraym':c;};
const TAN=/[\u064B\u064C\u064D\u08F0\u08F1\u08F2]/;
const words=(t:string)=>t.replace(/[\u200A\u2060\u200C\uFEFF]/g,'').trim().split(/\s+/);
const lastBase=(w:string)=>{const b=w.replace(/[^\u0621-\u064A]/g,''); return b[b.length-1];};
const firstBase=(w:string)=>w.replace(/[^\u0621-\u064A\u0671]/g,'')[0];
function idghamBefore(ws:string[], j:number){ // is word j preceded by a cross-word idgham into it?
  if (j<=0) return false; const p=ws[j-1], f=firstBase(ws[j]);
  const tail=p.slice(-4);
  if (TAN.test(tail) && 'ينمورل'.includes(f)) return true;
  if (lastBase(p)==='ن' && !/[\u064E\u064F\u0650]/.test(p.slice(-2)) && 'ينمورل'.includes(f)) return true;
  if (lastBase(p)==='م' && !/[\u064E\u064F\u0650]/.test(p.slice(-2)) && f==='م') return true;
  return false;
}
const per:any={}; const byAyah:any={}; const out:any[]=[];
let agree=0;
for (const r of rows){
  const rd=reader(r); per[rd]??={n:0,ok:0,weak:0,mismatch:0,other:0,failed:0,failedTextOk:0,failedTextBad:0};
  const P=per[rd]; P.n++; if(['ok','weak','mismatch'].includes(r.textCheck)) P[r.textCheck]++; else P.other++;
  if(!r.passed){P.failed++; if(r.textCheck==='ok')P.failedTextOk++; else P.failedTextBad++;}
  if (r.textCheck!=='ok'){
    const s=q.surahs.find((x:any)=>x.id===r.sid);
    const text=r.ayahs.map((n:number)=>s.ayahs.find((a:any)=>a.n===n).text).join(' ');
    const sc=M.scoreTranscriptMatch(r.transcript||'',text); const tc=M.textCheckOf(sc);
    if (tc===r.textCheck) agree++;
    const tw=M.matchTokens(text); const ws=words(text);
    const pred=(r.transcript||'').split(/\s+/).filter(Boolean);
    const merged=R.mergeMaddSplits(pred.join(' ')).split(/\s+/).filter(Boolean);
    const swallowed=pred.length-merged.length;
    // would it pass without the merge? score with tokens re-joined after merge disabled: emulate by checking target words swallowed
    const miss=sc.missing.map((m:any)=>({w:m.word,idg:ws.length===tw.length?idghamBefore(ws,m.index):null, inPred: pred.some((p:string)=>M.normalizeForMatch(p)===m.word)}));
    const k=r.sid+':'+r.ayahs.join(',');
    (byAyah[k]??=[]).push(rd);
    out.push({k,rd,tc:r.textCheck,tcRe:tc,match:+sc.match.toFixed(2),swallowed,miss,transcript:r.transcript});
  }
}
console.log('rows',rows.length,'recomputed textCheck agrees',agree,'of',out.length);
console.log(JSON.stringify(per,null,1));
const multi=Object.entries(byAyah).filter(([k,v]:any)=>v.length>=2).sort((a:any,b:any)=>b[1].length-a[1].length);
console.log('ayahs failing text for >=2 readers:',multi.length); for(const [k,v] of multi) console.log(k,(v as any).join(','));
let cSw=0,cIdg=0,cBoth=0,cHeardButMissing=0;
for(const o of out){ const sw=o.miss.some((m:any)=>m.inPred); const idg=o.miss.some((m:any)=>m.idg); if(sw)cSw++; if(idg)cIdg++; if(sw&&idg)cBoth++; }
console.log('rows text not ok:',out.length,'| a missing word was in the transcript (matcher dropped it):',cSw,'| missing word after cross-word idgham:',cIdg,'| both:',cBoth);
fs.writeFileSync('gate-detail.json',JSON.stringify(out,null,0));
