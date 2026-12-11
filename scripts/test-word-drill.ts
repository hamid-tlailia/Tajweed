// TAHQĪQ — إعادةُ قراءة الكلمة الخاطئة وحدها (من شاشة «تصحيح الأخطاء»)
//
// يتحقّق من بناء هدف الكلمة الواحدة ورسالة فحصها: تُقتطع الكلمةُ من رسالة
// آيتها موقوفًا عليها، وتُزاد همزةُ الوصل في أوّل «ٱل» ولا يُحكم عليها، ولا
// يُحكم بتفخيمٍ بعد آخر حركة في كلمةٍ من وسط الآية (الوقفُ قد يغيّره).
// التشغيل: npm run test:word-drill

import fs from 'node:fs';
import { buildTarget, drillWordOf, stripSurahBasmala, wordTarget } from '../src/lib/quran';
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

  console.log(fails ? `\n✘ ${fails} فشل` : '\n✔ كلّها نجحت');
  process.exit(fails ? 1 : 0);
}
main();
