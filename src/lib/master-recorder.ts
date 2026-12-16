'use client';

// TAHQĪQ — the original recording (path A): a third consumer of the same microphone stream.
//
// A second AudioContext at the track's own rate (no resampling by us) feeds a capture
// AudioWorklet that forwards every block, with its frame index, over a MessageChannel straight
// to a writer Worker (master-writer.worker.ts), which writes WAV PCM 24-bit to OPFS.
// The existing paths are not touched: MediaRecorder/Opus (analysis) and the 16 kHz context
// (live follow) keep receiving the same stream exactly as before.

import { REC_DIR, TAKE_WAV, type TakeReport, type TakeStats } from './master-types';

export type { TakeReport, TakeStats };

const WORKLET =
  "class M extends AudioWorkletProcessor{constructor(){super();this.out=null;this.done=false;" +
  "this.port.onmessage=(e)=>{const m=e.data;if(m&&m.port)this.out=m.port;else if(m&&m.end&&this.out&&!this.done){this.done=true;this.out.postMessage({end:true,reason:typeof m.reason==='string'?m.reason:'stop'})}}}" +
  "process(i){if(this.done)return false;const c=i[0]&&i[0][0];if(this.out)this.out.postMessage({f:currentFrame,d:c?c.slice(0):null});return true}}" +
  "registerProcessor('tahqiq-master',M)";

export function masterSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    typeof AudioWorkletNode !== 'undefined' &&
    typeof Worker !== 'undefined' &&
    typeof MessageChannel !== 'undefined' &&
    !!navigator.storage?.getDirectory
  );
}

/** طلب التخزين الدائم (مرة في الجلسة)، ويُرجع النتيجة كما أجاب المتصفّح */
let persistAsked: Promise<boolean | null> | null = null;
export function requestPersist(): Promise<boolean | null> {
  if (!persistAsked) {
    persistAsked = (async () => {
      try {
        if (!navigator.storage?.persist) return null;
        if (await navigator.storage.persisted?.()) return true;
        return await navigator.storage.persist();
      } catch {
        return null;
      }
    })();
  }
  return persistAsked;
}

function newWorker(): Worker {
  return new Worker(new URL('./master-writer.worker.ts', import.meta.url), { type: 'module' });
}

export class MasterRecorder {
  private ctx: AudioContext | null = null;
  private src: MediaStreamAudioSourceNode | null = null;
  private node: AudioWorkletNode | null = null;
  private sink: GainNode | null = null;
  private worker: Worker | null = null;
  private sealing: Promise<TakeReport | null> | null = null;
  private onTrack: ((e: Event) => void) | null = null;
  private track: MediaStreamTrack | null = null;
  private opened = false;
  /** أُوقف أو تُرك قبل أن يكتمل البدء: لا يُفتح شيء بعده */
  private stopped = false;
  onStats: ((s: TakeStats) => void) | null = null;
  /** يكتب الآن (فُتح ولم يُختم) */
  get active(): boolean {
    return this.opened && !this.stopped;
  }
  /** خطأ يمنع التسجيل الأصلي (لا يمنع التلاوة ولا التحليل) */
  error: string | null = null;
  sampleRate = 0;

  async start(stream: MediaStream, persisted: boolean | null): Promise<boolean> {
    if (this.stopped) return false;
    try {
      const track = stream.getAudioTracks()[0];
      if (!track) throw new Error('no-track');
      this.track = track;
      const trackRate = (track.getSettings?.() as MediaTrackSettings | undefined)?.sampleRate;
      const AC: typeof AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      // بمعدّل المسار نفسه: لا إعادة تشكيل من المتصفّح ولا منّا
      try {
        this.ctx = trackRate ? new AC({ sampleRate: trackRate }) : new AC();
      } catch {
        this.ctx = new AC();
      }
      const ctx = this.ctx;
      if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
      this.sampleRate = ctx.sampleRate;
      const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
      try {
        await ctx.audioWorklet.addModule(url);
      } finally {
        URL.revokeObjectURL(url);
      }
      if (this.stopped) throw new Error('stopped-before-start');
      const worker = newWorker();
      this.worker = worker;
      const ch = new MessageChannel();
      const opened = new Promise<void>((res, rej) => {
        const t = setTimeout(() => rej(new Error('open-timeout')), 8000);
        worker.onmessage = (e: MessageEvent<any>) => {
          const m = e.data;
          if (m?.type === 'opened') {
            clearTimeout(t);
            res();
          } else if (m?.type === 'error' && !this.opened) {
            clearTimeout(t);
            rej(new Error(m.message));
          }
          this.onWorker(m);
        };
      });
      worker.postMessage(
        {
          type: 'open',
          port: ch.port2,
          sampleRate: ctx.sampleRate,
          startedAt: Date.now(),
          persisted,
          id: `${Date.now().toString(36)}`,
        },
        [ch.port2],
      );
      await opened;
      if (this.stopped) throw new Error('stopped-before-start');
      this.opened = true;
      for (const m of this.early) worker.postMessage({ type: 'mark', ...m });
      this.early = [];
      const node = new AudioWorkletNode(ctx, 'tahqiq-master', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1 });
      node.port.postMessage({ port: ch.port1 }, [ch.port1]);
      const src = ctx.createMediaStreamSource(stream);
      const sink = ctx.createGain();
      sink.gain.value = 0;
      src.connect(node);
      node.connect(sink);
      sink.connect(ctx.destination);
      this.src = src;
      this.node = node;
      this.sink = sink;
      // انقطاع المايك وحالة السياق: تُعلَّم في التقرير بموضعها
      const onTrack = (e: Event) => this.mark(`track-${e.type}`);
      this.onTrack = onTrack;
      track.addEventListener('mute', onTrack);
      track.addEventListener('unmute', onTrack);
      track.addEventListener('ended', onTrack);
      ctx.onstatechange = () => this.mark('context', ctx.state);
      if (trackRate && trackRate !== ctx.sampleRate) this.mark('rate-mismatch', `${trackRate}→${ctx.sampleRate}`);
      return true;
    } catch (e: any) {
      this.error = String(e?.message ?? e).slice(0, 120);
      this.teardown();
      try {
        this.worker?.postMessage({ type: 'discard' });
      } catch {
        /* noop */
      }
      this.terminateLater();
      return false;
    }
  }

  private sealedResolve: ((r: TakeReport | null) => void) | null = null;

  private onWorker(m: any) {
    if (!m) return;
    if (m.type === 'stats') this.onStats?.(m.stats as TakeStats);
    else if (m.type === 'sealed') {
      this.sealedResolve?.(m.report as TakeReport);
      this.sealedResolve = null;
    } else if (m.type === 'error' && this.opened) {
      this.mark('writer-error', String(m.message ?? ''));
    }
  }

  private early: { kind: string; at: number; detail?: string }[] = [];

  /**
   * تعليمُ حدثٍ في تقرير السلامة بموضعه من التسجيل (بدء Web Speech، القفل، …).
   * ما يقع قبل أن يُفتح الملف يُحفظ ويُرسل بعده بزمنه (يبدأ التسجيل الأصلي بالتوازي
   * مع المسارين الحاليين فلا يؤخّر أيًّا منهما).
   */
  mark(kind: string, detail?: string): void {
    const m = { type: 'mark', kind, at: Date.now(), detail };
    if (!this.opened) {
      if (this.early.length < 50) this.early.push(m);
      return;
    }
    try {
      this.worker?.postMessage(m);
    } catch {
      /* noop */
    }
  }

  /**
   * الختم: آخر دفعةٍ من خيط الصوت ثم علامة النهاية على القناة نفسها (فلا تصل دفعةٌ بعد
   * الإغلاق)، ثم يكتب العامل الترويسة ويقرؤها ويطابق الطول. ويُنتظر قبل التحليل.
   */
  seal(reason = 'stop', timeoutMs = 6000): Promise<TakeReport | null> {
    if (this.sealing) return this.sealing;
    if (!this.opened || !this.worker) {
      this.stopped = true;
      return Promise.resolve(null);
    }
    this.stopped = true;
    this.sealing = new Promise<TakeReport | null>((resolve) => {
      let done = false;
      const finish = (r: TakeReport | null) => {
        if (done) return;
        done = true;
        clearTimeout(hard);
        clearTimeout(fallback);
        this.teardown();
        this.terminateLater();
        resolve(r);
      };
      this.sealedResolve = finish;
      const hard = setTimeout(() => finish(null), timeoutMs);
      // لم تصل علامةُ النهاية من خيط الصوت (سياقٌ معلَّق مثلًا): يُختم بما وصل
      const fallback = setTimeout(() => {
        try {
          this.worker?.postMessage({ type: 'finalize', reason: `${reason}-fallback` });
        } catch {
          /* noop */
        }
      }, 800);
      this.mark('seal', reason);
      if (reason !== 'stop') this.mark('end-reason', reason);
      try {
        this.node?.port.postMessage({ end: true, reason });
      } catch {
        /* يُختم بالاحتياط */
      }
    });
    return this.sealing;
  }

  /** مغادرةٌ قبل الإيقاف: يُغلق في الحال ويُحذف ما كُتب (التسجيل المتروك لا يُحلَّل ولا يُحفظ) */
  discard(): void {
    this.stopped = true;
    this.teardown();
    try {
      this.worker?.postMessage({ type: 'discard' });
    } catch {
      /* noop */
    }
    this.terminateLater();
  }

  private teardown() {
    if (this.track && this.onTrack) {
      this.track.removeEventListener('mute', this.onTrack);
      this.track.removeEventListener('unmute', this.onTrack);
      this.track.removeEventListener('ended', this.onTrack);
    }
    this.onTrack = null;
    this.track = null;
    try {
      this.src?.disconnect();
      this.node?.disconnect();
      this.sink?.disconnect();
    } catch {
      /* noop */
    }
    if (this.ctx) this.ctx.onstatechange = null;
    this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.src = null;
    this.node = null;
    this.sink = null;
    this.onStats = null;
  }

  /** يُنهى العامل بعد أن يُنهي ما بيده (الحذف أو الختم) */
  private terminateLater() {
    const w = this.worker;
    this.worker = null;
    if (w) setTimeout(() => w.terminate(), 3000);
  }
}

/* ------------------------------------------------------------------ */
/* آخر تسجيل محفوظ: قراءة، واستعادة غير المختوم، وحذف                     */
/* ------------------------------------------------------------------ */

function oneShot<T>(msg: unknown, want: string): Promise<T | null> {
  return new Promise((resolve) => {
    let w: Worker;
    try {
      w = newWorker();
    } catch {
      resolve(null);
      return;
    }
    const t = setTimeout(() => {
      w.terminate();
      resolve(null);
    }, 8000);
    w.onmessage = (e: MessageEvent<any>) => {
      if (e.data?.type === want || e.data?.type === 'error') {
        clearTimeout(t);
        w.terminate();
        resolve(e.data?.type === want ? (e.data as T) : null);
      }
    };
    w.postMessage(msg);
  });
}

/** يقرأ تقرير آخر تسجيل، ويرمّم تسجيلًا لم يُختم (أُغلق التطبيق أثناءه) */
export async function scanLastTake(): Promise<TakeReport | null> {
  if (!masterSupported()) return null;
  const r = await oneShot<{ report: TakeReport | null }>({ type: 'scan' }, 'scanned');
  return r?.report ?? null;
}

export async function removeLastTake(): Promise<void> {
  if (!masterSupported()) return;
  await oneShot({ type: 'remove' }, 'removed');
}

export async function lastTakeFile(name: string): Promise<File | null> {
  try {
    const top = await navigator.storage.getDirectory();
    const d = await top.getDirectoryHandle(REC_DIR);
    const f = await (await d.getFileHandle(TAKE_WAV)).getFile();
    return new File([f], name, { type: 'audio/wav' });
  } catch {
    return null;
  }
}
