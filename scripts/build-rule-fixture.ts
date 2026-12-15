// TAHQĪQ — بناءُ مواضع الأحكام المحفوظة من محاذياتٍ مخزَّنة
//
// المُدخَل مجلَّدا محاذياتٍ على مستوى الحرف (خَرْجُ `ctcForcedAlign` محفوظًا
// JSON، ومعه `.f32` للصوت الخامّ عند القلقلة):
//   npx tsx scripts/build-rule-fixture.ts <مجلَّد المتقنين> <مجلَّد صاحب التطبيق>
//
// والتصنيفُ (truth):
//   correct  موضعٌ من تلاوةٍ صحيحةٍ بيقين (المتقنون، وما صرَّح صاحبُ التطبيق
//            بصحّته) — فأيُّ اتّهامٍ فيه اتّهامٌ كاذب
//   dropped  موضعٌ صرَّح صاحبُ التطبيق بأنّه تركه عمدًا — فيجب كشفُه
//   other    باقي مواضع التلاوات المتعمَّدة: لا يُدرى أصحيحٌ هو أم لا، فلا
//            يُحتسب في الاتّهام الكاذب ولا في الاستدعاء

import fs from 'node:fs';
import { applyQalqalaRef, findRuleSites, measureSites } from '../src/lib/rule-measure';
import { siteFit } from '../src/lib/insertion';
import type { SiteMeasure } from '../src/lib/rule-measure';
import type { CharAlignment } from '../src/lib/char-align';

/**
 * الفتُّ الموضعيُّ يحتاج `frameFit` و`freeTop` وحدودَ الرموز **بالإطارات**،
 * وهي محفوظةٌ في مجلَّدٍ موازٍ (`char-fit`) بالأسماء نفسِها. فإن وُجد
 * للتلاوة ملفُّ فتٍّ أُلحقت به محاذاتُه لتُحسب `fitPeak`.
 */
function fitAlign(dir: string | undefined, id: string): CharAlignment | null {
  if (!dir) return null;
  const jp = `${dir}/${id}.json`;
  if (!fs.existsSync(jp) || !fs.existsSync(`${dir}/${id}.fit`) || !fs.existsSync(`${dir}/${id}.top`)) return null;
  const d = JSON.parse(fs.readFileSync(jp, 'utf8'));
  const fb = fs.readFileSync(`${dir}/${id}.fit`);
  const tb = fs.readFileSync(`${dir}/${id}.top`);
  const qq = new Int16Array(fb.buffer, fb.byteOffset, fb.byteLength / 2);
  const top = new Int16Array(tb.buffer, tb.byteOffset, tb.byteLength / 2);
  return {
    spans: d.spans.map((x: (string | number)[]) => ({
      pos: x[0] as number, ch: x[1] as string,
      from: (x.length > 5 ? x[5] : x[2]) as number, to: (x.length > 5 ? x[6] : x[3]) as number,
      startMs: 0, endMs: 0, prob: x[4] as number,
    })),
    stepMs: d.stepMs, frames: d.frames, fit: d.fit,
    frameFit: Float32Array.from(qq, (x) => x / 100),
    freeTop: Int32Array.from(top),
  };
}

const toAlign = (d: Record<string, any>): CharAlignment => ({
  spans: d.spans.map((s: [number, string, number, number, number]) => ({
    pos: s[0], ch: s[1], from: 0, to: 0, startMs: s[2], endMs: s[3], prob: s[4],
  })),
  stepMs: 20, frames: 0, fit: d.fit,
});

/** تجريدُ الكلمة للمطابقة: تُحذف الحركاتُ وتُوحَّد صورُ الألف والياء والتاء */
const bare = (x: string) =>
  x
    .replace(/[ً-ْٰۖ-ۭـ]/g, '')
    .replace(/[ٱآأإ]/g, 'ا')
    .replace(/[ىی]/g, 'ي')
    .replace(/ک/g, 'ك')
    .replace(/ة/g, 'ه')
    .replace(/[^ء-ي]/g, '');

/**
 * ما تُرك عمدًا في تلاوات صاحب التطبيق، بتصريحه (اسمُ الملفّ وبلاغُه).
 * المفتاح: [اسمُ الحكم، الكلمةُ مجرَّدةً، رقمُ الآية].
 *
 * وموضعُ ﻿«النفاثات» في `falaq-no-ghunna` **مستنبَط**: الملفُّ مصرَّحٌ بأنّ
 * فيه تركَ غُنّة، ولم يشذَّ من مواضعه إلا هذا (٢٫١٣ من مسطرة الحركتين، وهو
 * في تلاواته الأخرى ٤٫٥٠–٤٫٨٨). فإن كان المتروكُ غيرَه فهو نقصُ تصنيفٍ لا
 * اتّهامٌ كاذب.
 */
/**
 * تلاواتٌ مُخرَجةٌ من المعايرة لأنّ هويّتَها لم تُتحقَّق — لا تدخل بياناتٍ مجمّدةً
 * حتى تُتحقَّق (أمرُ صاحب التطبيق، 15 ديسمبر 2026).
 */
const EXCLUDED: Record<string, string> = {
  'kawthar-no-madd': 'أصلُها في Drive محذوف، والنسخةُ المحلّيّة اسمُها kawthar-no-muttasil، ومطابقتُها مفترضة',
  'falaq-no-qalqala-ikhfa': 'نسخةٌ محلّيّةٌ أُعيدت تسميتُها (أصلُ اسمِها falaq-no-qalqala-no-ikhfa)، ومطابقتُها مفترضة',
};

const ERRORS: Record<string, [string, string, number][]> = {
  'falaq-no-ikhfa': [['ikhfa', 'من', 2], ['ikhfa', 'ومن', 3]],
  'falaq-no-qalqala': [['qalqala', 'الفلق', 1], ['qalqala', 'خلق', 2]],
  'falaq-no-qalqala-ikhfa': [['ikhfa', 'من', 2], ['qalqala', 'وقب', 3]],
  'falaq-no-ghunna': [['shadda-ghunna', 'ٱلنَّفّـٰثَـٰتِ', 4]],
  'kawthar-no-madd': [['madd', 'انا', 1]],
  // الدفعةُ الثانية (١٣ تسجيلًا) — وبها قِيس كشفُ الإدغام والإخفاء الشفويّ
  // والإقلاب والإظهار لأوّل مرّة
  'zalzala-no-idgham': [
    ['idgham-ghunna', 'يعمل', 7],
    ['idgham-ghunna', 'يره', 7],
    ['idgham-ghunna', 'يعمل', 8],
    ['idgham-ghunna', 'يره', 8],
  ],
  'fil-no-ikhfa-shafawi': [['ikhfa-shafawi', 'ترميهم', 4]],
  // الإقلابُ يُكتب في النصّ الصوتيِّ كالإخفاء الشفويّ (۾×٣)، فهو موضعُه
  'humaza-no-iqlab': [['ikhfa-shafawi', 'لينبذن', 4]],
  'falaq-extra-ghunna': [
    ['izhar', 'غاسق', 3],
    ['izhar', 'حاسد', 5],
  ],
  'quraysh-no-leen': [
    ['madd-leen', 'قريش', 1],
    ['madd-leen', 'والصيف', 2],
    ['madd-leen', 'البيت', 3],
    ['madd-leen', 'خوف', 4],
  ],
  'fil-no-qalqala-sughra': [['qalqala', 'يجعل', 2]],
};

/**
 * مسطرةُ الإطباق تُبنى من التلاوة الواحدة. وتلاواتُ المتقنين محفوظةٌ عندنا
 * **آيةً آية** من تلاوةٍ واحدةٍ متّصلة لكلِّ قارئ، والآيةُ الواحدةُ قد لا
 * يكون فيها ثلاثُ قلقلاتٍ كبرى. فتُجمَع آياتُ القارئ الواحد وتُحسب مسطرتُه
 * منها — وهذا هو حالُ التلاوة الطويلة نفسُه: صوتٌ واحدٌ ومايكٌ واحدٌ ومجلسٌ
 * واحد. وأمّا تلاواتُ صاحب التطبيق فكلُّ ملفٍّ منها سورةٌ كاملة، فمسطرتُه
 * من ملفِّه وحده كما يقع في التطبيق.
 */
const reciterOf = (src: string) => src.split('-')[0];

const raw: SiteMeasure[] = [];

function rows(charDir: string, audioDir: string, file: string, src: string, fitDir?: string) {
  const d = JSON.parse(fs.readFileSync(`${charDir}/${file}`, 'utf8'));
  if ((d.textCheck && d.textCheck !== 'ok') || d.fit > 0.35) return [];
  const wav = `${audioDir}/${file.replace('.json', '.f32')}`;
  let samples: Float32Array | undefined;
  if (fs.existsSync(wav)) {
    const b = fs.readFileSync(wav);
    samples = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4);
  }
  const sites = findRuleSites(d.script, d.words, d.optional);
  const align = toAlign(d);
  const m = measureSites(align, sites, { samples, words: d.words, script: d.script });
  if (!m) return [];
  const fa = fitAlign(fitDir, file.replace('.json', ''));
  if (fa) {
    for (const x of m.measures) {
      const lf = siteFit(fa, x.from, x.to);
      if (lf) x.fitPeak = lf.peak;
    }
  }
  raw.push(...m.measures);
  return m.measures.map((x) => ({
    src,
    kind: x.kind,
    name: x.name,
    word: d.targetWords?.[x.wordIndex]?.word ?? '?',
    // المقطعُ قد يكون آيةً واحدةً أو سورةً كاملة، فرقمُ الآية من الكلمة نفسِها
    ayah: d.targetWords?.[x.wordIndex]?.ayah ?? d.ayah ?? 0,
    symbols: x.symbols,
    ratio: Math.round(x.ratio * 1000) / 1000,
    prob: Math.round(x.prob * 1000) / 1000,
    ms: Math.round(x.ms),
    startMs: Math.round(Math.min(...align.spans.filter((z) => z.pos >= x.from && z.pos <= x.to).map((z) => z.startMs))),
    ...(x.dipDb != null ? { dipDb: x.dipDb } : {}),
    ...(x.gapDb != null ? { gapDb: x.gapDb } : {}),
    ...(x.gapMs != null ? { gapMs: x.gapMs } : {}),
    ...(x.fitPeak != null ? { fitPeak: x.fitPeak } : {}),
    ...(x.kubra != null ? { kubra: x.kubra } : {}),
    ...(x.atPause ? { atPause: true } : {}),
    ...(x.wordAtPause ? { wordAtPause: true } : {}),
    ...(x.aaridh ? { aaridh: true } : {}),
    // علامةُ المنفصل تُنقل من الموضع إلى الملفّ، فبدونها يُعامَل المنفصلُ معاملةَ غيره
    ...((x as { munfasil?: boolean }).munfasil ? { munfasil: true } : {}),
    _m: x,
  }));
}

const [MASTERS, MASTERS_AUDIO, OWN, OWN_AUDIO, MASTERS_FIT, OWN_FIT] = process.argv.slice(2);
if (!MASTERS || !OWN) {
  console.error('usage: build-rule-fixture.ts <masters-align> <masters-audio> <own-align> <own-audio>');
  process.exit(2);
}
const out: Record<string, unknown>[] = [];
const masterRows: Record<string, unknown>[] = [];
for (const f of fs.readdirSync(MASTERS).filter((x) => x.endsWith('.json'))) {
  const src = f.replace('.json', '');
  for (const r of rows(MASTERS, MASTERS_AUDIO ?? MASTERS, f, src, MASTERS_FIT)) masterRows.push({ ...r, truth: 'correct' });
}
// مسطرةُ الإطباق لكلِّ قارئٍ من آياته كلِّها
for (const rec of new Set(masterRows.map((r) => reciterOf(r.src as string)))) {
  const group = masterRows.filter((r) => reciterOf(r.src as string) === rec).map((r) => r._m as SiteMeasure);
  applyQalqalaRef(group);
}
out.push(...masterRows);
const ownRows: Record<string, unknown>[] = [];
for (const f of fs.readdirSync(OWN).filter((x) => x.endsWith('.json'))) {
  const src = f.replace('.json', '');
  if (src in EXCLUDED) {
    console.error(`مُخرَج: ${src} · ${EXCLUDED[src]}`);
    continue;
  }
  const err = ERRORS[src] ?? [];
  for (const r of rows(OWN, OWN_AUDIO ?? OWN, f, src, OWN_FIT)) {
    const isErr = err.some(([n, w, a]) => n === r.name && bare(w) === bare(r.word) && a === r.ayah);
    ownRows.push({ ...r, truth: isErr ? 'dropped' : src.includes('correct') ? 'correct' : 'other' });
  }
}

/**
 * **المقارنةُ المزدوجة** — وبها تُصنَّف المواضعُ التي لم يُصرِّح بها صاحبُ
 * التطبيق تصنيفًا مستقلًّا عن حكم المحرّك.
 *
 * لكلِّ سورةٍ تسجيلٌ صحيحٌ بصوته ومايكه ومجلسه، فيُقابَل الموضعُ بنظيره
 * منه: الكلمةُ نفسُها والآيةُ نفسُها والحكمُ نفسُه. والمقارنةُ **قياسٌ لا
 * حكم**: نسبةُ الموضع في الصحيح إلى نسبته في المتعمَّد.
 *
 *   `reviewed-error`  الصحيحُ وافٍ (≥ حركتين) والمتعمَّدُ أقلُّ من نصفه →
 *                     خطأٌ واقعٌ لم يُصرَّح به، فيُحتسب في الاستدعاء
 *   `reviewed-same`   المقداران متقاربان → فإن اتُّهم فهو اتّهامٌ مشبوه
 *   `other`           لا نظيرَ له، فلا يُدرى
 *
 * ولا تدخل `reviewed-error` في معايرة العتبات البتّة، لئلّا يُعايَر
 * المقياسُ على ما صنّفه هو. وإنّما تدخل في تقرير الإسناد وحده.
 */
const pairOf = (src: string) => `${src.split('-')[0]}-correct`;
/**
 * المقدارُ الواجبُ من المسطرة: الغُنّةُ حركتان، والمدُّ بقدر رموزه —
 * إلّا العارضَ للسكون فأدنى الجائز فيه القصرُ (حركتان)، كما في `judgeSite`.
 * ولزم أن تتّفق المراجعةُ والحكمُ في هذا، وإلّا صنّفت المراجعةُ خطأً ما
 * ليس بخطأ.
 */
const required = (r: Record<string, unknown>) =>
  r.name === 'madd' || r.name === 'madd-leen'
    ? Math.min(r.aaridh ? 1 : Infinity, (r.symbols as number) / 2) * 0.6
    : 2;
/**
 * ومفتاحُ المقابلة يشمل عددَ الرموز وترتيبَ الموضع في الكلمة: فالكلمةُ
 * الواحدةُ قد يكون فيها موضعان من الحكم نفسِه (﴿أَبَابِيلَ﴾ فيها مدّان،
 * ذو رمزين وذو أربعة)، فالمقابلةُ بالكلمة وحدَها تخلط بينهما.
 */
const seen = new Map<string, number>();
for (const r of ownRows) {
  const k = `${r.src}|${r.name}|${r.ayah}|${bare(r.word as string)}|${r.symbols}`;
  const n = seen.get(k) ?? 0;
  seen.set(k, n + 1);
  r._key = `${r.name}|${r.ayah}|${bare(r.word as string)}|${r.symbols}|${n}`;
}
for (const r of ownRows) {
  if (r.truth !== 'other') continue;
  const pair = ownRows.find((x) => x.src === pairOf(r.src as string) && x._key === r._key);
  if (!pair) continue;
  const need = required(r);
  r.pairRatio = pair.ratio;
  const fell = (r.ratio as number) < need && (pair.ratio as number) >= need && (pair.ratio as number) >= (r.ratio as number) * 1.25;
  r.truth = fell ? 'reviewed-error' : 'reviewed-same';
}
for (const r of ownRows) delete r._key;
out.push(...ownRows);
const declared = Object.entries(ERRORS).filter(([k]) => !(k in EXCLUDED)).flatMap(([, v]) => v).length;
const found = out.filter((r) => r.truth === 'dropped').length;
if (found !== declared) {
  for (const [src, list] of Object.entries(ERRORS).filter(([k]) => !(k in EXCLUDED))) {
    for (const [n, w, a] of list) {
      const hit = out.some((r: any) => r.src === src && r.truth === 'dropped' && r.name === n && bare(r.word) === bare(w) && r.ayah === a);
      if (!hit) console.error(`  لم يُوجد: ${src} · ${n} · ${w} · آية ${a}`);
    }
  }
  console.error(`خطأ: المصرَّحُ به ${declared} موضعًا والموجودُ ${found} — رُوجِع جدولُ ERRORS`);
  process.exit(1);
}
for (const r of out) {
  const m = r._m as SiteMeasure;
  if (m?.dipRel != null) r.dipRel = m.dipRel;
  delete r._m;
}
fs.writeFileSync(
  'scripts/fixtures/rule-sites.json',
  JSON.stringify({
    note: 'مواضعُ أحكامٍ مقيسةٌ بالمحاذاة على مستوى الحرف — من تلاوات الحصري والمنشاوي وعبد الباسط (صحيحةٌ بيقين) ومن تلاوات صاحب التطبيق (صحيحةٌ ومتعمَّدةُ الخطأ بتصريحه)',
    fields: ['src', 'truth', 'kind', 'name', 'word', 'ayah', 'symbols', 'ratio', 'prob', 'ms', 'startMs', 'pairRatio', 'dipDb', 'gapDb', 'gapMs', 'fitPeak', 'dipRel', 'kubra', 'atPause', 'wordAtPause', 'aaridh'],
    sites: out,
  }),
);
const n = (t: string) => out.filter((r) => r.truth === t).length;
console.log(`sites=${out.length} correct=${n('correct')} dropped=${n('dropped')} other=${n('other')}`);
