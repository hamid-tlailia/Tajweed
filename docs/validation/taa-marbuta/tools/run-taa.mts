// Read-only audit (Stage 2): what the char-level path and the raa layer judge at
// undecided boundaries. Runs the branch's own functions; writes only OUT.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { createRequire } from 'node:module';
const APP = process.env.APP!;
const ort = createRequire((process.env.ORT_FROM ?? APP) + '/package.json')('onnxruntime-web');
ort.env.wasm.numThreads = 1;
const MODEL = APP + '/public/models/tajweed-v2-int8-taf.onnx';
(globalThis as any).fetch = async (u: string) => {
  const f = path.join(APP, 'public', String(u));
  if (!fs.existsSync(f)) return { ok: false, json: async () => null };
  return { ok: true, json: async () => JSON.parse(fs.readFileSync(f, 'utf8')) };
};
// A Worker that runs the branch's worker file in a vm context.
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
const RM = await import(APP + '/src/lib/rule-measure.ts');
const TA = await import(APP + '/src/lib/tajweed-acoustics.ts');
const EM = await import(APP + '/src/lib/emphasis.ts');
const TJ = await import(APP + '/src/lib/tajweed.ts');
if (!(await H.loadHarakat())) { console.error('load failed'); process.exit(1); }
const quran = JSON.parse(fs.readFileSync(APP + '/public/quran.json', 'utf8'));
function readWav(f: string) {
  const b = fs.readFileSync(f); let o = 12, data: Buffer | null = null;
  while (o < b.length) { const id = b.toString('ascii', o, o + 4), n = b.readUInt32LE(o + 4); if (id === 'data') { data = b.subarray(o + 8, o + 8 + n); break; } o += 8 + n + (n & 1); }
  const x = new Float32Array(data!.length / 2); for (let i = 0; i < x.length; i++) x[i] = data!.readInt16LE(2 * i) / 32768; return x;
}
let seed = 12345; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const pad = (x: Float32Array, a: number, b: number) => {
  const sr = 16000, z = Math.round(0.4 * sr);
  const seg = x.subarray(Math.max(0, Math.round(a * sr)), Math.min(x.length, Math.round(b * sr)));
  const y = new Float32Array(seg.length + 2 * z);
  for (let i = 0; i < y.length; i++) y[i] = (rnd() - 0.5) * 2e-4;
  y.set(seg, z); return y;
};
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
// Taa marbuta fix (patch 7) harness, worker flags only. Was: Stage 1 (text layer) harness: the shown items of main 79ed7fc, with positions.
// Read-only: runs main's own functions on existing local recordings; writes only OUT.
const rows: any[] = JSON.parse(fs.readFileSync(process.env.ROWS!, 'utf8'));
const out: any[] = [];
for (const [name, file, sid, ayahs, padIt, t0, t1] of rows) {
  try {
    seed = 12345;
    let x = readWav(file);
    if (t0 != null) x = pad(x, t0, t1); else if (padIt) x = pad(x, 0, x.length / 16000);
    const target = targetOf(sid, ayahs);
    // As the app does (page.tsx, engine.ts): the ayah text goes with the request.
    // The app's text has the basmala taken off ayah 1 (stripSurahBasmala), as dataOf does.
    const text = ayahs && ayahs.length === 1 ? (dataOf(sid).ayahs.find((a: any) => a.numberInSurah === ayahs[0])?.text ?? '') : '';
    const req = await H.harakatRequestFor(target, text);
    if (!req) { out.push({ name, noreq: true }); continue; }
    const r = await H.checkHarakat(x, req, H.harakatPieces(x));
    const rec: any = { name, sid, ayahs, optional: req.optional, head: req.head ?? 0, taa: req.taa ?? [], ends: req.ends,
      words: target.words.map((w: any) => w.word), aw: target.words.map((w: any) => w.ayah),
      skipped: r?.skipped ?? null, fit: r?.fit ?? null, pauses: r?.pauses ?? [], flags: r?.flags ?? [], noresult: !r };
    out.push(rec);
  } catch (e) { out.push({ name, err: String(e) }); }
  if (out.length % 25 === 0) console.log(out.length, new Date().toISOString());
}
fs.writeFileSync(process.env.OUT!, JSON.stringify(out));
console.log('done', out.length);
