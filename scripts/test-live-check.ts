// TAHQĪQ — اختبار المتابعة الحيّة: لا تجميد أثناء التلاوة، والصوتُ الهادئ يكفي،
// وحفظُ آخر موضع يُتحقَّق منه.
import { LiveTajweedTracker } from '../src/lib/live';
import { liveMark, liveTextStep, newLiveTextState, OTHER_PLACE_STRIKES, LIVE_MIN_LEVEL } from '../src/lib/live-check';
import { parsePosition } from '../src/lib/position';
import { analyzeWords } from '../src/lib/tajweed';
import { buildCorpus } from '../src/lib/corpus';
import type { QuranCorpus } from '../src/lib/corpus';
import fs from 'node:fs';
import path from 'node:path';

const CORPUS = buildCorpus(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'quran.json'), 'utf8')));

let fails = 0;
function check(name: string, cond: boolean, extra = '') {
  console.log(`${cond ? '✔' : '✘'} ${name}${extra ? `  →  ${extra}` : ''}`);
  if (!cond) fails++;
}

// ---------- ١. التحقّق اللحظي من النصّ لا يُوقف المرافقة
console.log('\n١. التحقّق اللحظي من النصّ');
const FATIHA2 = 'الحمد لله رب العالمين';
{
  const st = newLiveTextState();
  const a = liveTextStep(st, 'الحمد لله', FATIHA2);
  check('الآية نفسها: «same» أو «checking»', a.status === 'same' || a.status === 'checking', a.status);
  check('يُثبت ما سُمع بالترتيب (upTo)', a.upTo === 2, String(a.upTo));
}
{
  // خطأٌ في النطق: السماعُ غير الموجَّه يسمع كلماتٍ لا تشبه الآية — كان يُنذر ثم يُجمِّد
  const st = newLiveTextState();
  const seen: string[] = [];
  for (const raw of ['الهمد', 'لله رب', 'تفاحة برتقال', 'كلام عادي جدا', 'شيء آخر']) seen.push(liveTextStep(st, raw, FATIHA2).status);
  check('أخطاءٌ متتالية لا تُعطي «other» أبدًا', !seen.includes('other' as never), seen.join(','));
  check('ولا «warn» بلا فهرس المصحف (كلامٌ لا يُشبه الآية قد يكون خطأً في النطق)', !seen.includes('warn'), seen.join(','));
}
{
  // موضعٌ آخر من المصحف — تنبيهٌ هادئ بعد ثلاث نوافذ متتالية، لا قبلها
  const corpus = fakeCorpus();
  const st = newLiveTextState();
  const statuses: string[] = [];
  const other = ['قل هو الله أحد', 'الله الصمد', 'لم يلد ولم يولد', 'ولم يكن له كفوا أحد'];
  for (const raw of other) statuses.push(liveTextStep(st, raw, FATIHA2, { corpus, isTarget: (s) => s === 1 }).status);
  const firstWarn = statuses.indexOf('warn');
  check(`لا تنبيه قبل ${OTHER_PLACE_STRIKES} نوافذ`, firstWarn < 0 || firstWarn >= OTHER_PLACE_STRIKES - 1, statuses.join(','));
  check('ولا «other» ولا تجميد', !statuses.includes('other'), statuses.join(','));
}
{
  // كلامٌ عاديّ مع فهرس المصحف: لا يُقال «ليس من القرآن» لحظيًّا
  const corpus = fakeCorpus();
  const st = newLiveTextState();
  const statuses: string[] = [];
  for (const raw of ['السلام عليكم ورحمة', 'كيف حالك اليوم يا', 'صديقي العزيز هل']) statuses.push(liveTextStep(st, raw, FATIHA2, { corpus }).status);
  check('كلامٌ عاديّ: لا «warn» ولا «other» أثناء التلاوة', statuses.every((x) => x === 'unsure' || x === 'checking'), statuses.join(','));
}
{
  // البسملة قبل آيةٍ ليست الفاتحة
  const st = newLiveTextState();
  const r = liveTextStep(st, 'بسم الله الرحمن الرحيم قل هو الله أحد', 'قل هو الله أحد');
  check('البسملة قبل الآية تُعرف', r.basmalaPrefix, JSON.stringify({ b: r.basmalaPrefix, s: r.status }));
  check('وتُعدّ الآيةَ نفسها', r.status === 'same', r.status);
}

// ---------- ٢. الصوت الهادئ
console.log('\n٢. الصوت الهادئ');
const WORDS = ['ٱلۡحَمۡدُ', 'لِلَّهِ', 'رَبِّ', 'ٱلۡعَـٰلَمِينَ'];
const tjs = analyzeWords(WORDS, 'hafs', 'tartil');
function run(level: number, noise: number) {
  const tr = new LiveTajweedTracker(tjs, WORDS.map((w) => ({ word: w })), 0.8, null);
  let t = 0;
  const STEP = 10;
  let moved = 0, ticks = 0, lastV = -1;
  const feed = (ms: number, lv: number) => {
    for (let i = 0; i < ms / STEP; i++, t += STEP) {
      tr.feed(lv + noise * (((i * 7919) % 13) / 13 - 0.5), t);
      if (lv > noise * 2) {
        const sn = tr.snapshot();
        ticks++;
        if (sn.currentVoicedMs !== lastV && sn.currentLetterRatio > 0) moved++;
        lastV = sn.currentVoicedMs;
      }
    }
  };
  feed(500, noise);
  for (let w = 0; w < WORDS.length; w++) {
    feed(tjs[w].expectedMs, level);
    feed(250, noise);
  }
  const sn = tr.snapshot();
  return { started: sn.started, moved: ticks ? moved / ticks : 0, voiced: sn.voicedMs, cursor: sn.cursor };
}
{
  // −30 dBFS تقريبًا (صوتٌ عاديّ هادئ بعيدٌ قليلًا عن الهاتف)، وضجيجٌ يسير
  const q = run(0.006, 0.0012);
  check('صوتٌ هادئ (≈−44 dBFS): تبدأ المرافقة', q.started, JSON.stringify(q));
  check('ويتحرّك الحرفُ الجاري مع الصوت', q.moved > 0.5, q.moved.toFixed(2));
  const loud = run(0.15, 0.002);
  check('صوتٌ مرتفع: كما كان', loud.started && loud.moved > 0.5, JSON.stringify(loud));
}
{
  // ضجيجٌ ثابتٌ فوق العتبة الدنيا (مروحة) بلا تلاوة: لا يُعدّ كلُّه صوتًا
  const tr = new LiveTajweedTracker(tjs, WORDS.map((w) => ({ word: w })), 0.8, null);
  let t = 0;
  for (let i = 0; i < 1000; i++, t += 10) tr.feed(0.008, t); // ١٠ ثوانٍ
  const sn = tr.snapshot();
  check('ضجيجٌ ثابت ١٠ ث: الأرضيّةُ تلحقه (مصوَّتٌ أقلّ من ٣ ث)', sn.voicedMs < 3000, `${sn.voicedMs} ms`);
}

// ---------- ٣. آخرُ موضع
console.log('\n٣. آخرُ موضع');
check('موضعٌ صحيح', JSON.stringify(parsePosition({ surahId: 18, ayah: 10, scope: 'ayah' })) === '{"surahId":18,"ayah":10,"scope":"ayah"}');
check('النطاق «surah» يُحفظ', parsePosition({ surahId: 1, ayah: 1, scope: 'surah' })?.scope === 'surah');
check('نطاقٌ مجهول → ayah', parsePosition({ surahId: 1, ayah: 1, scope: '<x>' })?.scope === 'ayah');
for (const bad of [null, 5, 'x', {}, { surahId: 0, ayah: 1 }, { surahId: 115, ayah: 1 }, { surahId: 2.5, ayah: 1 }, { surahId: 2, ayah: 0 }, { surahId: 2, ayah: 300 }, { surahId: '2', ayah: 1 }, { surahId: 2, ayah: NaN }])
  check(`مرفوض: ${JSON.stringify(bad)}`, parsePosition(bad) === null);

// ---------- ٤. الحروف المقطّعة في السور التسع والعشرين (وعٓسٓقٓ)
console.log('\n٤. الحروف المقطّعة كلّها');
{
  const NAME: Record<string, string> = { ا: 'الف', ل: 'لام', م: 'ميم', ص: 'صاد', ر: 'را', ك: 'كاف', ه: 'ها', ي: 'يا', ع: 'عين', ط: 'طا', س: 'سين', ح: 'حا', ق: 'قاف', ن: 'نون' };
  const OPEN: [number, number, string][] = [
    [2, 1, 'الم'], [3, 1, 'الم'], [7, 1, 'المص'], [10, 1, 'الر'], [11, 1, 'الر'], [12, 1, 'الر'], [13, 1, 'المر'], [14, 1, 'الر'], [15, 1, 'الر'],
    [19, 1, 'كهيعص'], [20, 1, 'طه'], [26, 1, 'طسم'], [27, 1, 'طس'], [28, 1, 'طسم'], [29, 1, 'الم'], [30, 1, 'الم'], [31, 1, 'الم'], [32, 1, 'الم'],
    [36, 1, 'يس'], [38, 1, 'ص'], [40, 1, 'حم'], [41, 1, 'حم'], [42, 1, 'حم'], [42, 2, 'عسق'], [43, 1, 'حم'], [44, 1, 'حم'], [45, 1, 'حم'], [46, 1, 'حم'],
    [50, 1, 'ق'], [68, 1, 'ن'],
  ];
  const quran = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'quran.json'), 'utf8'));
  const strip = (t: string) => t.normalize('NFC').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/ٱ/g, 'ا').replace(/ی/g, 'ي');
  let ok = 0;
  const bad: string[] = [];
  for (const [sid, ay, letters] of OPEN) {
    const sura = quran.surahs.find((x: { id: number }) => x.id === sid);
    let text: string = sura.ayahs.find((x: { n: number }) => x.n === ay).text;
    // البسملةُ الملصقة بأول السورة في المصدر تُحذف كما يفعل التطبيق
    const ws = text.split(/\s+/);
    if (ay === 1 && strip(ws[0] ?? '') === 'بسم') text = ws.slice(4).join(' ');
    const first = text.split(/\s+/)[0];
    const spelled = [...letters].map((c) => NAME[c]).join(' ');
    const rest = text.split(/\s+/).slice(1).join(' ');
    // يُقرأ اسمُ كلّ حرفٍ ثم بقيّةُ الآية؛ ويُقرأ أيضًا مدمجًا كما يكتبه السماع أحيانًا
    const forms = [spelled, spelled.replace(/ /g, '')];
    let pass = strip(first).includes(letters[0]);
    for (const f of forms) {
      const st = newLiveTextState();
      const r = liveTextStep(st, `${f} ${rest}`.trim(), text, { corpus: CORPUS, isTarget: (s, a) => s === sid && a === ay });
      if (r.status !== 'same' && !(r.status === 'checking' && r.upTo >= 1)) pass = false;
      if (r.upTo < 1) pass = false;
    }
    // ولا يُقال لمن قرأها «ليست من القرآن» ولو سُمعت الحروفُ وحدها
    const solo = liveTextStep(newLiveTextState(), spelled, text, { corpus: CORPUS, isTarget: (s, a) => s === sid && a === ay });
    if (solo.status === 'warn') pass = false;
    if (pass) ok++;
    else bad.push(`${sid}:${ay} ${letters}`);
  }
  check(`الفواتح بأسماء حروفها تُعرف في كلّ مواضعها (${OPEN.length})`, ok === OPEN.length, bad.join(' · ') || `${ok}/${OPEN.length}`);
}
{
  // نصُّ المتابعة بالنموذج (public/data/phonetic) يُهجّي أسماءَ الحروف لا أصواتها
  const ph = (sid: number, ay: number) => {
    const d = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'data', 'phonetic', `${String(sid).padStart(3, '0')}.json`), 'utf8'));
    return String(d.a[String(ay)][0]);
  };
  const cases: [number, number, RegExp, string][] = [
    [2, 1, /^ءَلِفلَا+م+ِ?ۦ*م/, 'الٓمٓ ← أَلِفْ لَامْ مِيمْ'],
    [19, 1, /^كَا+فهَا+يَا+عَي+ں+صَا+د/, 'كٓهيعٓصٓ ← كَافْ هَا يَا عَيْنْ صَادْ'],
    [20, 1, /^طَا+هَا+$/, 'طه ← طَا هَا'],
    [36, 1, /^يَا+سِۦ+ن$/, 'يسٓ ← يَا سِينْ'],
    [42, 1, /^حَا+مِۦ+م$/, 'حمٓ ← حَا مِيمْ'],
    [42, 2, /^عَي+ں+سِۦ+ں+قَا+ف/, 'عٓسٓقٓ ← عَيْنْ سِينْ قَافْ'],
    [68, 1, /^نُۥ+ن/, 'نٓ ← نُونْ'],
  ];
  for (const [sid, ay, re, label] of cases) {
    const s0 = ph(sid, ay);
    check(`المتابعةُ تتبع ${label}`, re.test(s0), s0.slice(0, 40));
  }
}

// ---------- ٥. علامات المدّ الحيّة: لا تُظلم التلاوة الصحيحة
console.log('\n٥. علامات المدّ أثناء التلاوة');
{
  const madd = { maddType: 'tabii', ghunnaType: null };
  const plain = { maddType: null, ghunnaType: null };
  const w = (status: string, ms: number) => ({ status, measuredMs: ms, minMs: 300, maxMs: 500 });
  check('سكوتٌ عن كلمة يُعلَّم دائمًا', liveMark(w('silent', 0), plain, 0.001) === 'silent');
  check('قِصرٌ واضح في كلمة مدّ يُعلَّم', liveMark(w('short', 100), madd, 0.02) === 'short');
  check('قِصرٌ يسير لا يُعلَّم', liveMark(w('short', 250), madd, 0.02) === null);
  check('كلمةٌ بلا مدّ ولا غنّة لا تُعلَّم بالطول', liveMark(w('long', 2000), plain, 0.02) === null);
  check('صوتٌ خافت جدًا: لا حكم بالمدّ', liveMark(w('short', 100), madd, LIVE_MIN_LEVEL * 0.5) === null);
  check('صوتٌ خافت جدًا: السكوت ما زال يُعلَّم', liveMark(w('silent', 0), madd, LIVE_MIN_LEVEL * 0.5) === 'silent');
}

if (fails) {
  console.log(`\n${fails} FAILED`);
  process.exit(1);
}
console.log('\nALL PASS');

/** فهرسُ المصحف كلّه، كما يبنيه التطبيق من public/quran.json */
function fakeCorpus(): QuranCorpus {
  return CORPUS;
}
