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
const APP = process.env.APP || '/home/user/sbs-app';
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
const FM = await import((process.env.FMAIN || APP) + '/src/lib/findings.ts');
const quran = JSON.parse(fs.readFileSync(APP + '/public/quran.json', 'utf8'));

function readWav(f: string) {
  const b = fs.readFileSync(f); let o = 12, data: Buffer | null = null; let bits = 16;
  while (o < b.length) { const id = b.toString('ascii', o, o + 4), n = b.readUInt32LE(o + 4); if (id === 'fmt ') bits = b.readUInt16LE(o + 22); if (id === 'data') { data = b.subarray(o + 8, o + 8 + n); break; } o += 8 + n + (n & 1); }
  if (bits === 32) { const x = new Float32Array(data!.length / 4); for (let i = 0; i < x.length; i++) x[i] = data!.readFloatLE(4 * i); return x; }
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
    tau: 0.8, modelSize: 'base', target, riwayah: 'hafs', tempo: (process.env.TEMPO || 'tartil'), precise: false, harakatCheck: true,
    ayahText: data.ayahs.filter((a: any) => ayahs.includes(a.numberInSurah)).map((a: any) => a.text).join(' '),
  } as any, { stage: () => {} });
  const fnd = F.wordFindings(res);
  const fm = FM.wordFindings(res);
  const pack = (L: any[]) => L.map((f: any) => ({ i: f.index, w: f.word, conf: f.confidence, st: f.state, items: [f.primary, ...(f.secondary ?? [])].map((x: any) => ({ rule: x.rule, kind: x.kind, label: x.label, state: x.state, conf: x.confidence })) }));
  return {
    textCheck: res.textCheck, passed: res.passed, score: res.overallScore,
    harakat: res.harakat ? { skipped: res.harakat.skipped, fit: res.harakat.fit, pauses: (res.harakat as any).pauses, nsites: (res.harakat as any).sites?.length ?? -1 } : null, charLevel: res.ruleChecksCharLevel,
    words: res.words.map((w: any) => ({ i: w.index, w: w.word, s: w.startMs, e: w.endMs, st: w.status, th: w.textHeard })),
    fell: res.ruleChecksFell, hsk: res.harakat?.skipped ?? null, mainFindings: pack(fm),
    findings: fnd.map((f: any) => ({ i: f.index, w: f.word, conf: f.confidence, st: f.state, items: [f.primary, ...(f.secondary ?? [])].map((x: any) => ({ rule: x.rule, kind: x.kind, label: x.label, state: x.state, conf: x.confidence, heard: x.heard, what: x.what })) })),
  };
}



const rows: any[] = JSON.parse(fs.readFileSync(process.env.ROWS!, 'utf8'));
const omitBase: any = process.env.OMITBASE ? JSON.parse(fs.readFileSync(process.env.OMITBASE, 'utf8')) : null;
const _x=0;
const SURAH: Record<string, number> = { fatiha: 1, ikhlas: 112, zalzala: 99, fil: 105, humaza: 104, quraysh: 106, kawthar: 108, falaq: 113 };
const ms2s = (ms: number) => Math.max(0, Math.round((ms / 1000) * 16000));
const cat = (a: Float32Array, b: Float32Array) => { const o = new Float32Array(a.length + b.length); o.set(a, 0); o.set(b, a.length); return o; };
async function one(name: string, samples: Float32Array, sid: number, ayahs: any, extra: any = {}) {
  const data = dataOf(sid);
  const all = ayahs === 'all';
  const target = all ? Q.buildTarget(data, 'surah', 1) : targetOf(data, ayahs);
  const ayahText = all ? data.ayahs.map((a: any) => a.text).join(' ') : data.ayahs.filter((a: any) => ayahs.includes(a.numberInSurah)).map((a: any) => a.text).join(' ');
  let res: any;
  try {
    res = await E.engineAlign({ samples, sampleRate: 16000 }, {
      tau: 0.8, modelSize: 'base', target, riwayah: 'hafs', tempo: (process.env.TEMPO || 'tartil'), precise: false, harakatCheck: process.env.HK === '1', ayahText,
    } as any, { stage: () => {} });
  } catch (e: any) { console.log('ERR', name, String(e?.message ?? e)); return; }
  if (extra.__quiet) return res;
  const alt = (globalThis as any).__ALT ?? null; (globalThis as any).__ALT = null;
  let fnd: any = [];
  try { fnd = F.wordFindings(res).flatMap((f: any) => [f.primary, ...(f.secondary ?? [])].filter(Boolean).map((it: any) => [f.index, f.word, it.kind, it.label, it.state, it.confidence, it.rule])); } catch (e) { fnd = 'ERR ' + e; }
  const st: Record<string, number> = {}; for (const w of res.words) st[w.status] = (st[w.status] ?? 0) + 1;
  console.log('R1 ' + JSON.stringify({ c: name, sid, ayahs, textCheck: res.textCheck, score: res.overallScore, passed: res.passed, abst: !!res.abstained,
    n: res.words.length, st, alt, summary: String(res.summary ?? ''), tip0: res.tips?.[0] ?? null, ntips: res.tips?.length ?? 0,
    approx: res.words.filter((w: any) => (w.status === 'short' || w.status === 'long') && w.textHeard !== false && !w.timingUnmeasured).map((w: any) => [w.index, w.word, w.status]),
    rc: (res.ruleChecks ?? []).map((r: any) => [r.index, r.word, r.rule, r.label, r.verdict, r.state, r.measured, r.expected, r.confidence, r.boundary ?? null]),
    charLevel: res.ruleChecksCharLevel ?? null, fell: res.ruleChecksFell ?? null, hsk: res.harakat?.skipped ?? null,
    fnd }));
}
function targetTextOfT(t: any) { return t.words.map((w: any) => w.word).join(' '); }
function writeWav(f: string, x: Float32Array) {
  const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(16000, 24); b.writeUInt32LE(32000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(x.length * 2, 40); for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(x[i] * 32767))), 44 + 2 * i);
  fs.writeFileSync(f, b);
}
for (const r of rows) {
  const [name, file, sid, ayahs] = r;
  const samples = readWav(file);
  if (process.env.CUTOUT) { // reader forgot the first word: cut the audio up to the start of word 2
    const res: any = await one(name, samples, sid, ayahs, { __quiet: 1 }); if (!res) continue;
    const w = res.words; if (!w || w.length < 3 || w[0].status === 'missing' || !(w[1].startMs > 0)) { console.log('SKIP', name); continue; }
    const out = process.env.CUTOUT + '/' + name.replace(/[^A-Za-z0-9_.-]/g, '_') + '.wav';
    writeWav(out, samples.subarray(ms2s(Math.max(0, w[1].startMs - 30))));
    console.log('CUT ' + JSON.stringify([name + '|cutfirst', out, sid, ayahs, w[0].word, w[1].startMs]));
    continue;
  }
  if (!omitBase) { await one(name, samples, sid, ayahs); continue; }
  const base = omitBase[name]; if (!base) continue;
  for (const w of base.words) {
    if (w.e - w.s < 120) continue;
    const x = cat(samples.subarray(0, ms2s(w.s)), samples.subarray(ms2s(w.e)));
    await one(name + '|omit|' + w.i, x, sid, ayahs, { omit: w.i, omitWord: w.w });
  }
}
process.exit(0);
