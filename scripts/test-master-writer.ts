/**
 * اختبار كاتب التسجيل الأصلي (src/lib/master-writer.worker.ts) في Node، بتخزينٍ وهميّ
 * في الذاكرة يحاكي OPFS (مقابض الكتابة المتزامنة)، وبإشاراتٍ تُولَّد هنا (لا صوت بشريّ).
 *
 * ١) ما يُكتب في الملف هو العيّنات نفسها (24-bit)، والترويسة تطابق عددها، والحالة «مختوم».
 * ٢) الفجوة تُكشف بعدّ الإطارات وتُسجَّل بموضعها، ولا تُملأ بصمتٍ مصنوع.
 * ٣) القصّ يُعدّ في التقرير.
 * ٤) سبب الختم (التوقّف التلقائي) يصل إلى التقرير.
 * ٥) الصمت بعد الكلام يُقاس بالعيّنات (للتوقّف التلقائي وحده)، وتنبيه انخفاض المستوى.
 * ٦) إغلاقٌ مفاجئ قبل الختم: تُرمَّم الترويسة من حجم الملف ويُعلَّم «غير مكتمل».
 * ٧) الحذف عند المغادرة لا يُبقي ملفًّا.
 * ٨) ختمٌ فشلت مطابقته لا يُعدّ محفوظًا.
 */
import { floatTo24, parseWavHeader } from '../src/lib/wav';
import type { TakeReport, TakeStats } from '../src/lib/master-types';

let fail = 0;
const check = (name: string, ok: boolean, info = '') => {
  if (!ok) fail++;
  console.log(`${ok ? '✔' : '✘'} ${name}${info ? `  →  ${info}` : ''}`);
};

// ── تخزينٌ وهميّ يحاكي OPFS ──
class MemFile {
  data = new Uint8Array(0);
  size = 0;
  corruptOnClose = false;
  ensure(n: number) {
    if (this.data.length < n) {
      const g = new Uint8Array(Math.max(n, this.data.length * 2));
      g.set(this.data.subarray(0, this.size));
      this.data = g;
    }
  }
  bytes() {
    return this.data.slice(0, this.size);
  }
}
const files = new Map<string, MemFile>();
function syncHandle(f: MemFile) {
  return {
    write(buf: Uint8Array, o: { at: number }) {
      f.ensure(o.at + buf.length);
      f.data.set(buf, o.at);
      f.size = Math.max(f.size, o.at + buf.length);
      return buf.length;
    },
    truncate(n: number) {
      f.ensure(n);
      if (n > f.size) f.data.fill(0, f.size, n);
      f.size = n;
    },
    getSize: () => f.size,
    flush() {},
    close() {
      if (f.corruptOnClose && f.size > 44) f.data[f.size - 1] ^= 0xff;
    },
  };
}
const dirHandle = {
  async getDirectoryHandle() {
    return dirHandle;
  },
  async getFileHandle(name: string, o?: { create?: boolean }) {
    let f = files.get(name);
    if (!f) {
      if (!o?.create) throw Object.assign(new Error('NotFound'), { name: 'NotFoundError' });
      f = new MemFile();
      files.set(name, f);
    }
    const ff = f;
    return {
      async createSyncAccessHandle() {
        return syncHandle(ff);
      },
      async getFile() {
        return new Blob([ff.bytes()]);
      },
    };
  },
  async removeEntry(name: string) {
    if (!files.delete(name)) throw new Error('NotFound');
  },
};
Object.defineProperty(globalThis, 'navigator', { value: { storage: { getDirectory: async () => dirHandle } }, configurable: true });

// ── العامل في هذا الخيط ──
type Out = { type: string; report?: TakeReport; stats?: TakeStats; message?: string };
const outbox: Out[] = [];
const waiters: ((m: Out) => void)[] = [];
(globalThis as any).self = globalThis;
(globalThis as any).postMessage = (m: Out) => {
  outbox.push(m);
  for (const w of waiters.splice(0)) w(m);
};
const send = (m: unknown) => (globalThis as any).onmessage({ data: m });
const next = (type: string, ms = 3000) =>
  new Promise<Out>((res, rej) => {
    const found = outbox.find((x) => x.type === type);
    if (found) {
      outbox.splice(outbox.indexOf(found), 1);
      return res(found);
    }
    const t = setTimeout(() => rej(new Error('لم يصل: ' + type)), ms);
    const w = (m: Out) => {
      if (m.type === type) {
        clearTimeout(t);
        outbox.splice(outbox.indexOf(m), 1);
        res(m);
      } else waiters.push(w);
    };
    waiters.push(w);
  });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const SR = 48000;
const B = 128;
function tone(n: number, amp: number, f0 = 220, phase0 = 0) {
  const a = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = amp * Math.sin((2 * Math.PI * f0 * (phase0 + i)) / SR);
  return a;
}

async function open() {
  for (const k of outbox.splice(0)) void k;
  const ch = new MessageChannel();
  send({ type: 'open', port: ch.port2, sampleRate: SR, startedAt: Date.now(), persisted: true, id: 't' });
  await next('opened');
  let f = 0;
  const sent: Float32Array[] = [];
  return {
    /** يُرسل الإشارة كتلًا من ١٢٨ عيّنة كما يفعل خيط الصوت */
    feed(sig: Float32Array, keep = true) {
      for (let i = 0; i < sig.length; i += B) {
        const d = sig.slice(i, i + B);
        ch.port1.postMessage({ f, d });
        f += d.length;
        if (keep) sent.push(d);
      }
    },
    skip(frames: number) {
      f += frames;
    },
    noinput() {
      ch.port1.postMessage({ f, d: null });
      f += B;
    },
    end(reason?: string) {
      ch.port1.postMessage(reason ? { end: true, reason } : { end: true });
    },
    sent,
    async drain() {
      await sleep(50);
    },
  };
}
const statsOf = () => outbox.filter((x) => x.type === 'stats').map((x) => x.stats!);

async function main() {
  await import('../src/lib/master-writer.worker');

  // ١ و٢: الكتابة الأمينة والفجوة
  {
    const t = await open();
    t.feed(tone(SR, 0.5));
    t.skip(256); // فجوة: ٢٥٦ إطارًا لم تصل
    t.noinput(); // كتلةٌ بلا مدخل
    t.feed(tone(SR / 2, 0.3, 330));
    t.end();
    const r = (await next('sealed')).report!;
    const wav = files.get('take.wav')!.bytes();
    const h = parseWavHeader(wav.subarray(0, 44));
    const all = new Float32Array(t.sent.reduce((n, a) => n + a.length, 0));
    let o = 0;
    for (const a of t.sent) {
      all.set(a, o);
      o += a.length;
    }
    const expect = new Uint8Array(all.length * 3);
    floatTo24(all, expect);
    const body = wav.subarray(44);
    const same = body.length === expect.length && body.every((b, i) => b === expect[i]);
    check('الحالة «مختوم» بعد قراءة الترويسة ومطابقة الطول والذيل', r.state === 'sealed' && !!r.seal?.headerOk && !!r.seal?.lengthOk && !!r.seal?.tailOk, JSON.stringify(r.seal));
    check('عدد العيّنات = ما وصل فقط (بلا الفجوة)', r.samples === all.length && h.dataBytes === all.length * 3, `samples=${r.samples} sent=${all.length}`);
    check('محتوى الملف هو العيّنات نفسها بايتًا ببايت', same);
    check('الفجوتان سُجّلتا بموضعهما ولم تُملآ', r.gapCount === 2 && r.gaps[0].kind === 'jump' && r.gaps[0].samples === 256 && r.gaps[0].atSample === SR && r.gaps[1].kind === 'noinput', JSON.stringify(r.gaps));
    check('سبب الإيقاف العادي «stop»', r.endReason === 'stop');
    check('لا قصّ ولا خطأ كتابة', r.clips === 0 && !r.writeError && r.persisted === true);
  }

  // ٣ و٤: القصّ، وسبب الختم التلقائي
  {
    const t = await open();
    const s = tone(SR / 4, 1.4);
    t.feed(s);
    t.end('silence-locked');
    const r = (await next('sealed')).report!;
    let n = 0;
    for (const v of s) if (!(v > -1 && v < 1)) n++;
    check('القصّ يُعدّ في التقرير', r.clips === n && n > 0, `clips=${r.clips} expected=${n}`);
    check('سبب الختم التلقائي يصل إلى التقرير', r.endReason === 'silence-locked', String(r.endReason));
  }

  // ٥: الصمت بعد الكلام، وتنبيه انخفاض المستوى
  {
    const t = await open();
    t.feed(new Float32Array(SR / 2)); // صمتٌ رقمي أوّلًا (أرضية الضجيج)
    t.feed(tone(SR, 0.3)); // كلامٌ ثانية
    t.feed(new Float32Array(SR * 2)); // صمتٌ ثانيتان
    await t.drain();
    const st = statsOf();
    const last = st[st.length - 1];
    check('الصمت بعد الكلام يُقاس بالعيّنات (≈٢ ث)', last.everVoiced && Math.abs(last.silentSec - 2) < 0.1, `silentSec=${last.silentSec.toFixed(3)}`);
    t.end();
    await next('sealed');
  }
  {
    const t = await open();
    t.feed(new Float32Array(SR / 2));
    t.feed(tone(SR * 4, 0.005)); // ذروة ≈ −46 dBFS أربع ثوانٍ
    await t.drain();
    const st = statsOf();
    const last = st[st.length - 1];
    check('صوتٌ منخفض (ذروته تحت −40 dBFS) ثلاث ثوانٍ يُنبَّه إليه', last.everVoiced && last.lowLevel, `peak=${last.peakDb.toFixed(1)} low=${last.lowLevel}`);
    t.end();
    await next('sealed');
  }
  {
    const t = await open();
    t.feed(new Float32Array(SR / 2));
    t.feed(tone(SR * 4, 0.3));
    await t.drain();
    const st = statsOf();
    check('صوتٌ عادي لا يُنبَّه إليه', !st[st.length - 1].lowLevel);
    t.end();
    await next('sealed');
  }

  // ٦: إغلاقٌ مفاجئ قبل الختم ثم استعادة
  {
    const t = await open();
    t.feed(tone(SR * 3, 0.4)); // يكفي لحفظٍ دوري (كل ٢ ث)
    await t.drain();
    const man = JSON.parse(new TextDecoder().decode(files.get('take.json')!.bytes())) as TakeReport;
    check('البيان الدوري يقول «يُسجَّل» قبل الختم', man.state === 'recording' && man.samples > 0);
    // يُفحص كما يفعل التطبيق عند فتحه بعد انهيار (حالةُ العامل القديم ضاعت)
    send({ type: 'scan' });
    const r = (await next('scanned')).report!;
    const wav = files.get('take.wav')!.bytes();
    const h = parseWavHeader(wav.subarray(0, 44));
    check('يُعلَّم «تسجيل غير مكتمل» وتُرمَّم ترويسته من حجمه', r.state === 'recovered' && r.endReason === 'app-closed' && h.ok && h.dataBytes === wav.length - 44 && r.samples * 3 === h.dataBytes, `samples=${r.samples}`);
    check('ما كُتب قبل الانهيار باقٍ (≥ ٢ ث)', r.samples >= 2 * SR);
    send({ type: 'remove' });
    await next('removed');
    check('حذفه يُزيل الملفين', !files.has('take.wav') && !files.has('take.json'));
  }

  // ٧: الحذف عند المغادرة
  {
    const t = await open();
    t.feed(tone(SR, 0.3));
    await t.drain();
    send({ type: 'discard' });
    await next('discarded');
    check('التسجيل المتروك يُحذف ولا يبقى ملفّ', !files.has('take.wav') && !files.has('take.json'));
    send({ type: 'scan' });
    const r = (await next('scanned')).report;
    check('لا يظهر بعدها «غير مكتمل»', r === null);
  }

  // ٨: ختمٌ لا يطابق (الذيل تغيّر عند الإغلاق) لا يُعدّ محفوظًا
  {
    const t = await open();
    t.feed(tone(SR / 2, 0.3));
    await t.drain();
    files.get('take.wav')!.corruptOnClose = true;
    t.end();
    const r = (await next('sealed')).report!;
    check('ذيلٌ لا يطابق ما كُتب → «لم يُختم»', r.state === 'failed' && r.seal?.reason === 'tail-mismatch', JSON.stringify(r.seal));
  }

  // التسجيل الجديد يحذف السابق: تسجيلٌ واحد على الهاتف
  {
    const t = await open();
    const wav = files.get('take.wav')!.bytes();
    check('بدء تسجيلٍ جديد يبدأ ملفًّا جديدًا (لا يبقى إلا آخر تسجيل)', wav.length === 44);
    t.end();
    await next('sealed');
  }

  console.log(fail ? `\n✘ ${fail} فشل` : '\n✔ كلّ اختبارات كاتب التسجيل نجحت');
  process.exit(fail ? 1 : 0);
}

main().catch((e) => {
  console.error('✘', e?.message ?? e);
  process.exit(2);
});
