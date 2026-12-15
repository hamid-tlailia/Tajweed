// Runs the engine of this checkout (src/ and public/ read-only) on local WAV files
// and writes every judgement with its time range. Measurement only; writes only OUT.
// Usage: ORT_DIR=<dir with onnxruntime-web, same version as ORT_VERSION in public/tajweed-worker.js> APP=<repo> ROWS=<rows.json: [[name, wavPath, surahId], ...]> OUT=<out.json> npx tsx engine_run.mts
// Adapted from the stage-1 harness (tajweed-validation/stage1-text/harness/run.mts).
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { createRequire } from 'node:module';
const APP = process.env.APP!;
const ort = createRequire((process.env.ORT_DIR ?? APP) + '/package.json')('onnxruntime-web');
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
      postMessage: (m: any) => { if (m && 'rules' in m && 'flags' in m) (globalThis as any).__lastCheck = m; setImmediate(() => self.onmessage?.({ data: m })); }, performance, console, crypto: globalThis.crypto,
      Response, Buffer, Float32Array, Float64Array, Uint8Array, Int32Array, BigInt64Array, Math, Map, Set, BigInt };
    ctx.fetch = async () => { const b = fs.readFileSync(MODEL); return new Response(b, { headers: { 'content-length': String(b.length) } }); };
    ctx.caches = { open: async () => { throw new Error('none'); }, delete: async () => true };
    vm.createContext(ctx);
    let src = fs.readFileSync(APP + '/public/tajweed-worker.js', 'utf8');
    src = src.replace('ort.env.wasm.wasmPaths = ORT_BASE;', '').replace(/ort\.env\.wasm\.numThreads = [^\n]*/, '');
    vm.runInContext(src + '\n;globalThis.__on = onmessage;', ctx);
    this.ctx = ctx;
  }
  // Record-only: allSites makes the worker also return the rules layer's pairs and the char judgements;
  // it changes no flag (see check() and rulesLayer() in public/tajweed-worker.js).
  postMessage(m: any) { if (m?.type === 'check') m = { ...m, allSites: true }; setImmediate(() => this.ctx.__on({ data: m })); }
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
function targetOf(sid: number) {
  const s = quran.surahs.find((x: any) => x.id === sid);
  const data = Q.stripSurahBasmala({ id: s.id, meta: { id: s.id, name: s.name, englishName: '', englishNameTranslation: '', revelationType: '', numberOfAyahs: s.ayahs.length },
    ayahs: s.ayahs.map((a: any) => ({ number: a.n, numberInSurah: a.n, text: a.text })) });
  return Q.buildTarget(data, 'surah', 1);
}
const rows: any[] = JSON.parse(fs.readFileSync(process.env.ROWS!, 'utf8'));
const out: any[] = [];
for (const [name, file, sid] of rows) {
  const x = readWav(file);
  const target = targetOf(sid);
  const req = await H.harakatRequestFor(target, '');
  const r = await H.checkHarakat(x, req, H.harakatPieces(x));
  const rec: any = { name, sid, script: req.script, wordSpans: req.words, optional: req.optional,
    words: target.words.map((w: any) => [w.ayah, w.word]), skipped: r?.skipped ?? null, fit: r?.fit ?? null,
    pauses: r?.pauses ?? [], flags: r?.flags ?? [], noresult: !r };
  const raw = (globalThis as any).__lastCheck; (globalThis as any).__lastCheck = null;
  rec.rulesInfo = raw?.rules ?? null; rec.times = raw?.times ?? null;
  const lp = await H.harakatLogprobs(x);
  const align = lp ? CA.ctcForcedAlign(lp.lp, lp.T, lp.V, req.script, { stepMs: lp.stepMs, startMs: -H.HARAKAT_LEAD_MS }) : null;
  rec.alignFit = align?.fit ?? null;
  rec.charSpans = (align?.spans ?? []).map((s: any) => [s.pos, s.ch, Math.round(s.startMs), Math.round(s.endMs), Math.round(s.prob * 1000) / 1000]);
  if (align && align.fit <= 0.35) {
    const m = RM.measureSites(align, RM.findRuleSites(req.script, req.words, req.optional), { samples: x, words: req.words, script: req.script });
    rec.sites = (m?.measures ?? []).map(({ spans, ...s }: any) => { const j = TA.judgeSite(s); return { ...s, verdict: j.verdict, state: TA.ruleState(j.verdict) }; });
    const em = EM.measureEmphasis(align, EM.findRaaSites(req.script, req.words, req.optional, (wi: number) => TJ.raaExpectOf(target.words[wi]?.word ?? '')), req.script, x);
    rec.emphasis = em.map((e: any) => ({ ...e, state: TA.ruleState(e.verdict) }));
  }
  out.push(rec);
  console.log(name, 'fit', rec.fit, 'alignFit', rec.alignFit?.toFixed?.(3), 'flags', rec.flags.length, 'sites', rec.sites?.length ?? 0);
}
fs.writeFileSync(process.env.OUT!, JSON.stringify(out));
