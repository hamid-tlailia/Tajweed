// TAHQĪQ — shared types and names for the original recording (main thread and writer worker).

export const REC_DIR = 'tahqiq-recordings';
export const TAKE_WAV = 'take.wav';
export const TAKE_JSON = 'take.json';

export interface TakeMark {
  kind: string;
  /** موضعها في التسجيل بالعيّنات (من عدد العيّنات المكتوبة لحظةَ وصولها) */
  atSample: number;
  /** زمن الساعة (Date.now) */
  at: number;
  detail?: string;
}

export interface TakeGap {
  atSample: number;
  samples: number;
  kind: 'jump' | 'noinput';
}

export interface TakeReport {
  v: 1;
  id: string;
  state: 'recording' | 'sealed' | 'recovered' | 'failed';
  sampleRate: number;
  samples: number;
  bytes: number;
  startedAt: number;
  sealedAt?: number;
  clips: number;
  maxPeakDb: number;
  gaps: TakeGap[];
  gapCount: number;
  gapSamples: number;
  blocks: number;
  marks: TakeMark[];
  persisted: boolean | null;
  endReason?: string;
  seal?: { headerOk: boolean; lengthOk: boolean; tailOk: boolean; fileBytes: number; reason?: string };
  writeError?: string;
}

export interface TakeStats {
  samples: number;
  sampleRate: number;
  peakDb: number;
  rmsDb: number;
  maxPeakDb: number;
  clips: number;
  gapCount: number;
  gapSamples: number;
  /** ثوانٍ منذ آخر صوت (أو منذ البدء إن لم يُسمع صوت) — تُعدّ بالعيّنات لا بالساعة */
  silentSec: number;
  everVoiced: boolean;
  /** القمّة دون −40 dBFS أثناء الكلام ثلاث ثوانٍ متصلة */
  lowLevel: boolean;
}

