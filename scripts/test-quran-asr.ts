// TAHQĪQ — اختبار محرّك السماع: نصُّ النموذج وإسنادُ كلماته إلى كلمات الآية
//
// النموذجُ نفسه لا يُختبر هنا (يحتاج متصفّحًا وتنزيلًا)، وإنما الجزءان الخالصان
// من واجهته: كتابةُ نصّ الآية بإملاء النموذج (modelWords) — فبها يُقابَل المسموع
// بالمتوقَّع — وإسنادُ كلمات المسموع إلى كلمات الآية بحدودها في الصوت.
// التشغيل: npm run test:asr

import fs from 'node:fs';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { buildTarget } from '../src/lib/quran';
import { scoreTranscriptMatch } from '../src/lib/match';
import { recitationPieces } from '../src/lib/audio';
import { dropTrailingNoise, joinSplitWords, mapAsrToTarget, modelWords, voicedFrames, type AsrResult, type AsrWord } from '../src/lib/quran-asr';

let fails = 0;
function check(name: string, cond: boolean, extra = '') {
  console.log(`${cond ? '✔' : '✘'} ${name}${extra ? `  →  ${extra}` : ''}`);
  if (!cond) fails++;
}

const SR = 16000;
/** كلماتٌ مسموعة متساوية الأزمنة: نصفُ ثانيةٍ لكلٍّ منها */
function heardFrom(texts: string[], msEach = 500): AsrWord[] {
  return texts.map((t, i) => ({
    text: t,
    start: Math.round((i * msEach * SR) / 1000),
    end: Math.round(((i + 1) * msEach * SR) / 1000),
  }));
}

console.log('════════ ١) نصّ الآية بإملاء النموذج ════════');
check('الحركاتُ والسكونُ ورموزُ الوقف تُسقَط', modelWords('ذَٰلِكَ ٱلۡكِتَـٰبُ لَا رَیۡبَۛ').join(' ') === 'ذلك الكتب لا ريب', modelWords('ذَٰلِكَ ٱلۡكِتَـٰبُ لَا رَیۡبَۛ').join(' '));
check('صورُ الهمزة والألف تُوحَّد', modelWords('أَنزَلَ إِلَيْكَ ٱلْآخِرَةِ').join(' ') === 'انزل اليك الاخره', modelWords('أَنزَلَ إِلَيْكَ ٱلْآخِرَةِ').join(' '));
check('الواوُ والياءُ والهاء: ؤ→و، ى→ي، ة→ه', modelWords('يُؤْمِنُونَ عَلَىٰ ٱلصَّلَوٰةَ').join(' ') === 'يومنون علي الصلوه', modelWords('يُؤْمِنُونَ عَلَىٰ ٱلصَّلَوٰةَ').join(' '));
// قاعدةُ النموذج نفسِه: «ا» أو «ي» مفصولةً في الرسم ليست كلمةً، بل من التي قبلها
check('الألفُ المفصولة تُضمّ إلى ما قبلها فلا تُعدّ كلمة', modelWords('هَٰذَا ا').length === 1 && modelWords('هَٰذَا ا')[0] === 'هذاا', modelWords('هَٰذَا ا').join(' | '));
check('رمزُ الوقف وحده ليس كلمة', modelWords('فِيهِ ۛ هُدًى').length === 2, modelWords('فِيهِ ۛ هُدًى').join(' '));
{
  const src: number[] = [];
  modelWords('لَا رَيْبَ ۛ فِيهِ', src);
  check('src يُرجع كلَّ كلمةٍ إلى موضعها في النصّ المُعطى', src.join(',') === '0,1,3', src.join(','));
}
check('ما لا حرفَ فيه لا يُخرج كلمة', modelWords('۝ ۞ ١٢٣').length === 0);

console.log('\n════════ ٢) آياتٌ من المصحف المرفق: كلمةٌ بكلمة ════════');
{
  const q = JSON.parse(fs.readFileSync('public/quran.json', 'utf8'));
  let same = 0;
  let total = 0;
  const off: string[] = [];
  for (const s of q.surahs) {
    const data: any = {
      id: s.id,
      meta: { id: s.id, name: s.name, englishName: '', englishNameTranslation: '', revelationType: '', numberOfAyahs: s.ayahs.length },
      ayahs: s.ayahs.map((a: any) => ({ number: a.n, numberInSurah: a.n, text: a.text })),
    };
    for (const a of s.ayahs) {
      const t = buildTarget(data, 'ayah', a.n);
      if (!t.words.length) continue;
      total++;
      const src: number[] = [];
      modelWords(t.words.map((w) => w.word).join(' '), src);
      if (src.length === t.words.length && src.every((v, i) => v === i)) same++;
      else if (off.length < 4) off.push(`${s.id}:${a.n} (${t.words.length}→${src.length})`);
    }
  }
  // لا بدّ من تقابلٍ كلمةً بكلمة في عامّة المصحف، وإلا انزاحت الأزمنة كلّها
  check(`إملاءُ النموذج يُقابل كلماتَ الآية ١:١ في ${Math.round((100 * same) / total)}% من ${total} آية`, same / total >= 0.99, off.join('، ') || 'بلا خلاف');
}

console.log('\n════════ ٣) المسموع بإملاء النموذج يُطابق المصحف ════════');
{
  // ما يُخرجه النموذج حروفٌ مجرَّدة، ونصُّ الآية بالرسم العثماني: لولا مطابقةُ
  // الرسم (rasm.ts) لكانت كلُّ كلمةٍ «لم تُسمع» رغم صحّة التلاوة
  const target = 'ذَٰلِكَ ٱلۡكِتَـٰبُ لَا رَیۡبَۛ فِیهِۛ هُدࣰى لِّلۡمُتَّقِینَ';
  const words = target.split(/\s+/);
  const heardText = modelWords(target).join(' ');
  const sc = scoreTranscriptMatch(heardText, words.map((w) => w).join(' '));
  check('تلاوةٌ تامّة: مطابقةٌ كاملة', sc.match >= 0.99 && sc.missing.length === 0, `match=${sc.match.toFixed(2)} missing=${sc.missing.length}`);
}

console.log('\n════════ ٤) إسنادُ كلمات المسموع إلى كلمات الآية ════════');
{
  const words = 'ذَٰلِكَ ٱلۡكِتَـٰبُ لَا رَیۡبَۛ فِیهِۛ هُدࣰى لِّلۡمُتَّقِینَ'.split(/\s+/);
  const norm = modelWords(words.join(' '));

  {
    const heard = heardFrom(norm);
    const m = mapAsrToTarget(words, heard, SR, 3500);
    check('تلاوةٌ تامّة: لكل كلمةٍ حدُّها', m.matched === words.length, `${m.matched}/${words.length}`);
    check('الحدودُ هي حدودُ الصوت لا تقديرَ النموذج', !!m.spans[2] && Math.abs(m.spans[2]!.startMs - 1000) < 1, m.spans[2] ? `${m.spans[2]!.startMs}` : '—');
    check('الحدودُ مرتّبةٌ صاعدة', m.spans.every((sp, i) => !sp || !m.spans[i - 1] || sp.startMs >= m.spans[i - 1]!.startMs));
  }
  {
    // كلمةٌ أُسقطت من التلاوة: لا يُخترع لها زمنٌ من زمن جارتها
    const heard = heardFrom(norm.filter((_, i) => i !== 3));
    const m = mapAsrToTarget(words, heard, SR, 3000);
    check('كلمةٌ لم تُتلَ: لا حدَّ لها', m.spans[3] === null, `matched=${m.matched}`);
    check('وبقيّةُ الكلمات تأخذ حدودَها', m.matched === words.length - 1, `${m.matched}/${words.length - 1}`);
  }
  {
    // كلمةٌ زائدة بين كلمتين: لا تُزحزح إسنادَ ما بعدها
    const heard = heardFrom([...norm.slice(0, 3), 'والله', ...norm.slice(3)]);
    const m = mapAsrToTarget(words, heard, SR, 4000);
    check('كلمةٌ زائدة: الإسنادُ لا ينزاح', m.matched === words.length, `${m.matched}/${words.length}`);
    check('ما بعد الزائدة يأخذ حدَّه الصحيح', !!m.spans[3] && Math.abs(m.spans[3]!.startMs - 2000) < 1, m.spans[3] ? `${m.spans[3]!.startMs}` : '—');
  }
  {
    // كلمةٌ قُرئت خطأً: موضعُها من الصوت معروف، فتُقاس وتُشخَّص
    const wrong = [...norm];
    wrong[4] = 'فيها';
    const m = mapAsrToTarget(words, heardFrom(wrong), SR, 3500);
    check('كلمةٌ أُبدلت: تأخذ حدودَ الصوت الذي قيلت فيه', !!m.spans[4] && Math.abs(m.spans[4]!.startMs - 2000) < 1, m.spans[4] ? `${m.spans[4]!.startMs}` : '—');
  }
  {
    // بعضُ الآية: الباقي لم يُتلَ فلا حدَّ له
    const m = mapAsrToTarget(words, heardFrom(norm.slice(0, 3)), SR, 1500);
    check('نصفُ آية: المتلوُّ له حدٌّ وما بعده لا', m.matched === 3 && m.spans.slice(3).every((s) => s === null), `matched=${m.matched}`);
  }
  {
    // كلامٌ ليس من الآية: لا يُسنَد إليها، فتعود الأزمنةُ إلى قياس الصوت
    const m = mapAsrToTarget(words, heardFrom(['سلام', 'عليكم', 'كيف', 'حالكم']), SR, 2000);
    check('كلامٌ غريب: لا إسنادَ يُعتدّ به', m.matched === 0, `matched=${m.matched}`);
    // ولو قارب بعضُه لفظًا، لا يبلغ عتبةَ الاعتماد (٦٠% من كلمات الآية)
    check('ولا يبلغ عتبةَ اعتماد الأزمنة', m.matched < Math.ceil(0.6 * words.length), `${m.matched} < ${Math.ceil(0.6 * words.length)}`);
  }
  {
    // ثقةُ النموذج في حروف الكلمة تُنقل إلى كلمة الآية، والكلمةُ غيرُ المُسندة لا ثقةَ لها
    const heard = heardFrom(norm).map((w, i) => ({ ...w, conf: i === 2 ? 0.31 : 0.93 }));
    const m = mapAsrToTarget(words, heard, SR, 3500);
    check('ثقةُ الحروف تُنقل إلى كلمة الآية', m.confs[2] === 0.31 && m.confs[0] === 0.93, `${m.confs[2]} / ${m.confs[0]}`);
    const dropped = mapAsrToTarget(words, heardFrom(norm.filter((_, i) => i !== 3)).map((w) => ({ ...w, conf: 0.9 })), SR, 3000);
    check('كلمةٌ لم تُتلَ: لا ثقةَ لها', dropped.confs[3] === null);
  }
  {
    const m = mapAsrToTarget(words, [], SR, 0);
    check('بلا مسموع: لا حدود ولا انهيار', m.matched === 0 && m.spans.length === words.length);
  }
  {
    // الحدودُ لا تخرج عن زمن التسجيل مهما قال النموذج
    const m = mapAsrToTarget(words, heardFrom(norm, 2000), SR, 3000);
    check('الحدودُ محدودةٌ بزمن التسجيل', m.spans.every((sp) => !sp || (sp.startMs >= 0 && sp.endMs <= 3000)));
  }
}

console.log('\n════════ ٥) ضجيجُ الذيل لا يُحسب كلمةً زائدة ════════');
{
  // قِيس في متصفّحٍ حقيقي: بعد آخر كلمةٍ قد يكتب النموذجُ كلمةً من نفَسٍ أو نقرة
  const SR = 16000;
  const samples = new Float32Array(6 * SR);
  for (let i = 0; i < 5 * SR; i++) samples[i] = 0.2 * Math.sin(i / 4); // كلام
  for (let i = 5 * SR; i < samples.length; i++) samples[i] = 0.002 * Math.sin(i / 3); // نفَسٌ خافت
  const expected = ['قُلْ', 'هُوَ', 'ٱللَّهُ', 'أَحَدٌ'];
  /** أربعُ كلماتٍ في أوّل خمسِ ثوانٍ (كلامٌ)، وما زاد في الثانية السادسة (نفَس) */
  const mk = (texts: string[], tailConf = 0.9): AsrResult => {
    const words: AsrWord[] = texts.map((t, i) => {
      if (i < 4) return { text: t, start: Math.round((i * 5 * SR) / 4), end: Math.round(((i + 1) * 5 * SR) / 4), conf: 0.9 };
      return { text: t, start: 5 * SR, end: 6 * SR, conf: tailConf };
    });
    return { text: texts.join(' '), raw: texts.join(' '), words, regions: [], extras: [], confidence: 0.9, frames: 300 };
  };
  {
    const r = mk(['قل', 'هو', 'الله', 'احد', 'اين']);
    const out = dropTrailingNoise(r, samples, expected);
    check('كلمةٌ من نفَسٍ بعد آخر الآية: تُسقط', out.words.length === 4 && out.text.endsWith('احد'), out.text);
  }
  {
    // ولا يُسقط ما هو من الآية ولو جاء في آخرها
    const r = mk(['قل', 'هو', 'الله', 'احد']);
    check('آخرُ كلمةٍ من الآية لا تُسقط', dropTrailingNoise(r, samples, expected).words.length === 4);
  }
  {
    // ولا يُسقط شيءٌ قبل أن تُسمع آخرُ كلمات الآية: فقد تكون كلمةً أخطأ فيها
    const r = mk(['قل', 'هو', 'الله', 'اين']);
    check('قبل سماع آخر الآية: لا إسقاط', dropTrailingNoise(r, samples, expected).words.length === 4, dropTrailingNoise(r, samples, expected).text);
  }
  {
    // وكلمةٌ زائدةٌ قيلت بصوتٍ عالٍ واثقٍ ليست ضجيجًا: تبقى فتُعرَض للقارئ
    const loud = new Float32Array(6 * SR);
    for (let i = 0; i < loud.length; i++) loud[i] = 0.2 * Math.sin(i / 4);
    const r = mk(['قل', 'هو', 'الله', 'احد', 'والله']);
    check('كلامٌ زائدٌ بيّنٌ يبقى', dropTrailingNoise(r, loud, expected).words.length === 5, dropTrailingNoise(r, loud, expected).text);
    // ولو كان الصوتُ عاليًا، فثقةُ النموذج الضعيفة فيه كافيةٌ لإسقاطه
    check('وما ضعفت ثقةُ النموذج فيه يُسقط', dropTrailingNoise(mk(['قل', 'هو', 'الله', 'احد', 'اين'], 0.4), loud, expected).words.length === 4);
  }
}

console.log('\n════════ ٦) تقطيعُ التسجيل للسماع الطويل ════════');
{
  const SR = 16000;
  check('تسجيلٌ دون العشر ثوانٍ: قطعةٌ واحدة', recitationPieces(new Float32Array(8 * SR), SR).length === 2);
  const x = new Float32Array(35 * SR);
  for (let i = 0; i < x.length; i++) {
    const sec = i / SR;
    x[i] = sec % 5 > 4.6 ? 1e-4 * Math.sin(i) : 0.2 * Math.sin(i / 3);
  }
  const cuts = recitationPieces(x, SR);
  // تلاوةُ الفاتحة (٣٥ ث) خرجت ١٩ كلمةً من ٢٩ دفعةً واحدة، و٢٩ بالتقطيع
  check('تسجيلُ ٣٥ ث يُقطَّع عدّةَ قطع', cuts.length - 1 >= 4, `${cuts.length - 1} قطع`);
  check('والقطعُ تُغطّي التسجيل كلَّه بلا فجوة', cuts[0] === 0 && cuts[cuts.length - 1] === x.length);
}

console.log('\n════════ ٧) كلمةٌ قطعها حدُّ القطعة، وإعادةُ السماع ════════');
{
  const SR = 16000;
  const w = (text: string, s: number, e: number): AsrWord => ({ text, start: s * SR, end: e * SR });
  // الفاتحة بلا ﴿ٱلصِّرَٰطَ﴾: ﴿صِرَٰطَ﴾ الآية السابعة كُتبت «صر» ثم «ط»
  const ayah = 'ٱهۡدِنَا ٱلصِّرَٰطَ ٱلۡمُسۡتَقِیمَ صِرَٰ\u200a\u2060طَ ٱلَّذِینَ';
  const split = [w('المستقي', 18.77, 19.9), w('صر', 20.63, 20.76), w('ط', 21.09, 21.13), w('الذين', 21.28, 21.97)];
  joinSplitWords(split, [2], ayah);
  check('«صر» + «ط» عند الحدّ → «صرط» كلمةً واحدة', split.map((x) => x.text).join(' ') === 'المستقي صرط الذين', split.map((x) => x.text).join(' '));
  const two = [w('صراط', 20, 20.5), w('الذين', 20.7, 21.2)];
  joinSplitWords(two, [1], ayah);
  check('ولا تُوصَل كلمتان كلٌّ منهما من الآية', two.length === 2);
  const extra = [w('ما', 3, 3.3), w('هو', 3.5, 3.7), w('خلق', 3.9, 4.3)];
  joinSplitWords(extra, [1, 2], 'مِن شَرِّ مَا خَلَقَ');
  check('ولا تُخفى كلمةٌ زائدة بوصلها بجارتها', extra.length === 3);
  const far = [w('صر', 20, 20.2), w('ط', 21, 21.1)];
  joinSplitWords(far, [1], ayah);
  check('ولا يُوصَل ما تباعد', far.length === 2);

  const x = new Float32Array(4 * SR);
  for (let i = 0; i < x.length; i++) x[i] = i > SR && i < 2.5 * SR ? 0.2 * Math.sin(i / 3) : 1e-4 * Math.sin(i);
  const v = voicedFrames(x);
  const on = v.reduce((a, b) => a + b, 0) / 100;
  check('إطاراتُ الكلام: ١٫٥ ث من الكلام بين صمتين', Math.abs(on - 1.5) < 0.05, `${on} ث`);
}

async function modelChecks() {
  console.log('\n════════ ٨) النموذجُ من هذا الموقع، ولا يُشغَّل إلا ببصمته ════════');
  // ذاكرةُ Cache API مصغّرة، وfetch يُعيد ما نضعه فيه
  const stores = new Map<string, Map<string, Response>>();
  let served: Uint8Array = new Uint8Array();
  let fetched: string[] = [];
  const caches = {
    open: async (n: string) => {
      if (!stores.has(n)) stores.set(n, new Map());
      const m = stores.get(n)!;
      return {
        match: async (k: string) => m.get(k)?.clone(),
        put: async (k: string, r: Response) => void m.set(k, r),
        delete: async (k: string) => m.delete(k),
      };
    },
    delete: async (n: string) => stores.delete(n),
  };
  const ctx: any = {
    importScripts: () => {}, ort: { env: { wasm: {} } }, self: {}, navigator: {}, postMessage: () => {},
    caches, crypto: globalThis.crypto, Response, Uint8Array,
    fetch: async (u: string) => { fetched.push(u); return new Response(served); },
  };
  vm.createContext(ctx);
  vm.runInContext(
    fs.readFileSync('public/quran-asr-worker.js', 'utf8') + '\n;globalThis.__t = { MODEL_URL, MODEL_SHA256, CACHE, fetchModel };',
    ctx,
  );
  const { MODEL_URL, MODEL_SHA256, CACHE, fetchModel } = ctx.__t;
  check('النموذجُ من هذا الموقع لا من Hugging Face', typeof MODEL_URL === 'string' && MODEL_URL.startsWith('/models/'), MODEL_URL);
  check('وله بصمةٌ يُقابل بها', /^[0-9a-f]{64}$/.test(MODEL_SHA256));
  const file = `public${MODEL_URL}`;
  if (fs.existsSync(file)) {
    const real = new Uint8Array(fs.readFileSync(file));
    check('والملفُّ المرفوعُ يطابقها', createHash('sha256').update(real).digest('hex') === MODEL_SHA256);
    check('ورخصتُه مرفقةٌ به', /quran-asr-tiny-int8\.onnx[\s\S]*MIT License/.test(fs.readFileSync('public/models/NOTICE.txt', 'utf8')));

    // ملفٌّ مُبدَّل: لا يُشغَّل ولا يُخزَّن
    served = real.slice(); served[1000] ^= 0xff; fetched = [];
    let err = '';
    try { await fetchModel(); } catch (e: any) { err = String(e?.message || e); }
    check('ملفٌّ لا يطابق البصمة يُرفض', /لا يطابق بصمته/.test(err), err);
    check('ولا يُخزَّن', !(stores.get(CACHE)?.has(MODEL_URL)));

    // الملفُّ الصحيح: يُقبل ويُخزَّن، ثم يُؤخذ من الذاكرة
    served = real; fetched = [];
    const a = await fetchModel();
    check('الملفُّ الصحيح يُقبل', a.cached === false && a.bytes.length === real.length && fetched.length === 1);
    fetched = [];
    const b = await fetchModel();
    check('ثم يُؤخذ من الذاكرة دون تنزيل', b.cached === true && fetched.length === 0);

    // نسخةٌ في الذاكرة عُبث بها: تُحذف ويُنزَّل الملف من جديد
    const bad = real.slice(); bad[2000] ^= 0xff;
    stores.get(CACHE)!.set(MODEL_URL, new Response(bad));
    fetched = [];
    const c = await fetchModel();
    check('نسخةٌ مخزَّنة لا تطابق البصمة تُترك ويُنزَّل الأصل', c.cached === false && fetched.length === 1
      && createHash('sha256').update(c.bytes).digest('hex') === MODEL_SHA256);

    // الذاكرةُ القديمة (النموذج نفسه من Hugging Face) تُحذف
    stores.set('tadabbur-quran-model-v1', new Map());
    await fetchModel();
    check('ذاكرةُ النسخة القديمة تُحذف', !stores.has('tadabbur-quran-model-v1'));
  } else check('ملفُّ النموذج موجود', false, file);
}

modelChecks().then(() => {
  if (fails) {
    console.error(`\nFAILED: ${fails}`);
    process.exit(1);
  }
  console.log('\nALL PASS');
}, (e) => { console.error(e); process.exit(1); });
