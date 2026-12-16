/**
 * اختبارُ التسجيل الأصليّ في المتصفّح (المرحلة ١) — بأمرٍ واحد:
 *
 *     npm run test:original-recording
 *
 * يشغّل التطبيق المبنيّ، ويفتح Chrome بلا واجهة بمايكٍ وهمي يقرأ ملفّ WAV يُولَّد هنا
 * (نغماتٌ وصمت، لا صوتَ بشريًّا)، ثم يتحقّق من:
 *
 *   ١) الملف المحفوظ في تخزين المتصفّح: ترويسة 24-bit بمعدّل المايك، «مختوم»، وكلُّ عيّنةٍ فيه
 *      تطابق ما وصل إلى مستهلكٍ مستقلٍّ لمسار المايك نفسه (بعد AGC كما هو في التطبيق)، والقصّ
 *      في التقرير = القصّ في الملف.
 *   ٢) الختم التلقائي بعد الصمت والشاشة مفتوحة، مع ظهور العدّ التنازلي.
 *   ٣) الختم التلقائي بعد الصمت والشاشة مخفيّة، وبعد مدّةٍ قصوى مخفيّة.
 *   ٤) أطول تسجيل.
 *   ٥) المغادرة قبل الإيقاف: لا يبقى ملفّ.
 *   ٦) إعادة تحميل الصفحة أثناء التسجيل: يظهر «تسجيلٌ غير مكتمل» وما كُتب باقٍ.
 *
 * الحدود تُقصَّر للاختبار بمفتاح `tahqiq-rec-limits-test` في التخزين المحلّي. وإخفاءُ الشاشة
 * يُحاكى بتغيير visibilityState في الصفحة وإطلاق حدثه.
 *
 * ما لا يُختبر هنا: قفل الشاشة الحقيقي على الهاتف، والتعرّف في المتصفّح (Web Speech لا
 * يستمع في Chrome بلا واجهة)، وطريق التحليل كاملًا (نموذجه من شبكةٍ غير متاحة هنا).
 *
 *   --no-build      يشغّل آخرَ بناءٍ في ‎.next‎
 *   --url=<عنوان>   يختبر خادمًا قائمًا
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const args = process.argv.slice(2);
const urlArg = args.find((a) => a.startsWith('--url='))?.slice(6);
const noBuild = args.includes('--no-build');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SR = 48000;

if (typeof WebSocket === 'undefined') {
  console.error('✘ يلزم Node 22 فأحدث (WebSocket مضمَّن).');
  process.exit(2);
}

function findChrome() {
  return [
    process.env.CHROME_PATH,
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ]
    .filter(Boolean)
    .find((p) => fs.existsSync(p));
}

/** ملفّ WAV ‏16-bit أحاديّ ٤٨ ك.هرتز من دالّةٍ تُعطي العيّنة عند الزمن t؛ ويُعاد معه نصُّ العيّنات */
function makeWav(file, secs, fn) {
  const n = SR * secs;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  const pcm = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    pcm[i] = Math.round(fn(i / SR, i) * 32767);
    buf.writeInt16LE(pcm[i], 44 + i * 2);
  }
  fs.writeFileSync(file, buf);
  return pcm;
}

function freePort() {
  return new Promise((res, rej) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); });
    s.on('error', rej);
  });
}
function run(cmd, cmdArgs) {
  return new Promise((res, rej) => {
    const p = spawn(cmd, cmdArgs, { cwd: ROOT, stdio: 'inherit', env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' } });
    p.on('exit', (code) => (code === 0 ? res() : rej(new Error(`${cmd} → ${code}`))));
  });
}
async function waitHttp(url, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try { const r = await fetch(url); if (r.ok) return; } catch { /* لم يقم بعد */ }
    await sleep(300);
  }
  throw new Error('الخادم لم يقم: ' + url);
}

class Cdp {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.pending = new Map(); this.listeners = [];
    ws.onmessage = (ev) => {
      const m = JSON.parse(typeof ev.data === 'string' ? ev.data : ev.data.toString());
      if (m.id && this.pending.has(m.id)) {
        const { res, rej } = this.pending.get(m.id); this.pending.delete(m.id);
        m.error ? rej(new Error(m.error.message)) : res(m.result);
      } else if (m.method) for (const l of this.listeners) l(m);
    };
  }
  send(method, params = {}, sessionId) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    return new Promise((res, rej) => this.pending.set(id, { res, rej }));
  }
  on(fn) { this.listeners.push(fn); }
}

async function launchChrome(chrome, wav) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'orig-rec-'));
  const flags = [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`,
    '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`,
    '--autoplay-policy=no-user-gesture-required', '--no-first-run', '--no-default-browser-check', '--disable-gpu',
  ];
  if (process.getuid?.() === 0) flags.push('--no-sandbox');
  const proc = spawn(chrome, [...flags, 'about:blank'], { stdio: 'ignore' });
  const portFile = path.join(dir, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !fs.existsSync(portFile); i++) await sleep(100);
  const [port, wsPath] = fs.readFileSync(portFile, 'utf8').trim().split('\n');
  const ws = new WebSocket(`ws://127.0.0.1:${port}${wsPath}`);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  const close = async () => {
    try { ws.close(); } catch { /* مغلق */ }
    const gone = new Promise((r) => proc.once('exit', r));
    proc.kill();
    await Promise.race([gone, sleep(5000)]);
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* مؤقّت */ }
  };
  return { cdp: new Cdp(ws), close };
}

/** قبل سكربت الصفحة: إمكانُ محاكاة إخفاء الشاشة، وقراءةُ ملفّات التسجيل من تخزين المتصفّح */
const INIT = `(${() => {
  let vis = null;
  const d = Object.getOwnPropertyDescriptor(Document.prototype, 'visibilityState');
  Object.defineProperty(Document.prototype, 'visibilityState', { configurable: true, get() { return vis ?? d.get.call(this); } });
  const h = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden');
  Object.defineProperty(Document.prototype, 'hidden', { configurable: true, get() { return vis ? vis === 'hidden' : h.get.call(this); } });
  window.__setVis = (v) => { vis = v; document.dispatchEvent(new Event('visibilitychange')); };
  // مرجعٌ مستقلّ: مستهلكٌ آخر لمسار المايك نفسه بالمعدّل نفسه يحفظ ما يصله، ليُقارَن به الملف.
  // (لا يُقارَن بالملف الوهميّ مباشرةً لأنّ AGC — كما هو في التطبيق — يغيّر المستوى.)
  window.__ref = { chunks: [], frames: [], rate: 0 };
  const md = navigator.mediaDevices;
  const gum = md.getUserMedia.bind(md);
  md.getUserMedia = async (c) => {
    const st = await gum(c);
    try {
      const tr = st.getAudioTracks()[0];
      const rate = tr.getSettings().sampleRate || 48000;
      const ctx = new AudioContext({ sampleRate: rate });
      const code = "registerProcessor('ref-tap',class extends AudioWorkletProcessor{process(i){const x=i[0]&&i[0][0];if(x)this.port.postMessage({f:currentFrame,d:x.slice()});return true}})";
      await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'application/javascript' })));
      const n = new AudioWorkletNode(ctx, 'ref-tap');
      window.__ref = { chunks: [], frames: [], rate };
      n.port.onmessage = (e) => { window.__ref.chunks.push(e.data.d); window.__ref.frames.push(e.data.f); };
      const g = ctx.createGain(); g.gain.value = 0;
      ctx.createMediaStreamSource(st).connect(n).connect(g).connect(ctx.destination);
      tr.addEventListener('ended', () => ctx.close());
    } catch (e) { window.__refError = String(e); }
    return st;
  };
  window.__refDump = () => {
    const r = window.__ref; const n = r.chunks.reduce((a, c) => a + c.length, 0);
    const all = new Float32Array(n); let o = 0; let gaps = 0;
    for (let i = 0; i < r.chunks.length; i++) { all.set(r.chunks[i], o); o += r.chunks[i].length; if (i && r.frames[i] !== r.frames[i - 1] + r.chunks[i - 1].length) gaps++; }
    const b = new Uint8Array(all.buffer); let s = '';
    for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    return { rate: r.rate, gaps, b64: btoa(s), err: window.__refError ?? null };
  };
  window.__take = async () => {
    try {
      const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('tahqiq-recordings');
      const out = {};
      try { out.json = JSON.parse(await (await (await dir.getFileHandle('take.json')).getFile()).text()); } catch { out.json = null; }
      try {
        const b = new Uint8Array(await (await (await dir.getFileHandle('take.wav')).getFile()).arrayBuffer());
        out.size = b.length;
        let s = '';
        for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
        out.b64 = btoa(s);
      } catch { out.size = null; }
      return out;
    } catch { return { json: null, size: null }; }
  };
}})();`;

const START = '[aria-label="بدء التسجيل"],[aria-label="تسجيل من جديد"]';
const STOP = '[aria-label="إيقاف التسجيل"]';

function parse24(b64) {
  const b = Buffer.from(b64, 'base64');
  const h = {
    riff: b.toString('latin1', 0, 4), wave: b.toString('latin1', 8, 12), fmt: b.readUInt16LE(20),
    ch: b.readUInt16LE(22), rate: b.readUInt32LE(24), bits: b.readUInt16LE(34), data: b.readUInt32LE(40),
  };
  const n = Math.floor((b.length - 44) / 3);
  const s = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    let v = b[44 + 3 * i] | (b[45 + 3 * i] << 8) | (b[46 + 3 * i] << 16);
    if (v & 0x800000) v -= 16777216;
    s[i] = v;
  }
  return { h, s, bytes: b.length };
}

async function main() {
  const chrome = findChrome();
  if (!chrome) {
    console.error('✘ لم يُعثر على Chrome — اضبط CHROME_PATH على مسار المتصفّح.');
    process.exit(2);
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'orig-rec-wav-'));
  // نغماتٌ متغيّرة التردّد والسعة (لا تتكرّر داخل الثانية، فتُعرف مواضعها) وأجزاءُ صمت قصيرة
  const toneWav = path.join(tmp, 'tones.wav');
  const tones = makeWav(toneWav, 12, (t) => {
    const on = t % 1.5 < 1.0;
    return on ? (0.2 + 0.1 * Math.sin(2 * Math.PI * 0.7 * t)) * Math.sin(2 * Math.PI * (300 + 40 * Math.floor(t * 4)) * t) : 0;
  });
  // ثانيةٌ ونصف من النغمة ثم صمت (للختم بالصمت)
  const quietWav = path.join(tmp, 'tone-then-silence.wav');
  makeWav(quietWav, 30, (t) => (t < 1.5 ? 0.3 * Math.sin(2 * Math.PI * 440 * t) : 0));

  let server = null;
  let base = urlArg;
  if (!base) {
    if (!noBuild) await run(process.execPath, [path.join(ROOT, 'node_modules/next/dist/bin/next'), 'build']);
    const port = await freePort();
    server = spawn(process.execPath, [path.join(ROOT, 'node_modules/next/dist/bin/next'), 'start', '-H', '127.0.0.1', '-p', String(port)], {
      cwd: ROOT, stdio: 'ignore', env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' },
    });
    base = `http://127.0.0.1:${port}`;
    await waitHttp(base + '/', 30000);
  }

  let fail = 0;
  let total = 0;
  for (const [wav, group] of [[toneWav, 'tones'], [quietWav, 'quiet']]) {
    const { cdp, close } = await launchChrome(chrome, wav);

    async function scenario(name, limits, body) {
      total++;
      const { browserContextId } = await cdp.send('Target.createBrowserContext', { disposeOnDetach: true });
      const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank', browserContextId });
      const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
      const errors = [];
      cdp.on((m) => {
        if (m.sessionId === sessionId && m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails?.exception?.description?.split('\n')[0] ?? 'exception');
      });
      const s = (method, params) => cdp.send(method, params, sessionId);
      await s('Page.enable');
      await s('Runtime.enable');
      await s('Page.addScriptToEvaluateOnNewDocument', { source: INIT });
      if (limits) await s('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('tahqiq-rec-limits-test', ${JSON.stringify(JSON.stringify(limits))})` });
      const ev = async (expr) => {
        const r = await s('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
        return r.result.value;
      };
      const has = (sel) => ev(`[...document.querySelectorAll(${JSON.stringify(sel)})].some((b) => !b.disabled)`);
      const waitFor = async (sel, ms = 30000) => {
        const end = Date.now() + ms;
        while (Date.now() < end) { if (await has(sel)) return; await sleep(150); }
        throw new Error('لم يظهر: ' + sel);
      };
      const text = () => ev('document.body.innerText');
      const waitText = async (re, ms) => {
        const end = Date.now() + ms;
        while (Date.now() < end) { const t = await text(); const m = t.match(re); if (m) return m[0]; await sleep(150); }
        return null;
      };
      const click = (sel) => ev(`(() => { const b = document.querySelector(${JSON.stringify(sel)}); if (!b) throw new Error('لا يوجد ' + ${JSON.stringify(sel)}); b.click(); })()`);
      const waitSealed = async (ms) => {
        const end = Date.now() + ms;
        while (Date.now() < end) {
          const t = await ev('window.__take().then((x) => ({ json: x.json }))');
          if (t.json && t.json.state !== 'recording') return t.json;
          await sleep(250);
        }
        return null;
      };
      const t = {
        ev, waitFor, text, waitText, has, waitSealed,
        start: () => click(START),
        stop: () => click(STOP),
        hide: () => ev(`window.__setVis('hidden')`),
        take: () => ev('window.__take()'),
        leave: () => ev(`location.hash = '#home'`),
        reload: async () => { await ev('location.reload()').catch(() => {}); await sleep(1500); await waitFor(START); },
      };
      await s('Page.navigate', { url: base + '/#recite' });
      let line;
      try {
        await waitFor(START);
        await sleep(500);
        const { ok, info } = await body(t);
        const good = ok && errors.length === 0;
        if (!good) fail++;
        line = `${good ? '✔' : '✘'} ${name}  →  ${info}${errors.length ? `  · أخطاء الصفحة: ${errors.slice(0, 2).join(' | ')}` : ''}`;
      } catch (e) {
        fail++;
        line = `✘ ${name}  →  ${String(e.message ?? e).slice(0, 200)}`;
      }
      console.log(line);
      await cdp.send('Target.disposeBrowserContext', { browserContextId }).catch(() => {});
    }

    if (group === 'tones') {
      await scenario('١) الملف المحفوظ هو ما وصل من المايك، 24-bit ومختوم', null, async (t) => {
        await t.start(); await sleep(5000);
        await t.stop();
        const rep = await t.waitSealed(8000);
        const x = await t.take();
        const ref = await t.ev('window.__refDump()');
        const { h, s, bytes } = parse24(x.b64);
        const rb = Buffer.from(ref.b64, 'base64');
        const rf = new Float32Array(rb.buffer, rb.byteOffset, rb.length / 4);
        // المرجع محوَّلًا إلى 24-bit بالقاعدة نفسها (المقصوص عند الحدّ)
        const r24 = new Int32Array(rf.length);
        let refClips = 0;
        for (let i = 0; i < rf.length; i++) {
          let v = rf[i];
          if (!(v > -1 && v < 1)) { refClips++; v = v >= 1 ? 1 : v <= -1 ? -1 : 0; }
          r24[i] = Math.round(v < 0 ? v * 8388608 : v * 8388607);
        }
        // المقارنة بنوافذ ٠٫١ ث: كلُّ نافذةٍ من الملف تُطلب بعينها في المرجع قرب موضع سابقتها.
        // متصفّح Chrome يُدخل أحيانًا ١٠ م.ث من الأصفار في مسار مستهلكٍ واحد دون الآخر (رأيناها في
        // main نفسه في المرحلة صفر)، فتتزحزح المحاذاة. النافذة التي تقع فيها هذه الزحزحة وحدها لا
        // تطابق، وتُعدّ وتُذكر؛ وما سواها يجب أن يطابق بايتًا ببايت.
        // وقد يفقد مرجعُ الاختبار نفسُه (سياقٌ ثانٍ في المتصفّح الآلي المزدحم) إطارًا واحدًا؛ يُقبل ذلك
        // في المرجع وحده، مرّةً واحدة. وقد يُسقط المتصفّح تحت الحِمل كتلًا من مسار التسجيل نفسه؛ عندها
        // يجب أن يكون كلُّ سقوطٍ مسجّلًا في التقرير بموضعه (هذا ما نختبره: لا يُخفى فقدٌ)، وأن يبقى ما سواه مطابقًا.
        let fileClips = 0;
        for (let i = 0; i < s.length; i++) if (s[i] === 8388607 || s[i] === -8388608) fileClips++;
        const W = 4800;
        let prev = null, matched = 0, silent = 0, unmatched = 0, shifts = 0;
        for (let i0 = 0; i0 + W <= s.length; i0 += W) {
          let allZero = true;
          for (let j = 0; j < W && allZero; j++) allZero = s[i0 + j] === 0;
          if (allZero) { silent++; continue; }
          const tries = prev == null ? [...Array(r24.length - W).keys()].map((k) => k - i0) : [...Array(4001).keys()].map((d) => prev + (d % 2 ? (d + 1) / 2 : -d / 2));
          let found = null;
          for (const o of tries) {
            const k0 = i0 + o;
            if (k0 < 0 || k0 + W > r24.length) continue;
            let m = true;
            for (let j = 0; j < W && m; j++) m = r24[k0 + j] === s[i0 + j];
            if (m) { found = o; break; }
          }
          if (found == null) { unmatched++; continue; }
          if (prev != null && found !== prev) shifts++;
          prev = found; matched++;
        }
        const windows = matched + unmatched;
        const ok = rep?.state === 'sealed' && rep.seal?.headerOk && rep.seal?.lengthOk && rep.seal?.tailOk &&
          h.riff === 'RIFF' && h.wave === 'WAVE' && h.fmt === 1 && h.ch === 1 && h.rate === SR && h.bits === 24 && h.data === bytes - 44 &&
          rep.samples === s.length && rep.gapCount === rep.gaps.length && rep.gapCount <= 10 && ref.gaps <= 1 && matched >= 35 && unmatched <= 3 + rep.gapCount && unmatched <= shifts + ref.gaps + rep.gapCount + 1 &&
          rep.clips === fileClips && rep.endReason === 'stop';
        return {
          ok,
          info: `الحالة ${rep?.state} · ${h.rate} هرتز ${h.bits}-bit · ${(s.length / SR).toFixed(2)} ث من العيّنات · فجوات التسجيل ${rep?.gapCount} (${rep?.gapSamples} عيّنة، مسجّلة بمواضعها: ${rep?.gaps?.length}) وفي المرجع ${ref.gaps} · عيّنات التقرير ${rep?.samples} والملف ${s.length} · ختم ${rep?.seal?.headerOk}/${rep?.seal?.lengthOk}/${rep?.seal?.tailOk} · نوافذ ٠٫١ ث تطابق المرجع المستقلّ بايتًا ببايت ${matched}/${windows} (وصامتة ${silent}، وزحزحاتُ Chrome بين المستهلكَين ${shifts}) · قصّ في التقرير ${rep?.clips} وفي الملف ${fileClips} (من رفع AGC للنغمة) · السبب ${rep?.endReason}${ref.err ? ` · خطأ المرجع ${ref.err}` : ''}`,
        };
      });

      await scenario('٣ب) الشاشة مخفيّة أطول من حدّها: يُختم «locked-max»', { hiddenMaxS: 3 }, async (t) => {
        await t.start(); await sleep(1500);
        await t.hide();
        const rep = await t.waitSealed(12000);
        return { ok: rep?.state === 'sealed' && rep.endReason === 'locked-max', info: `الحالة ${rep?.state} · السبب ${rep?.endReason} · ${(rep?.samples / SR).toFixed(1)} ث` };
      });

      await scenario('٤) أطول تسجيل: يُختم «max-length»', { maxS: 3 }, async (t) => {
        await t.start();
        const rep = await t.waitSealed(12000);
        const secs = rep ? rep.samples / SR : 0;
        return { ok: rep?.state === 'sealed' && rep.endReason === 'max-length' && secs >= 3 && secs < 4.5, info: `الحالة ${rep?.state} · السبب ${rep?.endReason} · ${secs.toFixed(2)} ث` };
      });

      await scenario('٥) المغادرة قبل الإيقاف: لا يبقى ملفّ', null, async (t) => {
        await t.start(); await sleep(3000);
        const during = await t.take();
        await t.leave(); await sleep(2500);
        const x = await t.take();
        return { ok: during.size > 44 && x.size == null && x.json == null, info: `أثناءه ${during.size} بايت · بعد المغادرة: ${x.size == null && x.json == null ? 'لا ملف' : `${x.size} بايت باقية`}` };
      });

      await scenario('٦) إعادة التحميل أثناء التسجيل: «تسجيلٌ غير مكتمل» وما كُتب باقٍ', null, async (t) => {
        await t.start(); await sleep(4500);
        await t.reload();
        const card = await t.waitText(/تسجيلٌ غير مكتمل من جلسةٍ سابقة/, 10000);
        const x = await t.take();
        const secs = x.json ? x.json.samples / SR : 0;
        const okHead = x.b64 ? parse24(x.b64).h.data === x.size - 44 : false;
        return { ok: !!card && x.json?.state === 'recovered' && x.json.endReason === 'app-closed' && secs >= 2 && okHead, info: `البطاقة ${card ? 'ظهرت' : 'لم تظهر'} · الحالة ${x.json?.state} · باقٍ ${secs.toFixed(2)} ث · الترويسة ${okHead ? 'رُمّمت' : 'لم تُرمَّم'}` };
      });
    } else {
      await scenario('٢) الشاشة مفتوحة وصمت: عدٌّ تنازلي ثم ختمٌ «silence»', { silenceVisibleS: 2, countdownS: 2 }, async (t) => {
        await t.start();
        const cd = await t.waitText(/لا أسمع صوتًا · يُختم التسجيل بعد [^\n]*/, 8000);
        const rep = await t.waitSealed(10000);
        return { ok: !!cd && rep?.state === 'sealed' && rep.endReason === 'silence', info: `العدّ ${cd ? `ظهر «${cd}»` : 'لم يظهر'} · الحالة ${rep?.state} · السبب ${rep?.endReason} · ${(rep?.samples / SR).toFixed(2)} ث` };
      });

      await scenario('٣أ) الشاشة مخفيّة وصمت: يُختم «silence-locked» دون عدّ', { silenceHiddenS: 3, silenceVisibleS: 60 }, async (t) => {
        await t.start(); await sleep(500);
        await t.hide();
        const rep = await t.waitSealed(12000);
        const marks = (rep?.marks ?? []).map((m) => m.kind);
        return { ok: rep?.state === 'sealed' && rep.endReason === 'silence-locked' && marks.includes('hidden'), info: `الحالة ${rep?.state} · السبب ${rep?.endReason} · ${(rep?.samples / SR).toFixed(2)} ث · علامة الإخفاء ${marks.includes('hidden') ? 'سُجّلت' : 'لم تُسجَّل'}` };
      });
    }
    await close();
  }

  server?.kill();
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(fail ? `\n✘ فشل ${fail} من ${total}` : `\n✔ نجحت كلّها (${total})`);
  process.exit(fail ? 1 : 0);
}

main().catch((e) => {
  console.error('✘', e?.message ?? e);
  process.exit(2);
});
