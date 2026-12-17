// Static comparison, main (O) vs fix A (N), on the transcripts the app itself heard.
// scoreTranscriptMatch is the only code the fix changes; its consumers are the text gate
// (on the guided transcript), "which ayah is this" (on the raw transcript) and live follow.
import fs from 'node:fs';
const OA = '/home/claude/wt-raa', NA = '/home/claude/wt-tg';
const O = await import(OA + '/src/lib/match.ts'), N = await import(NA + '/src/lib/match.ts');
const OC = await import(OA + '/src/lib/corpus.ts'), NC = await import(NA + '/src/lib/corpus.ts');
const qj = JSON.parse(fs.readFileSync(OA + '/public/quran.json', 'utf8'));
const oc = OC.buildCorpus(qj), nc = NC.buildCorpus(qj);
const res: any = { rows: 0, engineMismatch: 0, gate: [], missing: [], ident: [], live: [] };
const key = (sc: any) => JSON.stringify({ m: sc.missing.map((x: any) => x.index), hit: sc.targetHit });
for (const f of process.argv.slice(2)) for (const l of fs.readFileSync(f, 'utf8').split('\n')) {
  if (!l.startsWith('TX ')) continue; const r = JSON.parse(l.slice(3)); res.rows++;
  if (r.engine !== 'quran-asr' || !r.transcript) continue;
  const so = O.scoreTranscriptMatch(r.transcript, r.target), sn = N.scoreTranscriptMatch(r.transcript, r.target);
  const go = so.empty ? 'empty' : O.textCheckOf(so), gn = sn.empty ? 'empty' : N.textCheckOf(sn);
  if (!so.empty && ['ok', 'weak', 'mismatch'].includes(r.textCheck) && go !== r.textCheck) { res.engineMismatch++; }
  if (go !== gn) res.gate.push({ c: r.c, from: go, to: gn, transcript: r.transcript });
  const mo = so.missing.map((x: any) => x.word), mn = sn.missing.map((x: any) => x.word);
  if (JSON.stringify(mo) !== JSON.stringify(mn)) res.missing.push({ c: r.c, omit: r.omitWord ?? null, before: mo, after: mn, gate: [go, gn] });
  // which ayah: on the raw transcript, as the app does
  const isT = (s: number, a: number) => s === r.sid && (r.ayahs === 'all' || r.ayahs.includes(a));
  const toks = OC.utteranceTokens(r.raw || r.transcript);
  const io = OC.classifyUtterance(oc, toks, r.target, { targetMatch: so.match, isTarget: isT });
  const inn = NC.classifyUtterance(nc, NC.utteranceTokens(r.raw || r.transcript), r.target, { targetMatch: sn.match, isTarget: isT });
  const ki = (i: any) => i.kind + (i.best ? ` ${i.best.surahId}:${i.best.ayah}` : '');
  if (ki(io) !== ki(inn)) res.ident.push({ c: r.c, before: ki(io), after: ki(inn) });
  // live follow proxy: the whole raw transcript scored at once
  if (r.raw) { const lo = O.scoreTranscriptMatch(r.raw, r.target), ln = N.scoreTranscriptMatch(r.raw, r.target);
    if (key(lo) !== key(ln)) res.live.push({ c: r.c, before: lo.missing.map((x: any) => x.word), after: ln.missing.map((x: any) => x.word) }); }
}
console.log(JSON.stringify(res, null, 1));
