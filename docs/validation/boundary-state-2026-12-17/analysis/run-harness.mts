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
const APP = '/home/user/sbs-app';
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
    tau: 0.8, modelSize: 'base', target, riwayah: 'hafs', tempo: 'tartil', precise: false, harakatCheck: true,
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


const GS = await import(APP + '/src/lib/ghunna-selfref.ts');
const TA = await import(APP + '/src/lib/tajweed-acoustics.ts');
const reader = (c: string) => { const n = c.split('|').pop()!; return /^\d\d/.test(n) ? 'Hamid' : n.replace(/-\d+-\d+$/, ''); };
const rows: any[] = JSON.parse(fs.readFileSync(process.env.ROWS!, 'utf8'));
let cur = '';
let DBG: any = null;
(globalThis as any).__BSDBG = (x: any) => { DBG = x; };
for (const [name, file, sid, ayahs] of rows) {
  const rd = reader(name);
  if (rd !== cur) { GS.resetSessionGhunna(); cur = rd; }
  const data = dataOf(sid); const target = targetOf(data, ayahs);
  let res: any; DBG = null;
  try {
    res = await E.engineAlign({ samples: readWav(file), sampleRate: 16000 }, {
      tau: 0.8, modelSize: 'base', target, riwayah: 'hafs', tempo: 'tartil', precise: false, harakatCheck: true,
      ayahText: data.ayahs.filter((a: any) => ayahs.includes(a.numberInSurah)).map((a: any) => a.text).join(' '),
    } as any, { stage: () => {} });
  } catch (e: any) { console.log('ERR', name, String(e?.message ?? e)); continue; }
  const h: any = DBG ?? {};
  console.log('BS ' + JSON.stringify({
    c: name, rd, sid, ayahs, off: h?.off, rulerA: h?.rulerA ?? null, boundary: h?.boundary ?? null, pauses: h?.pauses ?? null, fell: res.ruleChecksFell ?? null,
    charLevel: res.ruleChecksCharLevel, health: res.boundaryHealth ?? null, score: res.overallScore, passed: res.passed,
    sites: (h?.sites ?? []).map((s: any) => ({ k: s.kind, n: s.name, w: s.wordIndex, f: s.from, t: s.to, ms: Math.round(s.ms), b: s.boundary ?? null, u: !!s.undecided, ap: !!s.atPause, wap: !!s.wordAtPause, p: Math.round(s.prob * 100) / 100, vw: s.undecided ? TA.judgeSite({ ...s, undecided: false, atPause: false, wordAtPause: false }).verdict : null, vq: s.undecided ? TA.judgeSite({ ...s, undecided: false, atPause: true, wordAtPause: true }).verdict : null })),
    hk: (h?.flags ?? []).map((f: any) => ({ w: f.word, k: f.kind, s: f.sure, kb: f.kubra ?? null, L: f.letter })), rules: h?.rules ? (h.rules.pairs ?? []).map((q: any) => ({ w: q.w, L: q.L, want: q.want, heard: q.heard })) : null,
    rc: (res.ruleChecks ?? []).map((r: any) => ({ i: r.index, r: r.rule, l: r.label, v: r.verdict, s: r.state, b: r.boundary ?? null, m: r.measured, e: r.expected, note: r.note })),
  }));
}
process.exit(0);
