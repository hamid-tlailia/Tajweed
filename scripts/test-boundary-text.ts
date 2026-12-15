// اختبارُ الطبقة النصّية لحالة الحدّ وطبقة التبعيّة (المرحلة ١) — نصٌّ محض.
// كلُّ مثالٍ منسوخٌ من public/quran.json، ويُتحقّق أوّلًا أنّ الكلمة في موضعها
// مطابقةٌ حرفًا بحرف لما كُتب هنا.
// التشغيل: npm run test:boundary-text

import { readFileSync } from 'node:fs';
import {
  basmalaTokens,
  boundariesOf,
  buildLexicon,
  CLASS_PRECEDENCE,
  insertedBasmala,
  ayahWords,
  mushafBoundaries,
  mushafTokens,
  SAKT_SITES,
  SPECIALIST,
  type BoundaryText,
  type EndingClass,
} from '../src/lib/boundary-text';
import { acceptanceMatrix, BOUNDARY_RULES, cellPossible, itemDependency, RULES, rulesAt, type RuleClass } from '../src/lib/boundary-deps';
import { identityOf } from './boundary-report-identity';

let fails = 0;
function check(name: string, cond: boolean, extra = '') {
  console.log(`${cond ? '✔' : '✘'} ${name}${extra ? `  →  ${extra}` : ''}`);
  if (!cond) fails++;
}

const quran = JSON.parse(readFileSync(new URL('../public/quran.json', import.meta.url), 'utf8'));
const lex = buildLexicon(quran);
const all = mushafBoundaries(quran, lex);
const byId = new Map(all.map((b) => [b.id, b]));
const at = (id: string, word: string): BoundaryText => {
  const b = byId.get(id);
  if (!b || b.word !== word) {
    check(`النصّ في ${id} مطابقٌ للمصدر`, false, `${b?.word ?? 'لا موضع'} ≠ ${word}`);
    throw new Error('example not in source');
  }
  return b;
};
const qs = (b: BoundaryText) => new Set(b.specialist.map((t) => t.q));

// ── ١) التغطية والهويّة
{
  let words = 0;
  for (const s of quran.surahs)
    for (const a of s.ayahs) {
      const ws = ayahWords(a.text);
      words += insertedBasmala(s.id, a.n, ws) ? ws.length - 4 : ws.length;
    }
  check('كلُّ كلمةٍ في المصحف لها حدّ (بلا البسملة المدرجة)', all.length === words, `${all.length} من ${words}`);
  check('هويّاتُ الحدود فريدة', new Set(all.map((b) => b.id)).size === all.length);
  check('كلُّ حدٍّ مصنَّف أو موسومٌ «غير مصنَّف» بسببه', all.every((b) => b.ending !== 'unclassified' || !!b.unresolved));
  const again = mushafBoundaries(quran, buildLexicon(quran));
  check('تشغيلٌ ثانٍ مطابقٌ بالهويّة لا بالعدد', identityOf(all) === identityOf(again), identityOf(all).slice(0, 16));
  check('آخرُ المصحف بلا كلمةٍ تالية', all[all.length - 1].position === 'mushafEnd' && !all[all.length - 1].next);
  const unc = all.filter((b) => b.ending === 'unclassified');
  check('غير المصنَّف: الحروف المقطّعة وموضعٌ واحد ناقصُ الشكل في المصدر', unc.length === 31 && unc.filter((b) => !b.traits.includes('muqattaat')).map((b) => b.id).join() === '33:1:3', `${unc.length}`);
}

// ── ٢) عيّنةٌ من كلّ صنف، بأمثلة المواصفة حيث وُجدت
const cases: [string, string, EndingClass, string][] = [
  ['1:2:3', 'ٱلۡعَـٰلَمِینَ', 'irab', 'G1'],
  ['3:26:0', 'قُلِ', 'transient', 'G1-ب'],
  ['4:58:24', 'بَصِیرࣰا', 'tanweenFath', 'W2'],
  ['112:1:3', 'أَحَدٌ', 'tanweenDammKasr', 'W1'],
  ['2:7:8', 'غِشَـٰوَةࣱۖ', 'taaMarbuta', 'W3'],
  ['2:218:11', 'رَحۡمَتَ', 'taaMaftuha', 'W3، Q14'],
  ['1:6:0', 'ٱهۡدِنَا', 'madd', 'W4'],
  ['2:53:2', 'مُوسَى', 'alifMaqsura', 'W4'],
  ['2:255:23', 'عِندَهُۥۤ', 'kinaya', 'W5'],
  ['2:116:0', 'وَقَالُوا۟', 'silent', 'W6'],
  ['18:34:7', 'أَنَا۠', 'waqfAlif', 'W7'],
  ['113:1:3', 'ٱلۡفَلَقِ', 'qalqala', 'W10'],
  ['2:36:15', 'مُسۡتَقَرࣱّ', 'tanweenDammKasr', 'W11 (المشدّد صنفٌ ثانٍ)'],
  ['2:22:5', 'وَٱلسَّمَاۤءَ', 'hamzFinal', 'W11'],
  ['112:3:0', 'لَمۡ', 'sakin', 'W1'],
  ['19:1:0', 'كۤهیعۤصۤ', 'unclassified', 'حروف مقطّعة'],
];
for (const [id, w, cls, ref] of cases) {
  const b = at(id, w);
  check(`${w} (${id}) ← ${cls} [${ref}]`, b.ending === cls, b.ending);
}
check('مُسۡتَقَرࣱّ عضوٌ في صنف المشدّد أيضًا', at('2:36:15', 'مُسۡتَقَرࣱّ').classes.includes('mushaddad'));
check('كلُّ صنفٍ له مثالٌ هنا عدا «حركة إعراب» المكرّرة', CLASS_PRECEDENCE.every((c) => cases.some(([, , k]) => k === c) || c === 'mushaddad'));
{
  const mush = all.find((b) => b.ending === 'mushaddad');
  check('للمشدّد موضعٌ صنفُه الأوّل المشدّد', !!mush, mush?.id);
}

// ── ٣) شكلا الآخر
{
  const b = at('4:58:24', 'بَصِیرࣰا');
  check('تنوين الفتح: الوقف بالألف', b.waqf.form === 'بَصِیرَا', b.waqf.form);
  const t = at('2:7:8', 'غِشَـٰوَةࣱۖ');
  check('التاء المربوطة: الوقف بهاءٍ ساكنة', t.waqf.form === 'غِشَـٰوَهۡ', t.waqf.form);
  const m = at('2:53:2', 'مُوسَى');
  check('مُوسَى ٱلۡكِتَـٰبَ: حرف المدّ يسقط وصلًا', m.wasl.form === 'مُوسَ' && m.ending_.maddDrops === true, m.wasl.form);
  const k = at('2:255:23', 'عِندَهُۥۤ');
  check('عِندَهُۥۤ إِلَّا: صلةٌ كبرى وصلًا، وهاءٌ ساكنة وقفًا', k.ending_.sila === 'kubra' && k.waqf.form === 'عِندَهۡ', k.waqf.form);
  const q = at('2:116:0', 'وَقَالُوا۟');
  check('وَقَالُوا۟ ٱتَّخَذَ: الألف المرسومة بـ ۟ لا تُنطق، والواو تسقط وصلًا', q.waqf.form === 'وَقَالُو' && q.wasl.form === 'وَقَالُ', `${q.wasl.form} / ${q.waqf.form}`);
  const a = at('8:75:21', 'عَلِیمُۢ');
  check('عَلِیمُۢ (T8): ميمُ الإقلاب في المصدر تنوين، يُحذف وقفًا', a.ending === 'tanweenDammKasr' && a.waqf.form === 'عَلِیمۡ', a.waqf.form);
}

// ── ٤) مواضع الحدّ: بين آيتين، وبين سورتين، والبسملة
{
  const b = at('1:1:3', 'ٱلرَّحِیمِ');
  check('بين آيتين: ٱلرَّحِیمِ ← ٱلۡحَمۡدُ', b.position === 'betweenAyahs' && b.next?.word === 'ٱلۡحَمۡدُ');
  const s = at('1:7:8', 'ٱلضَّاۤلِّینَ');
  check('بين سورتين: الفاتحة ← البقرة، بلا البسملة المدرجة', s.position === 'betweenSurahs' && s.next?.surah === 2 && s.next.ayah === 1 && s.next.index === 0, s.next?.word);
  check('الحدّ بين سورتين مستثنًى وموسومٌ Q12', s.boundaryExcluded && qs(s).has('Q12'));
  const t = at('8:75:21', 'عَلِیمُۢ');
  check('الأنفال ← التوبة: لا بسملة', t.next?.surah === 9 && t.next.index === 0 && qs(t).has('Q12'));
  const r = at('94:8:2', 'فَٱرۡغَب');
  check('فَٱرۡغَب آخرَ الشرح: بلا علامةٍ لأنّ المصدر يصلها بالبسملة (T8)', r.ending === 'qalqala' && r.traits.includes('bareBeforeBasmalaT8'), r.ending);
  // تسجيلٌ يبدأ بالبسملة
  const rec = boundariesOf([...basmalaTokens(quran, 112), ...mushafTokens(quran).filter((t) => t.surah === 112)], lex);
  check('تسجيلٌ يبدأ بالبسملة: أربعُ كلمات قبل السورة', rec[0].basmala && rec[0].id === '112:b:0' && rec[0].word === 'بِسۡمِ');
  const after = rec[3];
  check('حدُّ البسملة مع أوّل السورة', after.position === 'afterBasmala' && after.id === '112:b:3' && after.next?.word === byId.get('112:1:0')?.word, after.position);
  check('الفاتحة: البسملة آيةٌ لا تُنزع', at('1:1:0', 'بِسۡمِ').position === 'inAyah');
  check('التوبة: لا بسملة مدرجة', basmalaTokens(quran, 9).length === 0);
}

// ── ٥) الساكن في الحالين، والعبور
{
  const b = at('112:3:0', 'لَمۡ');
  check('لَمۡ یَلِدۡ: ساكنٌ في الحالين، والشكلان واحد', b.wasl.form === b.waqf.form);
  check('لَمۡ یَلِدۡ: إظهارٌ شفويّ وصلًا فقط', rulesAt(b).includes('meemIzhar') && RULES.meemIzhar.dep === 'waslOnly');
  const n = at('2:246:7', 'مِنۢ');
  check('مِنۢ بَعۡدِ: نونٌ ساكنة بالإقلاب', n.ending === 'sakin' && rulesAt(n).includes('nunIqlab'));
  const m = at('2:60:5', 'ٱضۡرِب');
  check('ٱضۡرِب بِّعَصَاكَ: إدغامٌ عبر الحدّ، وقلقلةٌ وقفًا', rulesAt(m).includes('mithlain') && rulesAt(m).includes('qalqalaFinal'));
  check('القرينة ٤ (التضعيف) نقضٌ فقط هنا', m.cues.some((c) => c.cue === 4 && c.role === 'vetoOnly'));
}

// ── ٦) القرائن خاصّةٌ بالحدّ
{
  const b = at('1:5:3', 'نَسۡتَعِینُ');
  check('همزةُ الوصل (القرينة ٥) حيث تبدأ التالية بها فقط', b.cues.some((c) => c.cue === 5) && !at('112:3:0', 'لَمۡ').cues.some((c) => c.cue === 5));
  check('الروم جائزٌ على نَسۡتَعِینُ: القرينة ٢ لا تحسم وحدها', b.cues.find((c) => c.cue === 2)?.caveat?.includes('الروم') === true);
  const k = at('3:26:3', 'ٱلۡمُلۡكِ');
  check('ٱلۡمُلۡكِ تُؤۡتِی: التالية تبدأ بتاء، فالانقطاع وحده لا يحسم', k.cues.find((c) => c.cue === 1)?.caveat?.includes('شديدٍ مهموس') === true);
  const l = at('112:3:0', 'لَمۡ');
  check('لَمۡ: لا قرينةَ شكلٍ للآخر (الشكلان واحد)', !l.cues.some((c) => c.cue === 2));
  check('القرينة ١٠ لا تحسم حدًّا أبدًا', all.every((x) => x.cues.every((c) => c.cue !== 10 || c.role === 'never')));
}

// ── ٧) مواضع «ينتظر المختصّ»
{
  const sakt = all.filter((b) => qs(b).has('Q3'));
  check('السكت: خمسةُ مواضع من القائمة المغلقة، لا من ۜ', sakt.length === 5 && SAKT_SITES.every((s) => sakt.some((b) => b.surah === s.surah && b.ayah === s.ayah)));
  check('ۜ في وَیَبۡصُۜطُ ليست سكتًا', !qs(at('2:245:13', 'وَیَبۡصُۜطُ')).has('Q3'));
  check('مواضعُ السكت مستثناةٌ من الحكم', sakt.every((b) => b.boundaryExcluded));
  const q1 = all.filter((b) => qs(b).has('Q1')).map((b) => b.id);
  check('Q1: المواضعُ التسعة في المستند', q1.length === 9 && q1.includes('25:69:6') && q1.includes('24:52:6'), q1.join(' '));
  const a = at('18:34:7', 'أَنَا۠');
  check('Q2: أَنَا۠ بلا وجهٍ افتراضيّ في الحالين', a.wasl.form === '' && a.waqf.form === '' && qs(a).has('Q2'));
  const s = at('76:4:3', 'سَلَـٰسِلَا۟');
  check('Q2: سَلَـٰسِلَا۟ موسومة', qs(s).has('Q2') && s.waqf.form === '');
  const t = at('2:218:11', 'رَحۡمَتَ');
  check('Q14: رَحۡمَتَ بلا شكل وقفٍ افتراضيّ', t.waqf.form === '' && qs(t).has('Q14'));
  const every = all.flatMap((b) => b.specialist);
  check('كلُّ وسمٍ «ينتظر المختصّ»، ومرجعُه فارغ', every.every((x) => x.status === 'ينتظر المختصّ' && x.reference === ''));
  check('Q17 في السجلّ بلا موضعٍ نصّيّ', !!SPECIALIST.Q17 && !every.some((x) => x.q === 'Q17'));
  check('علامةُ «لا» (ۙ) غيرُ موجودةٍ في المصدر', !JSON.stringify(quran).includes('ۙ'));
}

// ── ٨) طبقة التبعيّة
{
  const deps = (b: BoundaryText) => Object.fromEntries(rulesAt(b).map((r) => [r, RULES[r].dep]));
  const d1 = deps(at('108:1:0', 'إِنَّاۤ'));
  check('المنفصل: وصلًا فقط (T3)', d1.munfasil === 'waslOnly');
  const d2 = deps(at('1:4:2', 'ٱلدِّینِ'));
  check('العارض للسكون: وقفًا فقط (T4)', d2.aridMadd === 'waqfOnly' && d2.endVowel === 'changes');
  const d3 = deps(at('112:1:3', 'أَحَدٌ'));
  check('أَحَدٌ ٱللَّهُ: لام الجلالة تتغيّر، وهمزة الوصل وقفًا فقط', d3.lamJalala === 'changes' && d3.hamzatWaslStart === 'waqfOnly' && d3.kasrBeforeWasla === 'waslOnly');
  check('الإدغام عبر الحدّ لا خانةَ له في الوقف', !cellPossible('nunIdghamGhunna', 'waqf') && cellPossible('nunIdghamGhunna', 'undecided'));
  check('القلقلة الأخيرة ممكنةٌ في الحالين (تتغيّر)', cellPossible('qalqalaFinal', 'wasl') && cellPossible('qalqalaFinal', 'waqf'));
  const end = at('1:4:2', 'ٱلدِّینِ');
  check('مدٌّ في آخر الكلمة عند حدٍّ فيه عارض ← العارض', itemDependency('madd', 'end', end, null).rule === 'aridMadd');
  check('راءٌ ذات وجهين في آخر الكلمة ← تنتظر المختصّ (Q11) بموضعها', itemDependency('emphasis', 'end', at('2:45:1', 'بِٱلصَّبۡرِ'), null).pending === 'Q11');
  check('راءٌ أخيرةٌ ليست من ذوات الوجهين ← لا مسألة', itemDependency('emphasis', 'end', at('74:21:1', 'نَظَرَ'), null).pending === undefined);
  check('حكمٌ على حدّ سكت ← Q3', itemDependency('madd', 'end', at('18:1:10', 'عِوَجَاۜ'), null).pending === 'Q3');
  check('حكمٌ داخل الكلمة ← مستقلّ', itemDependency('madd', 'interior', null, null).dep === 'independent');
  check('غنّةٌ في أوّل التالية بعد إدغامٍ عبر الحدّ ← وصلًا فقط', itemDependency('site:idgham-ghunna', 'start', null, at('2:7:8', 'غِشَـٰوَةࣱۖ')).dep === 'waslOnly');
  const m = acceptanceMatrix(Object.keys(RULES) as RuleClass[]);
  check('مصفوفة القبول: الخامُ = الأصناف × ٣ × ٣ × ٢', m.rawCells === m.rules * 18);
  check('مصفوفة القبول: المحذوفُ مستحيلٌ نصًّا فقط', m.impossible === BOUNDARY_RULES.filter((r) => RULES[r].dep === 'waslOnly' || RULES[r].dep === 'waqfOnly').length * 6);
}

// ── ٩) الفصل (S1): الطبقتان لا تستوردان شيئًا من المحرّك، ولا يستوردهما المحرّك
{
  const src = (f: string) => readFileSync(new URL(`../src/lib/${f}`, import.meta.url), 'utf8');
  const imports = (f: string) => [...src(f).matchAll(/from '([^']+)'/g)].map((m) => m[1]);
  check('boundary-text لا يستورد شيئًا', imports('boundary-text.ts').length === 0);
  check('boundary-deps يستورد boundary-text وحده', imports('boundary-deps.ts').every((x) => x === './boundary-text'));
  const engine = ['engine.ts', 'alignment.ts', 'harakat.ts', 'findings.ts', 'rule-measure.ts', 'tajweed-acoustics.ts', 'emphasis.ts', 'char-align.ts'];
  check('لا يستوردهما شيءٌ من المحرّك', engine.every((f) => !/boundary-(text|deps)/.test(src(f))));
}

console.log(fails ? `\n✘ ${fails} فشل` : '\n✔ كلّها ناجحة');
process.exit(fails ? 1 : 0);
