'use client';

/** نتيجة التعرّف الأصلي في المتصفح. قد تستخدم بعض المتصفحات خدمةً سحابية؛
 * لذلك هي قناة اختيارية مساعدة وليست بديلًا قسريًا عن التحليل المحلي. */
export interface BrowserSpeechUpdate {
  text: string;
  final: boolean;
}

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
  onstart?: (() => void) | null;
  onaudiostart?: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};

export function browserSpeechAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as any;
  return !!(w.SpeechRecognition || w.webkitSpeechRecognition);
}

/** يشغّل Web Speech API بالتوازي مع التسجيل ويعيد النص النهائي والمؤقت مجتمعين. */
/**
 * أحداث جلسة التعرّف (بدءٌ، وبدءُ سماع الصوت، وانتهاءٌ، وخطأ، وإعادة تشغيل) — تُعلَّم بموضعها
 * في تقرير التسجيل الأصلي، لأنّ بدء التعرّف قد يغيّر مستوى المايك (قيس على الهاتف).
 */
export type BrowserSpeechEvent = 'start' | 'audiostart' | 'end' | 'error' | 'restart';

export function startBrowserSpeech(
  onUpdate: (u: BrowserSpeechUpdate) => void,
  onEvent?: (kind: BrowserSpeechEvent, detail?: string) => void,
): { stop: () => void; abort: () => void; text: () => string } | null {
  if (!browserSpeechAvailable()) return null;
  const w = window as any;
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  const rec: Recognition = new Ctor();
  rec.lang = 'ar-SA';
  rec.continuous = true;
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  let settled = '';
  let latest = '';
  let stopped = false;
  rec.onresult = (event: any) => {
    let interim = '';
    for (let i = event.resultIndex ?? 0; i < event.results.length; i++) {
      const phrase = String(event.results[i]?.[0]?.transcript ?? '').trim();
      if (!phrase) continue;
      if (event.results[i].isFinal) settled = `${settled} ${phrase}`.trim();
      else interim = `${interim} ${phrase}`.trim();
    }
    latest = `${settled} ${interim}`.trim();
    onUpdate({ text: latest, final: !interim });
  };
  const note = (k: BrowserSpeechEvent, d?: string) => {
    try { onEvent?.(k, d); } catch { /* لا يعطّل التعرّف */ }
  };
  rec.onstart = () => note('start');
  rec.onaudiostart = () => note('audiostart');
  rec.onerror = (e: any) => note('error', typeof e?.error === 'string' ? e.error : undefined);
  rec.onend = () => {
    note('end');
    // Chrome قد ينهي جلسة الاستماع تلقائيًا بعد صمت؛ أعدها ما دام التسجيل مستمرًا.
    if (!stopped) {
      try { rec.start(); note('restart'); } catch { /* جلسة ما زالت تُغلق */ }
    }
  };
  try { rec.start(); } catch { return null; }
  return {
    stop: () => {
      stopped = true;
      try { rec.stop(); } catch { /* noop */ }
    },
    /** إغلاقٌ فوريّ للمايك (مغادرة الشاشة): stop() ينتظر النتيجةَ الأخيرة فيبقى المايك مفتوحًا لحظات، وabort() لا ينتظر */
    abort: () => {
      stopped = true;
      try { rec.abort(); } catch { /* noop */ }
    },
    text: () => latest.trim(),
  };
}
