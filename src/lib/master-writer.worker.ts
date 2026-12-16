// TAHQĪQ — writer for the original recording (Web Worker).
//
// Receives the samples exactly as they reached the app (Float32, device rate) straight from
// the capture AudioWorklet over a MessageChannel, so nothing passes through the main thread.
// Writes them incrementally to the app's private browser storage (OPFS) as WAV PCM 24-bit,
// checks continuity by frame index (a gap is detected by count, recorded with its position,
// never filled with made-up silence), and seals the file explicitly: the take counts as saved
// only after the header is written, read back and its length matches the sample count.
//
// Nothing here touches the analysis paths (MediaRecorder/Opus and the 16 kHz context).

/// <reference lib="webworker" />

import { WAV_HEADER_BYTES, PCM24_BYTES, floatTo24, parseWavHeader, toDb, wavHeader24 } from './wav';
import { REC_DIR, TAKE_JSON, TAKE_WAV, type TakeGap, type TakeReport, type TakeStats } from './master-types';

type Msg =
  | { type: 'open'; port: MessagePort; sampleRate: number; startedAt: number; persisted: boolean | null; id: string }
  | { type: 'mark'; kind: string; at: number; detail?: string }
  | { type: 'finalize'; reason: string }
  | { type: 'discard' }
  | { type: 'scan' }
  | { type: 'remove' };

const MAX_GAPS_LISTED = 200;
const MAX_MARKS = 400;
const STATS_EVERY_S = 0.05;
const FLUSH_EVERY_S = 2;
const CHUNK_S = 0.1;
/** صوتٌ أعلى من أرضية الضجيج بهذا القدر = كلام (لقرار التوقّف بالصمت فقط، لا لأي حكم) */
const VOICE_ABOVE_FLOOR_DB = 12;
const VOICE_MIN_DB = -62;
/** أرضية الضجيج ترتفع ببطء إن لم يقلّ المستوى (dB لكل ثانية) */
const FLOOR_RISE_DB_PER_S = 0.5;
const LOW_PEAK_DB = -40;

let root: FileSystemDirectoryHandle | null = null;
let ah: any = null; // FileSystemSyncAccessHandle
let mah: any = null;
let port: MessagePort | null = null;
let rep: TakeReport | null = null;
let pos = WAV_HEADER_BYTES;
let pend: Uint8Array = new Uint8Array(0);
let pendLen = 0;
let lastTail: Uint8Array = new Uint8Array(0);
let lastF = -1;
let lastLen = 0;
let closed = true;
let sinceStats = 0;
let sinceFlush = 0;
let winPeak = 0;
let winSum = 0;
let winN = 0;
// كشف الصوت (للتوقّف التلقائي وتنبيه انخفاض المستوى فقط)
let frameLen = 480;
let frameBuf = new Float32Array(480);
let frameFill = 0;
let floorDb = 0;
let floorInit = false;
let voicedRun = 0;
let lastVoicedSample = -1;
let lastLoudVoicedSample = -1;

function post(m: unknown) {
  (self as unknown as Worker).postMessage(m);
}

async function dir(): Promise<FileSystemDirectoryHandle> {
  const top = await navigator.storage.getDirectory();
  return top.getDirectoryHandle(REC_DIR, { create: true });
}

function writeManifest() {
  if (!mah || !rep) return;
  try {
    const bytes = new TextEncoder().encode(JSON.stringify(rep));
    mah.truncate(0);
    mah.write(bytes, { at: 0 });
    mah.flush();
  } catch (e) {
    rep.writeError = rep.writeError ?? `manifest: ${String((e as Error)?.message ?? e).slice(0, 120)}`;
  }
}

function writePending() {
  if (!ah || !rep || pendLen === 0) return;
  const view = pend.subarray(0, pendLen);
  try {
    const w = ah.write(view, { at: pos });
    if (w !== pendLen) throw new Error(`short write ${w}/${pendLen}`);
    pos += w;
    lastTail = view.slice(Math.max(0, pendLen - 3 * 256));
  } catch (e) {
    rep.writeError = rep.writeError ?? String((e as Error)?.message ?? e).slice(0, 160);
  }
  pendLen = 0;
}

function addGap(g: TakeGap) {
  if (!rep) return;
  rep.gapCount++;
  rep.gapSamples += g.samples;
  if (rep.gaps.length < MAX_GAPS_LISTED) rep.gaps.push(g);
}

function voiceFrame(fr: Float32Array, endSample: number) {
  let s = 0;
  let pk = 0;
  for (let i = 0; i < fr.length; i++) {
    const v = fr[i];
    s += v * v;
    const a = v < 0 ? -v : v;
    if (a > pk) pk = a;
  }
  const db = toDb(Math.sqrt(s / fr.length));
  const sr = rep!.sampleRate;
  if (!floorInit) {
    floorDb = db;
    floorInit = true;
  } else if (db < floorDb) floorDb = db;
  else floorDb += (FLOOR_RISE_DB_PER_S * fr.length) / sr;
  const voiced = db > VOICE_MIN_DB && db > floorDb + VOICE_ABOVE_FLOOR_DB;
  voicedRun = voiced ? voicedRun + 1 : 0;
  // ثلاثة إطارات متصلة (30 م.ث) على الأقل: لا تُعدّ نقرةٌ عابرة كلامًا
  if (voicedRun >= 3) {
    lastVoicedSample = endSample;
    if (toDb(pk) >= LOW_PEAK_DB) lastLoudVoicedSample = endSample;
  }
}

function onBlock(f: number, d: Float32Array | null) {
  if (closed || !rep) return;
  rep.blocks++;
  const n = d ? d.length : lastLen || 128;
  if (lastF >= 0) {
    const expected = lastF + lastLen;
    if (f > expected) addGap({ atSample: rep.samples, samples: f - expected, kind: 'jump' });
  }
  lastF = f;
  lastLen = n;
  if (!d) {
    addGap({ atSample: rep.samples, samples: n, kind: 'noinput' });
    return;
  }
  // التحويل إلى 24-bit والكتابة على دفعات (≈ 0.1 ث)
  if (pend.length < (pendLen + d.length) * PCM24_BYTES) {
    const grown = new Uint8Array(Math.max(pend.length * 2, (pendLen + d.length) * PCM24_BYTES));
    grown.set(pend.subarray(0, pendLen));
    pend = grown;
  }
  rep.clips += floatTo24(d, pend, pendLen);
  pendLen += d.length * PCM24_BYTES;
  const sr = rep.sampleRate;
  for (let i = 0; i < d.length; i++) {
    const v = d[i];
    const a = v < 0 ? -v : v;
    if (a > winPeak) winPeak = a;
    winSum += v * v;
    frameBuf[frameFill++] = v;
    if (frameFill === frameLen) {
      voiceFrame(frameBuf, rep.samples + i + 1);
      frameFill = 0;
    }
  }
  winN += d.length;
  rep.samples += d.length;
  if (pendLen >= CHUNK_S * sr * PCM24_BYTES) writePending();
  sinceStats += d.length;
  sinceFlush += d.length;
  if (sinceStats >= STATS_EVERY_S * sr) {
    const peakDb = toDb(winPeak);
    if (peakDb > rep.maxPeakDb) rep.maxPeakDb = peakDb;
    const silentFrom = lastVoicedSample >= 0 ? lastVoicedSample : 0;
    const stats: TakeStats = {
      samples: rep.samples,
      sampleRate: sr,
      peakDb,
      rmsDb: toDb(Math.sqrt(winSum / Math.max(1, winN))),
      maxPeakDb: rep.maxPeakDb,
      clips: rep.clips,
      gapCount: rep.gapCount,
      gapSamples: rep.gapSamples,
      silentSec: (rep.samples - silentFrom) / sr,
      everVoiced: lastVoicedSample >= 0,
      lowLevel: lastVoicedSample >= 0 && rep.samples - lastVoicedSample < 0.5 * sr && rep.samples - Math.max(0, lastLoudVoicedSample) > 3 * sr,
    };
    post({ type: 'stats', stats });
    sinceStats = 0;
    winPeak = 0;
    winSum = 0;
    winN = 0;
  }
  if (sinceFlush >= FLUSH_EVERY_S * sr) {
    writePending();
    try {
      ah.flush();
    } catch {
      /* يُكشف عند الختم */
    }
    rep.bytes = pos;
    writeManifest();
    sinceFlush = 0;
  }
}

/** الختم الصريح: ترويسة، ثم قراءةٌ ومطابقة. لا يُعدّ محفوظًا قبلها. */
async function seal(reason: string) {
  if (closed || !rep) return;
  closed = true;
  if (port) {
    port.onmessage = null;
    try {
      port.close();
    } catch {
      /* noop */
    }
    port = null;
  }
  writePending();
  const dataBytes = rep.samples * PCM24_BYTES;
  rep.endReason = reason;
  let headerWritten = false;
  try {
    ah.write(wavHeader24(rep.sampleRate, dataBytes), { at: 0 });
    ah.truncate(WAV_HEADER_BYTES + dataBytes);
    ah.flush();
    ah.close();
    ah = null;
    headerWritten = true;
  } catch (e) {
    rep.writeError = rep.writeError ?? `seal: ${String((e as Error)?.message ?? e).slice(0, 120)}`;
  }
  // القراءة من الملف نفسه بعد إغلاقه: الترويسة، والطول، وذيل الصوت المكتوب
  let headerOk = false;
  let lengthOk = false;
  let tailOk = false;
  let fileBytes = 0;
  let why: string | undefined;
  try {
    const f = await (await root!.getFileHandle(TAKE_WAV)).getFile();
    fileBytes = f.size;
    const head = new Uint8Array(await f.slice(0, WAV_HEADER_BYTES).arrayBuffer());
    const info = parseWavHeader(head);
    headerOk = info.ok && info.sampleRate === rep.sampleRate && info.bits === 24 && info.channels === 1 && info.dataBytes === dataBytes;
    lengthOk = fileBytes === WAV_HEADER_BYTES + dataBytes;
    if (lastTail.length) {
      const got = new Uint8Array(await f.slice(fileBytes - lastTail.length, fileBytes).arrayBuffer());
      tailOk = got.length === lastTail.length && got.every((b, i) => b === lastTail[i]);
    } else tailOk = dataBytes === 0;
    if (!headerOk) why = info.ok ? 'header-mismatch' : `header-${info.reason}`;
    else if (!lengthOk) why = 'length-mismatch';
    else if (!tailOk) why = 'tail-mismatch';
  } catch (e) {
    why = `read: ${String((e as Error)?.message ?? e).slice(0, 120)}`;
  }
  rep.bytes = fileBytes;
  rep.sealedAt = Date.now();
  rep.seal = { headerOk, lengthOk, tailOk, fileBytes, reason: why };
  rep.state = headerWritten && headerOk && lengthOk && tailOk && !rep.writeError ? 'sealed' : 'failed';
  writeManifest();
  try {
    mah?.close();
  } catch {
    /* noop */
  }
  mah = null;
  post({ type: 'sealed', report: rep });
}

async function removeTake(d: FileSystemDirectoryHandle) {
  for (const n of [TAKE_WAV, TAKE_JSON]) {
    try {
      await d.removeEntry(n);
    } catch {
      /* غير موجود */
    }
  }
}

/**
 * تسجيلٌ لم يُختم (أُغلق التطبيق فجأة): تُرمَّم ترويسته من حجم الملف، فيبقى ما كُتب.
 * ولا يُعدّ «مختومًا»: حالته recovered.
 */
async function scan() {
  const d = await dir();
  let man: TakeReport | null = null;
  try {
    const txt = await (await (await d.getFileHandle(TAKE_JSON)).getFile()).text();
    man = JSON.parse(txt) as TakeReport;
  } catch {
    post({ type: 'scanned', report: null });
    return;
  }
  if (!man || man.v !== 1) {
    post({ type: 'scanned', report: null });
    return;
  }
  if (man.state === 'recording') {
    try {
      const fh = await d.getFileHandle(TAKE_WAV);
      const a: any = await (fh as any).createSyncAccessHandle();
      const size = a.getSize();
      const dataBytes = Math.max(0, Math.floor((size - WAV_HEADER_BYTES) / PCM24_BYTES) * PCM24_BYTES);
      a.truncate(WAV_HEADER_BYTES + dataBytes);
      a.write(wavHeader24(man.sampleRate, dataBytes), { at: 0 });
      a.flush();
      a.close();
      man.samples = dataBytes / PCM24_BYTES;
      man.bytes = WAV_HEADER_BYTES + dataBytes;
      man.state = 'recovered';
      man.endReason = 'app-closed';
      const mh = await d.getFileHandle(TAKE_JSON);
      const m: any = await (mh as any).createSyncAccessHandle();
      const bytes = new TextEncoder().encode(JSON.stringify(man));
      m.truncate(0);
      m.write(bytes, { at: 0 });
      m.flush();
      m.close();
    } catch (e) {
      man.state = 'failed';
      man.writeError = `recover: ${String((e as Error)?.message ?? e).slice(0, 120)}`;
    }
  }
  post({ type: 'scanned', report: man });
}

self.onmessage = async (ev: MessageEvent<Msg>) => {
  const m = ev.data;
  try {
    if (m.type === 'open') {
      root = await dir();
      // تسجيلٌ واحد محفوظ: آخرُ تسجيل يبقى حتى يبدأ التالي
      await removeTake(root);
      const fh = await root.getFileHandle(TAKE_WAV, { create: true });
      ah = await (fh as any).createSyncAccessHandle();
      ah.truncate(0);
      ah.write(wavHeader24(m.sampleRate, 0), { at: 0 });
      const mh = await root.getFileHandle(TAKE_JSON, { create: true });
      mah = await (mh as any).createSyncAccessHandle();
      pos = WAV_HEADER_BYTES;
      pend = new Uint8Array(Math.ceil(m.sampleRate * CHUNK_S * 2) * PCM24_BYTES);
      pendLen = 0;
      lastTail = new Uint8Array(0);
      lastF = -1;
      lastLen = 0;
      sinceStats = 0;
      sinceFlush = 0;
      winPeak = 0;
      winSum = 0;
      winN = 0;
      frameLen = Math.max(64, Math.round(m.sampleRate / 100));
      frameBuf = new Float32Array(frameLen);
      frameFill = 0;
      floorInit = false;
      voicedRun = 0;
      lastVoicedSample = -1;
      lastLoudVoicedSample = -1;
      rep = {
        v: 1,
        id: m.id,
        state: 'recording',
        sampleRate: m.sampleRate,
        samples: 0,
        bytes: WAV_HEADER_BYTES,
        startedAt: m.startedAt,
        clips: 0,
        maxPeakDb: -180,
        gaps: [],
        gapCount: 0,
        gapSamples: 0,
        blocks: 0,
        marks: [],
        persisted: m.persisted,
      };
      writeManifest();
      closed = false;
      port = m.port;
      port.onmessage = (e: MessageEvent<{ f?: number; d?: Float32Array | null; end?: boolean; reason?: string }>) => {
        const x = e.data;
        if (x?.end) {
          void seal(typeof x.reason === 'string' ? x.reason.slice(0, 40) : 'stop');
          return;
        }
        if (typeof x?.f === 'number') onBlock(x.f, x.d ?? null);
      };
      post({ type: 'opened' });
    } else if (m.type === 'mark') {
      if (rep && !closed && rep.marks.length < MAX_MARKS) {
        rep.marks.push({ kind: m.kind, at: m.at, atSample: rep.samples, detail: m.detail?.slice(0, 80) });
      }
    } else if (m.type === 'finalize') {
      await seal(m.reason);
    } else if (m.type === 'discard') {
      closed = true;
      if (port) {
        port.onmessage = null;
        port = null;
      }
      try {
        ah?.close();
      } catch {
        /* noop */
      }
      try {
        mah?.close();
      } catch {
        /* noop */
      }
      ah = null;
      mah = null;
      rep = null;
      await removeTake(root ?? (await dir()));
      post({ type: 'discarded' });
    } else if (m.type === 'scan') {
      await scan();
    } else if (m.type === 'remove') {
      await removeTake(await dir());
      post({ type: 'removed' });
    }
  } catch (e) {
    post({ type: 'error', where: m?.type, message: String((e as Error)?.message ?? e).slice(0, 200) });
  }
};
