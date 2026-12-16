/**
 * اختبارُ إغلاق المايك عند مغادرة شاشة التلاوة — بأمرٍ واحد:
 *
 *     npm run test:mic-leave
 *
 * يبني التطبيق (`next build`)، ويشغّله على 127.0.0.1، ويفتح Chrome بلا واجهة
 * بمايكٍ وهمي يُشغّل نغمةً تُولَّد هنا (لا صوتَ بشريًّا)، ثم يمرّ بالحالات
 * الثماني ويتحقّق بعد المغادرة من أنّ كلَّ مسارات المايك ended، وكلَّ
 * MediaRecorder في حالة inactive، وكلَّ AudioContext في حالة closed. وزرُّ
 * الخروج والرجوعُ يُطفئان المايك في ١٥٠ م.ث على الأكثر، ويُلغيان تعرّفَ المتصفّح
 * إلغاءً (abort) لا انتظارًا لنتيجته. ثم يتحقّق (٩ و١٠) من رقم الآية في شاشة
 * القراءة: آيةً آية، والسورةَ كاملةً، قبل التسجيل وأثناءه.
 *
 * لا حزمَ جديدة: يُقاد المتصفّحُ ببروتوكول DevTools عبر WebSocket المضمَّن في
 * Node ‏(22 فأحدث). ويُحدَّد المتصفّحُ بـ CHROME_PATH، وإلّا جُرّبت المسارات المعتادة.
 *
 *   --no-build      يشغّل آخرَ بناءٍ في ‎.next‎ دون بنائه من جديد
 *   --url=<عنوان>   يختبر خادمًا قائمًا (لا بناء ولا تشغيل)
 *
 * ما لا يُختبر هنا: تعرُّفُ الكلام في المتصفّح (Web Speech) لا يستمع فعلًا في
 * Chrome بلا واجهة — يُستدعى بدؤه ولا يصل منه start ولا audiostart — فمايكه
 * يُفحص على الهاتف وحده.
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

if (typeof WebSocket === 'undefined') {
  console.error('✘ يلزم Node 22 فأحدث (WebSocket مضمَّن).');
  process.exit(2);
}

function findChrome() {
  const c = [
    process.env.CHROME_PATH,
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ].filter(Boolean);
  return c.find((p) => fs.existsSync(p));
}

/** نغمةٌ ٤٤٠ هرتز بين لحظات صمت، ٤٨ ك.هرتز أحاديّة ١٦ بت — مايكٌ وهمي لا صوتَ بشريّ فيه */
function makeToneWav(file) {
  const sr = 48000, secs = 12, n = sr * secs;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const on = t % 1.5 < 1.0; // ثانيةُ نغمة ونصفُ ثانية صمت
    const v = on ? 0.3 * Math.sin(2 * Math.PI * 440 * t) : 0;
    buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  fs.writeFileSync(file, buf);
}

function freePort() {
  return new Promise((res, rej) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); });
    s.on('error', rej);
  });
}

function run(cmd, cmdArgs, opts = {}) {
  return new Promise((res, rej) => {
    const p = spawn(cmd, cmdArgs, { cwd: ROOT, stdio: 'inherit', env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' }, ...opts });
    p.on('exit', (code) => (code === 0 ? res() : rej(new Error(`${cmd} ${cmdArgs.join(' ')} → ${code}`))));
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

/** عميلُ DevTools صغير: جلساتٌ مسطّحة على اتّصال المتصفّح الواحد */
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
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mic-leave-'));
  const flags = [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`,
    '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`,
    '--autoplay-policy=no-user-gesture-required', '--no-first-run', '--no-default-browser-check', '--disable-gpu',
  ];
  if (process.getuid?.() === 0) flags.push('--no-sandbox'); // جذرٌ في حاوية: Chrome يرفض العزل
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
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* مجلّدٌ مؤقّت */ }
  };
  return { cdp: new Cdp(ws), close };
}

/** يُحقن قبل أيّ سكربتٍ للصفحة: يعدّ ما يُفتح (مسارات، مسجّلات، سياقات) دون أن يغيّر سلوكه */
const INIT = `(${() => {
  const P = (window.__P = { streams: [], recs: [], ctxs: [], speech: [], gumDelay: 0, gumCalls: 0 });
  const md = navigator.mediaDevices;
  const orig = md.getUserMedia.bind(md);
  md.getUserMedia = async (c) => {
    P.gumCalls++;
    const d = P.gumDelay;
    if (d) await new Promise((r) => setTimeout(r, d)); // كأنّ القارئ ينتظر نافذة الإذن
    const s = await orig(c);
    const rec = { s, arrivedAt: performance.now() };
    for (const t of s.getTracks()) {
      const st = t.stop.bind(t);
      t.stop = () => { if (t.__stoppedAt == null) t.__stoppedAt = performance.now(); st(); };
    }
    P.streams.push(rec);
    return s;
  };
  const MR = window.MediaRecorder;
  window.MediaRecorder = class extends MR { constructor(...a) { super(...a); P.recs.push(this); } };
  window.MediaRecorder.isTypeSupported = MR.isTypeSupported.bind(MR);
  const AC = window.AudioContext;
  window.AudioContext = class extends AC { constructor(...a) { super(...a); P.ctxs.push(this); } };
  // سياقٌ يُعدّ «سياق مايك» إذا وُصل به مسارُ الميكروفون. سياقُ نغمة النتيجة (haptics.ts) يبقى
  // مفتوحًا عمدًا ولا صلة له بالمايك، فلا يُحسب، ويُذكر عدده للعلم.
  const cms = AC.prototype.createMediaStreamSource;
  AC.prototype.createMediaStreamSource = function (...a) { this.__mic = true; return cms.apply(this, a); };
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SR) {
    const W = class extends SR {
      constructor() {
        super();
        const e = { starts: 0 };
        P.speech.push(e);
        const st = this.start.bind(this);
        this.start = () => { e.starts++; return st(); };
        const ab = this.abort.bind(this);
        this.abort = () => { e.aborts = (e.aborts ?? 0) + 1; return ab(); };
      }
    };
    window.SpeechRecognition = W;
    window.webkitSpeechRecognition = W;
  }
  window.__probe = () => {
    const tracks = P.streams.flatMap((x) => x.s.getTracks().map((t) => ({
      state: t.readyState,
      closedAfterArrivalMs: t.__stoppedAt == null ? null : Math.round(t.__stoppedAt - x.arrivedAt),
      closedAt: t.__stoppedAt ?? null,
    })));
    return {
      gumCalls: P.gumCalls,
      tracks,
      live: tracks.filter((t) => t.state === 'live').length,
      activeRecorders: P.recs.filter((r) => r.state !== 'inactive').length,
      openContexts: P.ctxs.filter((c) => c.__mic && c.state !== 'closed').length,
      otherOpenContexts: P.ctxs.filter((c) => !c.__mic && c.state !== 'closed').length,
      maxSpeechStarts: Math.max(0, ...P.speech.map((e) => e.starts)),
      speechAborted: P.speech.length > 0 && P.speech.every((e) => (e.aborts ?? 0) > 0),
      // من لحظة الخروج إلى إطفاء آخر مسارٍ للمايك (م.ث)
      closedAfterLeaveMs: P.leftAt == null || !tracks.length || tracks.some((t) => t.closedAt == null)
        ? null
        : Math.round(Math.max(...tracks.map((t) => t.closedAt)) - P.leftAt),
      button: document.querySelector('[aria-label="إيقاف التسجيل"],[aria-label="بدء التسجيل"],[aria-label="تسجيل من جديد"]')?.getAttribute('aria-label') ?? null,
    };
  };
}})();`;

const START = '[aria-label="بدء التسجيل"],[aria-label="تسجيل من جديد"]';
const STOP = '[aria-label="إيقاف التسجيل"]';

async function main() {
  const chrome = findChrome();
  if (!chrome) {
    console.error('✘ لم يُعثر على Chrome — اضبط CHROME_PATH على مسار المتصفّح.');
    process.exit(2);
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mic-leave-wav-'));
  const wav = path.join(tmp, 'tone48k.wav');
  makeToneWav(wav);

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

  const { cdp, close } = await launchChrome(chrome, wav);
  let fail = 0;
  let total = 0;

  async function scenario(name, body) {
    total++;
    const { browserContextId } = await cdp.send('Target.createBrowserContext', { disposeOnDetach: true });
    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank', browserContextId });
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
    const errors = [];
    cdp.on((m) => {
      if (m.sessionId !== sessionId) return;
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails?.exception?.description?.split('\n')[0] ?? 'exception');
    });
    const s = (method, params) => cdp.send(method, params, sessionId);
    await s('Page.enable');
    await s('Runtime.enable');
    await s('Page.addScriptToEvaluateOnNewDocument', { source: INIT });
    const ev = async (expr) => {
      const r = await s('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    const waitFor = async (sel, ms = 30000) => {
      const end = Date.now() + ms;
      while (Date.now() < end) {
        if (await ev(`[...document.querySelectorAll(${JSON.stringify(sel)})].some((b) => !b.disabled)`)) return;
        await sleep(150);
      }
      throw new Error('لم يظهر: ' + sel);
    };
    // نقرةٌ في الصفحة كلمسة الإصبع (الزرّ في حركةٍ دائمة)
    const click = (sel) => ev(`(() => { const b = document.querySelector(${JSON.stringify(sel)}); if (!b) throw new Error('لا يوجد ' + ${JSON.stringify(sel)}); b.click(); })()`);
    const t = {
      start: () => click(START),
      stop: () => click(STOP),
      close: async () => { await ev('window.__P.leftAt = performance.now()'); await click('[aria-label="إغلاق"]'); },
      leave: () => ev(`window.__P.leftAt = performance.now(); location.hash = '#home'`),
      ev, waitFor,
      back: async () => { await ev(`location.hash = '#recite'`); await waitFor(START, 15000); },
      delay: (ms) => ev(`window.__P.gumDelay = ${ms}`),
      probe: () => ev('window.__probe()'),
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

  /** زرُّ الخروج يُطفئ المايك في الحال: لا ينتظر ختمَ التسجيل */
  const CLOSE_MAX_MS = 150;
  /** بعد المغادرة: لا مسارَ حيّ، ولا مسجّلَ نشط، ولا سياقَ مايكٍ مفتوح (سياقان على الفرع: ١٦ ك.هرتز والتسجيل الأصلي) */
  const allClosed = (p) => p.live === 0 && p.activeRecorders === 0 && p.openContexts === 0;
  const fmt = (p) => `مسارات حيّة ${p.live} · مسجّلات نشطة ${p.activeRecorders} · سياقات مايك مفتوحة ${p.openContexts}${p.otherOpenContexts ? ` (وسياق نغمة النتيجة ${p.otherOpenContexts})` : ''}`;

  await scenario('١) المغادرة أثناء التسجيل بالرجوع', async (t) => {
    await t.start(); await sleep(3000);
    const during = await t.probe();
    await t.leave(); await sleep(1500);
    const p = await t.probe();
    const fast = p.closedAfterLeaveMs != null && p.closedAfterLeaveMs <= CLOSE_MAX_MS;
    return {
      ok: during.live === 1 && allClosed(p) && fast && p.speechAborted,
      info: `أثناءه ${during.live} مسار حيّ · بعدها ${fmt(p)} · أُطفئ المايك بعد الخروج بـ ${p.closedAfterLeaveMs} م.ث · التعرّف أُلغي فورًا: ${p.speechAborted ? 'نعم' : 'لا'}`,
    };
  });

  await scenario('٢) المغادرة أثناء التسجيل بزرّ الإغلاق', async (t) => {
    await t.start(); await sleep(3000);
    await t.close(); await sleep(1500);
    const p = await t.probe();
    const fast = p.closedAfterLeaveMs != null && p.closedAfterLeaveMs <= CLOSE_MAX_MS;
    return {
      ok: allClosed(p) && fast && p.speechAborted,
      info: `${fmt(p)} · أُطفئ المايك بعد الضغط بـ ${p.closedAfterLeaveMs} م.ث · التعرّف أُلغي فورًا: ${p.speechAborted ? 'نعم' : 'لا'}`,
    };
  });

  await scenario('٣) المغادرة قبل اكتمال getUserMedia: يُغلق المايك فور وصوله', async (t) => {
    await t.delay(2000);
    await t.start(); await sleep(300);
    await t.leave(); await sleep(3500);
    const p = await t.probe();
    const late = p.tracks[0]?.closedAfterArrivalMs;
    return { ok: allClosed(p) && p.tracks.length === 1 && late != null && late <= 250, info: `${fmt(p)} · أُغلق بعد وصوله بـ ${late} م.ث` };
  });

  await scenario('٤) المغادرة خلال مهلة الختم (٤٥٠ م.ث)', async (t) => {
    await t.start(); await sleep(3000);
    await t.stop(); await sleep(100);
    await t.leave(); await sleep(2500);
    const p = await t.probe();
    return { ok: allClosed(p), info: fmt(p) };
  });

  await scenario('٥) ضغطٌ مزدوج على البدء أثناء انتظار الإذن: مايكٌ واحد', async (t) => {
    await t.delay(600);
    await t.start(); await sleep(80);
    await t.start().catch(() => t.stop()); // الضغطةُ الثانية على الزرّ نفسه
    await sleep(2500);
    const during = await t.probe();
    await t.leave(); await sleep(1500);
    const p = await t.probe();
    const ok = during.gumCalls === 1 && during.live === 1 && during.maxSpeechStarts <= 2 && allClosed(p);
    return { ok, info: `طلبات المايك ${during.gumCalls} · حيّ أثناءه ${during.live} · بدءات التعرّف ${during.maxSpeechStarts} · بعدها ${fmt(p)}` };
  });

  await scenario('٦) ضغطٌ مزدوج على الإيقاف', async (t) => {
    await t.start(); await sleep(3000);
    await t.stop(); await sleep(60);
    await t.stop().catch(() => {}); // قد لا يبقى الزرّ: انتقلت الشاشة إلى النتيجة
    await sleep(4000);
    const p = await t.probe();
    return { ok: allClosed(p), info: fmt(p) };
  });

  await scenario('٧) عودةٌ سريعة بعد المغادرة ثم تسجيلٌ جديد', async (t) => {
    await t.start(); await sleep(2500);
    await t.leave(); await sleep(150);
    await t.back();
    await t.start(); await sleep(2500);
    const during = await t.probe();
    await t.leave(); await sleep(1500);
    const p = await t.probe();
    const ok = during.live === 1 && during.button === 'إيقاف التسجيل' && allClosed(p);
    return { ok, info: `الجديد: حيّ ${during.live} والزرّ «${during.button}» · بعدها ${fmt(p)}` };
  });

  await scenario('٨) مغادرةٌ أثناء الإذن، فعودةٌ وتسجيلٌ قبل وصول المايك القديم', async (t) => {
    await t.delay(2500);
    await t.start(); await sleep(200);
    await t.leave(); await sleep(150);
    await t.back();
    await t.delay(0);
    await t.start(); await sleep(4500); // يصل المايكُ القديم في أثنائها
    const during = await t.probe();
    await t.leave(); await sleep(1500);
    const p = await t.probe();
    // القديمُ يُغلق فور وصوله، والجديدُ يبقى يسجّل وزرُّه «إيقاف التسجيل»
    const ok = during.live === 1 && during.activeRecorders === 1 && during.button === 'إيقاف التسجيل' && allClosed(p);
    return { ok, info: `أثناءه حيّ ${during.live} والزرّ «${during.button}» · بعدها ${fmt(p)}` };
  });

  const MARKS = `[...document.querySelectorAll('.font-quran [aria-label^="الآية "]')].map((e) => e.getAttribute('aria-label'))`;
  const asSurah = async (t) => {
    await t.ev(`localStorage.setItem('tahqiq-position-v1', JSON.stringify({ surahId: 1, ayah: 1, scope: 'surah' })); location.reload()`);
    await sleep(800);
    await t.waitFor(START);
    await sleep(500);
  };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const FATIHA = [1, 2, 3, 4, 5, 6, 7].map((k) => `الآية ${k}`);

  await scenario('٩) رقم الآية في شاشة القراءة: آيةً آية، قبل التسجيل وأثناءه', async (t) => {
    const before = await t.ev(MARKS);
    await t.start(); await sleep(2500);
    const during = await t.ev(MARKS);
    await t.leave(); await sleep(500);
    const ok = same(before, ['الآية 1']) && same(during, ['الآية 1']);
    return { ok, info: `قبل: ${before.join('، ') || 'لا شيء'} · أثناء: ${during.join('، ') || 'لا شيء'}` };
  });

  await scenario('١٠) أرقام الآيات في شاشة القراءة: السورة كاملة، قبل التسجيل وأثناءه', async (t) => {
    await asSurah(t);
    const before = await t.ev(MARKS);
    await t.start(); await sleep(2500);
    const during = await t.ev(MARKS);
    await t.leave(); await sleep(500);
    const ok = same(before, FATIHA) && same(during, FATIHA);
    return { ok, info: `قبل: ${before.length} أرقام · أثناء: ${during.length} أرقام` };
  });

  await close();
  server?.kill();
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(fail ? `\n✘ فشل ${fail} من ${total}` : `\n✔ نجحت كلّها (${total})`);
  process.exit(fail ? 1 : 0);
}

main().catch((e) => {
  console.error('✘', e?.message ?? e);
  process.exit(2);
});
