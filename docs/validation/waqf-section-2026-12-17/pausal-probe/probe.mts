// Local check of basic recitation errors (lahn jali) through the app's whole pipeline:
// word model (quran-asr-tiny) + letter model (tajweed-v2) + runAlignment + wordFindings,
// exactly as engineAlign runs them in the browser. His recordings stay local; never committed.
//
//   MODE=real    the recordings as they are (real errors where he made them)
//   MODE=splice  the correct takes with one word left out, one added or one swapped,
//                spliced from his own audio (a simulation: the join is abrupt)
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { createRequire } from 'node:module';
const APP = process.env.APP || '/home/claude/main-8a2bd1c';
const ort = createRequire('/home/user/appeval/package.json')('onnxruntime-web');
ort.env.wasm.numThreads = 1;
const FILES: Record<string, string> = {
  'https://huggingface.co/Abdou/quran-asr-tiny/resolve/main/model.int8.onnx': '/home/user/hybrid/models/quran-asr-int8.onnx',
  '/models/tajweed-v2-int8-taf.onnx': APP + '/public/models/tajweed-v2-int8-taf.onnx',
};
const localFetch = async (u: any) => {
  const s = String(u);
  const f = FILES[s] ?? path.join(APP, 'public', s.split('?')[0]);
  if (!fs.existsSync(f)) return new Response(null, { status: 404 });
  const b = fs.readFileSync(f);
  return new Response(b, { status: 200, headers: { 'content-length': String(b.length) } });
};
(globalThis as any).fetch = localFetch;
class VmWorker {
  onmessage: ((e: any) => void) | null = null;
  onerror: ((e: any) => void) | null = null;
  ctx: any;
  constructor(url: any) {
    if (typeof url !== 'string') throw new Error('in-thread only');
    const ctx: any = {
      importScripts: () => {}, ort, self: { crossOriginIsolated: false }, navigator: { hardwareConcurrency: 4 },
      postMessage: (m: any) => setImmediate(() => this.onmessage?.({ data: m })),
      performance, console, crypto: globalThis.crypto, Response, Buffer, TextDecoder, TextEncoder,
      Float32Array, Float64Array, Uint8Array, Int32Array, Int8Array, Uint16Array, BigInt64Array, Math, Map, Set, BigInt, JSON,
      setTimeout, clearTimeout, fetch: localFetch,
      caches: { open: async () => { throw new Error('none'); }, delete: async () => true },
    };
    ctx.self = Object.assign(ctx.self, ctx);
    vm.createContext(ctx);
    let src = fs.readFileSync(path.join(APP, 'public', url), 'utf8');
    src = src.replace(/ort\.env\.wasm\.wasmPaths = [^\n]*/, '').replace(/ort\.env\.wasm\.numThreads = [^\n]*/, '');
    src = src.replace('rules = validRules(rules, script, words);', '__P.push({call:true, judge:Array.from(judge), ends:Array.from(ends||[]), nwords:words.length}); rules = validRules(rules, script, words);')
      .replace('if (!stop.has(w)) {', '__P.push({w, inStop:stop.has(w), end:script.slice(Math.max(s,e-6),e)}); if (!stop.has(w)) {')
      .replace('if (d > PAUSAL_MARGIN) stop.add(w);', '__P.push({w, d}); if (d > PAUSAL_MARGIN) stop.add(w);')
      .replace('return { flags, judged, letters, pauses, times,', '__P.push({ret:true, pauses:Array.from(pauses), stop:Array.from(stop)}); return { flags, judged, letters, pauses, times,');
    ctx.__P = []; (globalThis as any).__CTX = ctx;
    vm.runInContext(src, ctx);
    this.ctx = ctx;
  }
  postMessage(m: any) { setImmediate(() => this.ctx.onmessage({ data: m })); }
  terminate() {}
  addEventListener() {}
}
(globalThis as any).window = globalThis;
(globalThis as any).self = globalThis;
Object.defineProperty(globalThis, 'Worker', { get: () => VmWorker, set: () => {}, configurable: false });

const E = await import(APP + '/src/lib/engine.ts');
const QA = await import(APP + '/src/lib/quran-asr.ts');
const HK = await import(APP + '/src/lib/harakat.ts');
if (!(await QA.loadQuranAsr()) || !(await HK.loadHarakat())) { console.error('models did not load'); process.exit(1); }
// the analysis itself in-thread, as the app does when its analysis worker is unavailable
delete (globalThis as any).window;
const Q = await import(APP + '/src/lib/quran.ts');
const F = await import(APP + '/src/lib/findings.ts');
const quran = JSON.parse(fs.readFileSync(APP + '/public/quran.json', 'utf8'));

function readWav(f: string) {
  const b = fs.readFileSync(f); let o = 12, data: Buffer | null = null;
  while (o < b.length) { const id = b.toString('ascii', o, o + 4), n = b.readUInt32LE(o + 4); if (id === 'data') { data = b.subarray(o + 8, o + 8 + n); break; } o += 8 + n + (n & 1); }
  const x = new Float32Array(data!.length / 2); for (let i = 0; i < x.length; i++) x[i] = data!.readInt16LE(2 * i) / 32768; return x;
}
function dataOf(sid: number) {
  const s = quran.surahs.find((x: any) => x.id === sid);
  return Q.stripSurahBasmala({ id: s.id, meta: { id: s.id, name: s.name, englishName: '', englishNameTranslation: '', revelationType: '', numberOfAyahs: s.ayahs.length },
    ayahs: s.ayahs.map((a: any) => ({ number: a.n, numberInSurah: a.n, text: a.text })) });
}
function targetOf(data: any, ayahs: number[]) {
  if (ayahs.length === 1) return Q.buildTarget(data, 'ayah', ayahs[0]);
  const sub = { ...data, ayahs: data.ayahs.filter((a: any) => ayahs.includes(a.numberInSurah)) };
  return Q.buildTarget(sub, 'surah', ayahs[0]);
}
async function analyse(samples: Float32Array, data: any, ayahs: number[]) {
  const target = targetOf(data, ayahs);
  const res = await E.engineAlign({ samples, sampleRate: 16000 }, {
    tau: 0.8, modelSize: 'base', target, riwayah: 'hafs', tempo: 'tartil', precise: false, harakatCheck: true,
    ayahText: data.ayahs.filter((a: any) => ayahs.includes(a.numberInSurah)).map((a: any) => a.text).join(' '),
  } as any, { stage: () => {} });
  const fnd = F.wordFindings(res);
  return {
    textCheck: res.textCheck, passed: res.passed, score: res.overallScore,
    harakat: res.harakat ? { skipped: res.harakat.skipped, fit: res.harakat.fit, pauses: (res.harakat as any).pauses } : null,
    words: res.words.map((w: any) => ({ i: w.index, w: w.word, s: w.startMs, e: w.endMs, st: w.status, th: w.textHeard })),
    findings: fnd.map((f: any) => ({ i: f.index, w: f.word, conf: f.confidence, st: f.state, items: [f.primary, ...(f.secondary ?? [])].map((x: any) => ({ rule: x.rule, kind: x.kind, label: x.label, state: x.state, conf: x.confidence, heard: x.heard, what: x.what })) })),
  };
}
const rows: any[] = JSON.parse(fs.readFileSync(process.env.ROWS!, 'utf8'));
const OUT = process.env.OUT!;
const out: any = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
for (const [name, file, sid, ayahs] of rows) {
  if (out[name]) continue;
  const t0 = Date.now();
  try { const C=(globalThis as any).__CTX; if (C) C.__P.length=0; out[name] = await analyse(readWav(file), dataOf(sid), ayahs); out[name].probe = JSON.parse(JSON.stringify((globalThis as any).__CTX?.__P ?? null)); }
  catch (e) { out[name] = { err: String(e) }; }
  console.log(name, out[name].textCheck, 'findings', out[name].findings?.length, `${((Date.now() - t0) / 1000).toFixed(0)}s`);
  fs.writeFileSync(OUT, JSON.stringify(out));
}
process.exit(0);
