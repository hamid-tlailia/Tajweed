// TAHQĪQ — اختبارُ طبقة الأحكام: بياناتُها، وبناءُ رسالتها، وما في العامل منها
//
// النموذجُ نفسُه لا يُشغَّل هنا (يحتاج متصفّحًا وتنزيلًا)، وإنما:
//   ١) بياناتُ الأحكام (public/data/rules) تُقابل النصَّ الصوتيَّ رمزًا برمز في المصحف كلِّه
//   ٢) رسالةُ الآية والسورة تحمل البيانَ على طول نصِّها، والبسملةُ موصولةٌ به
//   ٣) ما فسد من البيان يُردّ ولا يُرسل
//   ٤) العَلامتان الجديدتان عربيّةً، وليستا من اللحن الجليّ
//   ٥) في العامل: محاذاةُ الأصناف، وردُّ البيان الفاسد
//
// التشغيل: npm run test:rules-data

import fs from 'node:fs';
import vm from 'node:vm';
import {
  LAHN_EXPERIMENTAL,
  LAHN_JALIY,
  LAHN_KIND,
  buildHarakatRequest,
  harakatNote,
  harakatRequestFor,
  rulesPerSymbol,
  type HarakatFlag,
  type PhoneticEntry,
  type RulesEntry,
} from '../src/lib/harakat';
import { buildTarget, stripSurahBasmala } from '../src/lib/quran';
import type { SurahData } from '../src/lib/types';

let fails = 0;
function check(name: string, cond: boolean, extra = '') {
  console.log(`${cond ? '✔' : '✘'} ${name}${extra ? `  →  ${extra}` : ''}`);
  if (!cond) fails++;
}
const pad = (n: number) => String(n).padStart(3, '0');
const phon = (s: number): Record<string, PhoneticEntry> => JSON.parse(fs.readFileSync(`public/data/phonetic/${pad(s)}.json`, 'utf8')).a;
const rules = (s: number): Record<string, RulesEntry> => JSON.parse(fs.readFileSync(`public/data/rules/${pad(s)}.json`, 'utf8')).a;
const quran = JSON.parse(fs.readFileSync('public/quran.json', 'utf8'));
function surah(id: number): SurahData {
  const s = quran.surahs.find((x: any) => x.id === id);
  return stripSurahBasmala({
    id: s.id,
    meta: { id: s.id, name: s.name, englishName: '', englishNameTranslation: '', revelationType: '', numberOfAyahs: s.ayahs.length },
    ayahs: s.ayahs.map((a: any) => ({ number: a.n, numberInSurah: a.n, text: a.text })),
  } as SurahData);
}

async function main() {
  console.log('════════ ١) البيانُ يُقابل النصَّ الصوتيّ في المصحف كلِّه ════════');
  {
    let ayahs = 0, match = 0, lin = 0;
    const bad: string[] = [];
    for (let s = 1; s <= 114; s++) {
      const p = phon(s), r = rules(s);
      for (const [a, [script]] of Object.entries(p)) {
        ayahs++;
        const per = rulesPerSymbol(r[a], script.length);
        if (per) match++;
        else bad.push(`${s}:${a}`);
        if (per?.lin.includes('l')) lin++;
      }
    }
    check('كلُّ آيةٍ لها بيان', match === ayahs, `${match}/${ayahs}${bad.length ? ' — ' + bad.slice(0, 5).join(' ') : ''}`);
    check('ومواضعُ اللين موجودة (عند أواخر الآيات وحدها، فالبيانُ بالوقف هناك)', lin >= 5, `${lin} آية`);
    // ﴿لِإِيلَٰفِ قُرَيْشٍ﴾: اللينُ على «قريش» عند الوقف، والراءُ مرقّقةٌ والقافُ مفخّمة
    const s106 = phon(106)['1'][0];
    const per = rulesPerSymbol(rules(106)['1'], s106.length)!;
    const at = per.lin.indexOf('l');
    check('لينُ «قريش» على الياء بعد الفتحة', at > 0 && s106[at] === 'ي' && s106[at - 1] === 'َ', `${s106.slice(at - 2, at + 4)}`);
    const q = s106.indexOf('ق'), ra = s106.indexOf('ر');
    check('القافُ مفخّمة، والراءُ المفتوحةُ مفخّمة', per.taf[q] === 'F' && per.taf[ra] === 'F', `${per.taf[q]} ${per.taf[ra]}`);
    const lam = s106.indexOf('ل');
    check('واللامُ في أوّلها مرقّقة', per.taf[lam] === 'r');
  }

  console.log('\n════════ ٢) رسالةُ الفحص تحمل البيان ════════');
  {
    // آيةٌ أولى بالبسملة
    const data = surah(106);
    const text = data.ayahs[0].text;
    const target = buildTarget(data, 'ayah', 1);
    const req = buildHarakatRequest(phon(106)['1'], text, target.words.length, phon(1)['1'], {
      surahId: 106,
      rules: rules(106)['1'],
      basmalaRules: rules(1)['1'],
    })!;
    check('تُبنى الرسالة', !!req && !!req.rules);
    check('البيانُ على طول النصّ', req.rules!.taf.length === req.script.length && req.rules!.lin.length === req.script.length,
      `${req.rules!.taf.length} = ${req.script.length}`);
    check('آخرُ البسملة وآخرُ الآية: موضعا آخرِ آية', req.rules!.aend.includes(3) && req.rules!.aend.includes(req.words.length - 1), req.rules!.aend.join(','));
    const [bs] = phon(1)['1'];
    check('بيانُ البسملة أوّلًا', req.rules!.taf.slice(0, bs.length) === rulesPerSymbol(rules(1)['1'], bs.length)!.taf);
    // ولا بيانَ لآيةٍ: تُرسل الرسالةُ بدونه
    const none = buildHarakatRequest(phon(106)['2'], data.ayahs[1].text, buildTarget(data, 'ayah', 2).words.length, undefined, { surahId: 106 });
    check('بلا بيانٍ تُبنى الرسالةُ كما كانت', !!none && none.rules === undefined);
    // وبيانُ البسملة ناقصٌ: لا يُرسل البيانُ البتّة (لا يُزاح)
    const half = buildHarakatRequest(phon(106)['1'], text, target.words.length, phon(1)['1'], { surahId: 106, rules: rules(106)['1'] });
    check('بيانُ البسملة غائب: لا بيان', !!half && half.rules === undefined);
  }
  {
    // السورةُ كاملة، من الشبكة كما في التطبيق
    (globalThis as any).fetch = async (u: string) => {
      const f = `public${u}`;
      return fs.existsSync(f) ? { ok: true, json: async () => JSON.parse(fs.readFileSync(f, 'utf8')) } : { ok: false, json: async () => null };
    };
    for (const sid of [113, 108, 1]) {
      const data = surah(sid);
      const target = buildTarget(data, 'surah', 1);
      const req = await harakatRequestFor(target, '');
      check(`سورة ${sid}: الرسالةُ تحمل البيان`, !!req?.rules);
      if (!req?.rules) continue;
      check(`سورة ${sid}: على طول النصّ الموصول`, req.rules.taf.length === req.script.length && req.rules.lin.length === req.script.length);
      const ayahEnds = data.ayahs.length;
      check(`سورة ${sid}: لكلّ آيةٍ موضعُ آخِرِها`, req.rules.aend.length === ayahEnds + (req.optional ? 1 : 0), `${req.rules.aend.length}`);
      check(`سورة ${sid}: وآخرُ السورة منها`, req.rules.aend.includes(req.words.length - 1));
    }
    // اللينُ في قريش عند آخر الآيات ١ و٢ و٤
    const t106 = buildTarget(surah(106), 'surah', 1);
    const r106 = (await harakatRequestFor(t106, ''))!;
    const linWords = new Set<number>();
    r106.words.forEach(([a, z], w) => { for (let p = a; p >= 0 && p < z; p++) if (r106.rules!.lin[p] === 'l') linWords.add(w); });
    const names = [...linWords].map((w) => t106.words[w - r106.optional]?.word);
    check('قريش: اللينُ في «قريش» و«والصيف» و«البيت» و«خوف» (أواخرُ آياتها)', names.length === 4, names.join(' · '));
  }

  console.log('\n════════ ٣) البيانُ الفاسد يُردّ ════════');
  {
    check('طولٌ لا يطابق', rulesPerSymbol({ t: 'Fr', g: '22' }, 5) === null);
    check('صنفٌ غريب', rulesPerSymbol({ t: 'Fx', g: '22' }, 4) === null);
    check('طولُ مجموعةٍ صفر', rulesPerSymbol({ t: 'Fr', g: '04' }, 4) === null);
    check('موضعُ لينٍ خارجَ النصّ', rulesPerSymbol({ t: 'Fr', g: '22', l: [[2, 9]] }, 4) === null);
    check('موضعُ لينٍ مقلوب', rulesPerSymbol({ t: 'Fr', g: '22', l: [[3, 1]] }, 4) === null);
    check('بيانٌ سليم', JSON.stringify(rulesPerSymbol({ t: 'Fr', g: '22', l: [[2, 4]] }, 4)) === JSON.stringify({ taf: 'F.r.', lin: '..ll' }));
  }

  console.log('\n════════ ٤) العَلامتان عربيّةً ════════');
  {
    const base = { word: 0, pos: 0, llr: 0.9, sure: true } as const;
    const raa = harakatNote({ ...base, kind: 'tafkheem', letter: 'ر', want: 'F', heard: 'r' } as HarakatFlag);
    check('راءٌ رُقّقت', /رقّقتَ الراء/.test(raa) && /تفخيمُها/.test(raa), raa);
    const raa2 = harakatNote({ ...base, kind: 'tafkheem', letter: 'ر', want: 'r', heard: 'F' } as HarakatFlag);
    check('راءٌ فُخّمت', /فخّمتَ الراء/.test(raa2) && /ترقيقُها/.test(raa2), raa2);
    const allah = harakatNote({ ...base, kind: 'tafkheem', letter: 'ل', want: 'F', heard: 'r' } as HarakatFlag);
    check('لامُ الجلالة', /لامَ لفظ الجلالة/.test(allah), allah);
    const dad = harakatNote({ ...base, kind: 'tafkheem', letter: 'ض', want: 'F', heard: 'r' } as HarakatFlag);
    check('حرفُ استعلاء', /الاستعلاء/.test(dad), dad);
    const leen = harakatNote({ ...base, kind: 'leen', letter: 'ي', want: '4', heard: '2.1' } as HarakatFlag);
    check('مدُّ اللين: القصرُ جائز', /اللين/.test(leen) && /القصرُ جائز/.test(leen) && /2\.1/.test(leen), leen);
    check('لهما عنوان', !!LAHN_KIND.tafkheem && !!LAHN_KIND.leen);
    check('وليسا من اللحن الجليّ (لا يُسقطان الاجتياز)', !LAHN_JALIY.has('tafkheem') && !LAHN_JALIY.has('leen'));
    check('وهما تجريبيّان', LAHN_EXPERIMENTAL.has('tafkheem') && LAHN_EXPERIMENTAL.has('leen'));
  }

  console.log('\n════════ ٥) في العامل ════════');
  {
    const ctx: any = { importScripts: () => {}, ort: { env: { wasm: {} } }, self: {}, navigator: {}, postMessage: () => {} };
    vm.createContext(ctx);
    vm.runInContext(
      fs.readFileSync('public/tajweed-worker.js', 'utf8') +
        '\n;globalThis.__t = { editPairs, validRules, rulesLayer, MODEL_URL, MODEL_SHA256 };',
      ctx,
    );
    const { editPairs, validRules, rulesLayer, MODEL_URL, MODEL_SHA256 } = ctx.__t;
    check('النموذجُ من هذا الموقع', typeof MODEL_URL === 'string' && MODEL_URL.startsWith('/'), MODEL_URL);
    check('وله بصمةٌ يُقابل بها', /^[0-9a-f]{64}$/.test(MODEL_SHA256));
    if (fs.existsSync(`public${MODEL_URL}`)) {
      const { createHash } = await import('node:crypto');
      const h = createHash('sha256').update(fs.readFileSync(`public${MODEL_URL}`)).digest('hex');
      check('والملفُّ المرفوعُ يطابقها', h === MODEL_SHA256);
    } else check('ملفُّ النموذج موجود', false, MODEL_URL);
    // صنفٌ سقط من المسموع: لا يُزيح ما بعده
    const show = (a: string, b: string) => editPairs(a, b).map(([i, j]: number[]) => `${i}${j}`).join(' ');
    const p1 = show('FFrFF', 'FrFF');
    check('صنفٌ ساقط: ما بعده في موضعه', p1 === '00 21 32 43' || p1 === '10 21 32 43', p1);
    const p2 = show('FFrFF', 'FFFrFF');
    check('صنفٌ زائد: ما بعده في موضعه', p2.endsWith('23 34 45'), p2);
    const p3 = show('FrFrF', 'FrrrF');
    check('صنفٌ مخالف: يُقابَل بموضعه (وهو موضعُ العَلامة)', p3 === '00 11 22 33 44', p3);
    check('فارغٌ: لا أزواج', editPairs('', 'Fr').length === 0);
    const words = [[0, 2], [2, 4]];
    check('بيانٌ سليم يُقبل', !!validRules({ taf: 'F.r.', lin: '..ll', aend: [1] }, 'ابتث', words));
    check('طولٌ لا يطابق النصّ: يُردّ', validRules({ taf: 'F.r', lin: '...', aend: [] }, 'ابتث', words) === null);
    check('رموزٌ غريبة: تُردّ', validRules({ taf: 'F.r<', lin: '....', aend: [] }, 'ابتث', words) === null);
    check('ومواضعُ آخرِ الآية الفاسدةُ تُسقط', JSON.stringify(validRules({ taf: 'F.r.', lin: '....', aend: [1, 7, -1, 'x'] }, 'ابتث', words).aend) === '[1]');
    check('ولا بيان: لا طبقة', validRules(null, 'ابتث', words) === null);
    // راءٌ مفخَّمةٌ في آخر الكلمة سُمعت مرقَّقة: تُتّهم في الوصل، ولا يُحكم عليها عند الوقف
    // (سمعها النموذجُ مرقَّقةً عند المتقنين في ٧١ تلاوةً صحيحة من ١٢٢٠)
    {
      const K = 4, FR = 5;
      const raaAtEnd = (script: string, ws: number[][], taf: string, aend: number[]) => {
        const T = script.length * FR;
        const lg = new Float32Array(T * K).fill(Math.log(0.01));
        const state = new Int32Array(T);
        for (let p = 0; p < script.length; p++)
          for (let k = 0; k < FR; k++) {
            const t = p * FR + k;
            state[t] = 2 * p + 1;
            lg[t * K + (script[p] === 'ر' ? 2 : 0)] = Math.log(0.95); // الراءُ تُسمع مرقَّقة، ولا صنفَ لغيرها
          }
        const first = ws.map(([a]) => a * FR), last = ws.map(([, b]) => b * FR - 1);
        return rulesLayer({
          taf: lg, state, T, rowTime: new Float64Array(T), script, words: ws, first, last,
          judge: ws.map((_, i) => i), stop: new Set([ws.length - 1]), pauses: [],
          rules: { taf, lin: '.'.repeat(script.length), aend }, offset: 0, flags: [],
        }).flags.filter((f: any) => f.kind === 'tafkheem');
      };
      const wasl = raaAtEnd('صبرصب', [[0, 3], [3, 5]], '..F..', [1]);
      check('راءٌ مفخَّمةٌ سُمعت مرقَّقةً في الوصل: تُتّهم', wasl.length === 1 && wasl[0].word === 0, JSON.stringify(wasl));
      const waqf = raaAtEnd('صبصبر', [[0, 2], [2, 5]], '....F', [1]);
      check('وعند الوقف على آخر الكلمة: لا يُحكم عليها', waqf.length === 0, JSON.stringify(waqf));
    }
  }

  if (fails) {
    console.error(`\nFAILED: ${fails}`);
    process.exit(1);
  }
  console.log('\nALL PASS');
}
main();
