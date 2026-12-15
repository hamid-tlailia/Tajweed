// Calibration rebuild: char-level alignment dump for scripts/build-rule-fixture.ts.
// Usage: APP=<repo> LIST=<tsv: src \t audio \t surah \t ayah|surah> OUT=<dir> npx tsx dump-align.mts
// Writes OUT/<src>.json (spans [pos,ch,startMs,endMs,prob,from,to]), OUT/<src>.f32 (16 kHz mono),
// OUT/<src>.fit and .top (frame fit ×100 and free top, Int16) — nothing else. No padding.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
const APP = process.env.APP!, OUT = process.env.OUT!;
const ort = createRequire('/home/user/appeval/package.json')('onnxruntime-web');
ort.env.wasm.numThreads = 1;
const MODEL = APP + '/public/models/tajweed-v2-int8-taf.onnx';
(globalThis as any).fetch = async (u: string) => {
  const f = path.join(APP, 'public', String(u));
  if (!fs.existsSync(f)) return { ok: false, json: async () => null };
  return { ok: true, json: async () => JSON.parse(fs.readFileSync(f, 'utf8')) };
};
class VmWorker {
  onmessage: any = null; onerror: any = null; ctx: any;
  constructor(_u: string) {
    const self = this;
    const ctx: any = { importScripts: () => {}, ort, self: { crossOriginIsolated: false }, navigator: { hardwareConcurrency: 4 },
      postMessage: (m: any) => setImmediate(() => self.onmessage?.({ data: m })), performance, console, crypto: globalThis.crypto,
      Response, Buffer, Float32Array, Float64Array, Uint8Array, Int32Array, BigInt64Array, Math, Map, Set, BigInt };
    ctx.fetch = async () => { const b = fs.readFileSync(MODEL); return new Response(b, { headers: { 'content-length': String(b.length) } }); };
    ctx.caches = { open: async () => { throw new Error('none'); }, delete: async () => true };
    vm.createContext(ctx);
    let src = fs.readFileSync(APP + '/public/tajweed-worker.js', 'utf8');
    src = src.replace('ort.env.wasm.wasmPaths = ORT_BASE;', '').replace(/ort\.env\.wasm\.numThreads = [^\n]*/, '');
    vm.runInContext(src + '\n;globalThis.__on = onmessage;', ctx);
    this.ctx = ctx;
  }
  postMessage(m: any) { setImmediate(() => this.ctx.__on({ data: m })); }
  terminate() {}
}
(globalThis as any).window = globalThis; (globalThis as any).Worker = VmWorker;
const H = await import(APP + '/src/lib/harakat.ts');
const Q = await import(APP + '/src/lib/quran.ts');
const CA = await import(APP + '/src/lib/char-align.ts');
if (!(await H.loadHarakat())) { console.error('load failed'); process.exit(1); }
const quran = JSON.parse(fs.readFileSync(APP + '/public/quran.json', 'utf8'));
function dataOf(sid: number) {
  const s = quran.surahs.find((x: any) => x.id === sid);
  return Q.stripSurahBasmala({ id: s.id, meta: { id: s.id, name: s.name, englishName: '', englishNameTranslation: '', revelationType: '', numberOfAyahs: s.ayahs.length },
    ayahs: s.ayahs.map((a: any) => ({ number: a.n, numberInSurah: a.n, text: a.text })) });
}
const decode = (f: string) => {
  const b = execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-i', f, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const lines = fs.readFileSync(process.env.LIST!, 'utf8').trim().split('\n').map((l) => l.split('\t'));
let n = 0;
for (const [src, file, sidS, ay] of lines) {
  n++;
  try {
    const sid = +sidS, data = dataOf(sid);
    const x = decode(file);
    const target = ay === 'surah' ? Q.buildTarget(data, 'surah', 1) : Q.buildTarget(data, 'ayah', +ay);
    const ayahText = ay === 'surah' ? '' : data.ayahs.find((a: any) => a.numberInSurah === +ay)?.text ?? '';
    const req = await H.harakatRequestFor(target, ayahText);
    const lp = req && await H.harakatLogprobs(x);
    const al = lp && CA.ctcForcedAlign(lp.lp, lp.T, lp.V, req.script, { stepMs: lp.stepMs, startMs: -H.HARAKAT_LEAD_MS });
    if (!al) { console.log('NOALIGN', src); continue; }
    const rec = { src, script: req.script, words: req.words, optional: req.optional, fit: al.fit, stepMs: al.stepMs, frames: al.frames,
      ayah: ay === 'surah' ? 0 : +ay, targetWords: target.words.map((w: any) => ({ word: w.word, ayah: w.ayah })),
      spans: al.spans.map((s: any) => [s.pos, s.ch, Math.round(s.startMs), Math.round(s.endMs), Math.round(s.prob * 1000) / 1000, s.from, s.to]) };
    fs.writeFileSync(`${OUT}/${src}.json`, JSON.stringify(rec));
    fs.writeFileSync(`${OUT}/${src}.f32`, Buffer.from(x.buffer, x.byteOffset, x.byteLength));
    if (al.frameFit && al.freeTop) {
      fs.writeFileSync(`${OUT}/${src}.fit`, Buffer.from(Int16Array.from(al.frameFit, (v: number) => Math.round(Math.max(-32768, Math.min(32767, v * 100)))).buffer));
      fs.writeFileSync(`${OUT}/${src}.top`, Buffer.from(Int16Array.from(al.freeTop).buffer));
    }
  } catch (e) { console.log('ERR', src, String(e)); }
  if (n % 25 === 0) console.log(n, new Date().toISOString());
}
console.log('done', n);
