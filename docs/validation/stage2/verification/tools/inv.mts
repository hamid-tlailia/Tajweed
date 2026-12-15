// Stage 2 safety-invariant check: main worker vs experimental branch worker on existing recordings.
// Local only, never committed. Reads recordings; writes nothing but OUT.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { createRequire } from 'node:module';
const APP = '/home/claude/tajweed-exp';
const MAINW = '/home/claude/tajweed-main/public/tajweed-worker.js';
const EXPW = APP + '/public/tajweed-worker.js';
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
    caches: undefined, Response, Buffer, Float32Array, Float64Array, Uint8Array, Int32Array, BigInt64Array, Math, Map, Set, BigInt,
  };
  ctx.fetch = async () => { const b = fs.readFileSync(MODEL); return new Response(b, { headers: { 'content-length': String(b.length) } }); };
  ctx.caches = { open: async () => { throw new Error('none'); }, delete: async () => true };
  vm.createContext(ctx);
  let src = fs.readFileSync(file, 'utf8');
  src = src.replace('ort.env.wasm.wasmPaths = ORT_BASE;', '').replace(/ort\.env\.wasm\.numThreads = [^\n]*/, '');
  vm.runInContext(src + '\n;globalThis.__on = onmessage;', ctx);
  const call = (m: any) => new Promise<any>((r) => { resolveMsg = r; ctx.__on({ data: m }); });
  return { ctx, call };
}
const MAIN = makeWorker(MAINW), EXP = makeWorker(EXPW);
for (const W of [MAIN, EXP]) { const r = await W.call({ type: 'load' }); if (r.type !== 'ready') { console.error(r); process.exit(1); } }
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
const msgOf = (samples: Float32Array, req: any, extra: any = {}) => {
  const cuts = H.harakatPieces(samples);
  return { type: 'check', id: 1, samples: samples.slice(), cuts: cuts.length > 1 ? cuts : [0, samples.length], script: req.script, words: req.words, ends: req.ends, judge: req.judge, optional: req.optional, rules: req.rules, ...extra };
};
const strip = (r: any) => { const c = { ...r }; delete c.id; delete c.ms; delete c.elapsed; delete c.uncertain; delete c.boundaries; delete c.withheld; return c; };
const man: any[] = JSON.parse(fs.readFileSync(process.env.MAN!, 'utf8'));
const out: any[] = [];
let n = 0;
for (const [name, file, sid, ayahs, padIt, t0, t1] of man) {
  try {
    seed = 12345;
    let x = readWav(file);
    if (t0 != null) x = pad(x, t0, t1); else if (padIt) x = pad(x, 0, x.length / 16000);
    const at = targetOf(sid, ayahs);
    const req = await H.harakatRequestFor(at, '');
    if (!req) { out.push({ name, noreq: true }); continue; }
    const key = 'k' + (n++);
    const rm = await MAIN.call(msgOf(x, req));
    const rx0 = await EXP.call(msgOf(x, req, { key }));            // branch, no gapCtx
    const rx = await EXP.call(msgOf(x, req, { key, gapCtx: req.gapCtx })); // branch, with gapCtx
    const v: string[] = [];
    if (rm.type !== 'result' || rx.type !== 'result' || rx0.type !== 'result') v.push('error:' + [rm.message, rx0.message, rx.message].join('|'));
    const sm = strip(rm);
    if (JSON.stringify(strip(rx0)) !== JSON.stringify(sm)) v.push('no-gapCtx result differs from main');
    if (!req.gapCtx) v.push('no gapCtx built');
    const mp = rm.pauses ?? [], xp = rx.pauses ?? [], un = rx.uncertain ?? [];
    for (const p of xp) if (!mp.includes(p)) v.push('NEW CONFIRMED STOP ' + p);
    const merged = mp.filter((p: number) => xp.includes(p) || un.includes(p));
    if (merged.length !== mp.length || xp.length + un.length !== mp.length) v.push('confirmed+uncertain != main pauses');
    for (const p of un) { const b = (rx.boundaries ?? []).find((b: any) => b.prev === p); if (!b || !b.ctx || b.cls !== 'uncertain' || b.hidden || !b.legacy) v.push('bad uncertain ' + p); }
    const mf = new Set((rm.flags ?? []).map((f: any) => JSON.stringify(f)));
    for (const f of rx.flags ?? []) if (!mf.has(JSON.stringify(f))) v.push('NEW FLAG ' + JSON.stringify(f));
    if (!un.length && JSON.stringify(strip(rx)) !== JSON.stringify(sm)) v.push('no uncertain but result differs');
    const touched = new Set<number>(); for (const b of rx.boundaries ?? []) if (un.includes(b.prev)) { touched.add(b.prev); touched.add(b.next); }
    const xf = new Set((rx.flags ?? []).map((f: any) => JSON.stringify(f)));
    for (const f of rm.flags ?? []) if (!touched.has(f.word) && !xf.has(JSON.stringify(f))) v.push('flag removed off an undecided boundary ' + JSON.stringify(f));
    if ((rm.flags ?? []).length - (rx.flags ?? []).length !== (rx.withheld ?? []).filter((w: any) => w.reading === 'waqf').length) v.push('withheld count mismatch');
    for (const k of ['judged', 'letters', 'fit', 'skipped']) if (JSON.stringify(rm[k]) !== JSON.stringify(rx[k])) v.push('differs ' + k);
    const wt = (w: number) => (w - req.optional >= 0 ? at.words[w - req.optional]?.word : `basmala${w}`);
    const tb = (rx.boundaries ?? []).filter((b: any) => b.ctx).map((b: any) => ({ ...b, prevWord: wt(b.prev), nextWord: wt(b.next), mainStop: mp.includes(b.prev) }));
    const wh = (rx.withheld ?? []).map((w: any) => ({ boundary: w.boundary, reading: w.reading, word: wt(w.flag.word), kind: w.flag.kind, letter: w.flag.letter, want: w.flag.want, heard: w.flag.heard, sure: w.flag.sure, llr: w.flag.llr }));
    out.push({ name, sid, ayahs, violations: v, mainPauses: mp, expPauses: xp, uncertain: un, nBounds: (rx.boundaries ?? []).length, targetBounds: tb, withheld: wh, mainFlags: (rm.flags ?? []).length, expFlags: (rx.flags ?? []).length, fit: rm.fit, skipped: rm.skipped ?? null });
  } catch (e) { out.push({ name, err: String(e) }); }
  if (out.length % 50 === 0) console.log(out.length, new Date().toISOString());
}
fs.writeFileSync(process.env.OUT!, JSON.stringify(out));
console.log('done', out.length);
