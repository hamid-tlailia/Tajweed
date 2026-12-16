// TAHQĪQ — WAV (PCM 24-bit, mono) for the original recording: header, sample conversion, verification.
//
// No resampling, no normalisation, no filtering: each Float32 sample that reached the app
// is written as the nearest 24-bit integer. A sample at or beyond ±1.0 is counted as a clip
// (and written at the 24-bit limit), never altered silently: the count goes to the report.

export const WAV_HEADER_BYTES = 44;
export const PCM24_BYTES = 3;

/** ترويسة WAV لـ PCM ‏24-bit أحادي */
export function wavHeader24(sampleRate: number, dataBytes: number): Uint8Array {
  const h = new DataView(new ArrayBuffer(WAV_HEADER_BYTES));
  const s = (o: number, t: string) => {
    for (let i = 0; i < t.length; i++) h.setUint8(o + i, t.charCodeAt(i));
  };
  s(0, 'RIFF');
  h.setUint32(4, 36 + dataBytes, true);
  s(8, 'WAVE');
  s(12, 'fmt ');
  h.setUint32(16, 16, true);
  h.setUint16(20, 1, true); // PCM
  h.setUint16(22, 1, true); // أحادي
  h.setUint32(24, sampleRate, true);
  h.setUint32(28, sampleRate * PCM24_BYTES, true);
  h.setUint16(32, PCM24_BYTES, true);
  h.setUint16(34, 24, true);
  s(36, 'data');
  h.setUint32(40, dataBytes, true);
  return new Uint8Array(h.buffer);
}

export interface WavInfo {
  ok: boolean;
  sampleRate: number;
  bits: number;
  channels: number;
  dataBytes: number;
  riffBytes: number;
  reason?: string;
}

/** قراءة الترويسة والتحقّق منها (لا يُعدّ التسجيل محفوظًا قبل أن تُقرأ وتطابق) */
export function parseWavHeader(buf: Uint8Array): WavInfo {
  const bad = (reason: string): WavInfo => ({ ok: false, sampleRate: 0, bits: 0, channels: 0, dataBytes: 0, riffBytes: 0, reason });
  if (buf.length < WAV_HEADER_BYTES) return bad('short');
  const d = new DataView(buf.buffer, buf.byteOffset, WAV_HEADER_BYTES);
  const tag = (o: number) => String.fromCharCode(d.getUint8(o), d.getUint8(o + 1), d.getUint8(o + 2), d.getUint8(o + 3));
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE' || tag(12) !== 'fmt ' || tag(36) !== 'data') return bad('tags');
  if (d.getUint16(20, true) !== 1) return bad('format');
  return {
    ok: true,
    channels: d.getUint16(22, true),
    sampleRate: d.getUint32(24, true),
    bits: d.getUint16(34, true),
    riffBytes: d.getUint32(4, true),
    dataBytes: d.getUint32(40, true),
  };
}

/**
 * Float32 → PCM 24-bit (little-endian). يُرجع عدد العيّنات المقصوصة (|x| ≥ 1.0).
 * القيمة المقصوصة تُكتب عند حدّ 24-bit، ويُبلَّغ عنها، ولا تُعدَّل غيرها.
 */
export function floatTo24(src: Float32Array, out: Uint8Array, outOffset = 0): number {
  let clips = 0;
  for (let i = 0, o = outOffset; i < src.length; i++, o += 3) {
    let v = src[i];
    if (!(v > -1 && v < 1)) {
      // NaN يُعدّ قصًّا أيضًا: لا يُكتب رقمٌ لم يصل
      clips++;
      v = v >= 1 ? 1 : v <= -1 ? -1 : 0;
    }
    let n = Math.round(v < 0 ? v * 8388608 : v * 8388607);
    if (n < 0) n += 16777216;
    out[o] = n & 255;
    out[o + 1] = (n >> 8) & 255;
    out[o + 2] = (n >> 16) & 255;
  }
  return clips;
}

/** PCM 24-bit → Float32 (للاختبار والقراءة) */
export function pcm24ToFloat(src: Uint8Array): Float32Array {
  const n = Math.floor(src.length / 3);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let v = src[3 * i] | (src[3 * i + 1] << 8) | (src[3 * i + 2] << 16);
    if (v & 0x800000) v -= 16777216;
    out[i] = v < 0 ? v / 8388608 : v / 8388607;
  }
  return out;
}

/** مستوى بالديسيبل نسبةً إلى أعلى مستوى رقمي (dBFS)، مع حدٍّ أدنى */
export function toDb(x: number): number {
  return x > 1e-9 ? 20 * Math.log10(x) : -180;
}
