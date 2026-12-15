// Read-only recount (item 2): for each recording, feed its own audio, without the harness's
// synthetic 0.4 s padding, to main's LiveTajweedTracker in 10 ms RMS frames, call finish(),
// and read cutAtStop (silence < GAP_CUE_MS after the last voice = cut while sounding).
import fs from 'node:fs';
const APP = '/home/user/main-79ed7fc';
const L = await import(APP + '/src/lib/live.ts');
const Q = await import(APP + '/src/lib/quran.ts');
const TJ = await import(APP + '/src/lib/tajweed.ts');
const quran = JSON.parse(fs.readFileSync(APP + '/public/quran.json', 'utf8'));
function readWav(f: string) {
  const b = fs.readFileSync(f); let o = 12, data: Buffer | null = null, sr = 16000;
  while (o < b.length) { const id = b.toString('ascii', o, o + 4), n = b.readUInt32LE(o + 4); if (id === 'fmt ') sr = b.readUInt32LE(o + 12); if (id === 'data') { data = b.subarray(o + 8, o + 8 + n); break; } o += 8 + n + (n & 1); }
  const x = new Float32Array(data!.length / 2); for (let i = 0; i < x.length; i++) x[i] = data!.readInt16LE(2 * i) / 32768; return { x, sr };
}
function dataOf(sid: number) {
  const s = quran.surahs.find((x: any) => x.id === sid);
  return Q.stripSurahBasmala({ id: s.id, meta: { id: s.id, name: s.name, englishName: '', englishNameTranslation: '', revelationType: '', numberOfAyahs: s.ayahs.length },
    ayahs: s.ayahs.map((a: any) => ({ number: a.n, numberInSurah: a.n, text: a.text })) });
}
function targetOf(sid: number, ayahs: number[] | null) {
  const data = dataOf(sid);
  if (!ayahs) return Q.buildTarget(data, 'surah', 1);
  if (ayahs.length === 1) return Q.buildTarget(data, 'ayah', ayahs[0]);
  const sub = { ...data, ayahs: data.ayahs.filter((a: any) => ayahs.includes(a.numberInSurah)) };
  return Q.buildTarget(sub, 'surah', ayahs[0]);
}
const rows: any[] = JSON.parse(fs.readFileSync(process.env.ROWS!, 'utf8'));
const out: any[] = [];
for (const [name, file, sid, ayahs, , t0, t1] of rows) {
  try {
    const { x: full, sr } = readWav(file);
    const x = t0 != null ? full.subarray(Math.round(t0 * sr), Math.min(full.length, Math.round(t1 * sr))) : full;
    const target = targetOf(sid, ayahs);
    const tjs = TJ.analyzeTargetWords(target.words, 'hafs', 'tartil');
    const tr: any = new L.LiveTajweedTracker(tjs, target.words, 0.8);
    const block = Math.round(sr / 100);
    let lastVoicedFrame = -1, frames = 0;
    for (let off = 0, t = 1000; off + block <= x.length; off += block, t += 10, frames++) {
      let s = 0; for (let i = 0; i < block; i++) s += x[off + i] * x[off + i];
      tr.feed(Math.sqrt(s / block), t);
      if (tr.silenceMs === 0 && tr.started) lastVoicedFrame = frames;
    }
    const silenceAtStop = tr.silenceMs;
    tr.finish();
    out.push({ name, cut: !!tr.cutAtStop, silenceAtStop, started: !!tr.started, tailMs: (frames - 1 - lastVoicedFrame) * 10, durMs: frames * 10, sr });
  } catch (e) { out.push({ name, err: String(e) }); }
}
fs.writeFileSync(process.env.OUT!, JSON.stringify(out));
console.log('done', out.length);
