// TAHQĪQ — اختبار محرّك الحروف والحركات: الغراءُ بين التطبيق ومحرّك «تدبّر»
//
// النموذجُ نفسه لا يُختبر هنا (يحتاج متصفّحًا وتنزيلًا، وقياسُه مذكورٌ في
// رأس `public/tajweed-worker.js` ومقيسٌ في «تدبّر»)، وإنما ما كُتب هنا:
// بناءُ رسالة الفحص من المرجع الصوتيّ، وردُّ العَلامة إلى عربيّةٍ تُقرأ،
// وموضعُ الحرف في الكلمة كما تُكتب، وتقطيعُ التسجيل.
//
// وأهمُّ ما فيه: أنّ كلمات المرجع الصوتيّ تُقابل كلماتِ التطبيق كلمةً بكلمة في
// المصحف كلِّه — فلو انزاحت كلمةٌ واحدة لعُلِّم الخطأُ على غير موضعه.
// التشغيل: npm run test:harakat

import fs from 'node:fs';
import { runAlignment } from '../src/lib/alignment';
import { buildTarget, stripSurahBasmala } from '../src/lib/quran';
import {
  LAHN_JALIY,
  LAHN_KIND,
  buildHarakatRequest,
  harakatNote,
  harakatPieces,
  lahnLetterIndex,
  lahnWhere,
  sliceWordRequest,
  taaMarbutaEnds,
  waqfAfter,
  type HarakatFlag,
  type PhoneticEntry,
} from '../src/lib/harakat';
import type { SurahData } from '../src/lib/types';

let fails = 0;
function check(name: string, cond: boolean, extra = '') {
  console.log(`${cond ? '✔' : '✘'} ${name}${extra ? `  →  ${extra}` : ''}`);
  if (!cond) fails++;
}

const quran = JSON.parse(fs.readFileSync('public/quran.json', 'utf8'));
const phon = new Map<number, Record<string, PhoneticEntry>>();
function phonetic(id: number): Record<string, PhoneticEntry> {
  let p = phon.get(id);
  if (!p) {
    p = JSON.parse(fs.readFileSync(`public/data/phonetic/${String(id).padStart(3, '0')}.json`, 'utf8')).a;
    phon.set(id, p!);
  }
  return p!;
}
function surah(id: number): SurahData {
  const s = quran.surahs.find((x: any) => x.id === id);
  return stripSurahBasmala({
    id: s.id,
    meta: { id: s.id, name: s.name, englishName: '', englishNameTranslation: '', revelationType: '', numberOfAyahs: s.ayahs.length },
    ayahs: s.ayahs.map((a: any) => ({ number: a.n, numberInSurah: a.n, text: a.text })),
  } as SurahData);
}
function reqFor(surahId: number, ayah: number) {
  const data = surah(surahId);
  const item = data.ayahs.find((a) => a.numberInSurah === ayah)!;
  const target = buildTarget(data, 'ayah', ayah);
  const basmala = ayah === 1 && surahId !== 1 ? phonetic(1)['1'] : undefined;
  return {
    req: buildHarakatRequest(phonetic(surahId)[String(ayah)], item.text, target.words.length, basmala, { surahId }),
    target,
    text: item.text,
  };
}

console.log('════════ ١) مواضعُ الوقف الجائز ════════');
{
  // ﴿لَا رَيْبَ ۛ فِيهِ ۛ هُدًى…﴾ — علامةُ الوقف بعد «ريب» وبعد «فيه»
  const { text, target } = reqFor(2, 2);
  const w = waqfAfter(text);
  check('ترتيبُ مواضع الوقف ترتيبُ كلمات التطبيق', [...w].every((i) => i >= 0 && i < target.words.length), `{${[...w].join(',')}} من ${target.words.length}`);
  check('وقفٌ بعد ﴿رَيْبَ﴾ و﴿فِيهِ﴾', w.has(3) && w.has(4), target.words.map((x, i) => `${i}:${x.word}`).join(' '));
  check('لا علامةَ وقفٍ في آيةٍ ليس فيها', waqfAfter('قُلْ هُوَ ٱللَّهُ أَحَدٌ').size === 0);
}

console.log('\n════════ ١ب) الكلماتُ المختومة بتاءٍ مربوطة ════════');
{
  // ﴿…وَإِن تَدۡعُ مُثۡقَلَةٌ… وَأَقَامُوا۟ ٱلصَّلَوٰةَۚ…﴾ (فاطر ١٨): النصُّ الصوتيّ يكتب التاءَ المربوطة تاءً،
  // والواقفُ عليها يقولها هاءً، فلا يُحكم عند الوقف بإبدال حرفها الأخير
  const { text, req, target } = reqFor(35, 18);
  const t = taaMarbutaEnds(text);
  check('وَازِرَةٌ ومُثۡقَلَةٌ وٱلصَّلَوٰةَ', [...t].join(',') === '2,7,25', target.words.map((x, i) => `${i}:${x.word}`).filter((_, i) => t.has(i)).join(' '));
  check('تُرسل مع الطلب بترتيب كلماته', !!req && (req.taa ?? []).join(',') === '2,7,25', req ? `${req.taa}` : '—');
  check('التاءُ المفتوحة ليست منها', taaMarbutaEnds('قَالَتِ ٱمۡرَأَتُ').size === 0);
  check('علامةُ الوقف والتنوين لا يغيّران الحكم', [...taaMarbutaEnds('ظَالِمَةࣱۖ بَـٰلِغَةࣱ')].join(',') === '0,1');
  if (req) {
    const one = sliceWordRequest(req, 25, false);
    check('وتُقتطع مع الكلمة وحدها', !!one && (one.taa ?? []).join(',') === '0');
    const none = sliceWordRequest(req, 24, false);
    check('ولا تُنسب إلى كلمةٍ غيرها', !!none && !none.taa);
  }
  // أوّلُ السورة: كلماتُ البسملة الأربع قبلها، فتُزاح
  const b = reqFor(98, 3);
  const b1 = reqFor(98, 1);
  check('بلا بسملة: «قَيِّمَةࣱ» آخرُ البيّنة ٣', !!b.req && (b.req.taa ?? []).includes(b.target.words.length - 1), b.req ? `${b.req.taa}` : '—');
  check('مع البسملة تُزاح أربعًا', !!b1.req && (b1.req.taa ?? []).every((i) => i >= 4) && (b1.req.taa ?? []).includes(b1.target.words.length - 1 + 4), b1.req ? `${b1.req.taa}` : '—');
}

console.log('\n════════ ٢) بناءُ رسالة الفحص ════════');
{
  const { req, target } = reqFor(2, 2);
  check('الآيةُ تُبنى', !!req);
  if (req) {
    check('كلمةٌ بكلمة مع كلمات التطبيق', req.words.length === target.words.length, `${req.words.length}/${target.words.length}`);
    check('حدودُ كلّ كلمة داخل النصّ الصوتيّ', req.words.every(([s, e]) => s >= 0 && e <= req.script.length && s < e));
    check('الحدودُ متّصلةٌ مرتّبة', req.words.every(([s], i) => i === 0 || s >= req.words[i - 1][1] - 1));
    check('تُحكم كلماتُها كلُّها', req.judge.length === target.words.length, `${req.judge.length}`);
    check('آخرُ كلمةٍ موضعُ وقف', req.ends.includes(target.words.length - 1));
    check('بلا بسملة', req.optional === 0);
  }
}
{
  // أوّلُ آيةٍ من سورةٍ غير الفاتحة: البسملةُ في المرجع ولا في نصّ الآية
  const { req, target } = reqFor(112, 1);
  check('أوّلُ السورة: البسملةُ تُوصَل بالمرجع', !!req && req.optional === 4, req ? `optional=${req.optional}` : '—');
  if (req) {
    check('كلماتُها = ٤ للبسملة + كلماتُ الآية', req.words.length === target.words.length + 4, `${req.words.length} = 4+${target.words.length}`);
    check('البسملةُ لا تُحكم حركاتُها', req.judge.every((i) => i >= 4) && req.judge.length === target.words.length);
    check('يُوقف على ﴿ٱلرَّحِيمِ﴾ قبل الآية', req.ends.includes(3));
    check('حدودُ البسملة في أوّل النصّ', req.words[0][0] === 0);
  }
}
{
  // الفاتحةُ ١ هي البسملةُ نفسها: لا تُوصَل بشيء
  const { req, target } = reqFor(1, 1);
  check('الفاتحة ١: بلا وصلٍ ولا كلماتٍ زائدة', !!req && req.optional === 0 && req.words.length === target.words.length, req ? `${req.words.length}/${target.words.length}` : '—');
}
{
  const { text, target } = reqFor(2, 2);
  const entry = phonetic(2)['2'];
  check('عددُ كلماتٍ لا يُقابل المرجع: لا يُحكم', buildHarakatRequest(entry, text, target.words.length + 1, undefined, { surahId: 2 }) === null);
  check('بلا مرجعٍ صوتيّ: لا يُحكم', buildHarakatRequest(undefined, text, 7, undefined, { surahId: 2 }) === null);
  const first = phonetic(112)['1'];
  check('أوّلُ السورة بلا نصّ البسملة: لا يُحكم', buildHarakatRequest(first, 'قُلْ هُوَ ٱللَّهُ أَحَدٌ', 4, undefined, { surahId: 112 }) === null);
}

console.log('\n════════ ٣) المصحف كلُّه: كلمةٌ بكلمة ════════');
{
  let built = 0;
  let noref = 0;
  let total = 0;
  const bad: string[] = [];
  for (const s of quran.surahs) {
    const data = surah(s.id);
    const ph = phonetic(s.id);
    for (const a of data.ayahs) {
      total++;
      const entry = ph[String(a.numberInSurah)];
      if (!entry) { noref++; continue; }
      const target = buildTarget(data, 'ayah', a.numberInSurah);
      const basmala = a.numberInSurah === 1 && s.id !== 1 ? phonetic(1)['1'] : undefined;
      const req = buildHarakatRequest(entry, a.text, target.words.length, basmala, { surahId: s.id });
      if (!req) { if (bad.length < 6) bad.push(`${s.id}:${a.numberInSurah} لم تُبنَ`); continue; }
      const okSpans = req.words.every(([st, e]) => (st < 0 && e < 0) || (st >= 0 && e <= req.script.length && st < e));
      const okJudge = req.judge.length === target.words.length;
      if (okSpans && okJudge) built++;
      else if (bad.length < 6) bad.push(`${s.id}:${a.numberInSurah} spans=${okSpans} judge=${okJudge}`);
    }
  }
  check(`${built} آيةً تُبنى بحدودٍ سليمة من ${total - noref} لها مرجع`, built === total - noref, bad.join('، ') || 'بلا خلاف');
  // ثمانيُ آياتٍ لم يُبنَ لها مرجعٌ في «تدبّر» بعد: تُعرَف ولا تُحكم
  check('الآياتُ التي لا مرجعَ لها معروفةُ العدد', noref === 8, `${noref} من ${total}`);
}

console.log('\n════════ ٤) العَلامةُ عربيّةً ════════');
{
  const f = (o: Partial<HarakatFlag>): HarakatFlag =>
    ({ word: 0, pos: 0, kind: 'vowel', llr: 9, sure: true, letter: 'ن', ...o }) as HarakatFlag;
  check('إبدالُ حرف', harakatNote(f({ kind: 'letter', letter: 'ص', want: 'ص', heard: 'ز' })) === 'قرأتَ الزاي «ز» مكان الصاد «ص»', harakatNote(f({ kind: 'letter', letter: 'ص', want: 'ص', heard: 'ز' })));
  check('حرفان سُمعا على السواء يُسمَّيان معًا', harakatNote(f({ kind: 'letter', letter: 'ص', want: 'ص', heard: 'ز', heard2: 'ظ' })).includes('أو الظاء «ظ»'));
  check('الضادُ ظاءً: يُذكر مخرجُها', harakatNote(f({ kind: 'letter', letter: 'ض', want: 'ض', heard: 'ظ' })).includes('حافّة اللسان'));
  check('حذفُ حرف', harakatNote(f({ kind: 'del', letter: 'ب', want: 'ب' })) === 'حذفتَ الباء «ب»', harakatNote(f({ kind: 'del', letter: 'ب', want: 'ب' })));
  check('تركُ الشدّة', harakatNote(f({ kind: 'shadda', letter: 'ل', want: 'ل' })).startsWith('لم تُشدِّد اللام'));
  check('قصرُ المدّ', harakatNote(f({ kind: 'madd', letter: 'ق', want: 'َ' })) === 'قصرتَ المدّ: «قَا» قرأتَها «قَ»', harakatNote(f({ kind: 'madd', letter: 'ق', want: 'َ' })));
  check('مدُّ الحركة القصيرة', harakatNote(f({ kind: 'lengthen', letter: 'ه', want: 'ُ' })) === 'مددتَ الحركة: «هُ» قرأتَها «هُو»', harakatNote(f({ kind: 'lengthen', letter: 'ه', want: 'ُ' })));
  check('تغييرُ الحركة', harakatNote(f({ kind: 'vowel', letter: 'ن', want: 'ِ', heard: 'َ' })) === 'قرأتَ النون مفتوحةً «نَ»، والصواب مكسورةً «نِ»', harakatNote(f({ kind: 'vowel', letter: 'ن', want: 'ِ', heard: 'َ' })));
  check('حذفُ الحركة', harakatNote(f({ kind: 'drop', letter: 'ن', want: 'ِ', heard: '' })) === 'قرأتَ النون ساكنةً «نْ»، والصواب مكسورةً «نِ»', harakatNote(f({ kind: 'drop', letter: 'ن', want: 'ِ', heard: '' })));
  check('تحريكُ الساكن', harakatNote(f({ kind: 'vowelIns', letter: 'ل', want: '', heard: 'ِ' })).includes('والصواب ساكنةً'));
  check('تركُ القلقلة الكبرى عند الوقف', harakatNote(f({ kind: 'qalqala', letter: 'ق', want: 'ڇ', heard: '', kubra: true })).startsWith('لم تُقلقِل القاف «ق» عند الوقف'));
  check('تركُ القلقلة الصغرى', harakatNote(f({ kind: 'qalqala', letter: 'ج', want: 'ڇ', heard: '' })).includes('قلقلةٌ صغرى'));
  check('لكلّ بابٍ عنوانٌ عربيّ', Object.values(LAHN_KIND).every((v) => v.length > 2) && Object.keys(LAHN_KIND).length === 12); // ومعها التفخيمُ ومدُّ اللين والقلقلة
  check('اللحنُ الجليّ: ما أحالَ الحرفَ أو البنية', LAHN_JALIY.has('letter') && LAHN_JALIY.has('del') && LAHN_JALIY.has('madd') && !LAHN_JALIY.has('vowel') && !LAHN_JALIY.has('drop') && !LAHN_JALIY.has('vowelIns'));
}

console.log('\n════════ ٥) موضعُ الحرف في الكلمة كما تُكتب ════════');
{
  const f = (o: Partial<HarakatFlag>): HarakatFlag =>
    ({ word: 0, pos: 0, kind: 'letter', llr: 9, sure: true, letter: 'ص', occ: 1, ...o }) as HarakatFlag;
  // ﴿ٱلصِّرَٰطَ﴾: تُنطق بالصاد أوّلًا وتُكتب ثالثةً (ٱ ل ص …)
  const at = lahnLetterIndex('ٱلصِّرَٰطَ', f({ letter: 'ص' }));
  check('الصادُ في ﴿ٱلصِّرَٰطَ﴾ هي الحرفُ الثالث', at?.nth === 3, `${at?.nth}`);
  check('وموضعُها في الرسم حرفُ صاد', 'ٱلصِّرَٰطَ'[at!.i] === 'ص', 'ٱلصِّرَٰطَ'[at!.i]);
  check('الحركاتُ لا تُعدّ حروفًا', lahnLetterIndex('مُحَمَّدٌ', f({ letter: 'م', occ: 2 }))?.nth === 3, `${lahnLetterIndex('مُحَمَّدٌ', f({ letter: 'م', occ: 2 }))?.nth}`);
  check('الهمزةُ تُطلب بكلّ صورها', lahnLetterIndex('أَنزَلَ', f({ letter: 'ء' }))?.nth === 1);
  // ﴿ٱلصَّلَوٰةَ﴾: ٱ ل ص ل و ة — والألفُ الخنجرية علامةٌ لا حرف، فالتاءُ سادسة
  check('التاءُ تُطلب في الهاء المربوطة', lahnLetterIndex('ٱلصَّلَوٰةَ', f({ letter: 'ت' }))?.nth === 6, `${lahnLetterIndex('ٱلصَّلَوٰةَ', f({ letter: 'ت' }))?.nth}`);
  check('حرفٌ ليس في الكلمة: لا موضع', lahnLetterIndex('قُلْ', f({ letter: 'ض' })) === null);
  check('«الحرف الثالث والرابع» لأكثرَ من خطأ', lahnWhere([f({ letter: 'ص' }), f({ letter: 'ر' })], 'ٱلصِّرَٰطَ') === 'الحرف الثالث والرابع', lahnWhere([f({ letter: 'ص' }), f({ letter: 'ر' })], 'ٱلصِّرَٰطَ'));
}

console.log('\n════════ ٦) تقطيعُ التسجيل ════════');
{
  const SR = 16000;
  check('تسجيلٌ قصير: قطعةٌ واحدة', harakatPieces(new Float32Array(5 * SR), SR).length === 2);
  // ٤٠ ثانيةً: كلامٌ وسكتاتٌ كلَّ خمسِ ثوانٍ
  const x = new Float32Array(40 * SR);
  for (let i = 0; i < x.length; i++) {
    const sec = i / SR;
    const quiet = sec % 5 > 4.6; // سكتةُ ٤٠٠ م.ث
    x[i] = quiet ? 1e-4 * Math.sin(i) : 0.2 * Math.sin(i / 3);
  }
  const cuts = harakatPieces(x, SR);
  check('تسجيلٌ طويل: يُقطَّع', cuts.length > 2, `${cuts.length - 1} قطعة`);
  check('أوّلُ القطع صفرٌ وآخرُها آخرُ التسجيل', cuts[0] === 0 && cuts[cuts.length - 1] === x.length);
  check('القطعُ مرتّبةٌ صاعدة بلا تكرار', cuts.every((c, i) => i === 0 || c > cuts[i - 1]));
  const lens = cuts.slice(1).map((c, i) => (c - cuts[i]) / SR);
  check('لا قطعةَ أطولَ من الحدّ (١٠ ث) إلا آخرُها', lens.slice(0, -1).every((l) => l <= 10.01), lens.map((l) => l.toFixed(1)).join(' · '));
  check('ولا أقصرَ من ٣ ثوانٍ إلا آخرُها', lens.slice(0, -1).every((l) => l >= 2.99), lens.map((l) => l.toFixed(1)).join(' · '));
  // تُقطَّع عند السكتات لا في وسط الكلام
  const atPause = cuts.slice(1, -1).filter((c) => (c / SR) % 5 > 4.5 || (c / SR) % 5 < 0.1).length;
  check('القطعُ عند السكتات', atPause === cuts.length - 2, `${atPause}/${cuts.length - 2} عند سكتة`);
}

async function riwayahSection() {
  console.log('\n════════ ٧) الرواية: حفصٌ وحده ════════');
  // المرجعُ الصوتيّ مبنيٌّ برواية حفص (tools/phonetic/build.py: rewaya='hafs')
  // والنموذجُ يُسأل بوسمها. فقارئُ ورشٍ لو قِيس عليها عُلِّم على صوابه — فلا يُحكم،
  // ويُقال له لماذا؛ وأزمنتُه وأحكامُ مدِّه وغنّته تبقى بروايته كما كانت.
  const data = surah(112);
  const target = buildTarget(data, 'ayah', 2);
  const text = data.ayahs.find((a) => a.numberInSurah === 2)!.text;
  const samples = new Float32Array(2 * 16000);
  for (let i = 0; i < samples.length; i++) samples[i] = 0.15 * Math.sin(i / 5);
  const opts = { tau: 0.8, modelSize: 'tiny' as const, target, tempo: 'tartil' as const, fast: true, harakatCheck: true, ayahText: text };
  const warsh = await runAlignment({ samples, demo: false }, { ...opts, riwayah: 'warsh' }, { stage: () => {} });
  check('ورش: لا يُحكم على الحروف ويُقال لماذا', warsh.harakat?.skipped === 'riwayah', `${warsh.harakat?.skipped}`);
  check('وأحكامُ أزمنته تبقى', warsh.words.length === target.words.length && warsh.words.every((w) => !!w.tajweed));
  const hafs = await runAlignment({ samples, demo: false }, { ...opts, riwayah: 'hafs' }, { stage: () => {} });
  // بحفصٍ يُطلب الفحصُ فعلًا؛ وهو في Node بلا نموذجٍ فلا نتيجة — المهمُّ ألّا يُردَّ بعلّة الرواية
  check('حفص: لا يُردّ بعلّة الرواية', hafs.harakat?.skipped !== 'riwayah', `${hafs.harakat?.skipped ?? '—'}`);
  // ولا يمرّ تحليلٌ بلا فحصِ حروفٍ صامتًا: لا بدّ من سببٍ منصوصٍ يُعرض للقارئ
  check('كلُّ تحليلٍ بلا فحصٍ يحمل سببَه', !!hafs.harakat?.skipped && !!hafs.harakat?.reason, `${hafs.harakat?.skipped}: ${hafs.harakat?.reason?.slice(0, 40)}`);
  check('وسببُ ورشٍ منصوصٌ كذلك', !!warsh.harakat?.reason, warsh.harakat?.reason?.slice(0, 40));
  const off = await runAlignment({ samples, demo: false }, { ...opts, riwayah: 'hafs', harakatCheck: false }, { stage: () => {} });
  check('ومُطفأً يُقال إنه مُطفأ', off.harakat?.skipped === 'off', `${off.harakat?.skipped}`);
}

riwayahSection().then(() => {
  if (fails) {
    console.error(`\nFAILED: ${fails}`);
    process.exit(1);
  }
  console.log('\n════════ فحصُ الحروف في «السورة كاملة» ════════');
{
  /**
   * كان الفحصُ لا يعمل إلا في تسميع آيةٍ واحدة، فمن سمّع سورةً كاملةً لم
   * تُفحَص حروفُه البتّة. وهذه الفقرةُ تُثبّت أنّ رسالةَ السورة تُبنى صحيحةً:
   * نصٌّ صوتيٌّ موصول، وحدودُ كلماتٍ مُزاحة، وآخرُ كلّ آيةٍ موضعُ وقف.
   */
  const check2 = (name: string, cond: boolean, extra = '') => check(name, cond, extra);
  for (const surahId of [113, 108, 1]) {
    const data = surah(surahId);
    const target = buildTarget(data, 'surah', 1);
    const ayahs = [...new Set(target.words.map((w) => w.ayah))];
    let script = '';
    const words: [number, number][] = [];
    const ends: number[] = [];
    let optional = 0;
    let ok = true;
    for (const ayah of ayahs) {
      const list = target.words.filter((w) => w.ayah === ayah);
      const item = data.ayahs.find((a) => a.numberInSurah === ayah)!;
      const basmala = surahId !== 1 ? phonetic(1)['1'] : undefined;
      const req = buildHarakatRequest(phonetic(surahId)[String(ayah)], item.text, list.length, basmala, { surahId });
      if (!req) { ok = false; break; }
      const sShift = script.length;
      const wShift = words.length;
      if (!words.length) optional = req.optional;
      script += req.script;
      for (const [a, b] of req.words) words.push(a < 0 ? [-1, -1] : [a + sShift, b + sShift]);
      for (const e of req.ends) ends.push(e + wShift);
      ends.push(words.length - 1);
    }
    check2(`سورة ${surahId}: تُبنى رسالةُ السورة كاملة`, ok, ok ? 'بُنيت' : 'تعذّرت');
    if (!ok) continue;
    check2(`سورة ${surahId}: الكلماتُ تُقابل كلماتِ الهدف (مع بسملةٍ جائزةِ الترك)`,
      words.length === target.words.length + optional, `${words.length} = ${target.words.length} + ${optional}`);
    check2(`سورة ${surahId}: حدودُ كلّ كلمةٍ داخل النصّ الموصول`,
      words.every(([a, b]) => a < 0 || (a >= 0 && b <= script.length && a < b)), `${script.length} رمزًا`);
    check2(`سورة ${surahId}: آخرُ كلّ آيةٍ موضعُ وقف`, ends.includes(words.length - 1) && ends.length >= ayahs.length, `${ends.length} موضعًا`);
  }
}

console.log('\nALL PASS');
});
