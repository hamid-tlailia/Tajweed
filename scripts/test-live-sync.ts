// TAHQĪQ — اختبارُ التزامن الحقيقيّ: لا يسبق الضوءُ صوتَ القارئ
//
//   npm run test:sync
//
// شكوى القارئ: «التتبّعُ يمضي أسرعَ منّي، فيُتمّ الآيةَ وأنا في أوّلها».
// فهذا الاختبار يمتحن الدعوى امتحانًا صريحًا على تيّاراتِ طاقةٍ مُصنَّعة:
// يُعلَم في كلّ لحظةٍ **أيُّ كلمةٍ تُقرأ فعلًا**، ثم يُقاس أين الضوء:
//
//   ١) لا يتقدّم المؤشّرُ على الكلمة المقروءة ألبتّة (٠٪ تقدّم) — بطيئًا
//      وعاديًّا وسريعًا، بسكتاتٍ وبلا سكتات.
//   ٢) لا تُقفل كلمةٌ لم تُقرأ بعد: المحكومُ ≤ المقروء.
//   ٣) في السكتة الطويلة يقف الضوءُ حيث هو (ولا يُحكم على كلمةٍ بالصمت).
//   ٤) في المدّ الممسوك لا يُقطع على القارئ ولا تُقسَّم نغمتُه كلماتٍ.
//   ٥) بمضيّ الزمن وحده (صوتٌ مستديمٌ طويل) لا تتقدّم جبهةُ المرافقة أصلًا.
//   ٦) التتبّعُ الحرفيّ: يسير مع الصوت، ويقف في السكتة، ولا يُتمّ الكلمة
//      قبل أن يُسمع حدُّها، ورسمُ الكلمة محفوظٌ بلا نقصٍ ولا زيادة.
//
// ولا يمسُّ هذا الاختبارُ محرّكَ أحكام التجويد ولا عتبةً من عتباته: مَوضوعُه
// المرافقةُ الحيّة وحدها (`src/lib/live.ts` و`src/lib/letters.ts`).

import { LiveTajweedTracker } from '../src/lib/live';
import { clusterAt, letterClusters } from '../src/lib/letters';
import { analyzeWords } from '../src/lib/tajweed';

let fails = 0;
const check = (name: string, ok: boolean, info = '') => {
  console.log(`${ok ? '✔' : '✘'} ${name}${info ? `  →  ${info}` : ''}`);
  if (!ok) fails++;
};

const WORDS = ['بِسۡمِ', 'ٱللَّهِ', 'ٱلرَّحۡمَٰنِ', 'ٱلرَّحِیمِ'];
const TJ = analyzeWords(WORDS, 'hafs', 'tartil');
const mk = () => new LiveTajweedTracker(TJ, WORDS.map((w) => ({ word: w })), 0.8);

/** غلافُ طاقةٍ لكلمةٍ واحدة: مقاطعُ بنتوءاتٍ ثم خفوتٌ في آخرها */
interface Probe {
  /** الكلمة التي تُقرأ في هذه اللحظة (null = صمت) */
  truth: number | null;
}

/**
 * تلاوةٌ مُصنَّعة: لكلّ كلمةٍ مقاطعُها، وبينها سكتةٌ بمقدار gap، والسرعة pace.
 * يُرجَع ما قِيس من مواضع الضوء مقابل الحقيقة.
 */
function recite(opts: { pace: number; gap: number; pause?: { at: number; ms: number } }): {
  on: number;
  ahead: number;
  total: number;
  judgedAhead: number;
  pauseDrift: number;
  snapAtPause: number;
} {
  const { pace, gap } = opts;
  const tr = mk();
  let t = 0;
  let on = 0;
  let ahead = 0;
  let total = 0;
  let judgedAhead = 0;
  let pauseDrift = 0;
  let snapAtPause = -1;

  const feed = (rms: number, ms: number, p: Probe) => {
    for (let i = 0; i < Math.max(1, Math.round(ms / 10)); i++, t += 10) {
      tr.feed(rms, t);
      if (p.truth == null || t % 50 !== 0) continue;
      const s = tr.snapshot();
      total++;
      if (s.cursor === p.truth) on++;
      else if (s.cursor > p.truth) ahead++;
      // المحكومُ (المُقفل) لا يجوز أن يجاوز ما قُرئ: الكلمةُ الجارية لم تتمّ
      if (s.doneCount > p.truth + 1) judgedAhead++;
    }
  };

  feed(0.0005, 300, { truth: null });
  TJ.forEach((tj, w) => {
    const D = tj.expectedMs * pace;
    const syl = Math.max(2, Math.round(D / 260));
    for (let sI = 0; sI < syl; sI++) {
      const steps = Math.max(1, Math.round(D / syl / 10));
      for (let k = 0; k < steps; k++) {
        const p = k / steps;
        const hump = 0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, p * 1.15));
        const edge = sI === syl - 1 && p > 0.72 ? 1 - ((p - 0.72) / 0.28) * 0.68 : 1;
        feed(Math.max(0.002, 0.42 * hump * edge), 10, { truth: w });
      }
    }
    // سكتةٌ طويلة في وسط الآية: يجب أن يقف الضوءُ حيث هو
    if (opts.pause && opts.pause.at === w) {
      const c0 = tr.snapshot().cursor;
      feed(0.0006, opts.pause.ms, { truth: null });
      const c1 = tr.snapshot().cursor;
      pauseDrift = Math.max(pauseDrift, c1 - c0);
      snapAtPause = c1;
    } else if (gap > 0) {
      feed(0.0008, gap, { truth: null });
    }
  });
  tr.finish();
  return { on, ahead, total, judgedAhead, pauseDrift, snapAtPause };
}

/* ───────────────────────── ١) السرعات والسكتات ───────────────────────── */
console.log('════════ ١) بطيئًا وعاديًّا وسريعًا، بسكتةٍ وبغيرها ════════');
for (const pace of [0.6, 0.75, 1, 1.4, 1.9]) {
  for (const gap of [0, 60, 180]) {
    const r = recite({ pace, gap });
    const onPct = Math.round((100 * r.on) / r.total);
    const aheadPct = Math.round((100 * r.ahead) / r.total);
    check(
      `[سرعة ×${pace} · سكتة ${gap}] لا يسبق الضوءُ الكلمةَ المقروءة`,
      r.ahead === 0,
      `على الكلمة ${onPct}% · متقدّم ${aheadPct}%`,
    );
    check(`[سرعة ×${pace} · سكتة ${gap}] لا تُقفل كلمةٌ لم تُقرأ`, r.judgedAhead === 0, `${r.judgedAhead} لحظة`);
  }
}

/* ───────────────────── ٢) السكتةُ الطويلة وسط الآية ───────────────────── */
console.log('\n════════ ٢) السكتةُ الطويلة: يقف الضوءُ حيث هو ════════');
for (const ms of [900, 2500, 5000]) {
  const r = recite({ pace: 1, gap: 60, pause: { at: 1, ms } });
  check(`سكتةٌ ${ms} م.ث بعد الكلمة الثانية: لا يتقدّم الضوءُ فيها`, r.pauseDrift <= 1, `زحفَ ${r.pauseDrift} كلمة`);
  check(`…ولا يسبق الضوءُ القارئَ بعدها`, r.ahead === 0, `متقدّم ${r.ahead} لحظة`);
}

/* ─────────────────── ٣) المدُّ الممسوك: لا يُقطع عليه ─────────────────── */
console.log('\n════════ ٣) المدُّ الممسوك ════════');
{
  const tr = mk();
  let t = 0;
  for (let i = 0; i < 30; i++, t += 10) tr.feed(0.0005, t);
  // الكلمة الأولى ثم سكتة
  for (let i = 0; i < Math.round(TJ[0].expectedMs / 10); i++, t += 10) tr.feed(0.35 * (0.7 + 0.3 * Math.sin(t / 40)), t);
  for (let i = 0; i < 12; i++, t += 10) tr.feed(0.0006, t);
  const c0 = tr.snapshot().cursor;
  // ثم مدٌّ ممسوكٌ طويل على الكلمة الثانية: نغمةٌ مستديمة ٤× مقدارها
  const hold = Math.round((TJ[1].expectedMs * 4) / 10);
  for (let i = 0; i < hold; i++, t += 10) tr.feed(0.33, t);
  const c1 = tr.snapshot().cursor;
  check('المدُّ الممسوك لا يُقطَّع كلماتٍ وهمية', c1 === c0, `${c0} ← ${c1}`);
  const s = tr.snapshot();
  check('…وزمنُه يُقاس كلُّه للكلمة الممسوكة', s.currentVoicedMs > TJ[1].expectedMs * 3, `${s.currentVoicedMs} م.ث`);
  check('…ولم تُحكم كلمةٌ بعدها بالصمت', s.words.every((w) => w.status !== 'silent'));
}

/* ──────────── ٤) مضيُّ الزمن وحده لا يُقدِّم المرافقةَ أصلًا ──────────── */
console.log('\n════════ ٤) الزمنُ المنقضي ليس دليلًا ════════');
{
  const tr = mk();
  let t = 0;
  const sumExp = TJ.reduce((a, x) => a + x.expectedMs, 0);
  // صوتٌ مستديمٌ يكفي زمنُه الآيةَ كلَّها مرّتين — وهو كلمةٌ واحدة ممسوكة
  for (let i = 0; i < Math.round((sumExp * 2) / 10); i++, t += 10) tr.feed(0.3, t);
  const s = tr.snapshot();
  check('بمضيّ الزمن وحده: لا يتقدّم المؤشّر', s.cursor === 0, `المؤشّر ${s.cursor}`);
  check('بمضيّ الزمن وحده: لا تُقفل كلمة', s.doneCount === 0, `${s.doneCount} محكومة`);
  check('بمضيّ الزمن وحده: لا «تقديرَ نموذج» يُعرض', s.estimatedCount === 0, `${s.estimatedCount}`);
}

/* ─────────────────────── ٥) التتبّعُ الحرفيّ ─────────────────────── */
console.log('\n════════ ٥) التتبّعُ الحرفيّ داخل الكلمة ════════');
{
  for (const w of [...WORDS, 'لَيُنۢبَذَنَّ', 'أَبَابِیلَ', 'إِنَّاۤ', 'ٱلۡعَـٰلَمِينَ']) {
    const cl = letterClusters(w);
    check(`رسمُ «${w}» محفوظٌ في العناقيد بلا نقصٍ ولا زيادة`, cl.map((c) => c.text).join('') === w, `${cl.length} حرفًا`);
    check(`…ولكلّ حرفٍ وزنٌ موجب`, cl.filter((c) => !c.silent).every((c) => c.weight > 0));
  }
  const cl = letterClusters('ٱلرَّحۡمَٰنِ');
  const spoken = cl.filter((c) => !c.silent).length;
  check('الشدّةُ لا تُفصل عن حرفها', cl.every((c) => !c.text.startsWith('ّ')));
  check('الحركةُ لا تُضاء وحدها', cl.every((c) => c.text.length === 1 || /[ء-يٱی]/.test(c.letter)));
  // التقدّمُ مطَّرد: كلّما زاد المقروء تقدّم الحرف ولا يرجع
  let last = -1;
  let monotone = true;
  for (let r = 0; r <= 1.0001; r += 0.02) {
    const k = clusterAt(cl, r);
    if (k < last) monotone = false;
    last = k;
  }
  check('موضعُ الحرف مطَّردٌ لا يرجع', monotone);
  check('عند تمام المقدار يبقى الضوءُ على آخر حرفٍ منطوق (لا يتجاوز الكلمة)', clusterAt(cl, 1) === cl.length - 1, `${clusterAt(cl, 1)}/${spoken}`);
  check('في أوّل الكلمة الضوءُ على أوّل حرف', clusterAt(cl, 0) === 0);
  check('حرفُ المدّ أثقلُ من الساكن', (letterClusters('قَالَ')[1]?.weight ?? 0) > (letterClusters('قُلۡ')[1]?.weight ?? 9));
}

/* ───────────── ٦) النسبةُ الحرفيّة من الصوت لا من الساعة ───────────── */
console.log('\n════════ ٦) النسبةُ الحرفيّة: مصدرُها الصوت ════════');
{
  const tr = mk();
  let t = 0;
  for (let i = 0; i < 30; i++, t += 10) tr.feed(0.0005, t);
  const half = Math.round(TJ[0].expectedMs / 2 / 10);
  for (let i = 0; i < half; i++, t += 10) tr.feed(0.3, t);
  const r1 = tr.snapshot().currentLetterRatio ?? 0;
  const k1 = clusterAt(letterClusters(WORDS[0]), r1);
  check('النسبةُ في وسط الكلمة لا في آخرها', r1 > 0.2 && r1 < 0.95, r1.toFixed(2));
  check('…فالضوءُ على حرفٍ من وسط الكلمة', k1 > 0 && k1 < letterClusters(WORDS[0]).length - 1, `الحرف ${k1 + 1}`);
  // سكتةٌ يسيرة دون حدّ الكلمة: النسبةُ لا تزيد شيئًا — فالبسطُ زمنٌ مصوَّت لا زمنُ ساعة
  for (let i = 0; i < 4; i++, t += 10) tr.feed(0.0006, t);
  const rq = tr.snapshot().currentLetterRatio ?? 0;
  check('النسبةُ الحرفيّة تقف في السكتة اليسيرة', Math.abs(rq - r1) < 0.005, `${r1.toFixed(3)} → ${rq.toFixed(3)}`);
  // ثم سكتةٌ طويلة: هي حدُّ الكلمة، فينتقل الضوءُ كلمةً واحدة ويبتدئ من أوّل حروفها
  const c0 = tr.snapshot().cursor;
  for (let i = 0; i < 300; i++, t += 10) tr.feed(0.0006, t);
  const s2 = tr.snapshot();
  const r2 = s2.currentLetterRatio ?? 0;
  check('السكتةُ الطويلة حدُّ كلمةٍ: ينتقل الضوءُ كلمةً واحدة لا أكثر', s2.cursor - c0 <= 1, `${c0} ← ${s2.cursor}`);
  check('…ولا تزيد النسبةُ الحرفيّة بالسكوت', r2 <= r1 + 0.005, `${r1.toFixed(3)} → ${r2.toFixed(3)}`);
  check('…فيبتدئ الضوءُ من أوّل حروف الكلمة التالية', clusterAt(letterClusters(WORDS[Math.min(s2.cursor, WORDS.length - 1)]), r2) === 0);
}

if (fails) {
  console.error(`\nFAILED: ${fails}`);
  process.exit(1);
}
console.log('\nALL PASS');
