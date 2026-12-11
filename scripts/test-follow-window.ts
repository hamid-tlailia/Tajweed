// TAHQĪQ — نافذةُ المتابعة للسور الطويلة، وقصُّ السورة على ما قُرئ منها
//
// كانت سورةُ البقرة تُرفض من المتابعة بالنموذج (أكثر من ٤٠٠٠ كلمة)، فيتأخّر
// الضوءُ عن القارئ؛ وكان من سمّع أوّل آياتها ثم وقف يُحاكَم على السورة كلّها.
// التشغيل: npm run test:follow-window

import fs from 'node:fs';
import { buildTarget, stripSurahBasmala } from '../src/lib/quran';
import { followRequestFor, harakatRequestFor } from '../src/lib/harakat';
import { FOLLOW_WINDOW_WORDS, cropTarget, needsWindow, readToAyah, sliceFollowRequest } from '../src/lib/follow-window';
import type { SurahData } from '../src/lib/types';

let fails = 0;
function check(name: string, cond: boolean, extra = '') {
  console.log(`${cond ? '✔' : '✘'} ${name}${extra ? `  →  ${extra}` : ''}`);
  if (!cond) fails++;
}

// المرجعُ الصوتيّ وبياناتُ الأحكام من القرص بدل الشبكة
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
  console.log('\n— ١. الفاتحة تُتابَع كلُّها مرّةً واحدة —');
  {
    const t = buildTarget(surah(1), 'surah', 1);
    const req = await harakatRequestFor(t, '');
    check('طلبُ الفاتحة يُبنى', !!req);
    check('ولا يحتاج نوافذ', !!req && !needsWindow(req));
  }

  console.log('\n— ٢. البقرة تُتابَع بالنوافذ —');
  const baq = buildTarget(surah(2), 'surah', 1);
  const full = await followRequestFor(baq);
  check('طلبُ المتابعة للبقرة يُبنى (وإن نقص مرجعُ الآية ١٨١)', !!full, full ? `${full.words.length} كلمة، ${full.script.length} رمزًا` : '');
  if (full) {
    check('ولا يسعه العاملُ مرّةً واحدة (فكان يُرفض)', full.words.length > 4000 || full.script.length > 20000);
    check('فيُتابَع بالنوافذ', needsWindow(full));
    const P = full.optional;
    check('في أوّله البسملةُ جائزةُ الترك (٤ كلمات)', P === 4, String(P));

    const w0 = sliceFollowRequest(full, 0, FOLLOW_WINDOW_WORDS)!;
    check('النافذةُ الأولى تبقى بسملتُها', !!w0 && w0.optional === P && w0.words.length === P + FOLLOW_WINDOW_WORDS);
    check('وتسع العامل', !!w0 && w0.script.length < 20000 && w0.words.length < 4000, w0 ? `${w0.script.length} رمزًا` : '');
    check('وكلماتُها حدودٌ صحيحة في نصّها', !!w0 && w0.words.every(([a, b]) => (a === -1 && b === -1) || (a >= 0 && a < b && b <= w0.script.length)));

    // نافذةٌ تبدأ من «والذين يؤمنون» (الكلمة ١٧ من الهدف، بفهرس ١٦)
    const from = baq.words.findIndex((w, i) => i > 10 && w.ayah === 4);
    const w1 = sliceFollowRequest(full, from, FOLLOW_WINDOW_WORDS)!;
    check('نافذةٌ من الآية ٤ بلا بسملة', !!w1 && w1.optional === 0 && w1.words.length === FOLLOW_WINDOW_WORDS);
    // نصُّها الصوتيّ هو نصُّ الكلمات نفسها في الطلب الكامل
    const [s0] = full.words[P + from];
    const [, e1] = full.words[P + from + FOLLOW_WINDOW_WORDS - 1];
    check('ونصُّها مقتطعٌ من موضعها في السورة', !!w1 && w1.script === full.script.slice(s0, e1));
    check('وأوّلُ كلماتها تبدأ من أوّل نصّها', !!w1 && w1.words[0][0] === 0);

    const last = sliceFollowRequest(full, baq.words.length - 10, FOLLOW_WINDOW_WORDS)!;
    const i181 = baq.words.findIndex((w) => w.ayah === 181);
    const n181 = baq.words.filter((w) => w.ayah === 181).length;
    check('كلماتُ الآية ١٨١ بلا نصٍّ في طلب المتابعة', full.words.slice(P + i181, P + i181 + n181).every(([a]) => a === -1));
    const across = sliceFollowRequest(full, i181 - 20, FOLLOW_WINDOW_WORDS)!;
    check('ونافذةٌ تعبرها تسع ما قبلها وما بعدها', !!across && across.words.filter(([a]) => a >= 0).length === FOLLOW_WINDOW_WORDS - n181);
    check('النافذةُ الأخيرة تقف عند آخر السورة', !!last && last.words.length === 10);
    check('ولا نافذةَ بعد آخرها', sliceFollowRequest(full, baq.words.length, FOLLOW_WINDOW_WORDS) === null);
  }

  console.log('\n— ٣. وقف بعد أربع آيات من البقرة —');
  {
    const endOf4 = baq.words.map((w) => w.ayah).lastIndexOf(4);
    check('آخرُ كلمةٍ في الآية ٤ → الآيات ١–٤', readToAyah(baq, endOf4) === 4);
    check('كلمةٌ في وسط الآية ٤ → الآيات ١–٤', readToAyah(baq, endOf4 - 3) === 4);
    check('لا دليلَ على الموضع → لا قصّ', readToAyah(baq, -1) === null);
    check('بلغ آخرَ السورة → لا قصّ', readToAyah(baq, baq.words.length - 1) === null);
    const crop = cropTarget(baq, 4);
    check('السورةُ مقصوصةٌ على الآيات ١–٤', crop.words.length === endOf4 + 1 && crop.words.every((w) => w.ayah <= 4), `${crop.words.length} كلمة`);
    check('ومفتاحُها مفتاحُ الجلسة نفسها', crop.key === baq.key);
    check('فحصُ الحروف للسورة كاملةً يبقى صارمًا (لا يُبنى بنقص مرجع)', (await harakatRequestFor(baq, '')) === null);
    const cropReq = await harakatRequestFor(crop, '');
    check('وطلبُ فحص الحروف يُبنى للمقصوص', !!cropReq && cropReq.words.length === crop.words.length + cropReq.optional);
    check('ولا قصَّ بلا موضع', cropTarget(baq, null) === baq);
  }

  console.log(fails ? `\n✘ ${fails} فشل` : '\n✔ ALL PASS');
  process.exit(fails ? 1 : 0);
}

void main();
