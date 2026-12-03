#!/usr/bin/env node
// TAHQĪQ — بناءُ «مكتبة دروس التجويد» من المصحف نفسه
//
// الأمثلةُ لا تُختلق ولا تُنسخ من كتاب: يُمرَّر المصحفُ كلُّه (٦٢٣٦ آية) على
// محرّك الأحكام في `src/lib/tajweed.ts` — وهو المحرّك الذي يُحكم به على تلاوة
// المستخدم نفسِها — فيُلتقط لكل حكمٍ أوضحُ شواهده: الكلمةُ بالرسم العثماني،
// وموضعُها (سورة:آية)، فيُسمع مثالُها بصوت القارئ المعتمد من المسار نفسه.
//
// المخرَج: public/lessons.json
// التشغيل: npm run lessons  (يعمل عبر tsx لأنه يستورد محرّك الأحكام نفسه)

import { readFileSync, writeFileSync } from 'node:fs';

const { analyzeTargetWords } = await import('../src/lib/tajweed.ts');
const quran = JSON.parse(readFileSync('public/quran.json', 'utf8'));

/** أبوابُ المكتبة، وأحكامُ كلّ باب بأسمائها كما يُخرجها المحرّك */
const CHAPTERS = [
  {
    id: 'noon',
    title: 'أحكام النون الساكنة والتنوين',
    hint: 'الإظهار · الإدغام · الإقلاب · الإخفاء',
    letter: 'ن',
    rules: ['إظهار حلقي', 'إظهار داخل الكلمة', 'إظهار نون «يسٓ» و«نٓ»', 'إدغام بغُنّة', 'إدغام بغير غُنّة', 'إدغام متماثل صغير', 'إقلاب', 'إقلاب (داخل الكلمة)', 'إخفاء', 'إخفاء داخل الكلمة', 'غُنَّة الإخفاء', 'غُنَّة الإدغام', 'غُنَّة الإقلاب'],
  },
  {
    id: 'meem',
    title: 'أحكام الميم الساكنة',
    hint: 'الإخفاء الشفوي · الإدغام الشفوي · الإظهار الشفوي',
    letter: 'م',
    rules: ['إخفاء شفوي', 'غُنَّة الإخفاء الشفوي', 'إدغام شفوي', 'إظهار شفوي'],
  },
  {
    id: 'madd',
    title: 'أحكام المدود',
    hint: 'الطبيعي · المتصل · المنفصل · اللازم · البدل · الصلة',
    letter: 'ا',
    rules: ['مَدٌّ طَبِيعِي', 'مَدٌّ وَاجِبٌ مُتَّصِل', 'مَدٌّ جَائِزٌ مُنْفَصِل', 'مَدُّ الْبَدَل', 'مَدُّ الصِّلَة الصُّغْرَى', 'مَدُّ الصِّلَة الْكُبْرَى', 'مَدٌّ لَازِمٌ كَلِمِيٌّ مُثَقَّل', 'مَدٌّ لَازِمٌ كَلِمِيٌّ مُخَفَّف', 'مَدٌّ لَازِمٌ حَرْفِيٌّ مُثَقَّل', 'مَدٌّ لَازِمٌ حَرْفِيٌّ مُخَفَّف', 'مَدٌّ طَبِيعِيٌّ حَرْفِيّ', 'غُنّة مَدِّية'],
  },
  { id: 'raa', title: 'أحكام الراء', hint: 'التفخيم · الترقيق · ما يجوز فيه الوجهان', letter: 'ر', rules: ['راء مفخَّمة', 'راء مرقَّقة', 'راء يجوز فيها الوجهان'] },
  {
    id: 'tafkhim',
    title: 'التفخيم والترقيق',
    hint: 'حروف الاستعلاء · لام لفظ الجلالة',
    letter: 'ص',
    rules: ['حرف استعلاء (تفخيم)', 'لام الجلالة مفخَّمة', 'لام الجلالة مرقَّقة'],
  },
  {
    id: 'letters',
    title: 'صفات الحروف ومخارجها',
    hint: 'القلقلة · اللام الشمسيّة والقمريّة',
    letter: 'ق',
    rules: ['قَلْقَلَة صغرى', 'قَلْقَلَة كبرى (عند الوقف)', 'لاَم شمسيّة', 'لاَم قَمَريّة'],
  },
  {
    id: 'waqf',
    title: 'أحكام الوقف والابتداء',
    hint: 'العارض للسكون · مدّ اللين · مدّ العوض · القلقلة الكبرى',
    letter: 'ۘ',
    rules: ['مَدٌّ عَارِضٌ لِلسُّكُون (عند الوقف)', 'مَدُّ اللِّين (عند الوقف)', 'مَدُّ لِينٍ لَازِم (عَيْن)', 'مَدُّ الْعِوَض (عند الوقف على التنوين)'],
  },
];

/** كل حكمٍ وُجد في المصحف: اسمُه وشرحُه وشواهدُه */
const found = new Map();
let scanned = 0;
for (const s of quran.surahs) {
  for (const a of s.ayahs) {
    const clean = String(a.text).replace(/[ ⁠‌﻿]/g, '');
    const words = clean.split(/\s+/).filter((w) => /[ء-ي]/.test(w)).map((w) => ({ word: w, ayah: a.n }));
    if (!words.length) continue;
    scanned++;
    let tjs;
    try { tjs = analyzeTargetWords(words, 'hafs', 'tartil'); } catch { continue; }
    tjs.forEach((t, i) => {
      for (const r of t.rules ?? []) {
        if (!r?.label) continue;
        let e = found.get(r.label);
        if (!e) { e = { label: r.label, note: r.note || '', examples: [] }; found.set(r.label, e); }
        if (!e.note && r.note) e.note = r.note;
        // شواهدُ من سورٍ قصيرةٍ معروفة أولًا: أيسرُ على المتعلّم وأقصرُ صوتًا
        if (e.examples.length < 80) e.examples.push({ w: words[i].word, s: s.id, a: a.n, sn: s.name, short: s.ayahs.length <= 20 });
      }
    });
  }
}

const pick = (label) => {
  const e = found.get(label);
  if (!e) return null;
  const ex = [...e.examples].sort((x, y) => Number(y.short) - Number(x.short) || x.s - y.s);
  const seen = new Set();
  const out = [];
  for (const x of ex) {
    const k = x.w.replace(/[^ء-ي]/g, '');
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ word: x.w, surah: x.s, ayah: x.a, surahName: x.sn });
    if (out.length === 6) break;
  }
  return { label: e.label, note: e.note, examples: out };
};

const used = new Set();
const chapters = CHAPTERS.map((c) => {
  const lessons = c.rules.map((l) => { used.add(l); return pick(l); }).filter((x) => x && x.examples.length);
  return { id: c.id, title: c.title, hint: c.hint, letter: c.letter, lessons };
}).filter((c) => c.lessons.length);

const out = {
  built: new Date().toISOString().slice(0, 10),
  source: 'محرّك الأحكام في src/lib/tajweed.ts على مصحف public/quran.json',
  scanned,
  chapters,
};
writeFileSync('public/lessons.json', JSON.stringify(out));
const missed = [...found.keys()].filter((l) => !used.has(l));
console.log(`✔ ${scanned} آية · ${chapters.length} بابًا · ${chapters.reduce((n, c) => n + c.lessons.length, 0)} درسًا`);
if (missed.length) console.log(`  أحكامٌ خارج الأبواب (${missed.length}): ${missed.join('، ')}`);
for (const c of chapters) console.log(`  ${c.title}: ${c.lessons.map((l) => `${l.label}(${l.examples.length})`).join('، ')}`);
