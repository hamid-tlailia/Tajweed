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
} from '../src/lib/ghunna-selfref';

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

// ٨) فتحُ التطبيق من جديد (عمليّةٌ جديدة): المخزنُ القديم المختلط لا يُقرأ ويُمحى،
//    والمخزنُ الجديد يُقرأ بعد التحقّق، والتالفُ يُبدأ بعده من الصفر
import { execFileSync } from 'node:child_process';
function reload(seed: [string, string][]) {
  const o = execFileSync('npx', ['tsx', 'scripts/reader-ref-reload.ts', JSON.stringify(seed)], { encoding: 'utf8' });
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
o = reload([[NEW, '{not json']]);
check('المخزنُ التالف يُبدأ بعده من الصفر', o.refs.length === 0 && o.ref.mode === 'first');

console.log(`\n${n - fail}/${n}`);
if (fail) process.exit(1);
