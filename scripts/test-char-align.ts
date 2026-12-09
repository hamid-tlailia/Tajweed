// TAHQĪQ — اختبارُ المحاذاة على مستوى الحرف (CTC Viterbi على رموز النصّ الصوتيّ)
//
// النموذجُ نفسُه لا يُشغَّل هنا (يحتاج متصفّحًا)، وإنّما يُختبر ما كُتب عندنا:
//   ١) جدولُ الرموز مطابقٌ لجدول العامل المنقول من «تدبّر» (فلو تبدّل سقط)
//   ٢) المحاذاةُ تُرجع حدودًا صحيحةً على احتمالاتٍ مصنوعةٍ معلومةِ الجواب
//   ٣) ولا تختلق حدًّا لرمزٍ لم يُنطق
//
// التشغيل: npm run test:char-align

import fs from 'node:fs';
import { ctcForcedAlign, PHONEMES, PHONEME_ID, spanOf } from '../src/lib/char-align';

let fails = 0;
function check(name: string, cond: boolean, extra = '') {
  console.log(`${cond ? '✔' : '✘'} ${name}${extra ? `  →  ${extra}` : ''}`);
  if (!cond) fails++;
}

console.log('════════ ١) جدولُ الرموز مطابقٌ للعامل ════════');
{
  const src = fs.readFileSync('public/tajweed-worker.js', 'utf8');
  const m = src.match(/const PHONEMES = \[([^\]]*)\]/);
  check('يُقرأ جدولُ الرموز من العامل', !!m);
  if (m) {
    const inWorker = [...m[1].matchAll(/"([^"]*)"/g)].map((x) => x[1]);
    check('العدد نفسُه', inWorker.length === PHONEMES.length, `${inWorker.length} = ${PHONEMES.length}`);
    check('الترتيب نفسُه رمزًا رمزًا', inWorker.every((c, i) => c === PHONEMES[i]), inWorker.slice(0, 6).join(' '));
    check('والمعرّفاتُ تبدأ من ١ (الصفرُ للفراغ)', PHONEME_ID.get(inWorker[0]) === 1 && PHONEME_ID.get(inWorker[inWorker.length - 1]) === inWorker.length);
  }
}

console.log('\n════════ ٢) محاذاةٌ على احتمالاتٍ معلومةِ الجواب ════════');
{
  const V = PHONEMES.length + 1;
  /** يبني احتمالاتٍ لوغاريتمية: لكلّ إطارٍ رمزٌ غالبٌ معلوم */
  const build = (frames: string[]): { lp: Float32Array; T: number } => {
    const T = frames.length;
    const lp = new Float32Array(T * V).fill(Math.log(0.001));
    frames.forEach((ch, t) => {
      const v = ch === '' ? 0 : (PHONEME_ID.get(ch) as number);
      lp[t * V + v] = Math.log(0.95);
    });
    return { lp, T };
  };
  // «نَن» مثالًا: نون، فتحة، نون — بأزمنةٍ معلومة
  const frames = ['', 'ن', 'ن', 'ن', 'َ', 'َ', '', 'ن', 'ن', 'ن', 'ن', 'ن', ''];
  const { lp, T } = build(frames);
  const al = ctcForcedAlign(lp, T, V, 'نَن', { stepMs: 20 });
  check('تُرجع محاذاةً', !!al);
  if (al) {
    const [n1, fat, n2] = al.spans;
    check('النونُ الأولى ٣ إطارات', n1 && n1.to - n1.from + 1 === 3, `${n1?.from}–${n1?.to}`);
    check('الفتحةُ إطاران', fat && fat.to - fat.from + 1 === 2, `${fat?.from}–${fat?.to}`);
    check('النونُ الثانية ٥ إطاراتٍ (أطولُ — غُنّةٌ أوفى)', n2 && n2.to - n2.from + 1 === 5, `${n2?.from}–${n2?.to}`);
    check('الأزمنةُ بالملي ثانية تتبع الخطوة', n2 && n2.endMs - n2.startMs === 100, `${n2 && n2.endMs - n2.startMs} م.ث`);
    check('وثقةُ الرموز عالية', al.spans.every((s) => s.prob > 0.8), al.spans.map((s) => s.prob.toFixed(2)).join(' '));
    check('والبعدُ عن حرّ النموذج قريبٌ من الصفر', al.fit < 0.2, al.fit.toFixed(3));
  }

  // غُنّةٌ مقصورة: النونُ الثانيةُ إطارٌ واحد
  const short = build(['', 'ن', 'ن', 'ن', 'َ', 'َ', '', 'ن', '', '', '', '', '']);
  const al2 = ctcForcedAlign(short.lp, short.T, V, 'نَن', { stepMs: 20 });
  const n2b = al2?.spans[2];
  check('النونُ المقصورة تُقاس أقصر', !!n2b && n2b.endMs - n2b.startMs <= 40, `${n2b && n2b.endMs - n2b.startMs} م.ث`);

  // مجموعُ رموزٍ متتابعة (النونُ المشدَّدة = نون + نون)
  const sp = al && spanOf(al, 0, 2);
  check('مجموعُ رموزٍ متتابعة يُقاس', !!sp && sp.ms === (al as any).spans[2].endMs - (al as any).spans[0].startMs, `${sp?.ms} م.ث`);
}

console.log('\n════════ ٣) لا تُختلق حدودٌ ════════');
{
  const V = PHONEMES.length + 1;
  const T = 3;
  const lp = new Float32Array(T * V).fill(Math.log(0.5));
  check('نصٌّ أطولُ من الإطارات: لا محاذاة', ctcForcedAlign(lp, T, V, 'نَنَنَنَ', { stepMs: 20 }) === null);
  check('رمزٌ ليس من الجدول: لا محاذاة', ctcForcedAlign(lp, T, V, 'نXن', { stepMs: 20 }) === null);
  check('نصٌّ فارغ: لا محاذاة', ctcForcedAlign(lp, T, V, '', { stepMs: 20 }) === null);
}

console.log(fails ? `\nFAILED: ${fails}` : '\nALL PASS');
process.exit(fails ? 1 : 0);
