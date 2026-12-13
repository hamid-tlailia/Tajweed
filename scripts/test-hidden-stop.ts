/**
 * اختبارُ الانحدار للوقف الذي يُخفيه المسار تحت الكلمة التالية (PR #38).
 *
 * الوقفُ المخفيّ: نصفُ ثانيةٍ (٢٥ إطارًا) متّصلةً من السكون بين آخر حرفٍ في
 * الكلمة وأوّل حركةٍ في التي تليها. والإطارُ لا يُعدّ سكونًا إلا إذا كان هادئًا
 * في الجهارة (loud ≤ quiet) **و**منخفضَ الطاقة بـ STOP_ENERGY_DB أو أكثر عن
 * أعلى طاقات التسجيل — لأنّ الغنّةَ الممدودة بين كلمتين هادئةٌ في الجهارة
 * لكنّ طاقتها عالية.
 *
 * ما في `fixtures/hidden-stop-windows.json` أرقامٌ مشتقّةٌ لا صوت فيها:
 * لكلّ موضعٍ نافذةُ الإطارات بين الكلمتين — الجهارةُ (loud) والطاقةُ منسوبةً
 * إلى مرجع التسجيل (en، بالديسيبل) وحدُّ الهدوء (quiet) — مأخوذةً من تشغيل
 * العامل نفسه على التسجيلات. والمطلوبُ في كلّ موضعٍ ثابتٌ بالسماع والمصحف:
 *
 *   ١) الغنّةُ الممدودة عبر الكلمتين ليست وقفًا (الحالاتُ السبع عند المتقنين)
 *   ٢) الوقفُ الحقيقيّ يبقى وقفًا (خيرْ عند صاحب التطبيق، والمنشاوي، وعبد الباسط…)
 *   ٣) إغلاقُ الحرف المشدّد في أوّل الكلمة ليس وقفًا
 *   ٤) صوتٌ ضعيف بعد السكون لا يمحو الوقف، ونقرةٌ واحدة في وسطه تقطعه
 *   ٥) بلا طاقةٍ يعود الحكمُ إلى الجهارة وحدها كما كان
 */
import fs from 'node:fs';
import vm from 'node:vm';

let fail = 0;
const check = (name: string, ok: boolean, info = '') => {
  if (!ok) fail++;
  console.log(`${ok ? '✔' : '✘'} ${name}${info ? `  →  ${info}` : ''}`);
};

const ctx: any = { importScripts: () => {}, ort: { env: { wasm: {} } }, self: {}, navigator: {}, postMessage: () => {} };
vm.createContext(ctx);
vm.runInContext(
  fs.readFileSync('public/tajweed-worker.js', 'utf8') + '\n;globalThis.__t = { energyRef, stillRun, STOP_ENERGY_DB };',
  ctx,
);
const { energyRef, stillRun, STOP_ENERGY_DB } = ctx.__t;

console.log('\n════════ ١) العتبةُ كما أُقرّت ════════');
check('STOP_ENERGY_DB = −10.5 dB (من المتقنين وحدهم)', STOP_ENERGY_DB === -10.5, String(STOP_ENERGY_DB));
{
  const e = Array.from({ length: 100 }, (_, i) => i);
  check('المرجعُ هو المئين الخامس والتسعون', energyRef(e) === 95, String(energyRef(e)));
  check('ولا مرجعَ بلا طاقة', energyRef(null) === null && energyRef([]) === null);
}

// a window of frames a+1 .. b-1 sits at loud[1 .. n], energy[1 .. n]; eref = 0
const run = (loud: number[], quiet: number, en: number[] | null) =>
  stillRun([0, ...loud, 0], quiet, en ? [0, ...en, 0] : null, en ? 0 : null, 0, loud.length + 1);

console.log('\n════════ ٢) مواضعُ من التسجيلات ════════');
const fx = JSON.parse(fs.readFileSync('scripts/fixtures/hidden-stop-windows.json', 'utf8'));
const byGroup: Record<string, { n: number; ok: number }> = {};
for (const c of fx.cases) {
  const got = run(c.loud, c.quiet, c.en);
  const g = (byGroup[c.group] ??= { n: 0, ok: 0 });
  g.n++;
  if (got === c.stop) g.ok++;
  check(`${c.group}: ${c.where}`, got === c.stop, `${c.stop ? 'وقف' : 'وصل'} مطلوب، ${got ? 'وقف' : 'وصل'} محكوم`);
  // the same window by loudness alone: what the PR found before the energy condition
  if (c.loudOnly !== undefined) check(`   (بالجهارة وحدها: ${c.loudOnly ? 'وقف' : 'وصل'})`, run(c.loud, c.quiet, null) === c.loudOnly);
}
for (const [g, s] of Object.entries(byGroup)) console.log(`   ${g}: ${s.ok}/${s.n}`);

console.log('\n════════ ٣) حالاتٌ مصنوعة ════════');
const Q = 0.3, quiet = (n: number) => Array(n).fill(0.1), loudF = (n: number) => Array(n).fill(0.9);
check('٢٥ إطارًا ساكنًا (نصف ثانية) وقف', run(quiet(25), Q, Array(25).fill(-40)) === true);
check('٢٤ إطارًا ليست وقفًا (الحدّ لم يتغيّر)', run(quiet(24), Q, Array(24).fill(-40)) === false);
check('صوتٌ ضعيف بعد السكون لا يمحو الوقف',
  run([...quiet(30), ...Array(10).fill(0.25)], Q, [...Array(30).fill(-40), ...Array(10).fill(-12)]) === true);
check('وصوتٌ ضعيف جدًّا قبل السكون كذلك',
  run([...Array(8).fill(0.2), ...quiet(26)], Q, [...Array(8).fill(-14), ...Array(26).fill(-35)]) === true);
check('نقرةٌ واحدة في وسط السكون تقطعه',
  run([...quiet(20), 0.1, ...quiet(20)], Q, [...Array(20).fill(-40), -3, ...Array(20).fill(-40)]) === false);
check('غنّةٌ هادئةٌ في الجهارة عاليةُ الطاقة ليست وقفًا', run(quiet(40), Q, Array(40).fill(-6)) === false);
check('على حدّ العتبة تمامًا يُعدّ سكونًا', run(quiet(25), Q, Array(25).fill(STOP_ENERGY_DB)) === true);
check('وفوقها بعُشر ديسيبل لا يُعدّ', run(quiet(25), Q, Array(25).fill(STOP_ENERGY_DB + 0.1)) === false);
check('بلا طاقة: الجهارةُ وحدها كما كانت', run(quiet(25), Q, null) === true && run(loudF(25), Q, null) === false);

console.log(`\n${fail ? `✘ ${fail} فشل` : '✔ كلّها نجحت'}`);
process.exit(fail ? 1 : 0);
