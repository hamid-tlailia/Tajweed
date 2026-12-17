// Fix B threshold sweep (measure only). Applies B's rule on top of fix A's score.
import fs from 'node:fs';
const N = await import('/home/claude/wt-tg/src/lib/match.ts');
const P = [0.8, 0.85, 0.9, 0.95], S = [2, 3, 4, 5];
const CTRL = /husary|abdul_basit|Alafasy|Maher|Shuraym|shuraim|Saud/i;
function gateB(sc: any, p: number, s: number) {
  const g = N.textCheckOf(sc); if (g !== 'weak') return g;
  if (sc.match < N.TEXT_GATE_OK) return 'weak';
  if (sc.missing.length <= N.allowedMissing(sc.targetHit.length)) return 'weak';
  const hit = sc.targetHit, first = hit.indexOf(true), last = hit.lastIndexOf(true);
  if (first < 0 || sc.precision < p) return 'weak';
  const span = last - first + 1, inside = sc.missing.filter((m: any) => m.index > first && m.index < last).length;
  return span >= s && inside <= N.allowedMissing(span) ? 'ok' : 'weak';
}
const mode = process.argv[2];
const out: any = {};
const bump = (k: string, grp: string, c: string) => { (out[k] ??= {}); (out[k][grp] ??= []).push(c); };
if (mode === 'logs') {
  for (const f of process.argv.slice(3)) for (const l of fs.readFileSync(f, 'utf8').split('\n')) {
    if (!l.startsWith('TX ')) continue; const r = JSON.parse(l.slice(3));
    if (r.engine !== 'quran-asr' || !r.transcript) continue;
    const sc = N.scoreTranscriptMatch(r.transcript, r.target); if (sc.empty) continue;
    const grp = /^\d\d-/.test(r.c) || r.c.startsWith('O') ? 'his' : CTRL.test(r.c) ? 'control' : 'other';
    const tag = r.omitWord != null ? `${r.c}#omit${r.omit}:${r.omitWord}` : r.c;
    for (const p of P) for (const s of S) if (gateB(sc, p, s) !== N.textCheckOf(sc)) bump(`${p}/${s}`, grp, tag + `[${sc.missing.map((m: any) => m.index).join(',')}]`);
  }
} else { // whole Quran, perfect transcript with the first k words dropped (reader forgot the start)
  const qj = JSON.parse(fs.readFileSync('/home/claude/wt-tg/public/quran.json', 'utf8'));
  const Q = await import('/home/claude/wt-tg/src/lib/quran.ts');
  const total: any = {};
  for (const su of qj.surahs) for (const a of su.ayahs) {
    const t = Q.buildTarget({ id: su.id, meta: { name: su.name }, ayahs: [{ numberInSurah: a.n, text: a.text }] } as any, 'ayah', a.n);
    const text = Q.targetTextOf(t); const w = text.split(' ');
    for (const k of [1, 2]) { if (w.length <= k + 1) continue;
      const sc = N.scoreTranscriptMatch(w.slice(k).join(' '), text); if (sc.empty) continue;
      const g = N.textCheckOf(sc); total[`k${k}:${g}`] = (total[`k${k}:${g}`] ?? 0) + 1;
      for (const p of P) for (const s of S) if (gateB(sc, p, s) !== g) { const key = `k${k} ${p}/${s}`; out[key] = (out[key] ?? 0) + 1; }
    }
  }
  out.total = total;
}
console.log(JSON.stringify(out, null, 1));
