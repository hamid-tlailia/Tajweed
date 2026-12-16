// TAHQĪQ — إعادةُ قراءة الكلمة الخاطئة وحدها (من شاشة «تصحيح الأخطاء»)
//
// يتحقّق من بناء هدف الكلمة الواحدة ورسالة فحصها: تُقتطع الكلمةُ من رسالة
// آيتها موقوفًا عليها، وتُزاد همزةُ الوصل في أوّل «ٱل» ولا يُحكم عليها، ولا
// يُحكم بتفخيمٍ بعد آخر حركة في كلمةٍ من وسط الآية (الوقفُ قد يغيّره).
// التشغيل: npm run test:word-drill

import fs from 'node:fs';
import { buildTarget, drillSpanFor, drillSpanOf, drillWordOf, joinsNext, joinsPrev, stripSurahBasmala, wordTarget } from '../src/lib/quran';
import { ruleSiteIn, wordFindings } from '../src/lib/findings';
import type { AlignmentResult } from '../src/lib/types';
import { harakatNote, harakatPair, harakatRequestFor, lahnKindOf, type HarakatFlag } from '../src/lib/harakat';
import type { SurahData } from '../src/lib/types';

let fails = 0;
function check(name: string, cond: boolean, extra = '') {
  console.log(`${cond ? '✔' : '✘'} ${name}${extra ? `  →  ${extra}` : ''}`);
  if (!cond) fails++;
}

(globalThis as any).fetch = async (url: string) => {
  const path = `public${url}`;
  if (!fs.existsSync(path)) return { ok: false, json: async () => null };
  return { ok: true, json: async () => JSON.parse(fs.readFileSync(path, 'utf8')) };
};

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
  console.log('\n— ١. مفتاحُ الكلمة —');
  check('آيةٌ ٦ كلمةٌ ١', drillWordOf('1:ayah:6:w1') === 1);
  check('مفتاحُ آيةٍ بلا كلمة', drillWordOf('1:ayah:6') === null);
  check('السورةُ لا تُجزّأ كلمات', drillWordOf('1:surah:1:w1') === null);
  check('مدخلٌ غيرُ صالح', drillWordOf('1:ayah:6:wx') === null && drillWordOf('') === null);

  console.log('\n— ٢. هدفُ الكلمة —');
  const ayah = buildTarget(surah(1), 'ayah', 6);
  const one = wordTarget(ayah, 1);
  check('كلمةٌ واحدة', !!one && one.words.length === 1, one?.words.map((w) => w.word).join(' '));
  check('مفتاحُها يُقرأ', !!one && drillWordOf(one.key) === 1, one?.key);
  check('خارجَ الآية لا شيء', wordTarget(ayah, 99) === null && wordTarget(ayah, -1) === null);
  check('في نطاق السورة لا شيء', wordTarget(buildTarget(surah(1), 'surah', 1), 1) === null);

  console.log('\n— ٣. رسالةُ الفحص —');
  {
    const req = await harakatRequestFor(one!, '');
    check('تُبنى', !!req);
    if (req) {
      check('تبدأ بهمزة الوصل المفتوحة', req.script.startsWith('ءَ'), req.script);
      check('ولا يُحكم عليها', req.head === 2);
      check('كلمةٌ واحدة موقوفٌ عليها', req.words.length === 1 && req.words[0][0] === 0 && req.words[0][1] === req.script.length && req.ends.length === 1 && req.ends[0] === 0 && req.judge.length === 1);
      check('بياناتُ الأحكام بطول النصّ', !!req.rules && req.rules.taf.length === req.script.length && req.rules.lin.length === req.script.length);
      check('لا تفخيمَ يُحكم بعد آخر حركة (وسطُ الآية)', !!req.rules && /\.+$/.test(req.rules.taf), req.rules?.taf);
    }
  }
  {
    const last = wordTarget(ayah, ayah.words.length - 1)!;
    const req = await harakatRequestFor(last, '');
    check('آخرُ كلمةٍ في الآية تُبنى', !!req, req?.script);
    if (req) check('وتفخيمُها كما في بيانها (مكتوبٌ بالوقف)', !!req.rules && !/\.{3,}$/.test(req.rules.taf), req.rules?.taf);
  }
  {
    const t = wordTarget(buildTarget(surah(2), 'ayah', 3), 1)!;
    const req = await harakatRequestFor(t, '');
    check('«يُؤْمِنُونَ» بلا همزة وصل', !!req && !req.head && !req.script.startsWith('ء'), req?.script);
  }
  {
    // «ٱهْدِنَا»: همزةُ وصلٍ في فعلٍ ثالثُه مكسور
    const t = wordTarget(buildTarget(surah(1), 'ayah', 6), 0)!;
    const req = await harakatRequestFor(t, '');
    check('«ٱهْدِنَا» تبدأ بهمزةٍ مكسورة', !!req && (req.script.startsWith('ءِ') || (req.script.startsWith('ء') && !req.head)), req?.script);
  }

  console.log('\n— ٤. ترك الهمزة الساكنة («يُؤْمِنُونَ» قُرئت «يُومِنُونَ») —');
  {
    const f = { word: 1, pos: 1, kind: 'lengthen', llr: 9, sure: true, letter: 'ي', nth: 1, occ: 1, want: 'ُ', heard: 'ُۥ', hamzaNext: true } as unknown as HarakatFlag;
    check('يُسمّى ترك الهمزة', lahnKindOf(f) === 'ترك الهمزة');
    check('والشرحُ يذكر الهمزة', harakatNote(f).includes('الهمزة'), harakatNote(f));
    const pair = harakatPair(f);
    check('الصوابُ بالهمزة الساكنة', !!pair && /[ءأؤئ]/.test(pair.want), pair ? `${pair.want} / ${pair.said}` : '');
    const g = { ...f, hamzaNext: undefined } as HarakatFlag;
    check('ومدُّ الحركة في غيرها كما كان', lahnKindOf(g) === 'مدّ حركة قصيرة');
  }

  console.log('\n— ٥. «مِّن» لا تُقرأ وحدها: تُعاد مع ما يتّصل بها —');
  {
    const b5 = buildTarget(surah(2), 'ayah', 5);
    const words = b5.words.map((w) => w.word);
    const at = (ws: string[], bare: string) => ws.findIndex((w) => w.replace(/[^\u0621-\u064A]/g, '') === bare);
    const k = at(words, 'من');
    check('«مِّن» أوّلُها مُدغَمٌ فيه', k > 0 && joinsPrev(words[k]));
    check('«هُدࣰى» تنوينُها يُدغم فيما بعدها', joinsNext(words[k - 1]));
    check('«رَّبِّهِمۡۖ» آخرُها مُظهَر', !joinsNext(words[k + 1]));
    const sp = drillSpanFor(words, k, false);
    check('تُعاد مع «هُدࣰى» قبلها', sp.from === k - 1 && sp.to === k, JSON.stringify(sp));
    const sg = drillSpanFor(words, k, true);
    check('وفي خطأ الغنّة مع ما بعدها أيضًا', sg.from === k - 1 && sg.to === k + 1, JSON.stringify(sg));
    const plain = drillSpanFor(words, at(words, 'هم'), true);
    check('وكلمةٌ لا تتّصل بغيرها تُعاد وحدها', plain.from === plain.to);
    const t = wordTarget(b5, sp.from, sp.to);
    check('هدفُ الكلمتين', !!t && t.words.length === 2 && t.key === `${b5.key}:w${sp.from}-${sp.to}`, t?.key);
    check('مفتاحُه يُقرأ', !!t && JSON.stringify(drillSpanOf(t.key)) === JSON.stringify(sp) && drillWordOf(t.key) === sp.from);
    check('ولا يتجاوز ثلاثَ كلمات', wordTarget(b5, 0, 3) === null && drillSpanOf('2:ayah:5:w0-3') === null);
    check('ومفتاحُ الكلمة الواحدة كما كان', drillSpanOf('2:ayah:5:w3')?.to === 3);
    const req = t ? await harakatRequestFor(t, '') : null;
    check('رسالةُ فحصٍ للكلمتين', !!req && req.words.length === 2 && req.judge.length === 2 && req.ends.length === 1 && req.ends[0] === 1, req ? `${req.script} ${JSON.stringify(req.words)}` : 'null');
    check('والكلمتان متّصلتان في النصّ الصوتيّ', !!req && req.words[0][1] <= req.words[1][0] && req.words[1][1] === req.script.length);
    const whole = await harakatRequestFor(b5, '');
    if (req && whole) {
      const ws = whole.words;
      const base = ws.length - words.length; // البسملة لا تُقرأ هنا
      const [a, b] = [ws[sp.from + base][0], ws[sp.to + base][1]];
      check('ونصُّها نصُّ الآية نفسُه موصولًا', req.script === whole.script.slice(a, b), `${req.script} / ${whole.script.slice(a, b)}`);
    }
    const t10 = buildTarget(surah(2), 'ayah', 10).words.map((w) => w.word);
    const m = at(t10, 'مرض');
    const s10 = drillSpanFor(t10, m, true);
    check('«مَّرَضࣱ» مع «قُلُوبِهِم» قبلها و«فَزَادَهُمُ» بعدها', s10.from === m - 1 && s10.to === m + 1, JSON.stringify(s10));
    const wl = wordTarget(buildTarget(surah(1), 'ayah', 6), 1, 2);
    const wreq = wl ? await harakatRequestFor(wl, '') : null;
    check('همزةُ الوصل في أوّل الكلمتين لا تُخلّ بحدودهما', !!wreq && wreq.words.length === 2 && wreq.words[0][0] === 0 && wreq.words[1][1] === wreq.script.length && (wreq.head ?? 0) > 0, wreq ? `${wreq.script} ${JSON.stringify(wreq.words)}` : 'null');
  }

  console.log('\n— ٦. لونُ الحكم على حرفه —');
  {
    const site = ruleSiteIn('تُنذِرۡهُمۡ', 'ghunna', 'غُنَّة الإخفاء');
    check('غنّةُ الإخفاء في «تُنذِرۡهُمۡ» على النون (الحرف الثاني) لا على الميم', site.letter === 'ن' && site.at === 2, JSON.stringify(site));
    check('وغنّةُ الإدغام في «مِّن» على الميم المشدّدة', ruleSiteIn('مِّن', 'ghunna', 'غُنَّة الإدغام').at === 1);
    check('والإقلابُ في «أَلِیمُۢ» على الميم ذات الميم الصغيرة', ruleSiteIn('أَلِیمُۢ', 'ghunna', 'غُنَّة الإقلاب').at === 4);
    check('والإخفاءُ الشفويُّ في «قُلُوبِهِم» على الميم الأخيرة', ruleSiteIn('قُلُوبِهِم', 'ghunna', 'غُنَّة الإخفاء الشفوي').at === 6);
    check('والغنّةُ المشدّدةُ في «إِنَّ» على النون', ruleSiteIn('إِنَّ', 'ghunna', 'غُنَّة مشدَّدة').at === 2);
  }

  console.log('\n— ٧. كلمةٌ لم يتبيّن لفظُها: «لم تُسمع» لا «أقصر» —');
  {
    const tj = { rules: [], isMadd: false, isGhunna: false, expectedMs: 600, minMs: 400, maxMs: 900 };
    const W = (index: number, word: string, status: string, textHeard?: boolean) =>
      ({ index, ayah: 10, word, startMs: index * 500, endMs: index * 500 + 200, confidence: 0.2, status, textHeard, tajweed: tj }) as any;
    const mk = (textCheck: string, words: any[]) =>
      ({ textCheck, words, ruleChecks: [], ruleChecksCharLevel: false, asrDiffs: [] }) as unknown as AlignmentResult;
    const silentTake = mk('mismatch', [W(0, 'فِی', 'short', false), W(1, 'قُلُوبِهِم', 'short', false), W(2, 'مَّرَضࣱ', 'long', false)]);
    const f1 = wordFindings(silentTake, 'error');
    check('كلُّ الكلمات «لم تُسمع»', f1.length === 3 && f1.every((f) => f.primary.label === 'لم تُسمع'), f1.map((f) => f.primary.label).join('، '));
    check('ومجزومٌ بها إذ لم يُسمع نصُّ الآية', f1.every((f) => f.confidence === 'confirmed'));
    check('ولا زمنَ يُعرض لما لم يُقرأ', f1.every((f) => !f.primary.detail));
    const oneMissed = mk('ok', [W(0, 'فِی', 'ok', true), W(1, 'قُلُوبِهِم', 'short', false), W(2, 'مَّرَضࣱ', 'short', true)]);
    const f2 = wordFindings(oneMissed, 'error');
    const byW = new Map(f2.map((f) => [f.word, f]));
    check('في تلاوةٍ مسموعة: ما فات السماعَ «لم تُسمع» ويحتاج مراجعة', byW.get('قُلُوبِهِم')?.primary.label === 'لم تُسمع' && byW.get('قُلُوبِهِم')?.confidence === 'possible');
    // زمنُ الكلمة غيرُ معايَر فلا يُخرج أحمر، فيُطلب في الأحكام كلِّها لا في المخالفات
    const fAll = new Map(wordFindings(oneMissed).map((f) => [f.word, f]));
    check('وما سُمع لفظُه يبقى «أقصرُ من المقدار»، مؤشِّرًا لا اتّهامًا', fAll.get('مَّرَضࣱ')?.primary.label === 'أقصرُ من المقدار' && fAll.get('مَّرَضࣱ')?.state === 'insufficient' && !byW.has('مَّرَضࣱ'));
  }

  console.log(fails ? `\n✘ ${fails} فشل` : '\n✔ كلّها نجحت');
  process.exit(fails ? 1 : 0);
}
main();
