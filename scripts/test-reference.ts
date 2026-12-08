// TAHQĪQ — اختبار «القارئ المرجعي مرجعُ كل تحليل»: الاختيار التلقائي، وضمّ التحكيم إلى النتيجة
//
// التشغيل: npm run test:reference
import { readFileSync } from 'node:fs';
import { runAlignment } from '../src/lib/alignment';
import { buildTarget, stripSurahBasmala } from '../src/lib/quran';
import { RECITER_LIST, autoReciter, ayahAudioUrls, recitersFor, resolveReciter } from '../src/lib/reciter';
import { TEMPO_SCALE } from '../src/lib/tajweed';
import { priorCenter } from '../src/lib/tempo';
import { refKey, useTahqiq } from '../src/store';
import type { AlignmentResult, RefAlignment, SurahData } from '../src/lib/types';

let fails = 0;
function check(name: string, cond: boolean, extra = '') {
  console.log(`${cond ? '✔' : '✘'} ${name}${extra ? `  →  ${extra}` : ''}`);
  if (!cond) fails++;
}

console.log('════════ ١) الاختيار التلقائي بحسب الرواية والمرتبة ونوع التلاوة ════════');
check('حفص · حدر ← الحصري (قارئٌ معتمد للتعليم)', autoReciter('hafs', 'hadr').id === 'husary', autoReciter('hafs', 'hadr').name);
check('حفص · تدوير ← الحصري', autoReciter('hafs', 'tadwir').id === 'husary', autoReciter('hafs', 'tadwir').name);
check('حفص · ترتيل ← الحصري', autoReciter('hafs', 'tartil').id === 'husary', autoReciter('hafs', 'tartil').name);
check('حفص · مجوَّد ← عبد الباسط مجوَّدًا', autoReciter('hafs', 'tartil', 'mujawwad').id === 'abdulbasit-mujawwad');
// حفصٌ وحدها معتمدةٌ الآن: حُذف قرّاءُ ورشٍ فلا يُعرض قارئٌ لروايةٍ لا يُحكم بها
check('لا قارئَ لروايةٍ غير حفص', recitersFor('warsh').length === 0 && RECITER_LIST.every((r) => r.riwayah === 'hafs'));
check('ومرجعُ روايةٍ غير معتمدة لا ينهار بل يعود إلى حفص', autoReciter('warsh', 'tadwir').riwayah === 'hafs', autoReciter('warsh', 'tadwir').name);
check('الحصري مرجعًا للحدر: المسطرة نموذجُ الحدر لا سرعةُ الترتيل', priorCenter(1.19, TEMPO_SCALE.hadr) === 1);
check('الحصري مرجعًا للترتيل: المسطرة سرعتُه', Math.abs(priorCenter(1.19, TEMPO_SCALE.tartil) - 1.19) < 1e-9);
check('المنشاوي مرتَّلًا والحصري المعلِّم في القائمة', !!recitersFor('hafs', 'murattal').find((r) => r.id === 'minshawi') && !!recitersFor('hafs', 'murattal').find((r) => r.id === 'husary-muallim'));
const picked = resolveReciter('hafs', 'hadr', 'murattal', 'husary');
check('اختيار المستخدم مقدَّمٌ على التلقائي', picked.reciter.id === 'husary' && !picked.auto);
const wrong = resolveReciter('warsh', 'hadr', 'murattal', 'husary');
check('قارئُ حفصٍ يبقى مرجعًا ولو طُلبت روايةٌ غير معتمدة', wrong.reciter.riwayah === 'hafs', wrong.reciter.name);
check('رابط الآية بصيغة SSSAAA', ayahAudioUrls(autoReciter('hafs', 'tartil'), 2, 1, null)[0].endsWith('/002001.mp3'));

console.log('\n════════ ٢) القارئ لا يُحكِّم: الاجتياز من تلاوتك وحدها ════════');
const quran = JSON.parse(readFileSync(new URL('../public/quran.json', import.meta.url), 'utf8'));
function surah(id: number): SurahData {
  const s = quran.surahs.find((x: any) => x.id === id);
  return stripSurahBasmala({
    id,
    meta: { id, name: s.name, englishName: '', englishNameTranslation: '', revelationType: '', numberOfAyahs: s.ayahs.length },
    ayahs: s.ayahs.map((a: any) => ({ number: a.n, numberInSurah: a.n, text: a.text })),
  });
}
/** صوتٌ مولَّد لكلمةٍ واحدة بطولٍ معلوم بين صمتين */
function tone(ms: number): Float32Array {
  const sr = 16000;
  const pad = Math.round(0.3 * sr);
  const n = Math.round((ms / 1000) * sr);
  const out = new Float32Array(n + 2 * pad);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let v = 0;
    for (let h = 1; h <= 4; h++) v += Math.sin(2 * Math.PI * 140 * h * t) / h;
    out[pad + i] = v * 0.3;
  }
  return out;
}

async function main() {
  const d2 = surah(2);
  const target = buildTarget(d2, 'ayah', 1);
  const husary = autoReciter('hafs', 'tartil');
  const reference = { id: husary.id, name: husary.name, pace: husary.pace };
  const judge = async (ms: number): Promise<AlignmentResult> =>
    runAlignment(
      { samples: tone(ms), demo: false },
      { tau: 0.8, modelSize: 'tiny', target, riwayah: 'hafs', tempo: 'tartil', fast: true, reference },
      { stage: () => {} },
    );

  const st = useTahqiq.getState();
  useTahqiq.setState({
    surahCache: { 2: d2 },
    selectedSurahId: 2,
    selectedAyah: 1,
    scope: 'ayah',
    riwayah: 'hafs',
    tempo: 'tartil',
    referenceChoice: 'auto',
    recitationStyle: 'murattal',
    progress: {},
    refCache: {},
  });
  check('القارئ المرجعي الفعلي للترتيل: الحصري', st.referenceOf().reciter.id === 'husary');

  // مرجع الحصري لـ«الٓمٓ» (≈٩٫٩ ث في تلاوته المرتَّلة)
  const ref: RefAlignment = { label: husary.name, reciterId: husary.id, quality: 'full', durationMs: 10500, score: 95, words: [{ startMs: 300, endMs: 10200 }] };
  useTahqiq.setState({ refCache: { [refKey(2, 1, husary.id)]: ref } });

  /**
   * أُزيل التحكيمُ بقارئٍ معيَّن من الحكم: المتقنان يختلفان في السرعة والنفَس
   * والوقف، والمقاديرُ تُقاس بالحركات لا بزمن فلان. فهذه الفقرةُ تُثبّت أنّ
   * حضورَ المرجع لا يُجيز تلاوةً ولا يسحب اجتيازًا، وأنّ المرجعَ باقٍ لما ينفع:
   * إضاءةُ الكلمات مع صوت القارئ، وقياسُ سرعتك لاقتراح المرتبة.
   */
  const quick = await judge(920);
  useTahqiq.getState().setResult({ ...quick, textCheck: 'ok', instant: false, passed: quick.overallScore >= 70 });
  const r1 = useTahqiq.getState().result!;
  check('لا تُضمّ مقارنةُ قارئٍ إلى النتيجة', !r1.reciter, r1.reciter ? 'ضُمّت' : 'لا مقارنة');
  check('الحكمُ من تلاوتك: الكلمةُ «أقصر» من مقدارها', r1.words[0].status === 'short', r1.words[0].status);

  // تلاوةٌ حسنةُ المقادير ذاتيًّا: تُجاز، ولو خالفت زمنَ القارئ بيّنًا
  useTahqiq.setState({ progress: {}, refCache: { [refKey(2, 1, husary.id)]: { ...ref, words: [{ startMs: 300, endMs: 30300 }] } } });
  const selfOk = await judge(9600);
  useTahqiq.getState().setResult({ ...selfOk, textCheck: 'ok', instant: false, passed: true });
  const before = useTahqiq.getState();
  check('تُجاز بالدرجة الذاتية وتُفتح الآية', before.result!.passed && !!before.progress['2:hafs']?.[1]?.passed);

  // حضورُ مرجعٍ يخالفها بيّنًا (٣٠ ث): لا يسحب الاجتياز بعد اليوم
  useTahqiq.getState().applyReference();
  const after = useTahqiq.getState();
  check('حضر المرجعُ المخالف: لا يُسحب الاجتياز', after.result!.passed && !!after.progress['2:hafs']?.[1]?.passed, `passed=${after.result!.passed}`);
  check('ولا تُعرض مطابقةُ قارئٍ في النتيجة', !after.result!.reciter, after.result!.reciter ? 'معروضة' : 'لا مطابقة');

  // والمرجعُ باقٍ لما ينفع: أزمنتُه محفوظةٌ لإضاءة الكلمات، وسرعتُه مسطرةٌ للمرتبة
  check('أزمنةُ المرجع تبقى محفوظةً للإضاءة', !!after.refCache[refKey(2, 1, husary.id)]?.words.length);
  check('وسرعةُ القارئ تبقى مسطرةً للمرتبة', typeof husary.pace === 'number' && husary.pace > 0, `×${husary.pace}`);

  if (fails) {
    console.error(`\nFAILED: ${fails}`);
    process.exit(1);
  }
  console.log('\nALL PASS');
  process.exit(0);
}

main();
