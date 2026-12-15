// Stage 2 corrections: builds scripts/fixtures/gap-context-frames.json from EXPERT recordings only.
// Stores derived model frames (no audio), the request, and main's own worker result on those frames.
// Local tool, never committed. Reads ROWS; writes OUT.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
const APP = '/home/claude/tajweed-exp';
const MAINW = '/home/claude/tajweed-main/public/tajweed-worker.js';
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
function makeWorker(file: string) {
  let resolveMsg: (m: any) => void = () => {};
  const ctx: any = {
    importScripts: () => {}, ort, self: { crossOriginIsolated: false }, navigator: { hardwareConcurrency: 4 },
    postMessage: (m: any) => { if (m.type !== 'progress') resolveMsg(m); }, performance, console, crypto: globalThis.crypto,
    Response, Buffer, Float32Array, Float64Array, Uint8Array, Int32Array, BigInt64Array, Math, Map, Set, BigInt,
  };
  ctx.fetch = async () => { const b = fs.readFileSync(MODEL); return new Response(b, { headers: { 'content-length': String(b.length) } }); };
  ctx.caches = { open: async () => { throw new Error('none'); }, delete: async () => true };
  vm.createContext(ctx);
  let src = fs.readFileSync(file, 'utf8');
  src = src.replace('ort.env.wasm.wasmPaths = ORT_BASE;', '').replace(/ort\.env\.wasm\.numThreads = [^\n]*/, '');
  vm.runInContext(src + '\n;globalThis.__on = onmessage; globalThis.__hearAll = hearAll; globalThis.__check = check;', ctx);
  const call = (m: any) => new Promise<any>((r) => { resolveMsg = r; ctx.__on({ data: m }); });
  return { ctx, call };
}
const MAIN = makeWorker(MAINW);
if ((await MAIN.call({ type: 'load' })).type !== 'ready') process.exit(1);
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
function targetOf(sid: number, ayah: number) {
  const s = quran.surahs.find((x: any) => x.id === sid);
  const data = Q.stripSurahBasmala({ id: s.id, meta: { id: s.id, name: s.name, englishName: '', englishNameTranslation: '', revelationType: '', numberOfAyahs: s.ayahs.length },
    ayahs: s.ayahs.map((a: any) => ({ number: a.n, numberInSurah: a.n, text: a.text })) });
  return Q.buildTarget(data, 'ayah', ayah);
}
const b64 = (a: ArrayBufferView) => zlib.deflateRawSync(Buffer.from(a.buffer, a.byteOffset, a.byteLength), { level: 9 }).toString('base64');
const rows: any[] = JSON.parse(fs.readFileSync(process.env.ROWS!, 'utf8'));
const cases: any[] = [];
for (const [name, file, sid, ayahs, padIt, stage1Waqf] of rows) {
  seed = 12345;
  let x = readWav(file);
  if (padIt) x = pad(x, 0, x.length / 16000);
  const req: any = await H.harakatRequestFor(targetOf(sid, ayahs[0]), '');
  const cuts = H.harakatPieces(x);
  const heard = await MAIN.ctx.__hearAll(x, cuts.length > 1 ? cuts : [0, x.length]);
  // quantise the log-probabilities to 0.01 (int16); keep the rest as float32
  const q = new Int16Array(heard.lp.length);
  for (let i = 0; i < q.length; i++) q[i] = Math.max(-32768, Math.min(32767, Math.round(heard.lp[i] * 100)));
  const frames = {
    T: heard.T, V: heard.V,
    lp: b64(q),
    taf: heard.taf ? b64(Float32Array.from(heard.taf)) : null,
    rowTime: b64(Float32Array.from(heard.rowTime)),
    loud: b64(Float32Array.from(heard.loud)),
    energy: b64(Float32Array.from(heard.energy)),
    band: heard.band,
  };
  // main's own worker on the stored (dequantised) frames: the reference the branch must equal without gapCtx
  const deq = {
    lp: Float32Array.from(q, (v) => v / 100), T: heard.T, V: heard.V,
    taf: heard.taf ? Float32Array.from(heard.taf) : null,
    rowTime: Array.from(Float32Array.from(heard.rowTime)), loud: Array.from(Float32Array.from(heard.loud)),
    energy: Array.from(Float32Array.from(heard.energy)), band: heard.band,
  };
  const main = MAIN.ctx.__check(deq, req.script, req.words, req.ends, req.judge, req.optional, false, null, 0.35, req.rules ?? null);
  const raw = MAIN.ctx.__check(heard, req.script, req.words, req.ends, req.judge, req.optional, false, null, 0.35, req.rules ?? null);
  const [reciter, ref] = [name.split('|')[1].replace(/-\d+-\d+.*$/, ''), `${sid}:${ayahs[0]}`];
  cases.push({ id: name.split("|")[1], reciter, ref, stage1Waqf: typeof stage1Waqf === "number" ? stage1Waqf : null, gapCtx: req.gapCtx,
    req: { script: req.script, words: req.words, ends: req.ends, judge: req.judge, optional: req.optional, rules: req.rules ?? null },
    frames, main: JSON.parse(JSON.stringify(main)) });
  console.log(name, 'T', heard.T, 'V', heard.V, 'main pauses', main.pauses, 'flags', main.flags.length,
    'raw-vs-quantised same pauses/flags:', JSON.stringify(raw.pauses) === JSON.stringify(main.pauses) && raw.flags.length === main.flags.length);
}
const out = { note: 'Derived model frames of expert recordings (no audio). Built by a local tool from the main worker at 79ed7fc; lp quantised to 0.01. main = main worker check() on these frames, no gapCtx.', cases };
fs.writeFileSync(process.env.OUT!, JSON.stringify(out));
console.log('bytes', fs.statSync(process.env.OUT!).size);
