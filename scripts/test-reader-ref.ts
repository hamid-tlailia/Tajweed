/**
 * مرجعُ الغنّة مربوطٌ بالقارئ لا بالتبويب، وحارسُ الوسيط ×١٫٥
 * (أمرُ صاحب المستودع ١٧/١٢ ١٥:٠٠): «أضِف اختباراتٍ تمنع تكرار الخلط بين مراجع
 * القرّاء مستقبلًا».
 */
import {
  MEDIAN_GUARD_RATIO,
  SELFREF_CUT,
  SELFREF_MIN_REFS,
  GUARD_FLOOR_A,
  confirmSameReader,
  readerIdentity,
  referenceFor,
  rememberSessionGhunna,
  resetSessionGhunna,
  sessionRefs,
  startNewReader,
  selectReader,
  readerSnapshot,
  referenceFromSnapshot,
  commitReaderGhunna,
  readerLabel,
} from '../src/lib/ghunna-selfref';
import { readFileSync } from 'node:fs';

let fail = 0;
let n = 0;
function check(name: string, ok: boolean, extra = '') {
  n++;
  if (!ok) fail++;
  console.log(`${ok ? '✓' : '✗'} ${name}${extra ? ' — ' + extra : ''}`);
}

// العتباتُ كما هي (لا تُمسّ في هذه التجربة)
check('حدُّ المرجع الذاتيّ ٠٫٤٩٧ لم يتغيّر', SELFREF_CUT === 0.497);
check('أقلُّ المراجع ثلاثٌ لم يتغيّر', SELFREF_MIN_REFS === 3);
check('أرضُ الحارس ٢٫٥٨١ لم تتغيّر', GUARD_FLOOR_A === 2.581);
check('حارسُ الوسيط ×١٫٥', MEDIAN_GUARD_RATIO === 1.5);

const A = [300, 310, 320, 330]; // قارئ ترتيل
const B = [120, 125, 130, 135]; // قارئ حدر
const A2 = [305, 315, 325];

// ١) أوّلُ تسجيلٍ في الجلسة: غنّاتُه وحدها، ويفتح مخزنَ القارئ الأوّل
resetSessionGhunna();
let r = referenceFor('a1', A);
check('أوّلُ تسجيل: لا مرجعَ من الجلسة', r.mode === 'first' && r.refs.length === 0 && r.add);
rememberSessionGhunna('a1', A);
let id = readerIdentity();
check('أوّلُ تسجيل يفتح القارئ الأوّل غيرَ مؤكَّد', id.current === 'r1' && !id.confirmed && id.hasData);
check('ثمّ يُسأل «هل أنت القارئ نفسه؟»', id.ask);

// ٢) الهويّةُ المؤكَّدة: مخزنُه، ويُضاف إليه
confirmSameReader();
r = referenceFor('a2', A2);
check('القارئُ نفسه مؤكَّدًا يُقرأ من مخزنه', r.mode === 'bound' && r.refs.length === 4 && r.add);
check('ولا يُسأل بعد الجواب', !readerIdentity().ask);
rememberSessionGhunna('a2', A2);
check('ويُضاف إلى مخزنه', sessionRefs('x').length === 7);

// ٣) «قارئٌ آخر»: مخزنٌ فارغ، فلا يقرأ من الأوّل شيئًا
startNewReader();
r = referenceFor('b1', B);
check('القارئ الآخر لا يقرأ من مخزن الأوّل', r.mode === 'first' && r.refs.length === 0 && r.add);
rememberSessionGhunna('b1', B);
check('ولا يكتب في مخزن الأوّل', readerIdentity().current === 'r2' && sessionRefs('x').length === 4);
r = referenceFor('b2', [128, 132, 126]);
check('ومرجعُ الثاني غنّاتُه وحدها', r.mode === 'bound' && r.refs.every((x) => x < 200));

// ٤) هويّةٌ خاطئة: قارئ حدر يجيب «نعم» على مخزن قارئ ترتيل — الحارسُ يردّ المخزن
resetSessionGhunna();
rememberSessionGhunna('a1', A);
confirmSameReader();
r = referenceFor('b1', B);
check('الحارسُ يردّ مخزنًا وسيطُه أكبرُ من ×١٫٥', r.mode === 'guarded' && r.refs.length === 0 && !r.add);
check('ولا يُضاف التسجيلُ المردود إلى المخزن', (() => { if (r.add) rememberSessionGhunna('b1', B); return sessionRefs('x').length === 4; })());
r = referenceFor('b2', [130]);
check('تسجيلٌ فيه أقلُّ من ثلاث غنّات لا وسيطَ له، فيُقرأ من المخزن (حدُّ الحارس المعلن)', r.mode === 'bound');

// ٥) الاتّجاهُ الآخر: قارئ ترتيل على مخزن قارئ حدر
resetSessionGhunna();
rememberSessionGhunna('b1', B);
confirmSameReader();
r = referenceFor('a1', A);
check('الحارسُ يردّ مخزنًا وسيطُه أقلُّ من الثلثين', r.mode === 'guarded' && !r.add);

// ٦) هويّةٌ لم تُؤكَّد: الحارسُ وحده يحكم، وما أجازه يُضاف، وما ردّه لا يُضاف
resetSessionGhunna();
rememberSessionGhunna('a1', A);
r = referenceFor('a2', A2);
check('غيرُ المؤكَّد يقرأ من المخزن الحاليّ إذا أجازه الحارس', r.mode === 'unconfirmed' && r.refs.length === 4);
check('ويُضاف إليه بعد إجازة الحارس', r.add);
r = referenceFor('b1', B);
check('وغيرُ المؤكَّد المختلفُ الوسيط يردّه الحارس ولا يُضاف', r.mode === 'guarded' && !r.add && r.refs.length === 0);
check('ولا يُسأل عن الهويّة بلا بيانات، ويُسأل بعدها', readerIdentity().ask);

// ٧) إعادةُ تحليل التسجيل نفسه تستبدل غنّاته ولا يُعدّ مرجعًا لنفسه
resetSessionGhunna();
rememberSessionGhunna('a1', A);
r = referenceFor('a1', A);
check('إعادةُ التحليل: لا يقرأ نفسَه', r.refs.length === 0 && r.add);
rememberSessionGhunna('a1', [400, 410, 420]);
check('وتستبدل غنّاته', sessionRefs('x').join() === '400,410,420');

// ٩) اختيارُ القارئ والعودةُ إلى مخزنه (أمرُ صاحب المستودع ١٧/١٢ ١٨:٣٤ بتوقيت قطر)
const C = [200, 205, 210, 215]; // قارئٌ ثالث
// يقرأ مخزنَ كلّ قارئ دون أن يغيّر الحاليّ: اللقطةُ وحدها
function dumpAll(): string {
  const cur = readerIdentity().current;
  const out: string[] = [];
  for (const r of readerIdentity().readers) {
    selectReader(r.id);
    out.push(`${r.id}:${readerSnapshot().entries.map((e) => e.rid + '=' + e.ms).join(',')}`);
  }
  if (cur) selectReader(cur);
  return out.join('|');
}

resetSessionGhunna();
rememberSessionGhunna('a1', A);
confirmSameReader();
startNewReader();
rememberSessionGhunna('b1', B);
check('التسميات: «القارئ الأوّل» و«القارئ الثاني»', readerLabel('r1') === 'القارئ الأوّل' && readerLabel('r2') === 'القارئ الثاني');
check('القرّاءُ المسجَّلون يُعرضون للاختيار', readerIdentity().readers.map((r) => r.id).join() === 'r1,r2');
check('اختيارُ قارئٍ سابق يعيده إلى مخزنه', selectReader('r1') && readerIdentity().current === 'r1');
r = referenceFor('a3', A2);
check('ومرجعُه غنّاتُه وحدها', r.mode === 'bound' && r.refs.join() === A.join());
check('اختيارُ قارئٍ ليس في الجلسة يُرفض ولا يغيّر شيئًا', !selectReader('r9') && !selectReader('evil') && readerIdentity().current === 'r1');
const before = dumpAll();
selectReader('r2');
selectReader('r1');
startNewReader();
selectReader('r2');
check('الانتقالُ بين القرّاء وفتحُ قارئٍ جديد لا يغيّران مخزنَ أحد', dumpAll().replace(/\|r3:$/, '') === before);
check('والقارئُ الجديد مخزنُه فارغ', (() => { selectReader('r3'); return readerSnapshot().entries.length === 0; })());

// ثلاثةُ قرّاء يتناوبون مرارًا، وعودةٌ إلى قارئٍ بعد تسجيلاتٍ عدّة لغيره
resetSessionGhunna();
rememberSessionGhunna('a1', A); confirmSameReader();
startNewReader(); rememberSessionGhunna('b1', B);
startNewReader(); rememberSessionGhunna('c1', C);
let mixed = 0;
const own: Record<string, number[]> = { r1: [...A], r2: [...B], r3: [...C] };
const src: Record<string, number[]> = { r1: A2, r2: [128, 131, 127], r3: [203, 207, 212] };
for (let round = 0; round < 6; round++) {
  for (const who of ['r2', 'r1', 'r3', 'r1', 'r2']) {
    selectReader(who);
    const rid = `${who}-${round}-${Math.random().toString(36).slice(2, 7)}`;
    const ref = referenceFor(rid, src[who]);
    if (ref.refs.some((x) => !own[who].includes(x))) mixed++;
    if (ref.mode !== 'bound') mixed++;
    commitReaderGhunna({ reader: readerSnapshot().reader, rid, ms: src[who] });
    own[who].push(...src[who]);
  }
}
check('ثلاثةُ قرّاء يتناوبون ثلاثين مرّة: لا يدخل مرجعَ أحدٍ زمنٌ من غيره', mixed === 0);
// العودةُ إلى القارئ الأوّل بعد عشرة تسجيلاتٍ للثاني
resetSessionGhunna();
rememberSessionGhunna('a1', A); confirmSameReader();
startNewReader();
for (let i = 0; i < 10; i++) rememberSessionGhunna(`b${i}`, B);
selectReader('r1');
r = referenceFor('a2', A2);
check('العودةُ إلى قارئٍ بعد عشرة تسجيلاتٍ لغيره تجد مخزنَه كما تركه', r.mode === 'bound' && r.refs.join() === A.join());

// ما يعود به التحليلُ يُحفظ لمن أُخذت منه اللقطة، لا لمن صار نشطًا بعدها
resetSessionGhunna();
rememberSessionGhunna('a1', A); confirmSameReader();
startNewReader(); rememberSessionGhunna('b1', B);
selectReader('r1');
const snapA = readerSnapshot();
selectReader('r2'); // بدّل المستخدمُ القارئ والتحليلُ جارٍ
commitReaderGhunna({ reader: snapA.reader, rid: 'a2', ms: A2 });
check('التبديلُ أثناء التحليل لا يحفظ غنّاتِ الأوّل في مخزن الثاني', readerSnapshot().entries.every((e) => e.ms < 200));
check('وتُحفظ في مخزن الأوّل', (() => { selectReader('r1'); return readerSnapshot().entries.length === 7; })());
check('تسجيلٌ في مخزن قارئٍ لا يُنقل إلى مخزن غيره', (() => { selectReader('r2'); return !commitReaderGhunna({ reader: 'r2', rid: 'a1', ms: A }) && readerSnapshot().entries.every((e) => e.ms < 200); })());
check('لقطةٌ بلا قارئٍ وقد صار في الجلسة قارئ: لا يُخمَّن لمن هي ولا يُحفظ', !commitReaderGhunna({ reader: null, rid: 'z', ms: A }));
check('ولا قارئَ لا يُعرف', !commitReaderGhunna({ reader: 'r7', rid: 'z', ms: A }) && !commitReaderGhunna({ reader: '__proto__', rid: 'z', ms: A }));
check('المرجعُ من اللقطة هو المرجعُ من المخزن', JSON.stringify(referenceFromSnapshot(readerSnapshot(), 'q', B)) === JSON.stringify(referenceFor('q', B)));
// لا يُختار قارئٌ سابقٌ تلقائيًّا: قارئٌ جديد يبقى جديدًا حتّى يختار المستخدم
resetSessionGhunna();
rememberSessionGhunna('a1', A); confirmSameReader();
startNewReader();
r = referenceFor('x1', A2); // غنّاتٌ تشبه القارئ الأوّل تمامًا
check('غنّاتٌ تشبه قارئًا سابقًا لا تعيد إليه تلقائيًّا', r.mode === 'first' && readerIdentity().current === 'r2');
// الحارسُ ×١٫٥ يبقى بعد العودة: مخزنٌ خاطئٌ يُختار عمدًا
resetSessionGhunna();
rememberSessionGhunna('a1', A); confirmSameReader();
startNewReader(); rememberSessionGhunna('b1', B);
selectReader('r1'); // قارئُ الحدر يختار مخزنَ قارئ الترتيل عمدًا
r = referenceFor('b2', [126, 129, 133]);
check('اختيارُ مخزنٍ خاطئٍ عمدًا: الحارسُ يردّه ولا يُضاف إليه', r.mode === 'guarded' && !r.add && r.refs.length === 0);

// العاملُ لا يمسّ المخزن: التحليلُ يأخذ لقطةً ويعيد ما يُحفظ، والخيطُ الرئيس يكتب
const alignSrc = readFileSync('src/lib/alignment.ts', 'utf8');
check('محرّكُ التحليل (يعمل في العامل) لا يكتب في مخزن القرّاء ولا يقرؤه',
  !/rememberSessionGhunna|commitReaderGhunna|selectReader|startNewReader|confirmSameReader|referenceFor\(|readerSnapshot\(/.test(alignSrc));
const storeSrc = readFileSync('src/store.ts', 'utf8');
check('تلاوةُ القارئ المعتمد المرجعيّة لا تحمل لقطةَ مخزن، فلا تدخل غنّاتُه مرجعَ المستخدم', !/ghunnaReader/.test(storeSrc));

// ٨) فتحُ التطبيق من جديد (عمليّةٌ جديدة): المخزنُ القديم المختلط لا يُقرأ ويُمحى،
//    والمخزنُ الجديد يُقرأ بعد التحقّق، والتالفُ يُبدأ بعده من الصفر
import { execFileSync } from 'node:child_process';
function reload(seed: [string, string][], swap = false) {
  const o = execFileSync('npx', ['tsx', 'scripts/reader-ref-reload.ts', JSON.stringify(seed), swap ? 'swap' : ''], { encoding: 'utf8' });
  return JSON.parse(o.trim().split('\n').pop()!);
}
const OLD = 'tahqiq.ghunnaSession.v1';
const NEW = 'tahqiq.ghunnaReaders.v1';
let o = reload([[OLD, JSON.stringify([{ rid: 'z1', ms: 300 }, { rid: 'z2', ms: 310 }, { rid: 'z3', ms: 320 }])]]);
check('المخزنُ القديم المختلط لا يدخل مرجعَ أحد', o.refs.length === 0 && o.ref.mode === 'first');
check('ويُمحى من التخزين', !o.keys.includes(OLD));
o = reload([[NEW, JSON.stringify({ readers: { r1: [{ rid: 'a', ms: 300 }, { rid: 'b', ms: 310 }] }, current: 'r1', confirmed: true, n: 1 })]]);
check('المخزنُ الجديد يبقى للقارئ نفسه في التبويب', o.refs.length === 2 && o.id.confirmed && o.ref.mode === 'bound');
o = reload([[NEW, JSON.stringify({ readers: { r1: [{ rid: 'a', ms: 'x' }, { rid: 'b', ms: 300 }], evil: [{ rid: 'c', ms: 300 }] }, current: 'evil', confirmed: true, n: 1 })]]);
check('قيمٌ وأسماءُ قرّاءٍ غيرُ صالحة تُرمى، ولا يُعدّ مؤكَّدًا بلا قارئٍ صالح', o.refs.length === 0 && !o.id.confirmed);
o = reload([[NEW, JSON.stringify({ readers: { r1: [{ rid: 'a', ms: 300 }, { rid: 'b', ms: 310 }, { rid: 'c', ms: 320 }], r2: [{ rid: 'd', ms: 120 }, { rid: 'e', ms: 125 }, { rid: 'f', ms: 130 }] }, current: 'r2', confirmed: true, n: 2 })]], true);
check('بعد إعادة التحميل يبقى لكلّ قارئٍ مخزنُه منفصلًا، والنشطُ كما كان',
  o.id.current === 'r2' && o.refs.join() === '120,125,130' && o.after.join() === '300,310,320' && o.id.readers.length === 2);
o = reload([[NEW, JSON.stringify({ readers: { r1: [{ rid: 'a', ms: 300 }], r2: [{ rid: 'a', ms: 120 }] }, current: 'r1', confirmed: true, n: 2 })]], true);
check('وبعد إعادة التحميل لا يُقرأ مخزنُ قارئٍ في مرجع غيره', o.refs.join() === '300' && o.after.join() === '120');
o = reload([[NEW, '{not json']]);
check('المخزنُ التالف يُبدأ بعده من الصفر', o.refs.length === 0 && o.ref.mode === 'first');

console.log(`\n${n - fail}/${n}`);
if (fail) process.exit(1);
