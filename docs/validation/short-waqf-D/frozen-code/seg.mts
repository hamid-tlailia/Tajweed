// Short-waqf investigation: dumps every word junction from the merged production worker
// (79ed7fc), recording only. The worker's own logic is untouched. Local only, never committed.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { createRequire } from 'node:module';
const APP = '/home/claude/tajweed-pr';
const ort = createRequire('/home/user/appeval/package.json')('onnxruntime-web');
ort.env.wasm.numThreads = 1;
const MODEL = APP + '/public/models/tajweed-v2-int8-taf.onnx';
(globalThis as any).fetch = async (u: string) => {
  const f = path.join(APP, 'public', String(u));
  if (!fs.existsSync(f)) return { ok: false, json: async () => null };
  return { ok: true, json: async () => JSON.parse(fs.readFileSync(f, 'utf8')) };
};
const H = await import(APP + '/src/lib/harakat.ts');
const Q = await import(APP + '/src/lib/quran.ts');
const quran = JSON.parse(fs.readFileSync(APP + '/public/quran.json', 'utf8'));
const REC = `{ const J = []; let pv = -1;
  for (let w = 0; w < words.length; w++) { if (first[w] < 0) continue; if (pv >= 0) {
    const [s, e] = words[pv], [ns, ne] = words[w]; let lastLetter = -1, lastVowel = -1;
    for (let p = e - 1; p >= s; p--) if (!VOWELS.includes(script[p]) && !LONGS.has(script[p])) { lastLetter = p; break; }
    for (let p = s; p < e; p++) if (VOWELS.includes(script[p])) lastVowel = p;
    const a = lastLetter >= 0 ? firstFrameOf((p) => p === lastLetter) : -1;
    const b = firstFrameOf((p) => p >= ns && p < ne && VOWELS.includes(script[p]));
    const gapOld = first[w] - last[pv], silOld = silentIn(last[pv] + 1, first[w]);
    const vid = lastVowel > lastLetter ? ID.get(script[lastVowel]) : null;
    let vf = 0, vp = 0, vmax = 0;
    if (vid != null) for (let t = 0; t < T; t++) if (state[t] >= 0 && (state[t] & 1) && (state[t] >> 1) === lastVowel) { vf++; vp = Math.max(vp, Math.exp(lp[t * V + vid])); }
    if (vid != null && a >= 0) for (let t = a; t <= Math.min(T - 1, b < 0 ? a + 50 : b); t++) vmax = Math.max(vmax, Math.exp(lp[t * V + vid]));
    const lo = Math.max(0, (a >= 0 ? Math.min(a, last[pv]) : last[pv]) - 15), hi = Math.min(T, Math.max(b, first[w]) + 15);
    J.push({ pv, w, a, b, lastPrev: last[pv], firstW: first[w], gapOld, silOld, old: gapOld >= 15 && silOld >= 10, hidden: hiddenStop(pv, w), pause: pauses.includes(pv), finalVowel: vid != null, vf, vp: +vp.toFixed(3), vmax: +vmax.toFixed(3), lo, hi,
      rt: Array.from(rowTime.slice(lo, hi)).map((x) => +x.toFixed(3)), loud: loud ? Array.from(loud.slice(lo, hi)).map((x) => +x.toFixed(3)) : null, en: energy ? Array.from(energy.slice(lo, hi)).map((x) => +x.toFixed(2)) : null });
  } pv = w; }
  globalThis.__J = { J, quiet, eref, rt0: rowTime[0], rt1: rowTime[1], T };
}
`;
function makeWorker(file: string) {
  let resolveMsg: (m: any) => void = () => {};
  const ctx: any = { importScripts: () => {}, ort, self: { crossOriginIsolated: false }, navigator: { hardwareConcurrency: 4 },
    postMessage: (m: any) => { if (m.type !== 'progress') resolveMsg(m); }, performance, console, crypto: globalThis.crypto,
    caches: undefined, Response, Buffer, Float32Array, Float64Array, Uint8Array, Int32Array, BigInt64Array, Math, Map, Set, BigInt };
  ctx.fetch = async () => { const b = fs.readFileSync(MODEL); return new Response(b, { headers: { 'content-length': String(b.length) } }); };
  ctx.caches = { open: async () => { throw new Error('none'); }, delete: async () => true };
  vm.createContext(ctx);
  let src = fs.readFileSync(file, 'utf8');
  const AT = '  if (prev >= 0) stop.add(prev);';
  if (src.split(AT).length !== 2) throw new Error('anchor');
  src = src.replace(AT, REC + AT);
  src = src.replace('ort.env.wasm.wasmPaths = ORT_BASE;', '').replace(/ort\.env\.wasm\.numThreads = [^\n]*/, '');
  vm.runInContext(src + '\n;globalThis.__on = onmessage;', ctx);
  const call = (m: any) => new Promise<any>((r) => { resolveMsg = r; ctx.__on({ data: m }); });
  return { ctx, call };
}
const W = makeWorker('/home/claude/tajweed-main/public/tajweed-worker.js');
if ((await W.call({ type: 'load' })).type !== 'ready') process.exit(1);
function readWav(f: string) {
  const b = fs.readFileSync(f); let o = 12, data: Buffer | null = null;
  while (o < b.length) { const id = b.toString('ascii', o, o + 4), n = b.readUInt32LE(o + 4); if (id === 'data') { data = b.subarray(o + 8, o + 8 + n); break; } o += 8 + n + (n & 1); }
  const x = new Float32Array(data!.length / 2); for (let i = 0; i < x.length; i++) x[i] = data!.readInt16LE(2 * i) / 32768; return x;
}
let seed = 12345; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const pad = (x: Float32Array) => { const z = Math.round(0.4 * 16000); const y = new Float32Array(x.length + 2 * z); for (let i = 0; i < y.length; i++) y[i] = (rnd() - 0.5) * 2e-4; y.set(x, z); return y; };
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

// Cut a long recording into ayahs: candidate cuts at dips of the smoothed energy, then for each ayah
// the end whose fit to that ayah alone is best. Local only.
const [file, sidS, fromS, toS, outF, startS, prevS] = process.argv.slice(2);
const sid = Number(sidS); let k = Number(fromS); const last = Number(toS);
const x = readWav(file); const F = 320, n = Math.floor(x.length / F);
const db = new Float32Array(n); for (let i = 0; i < n; i++) { let e = 0; for (let j = 0; j < F; j++) e += x[i * F + j] ** 2; db[i] = 10 * Math.log10(e / F + 1e-12); }
const sm = new Float32Array(n); for (let i = 0; i < n; i++) { let a = 0, c = 0; for (let j = Math.max(0, i - 5); j <= Math.min(n - 1, i + 5); j++) { a += db[j]; c++; } sm[i] = a / c; }
const cand: number[] = [];
for (let i = 1; i < n - 1; i++) {
  if (!(sm[i] <= sm[i - 1] && sm[i] < sm[i + 1])) continue;
  let mx = -1e9; for (let j = Math.max(0, i - 50); j <= Math.min(n - 1, i + 50); j++) mx = Math.max(mx, sm[j]);
  if (mx - sm[i] >= 10) cand.push(i * F / 16000);
}
console.log('candidates', cand.length);
async function fitOf(a: number, b: number, ayahs: number[]) {
  seed = 12345; const y = pad(x.slice(Math.round(a * 16000), Math.round(b * 16000)));
  const at = targetOf(sid, ayahs); const req = await H.harakatRequestFor(at, ''); if (!req) return 9;
  const cuts = H.harakatPieces(y);
  const res = await W.call({ type: 'check', id: 1, samples: y.slice(), cuts: cuts.length > 1 ? cuts : [0, y.length], script: req.script, words: req.words, ends: req.ends, judge: req.judge, optional: req.optional, rules: req.rules });
  return res.fit ?? 9;
}
const outM: any[] = [];
let starts = [0, ...cand.slice(0, Number(process.env.NSTART || 4))];
let s0 = Number(startS || 0), first = !startS; if (process.env.SEARCH) { first = true; starts = cand.filter(c => c >= s0 - 1 && c <= s0 + Number(process.env.SEARCH)); } const outPrev = prevS ? JSON.parse(fs.readFileSync(prevS, 'utf8')) : []; outM.push(...outPrev);
let rate = 6; const lettersOf = (kk: number) => { const a = dataOf(sid).ayahs.find((y: any) => y.numberInSurah === kk); return (a.text.match(/[\u0621-\u064a\u0671]/g) || []).length; };
while (k <= last) {
  let best = { f: 9, a: 0, b: 0 };
  for (const a of (first ? starts : [s0])) for (const b of cand) {
    const est = lettersOf(k) / rate; if (b <= a + Math.max(1.5, 0.5 * est) || b > a + Math.min(90, 1.8 * est + 2)) continue;
    const f = await fitOf(a, b, [k]);
    if (f < best.f) best = { f, a, b };
  }
  console.log(k, JSON.stringify(best));
  if (best.f > 0.6) { console.log('lost at', k); break; }
  outM.push([`trw|${path.basename(file, '.wav')}-${sid}-${k}`, file, sid, [k], true, best.a, best.b, best.f]);
  rate = 0.7 * rate + 0.3 * (lettersOf(k) / (best.b - best.a)); s0 = best.b; first = false; k++; fs.writeFileSync(outF, JSON.stringify(outM));
}
fs.writeFileSync(outF, JSON.stringify(outM)); console.log('done', outM.length);
