#!/usr/bin/env node
// TAHQĪQ — التحقّق من أنّ محرّكي «تدبّر» منقولان هنا بلا تغيير
//
// محرّكُ السماع (quran-asr-worker.js) ومحرّكُ الحروف والحركات (tajweed-worker.js)
// ومراجعُ الآيات الصوتية (data/phonetic) منقولةٌ من مستودع «تدبّر» **بايتًا
// ببايت**، ليبقى التطبيقان على محرّكٍ واحد: ما يُصلَح هناك يُجلب هنا بـcp لا
// بتحريرٍ يدويّ. وهذا يكشف أيَّ انحراف.
//
// التشغيل: npm run sync:tadabbur -- /path/to/contemplating
// وبلا مسار: يُجرَّب ../contemplating و~/hamid-tlailia/contemplating.

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CANDIDATES = [
  process.argv[2],
  path.resolve('../contemplating'),
  path.join(os.homedir(), 'hamid-tlailia/contemplating'),
  '/home/user/hamid-tlailia/contemplating',
].filter(Boolean);

const root = CANDIDATES.find((p) => fs.existsSync(path.join(p, 'js/quran-asr-worker.js')));
if (!root) {
  console.error('لم يُوجد مستودع «تدبّر». مرّر مساره:  npm run sync:tadabbur -- /path/to/contemplating');
  process.exit(2);
}
console.log(`«تدبّر»: ${root}\n`);

const sum = (p) => createHash('sha256').update(fs.readFileSync(p)).digest('hex').slice(0, 12);
const PAIRS = [
  ['js/quran-asr-worker.js', 'public/quran-asr-worker.js'],
  ['js/tajweed-worker.js', 'public/tajweed-worker.js'],
];
for (const f of fs.readdirSync(path.join(root, 'data/phonetic')).sort()) {
  PAIRS.push([`data/phonetic/${f}`, `public/data/phonetic/${f}`]);
}

let same = 0;
const bad = [];
for (const [a, b] of PAIRS) {
  const src = path.join(root, a);
  if (!fs.existsSync(src)) { bad.push(`${a}: ليس في «تدبّر»`); continue; }
  if (!fs.existsSync(b)) { bad.push(`${b}: ليس هنا`); continue; }
  if (sum(src) === sum(b)) same++;
  else bad.push(`${b}: اختلف (${sum(src)} ≠ ${sum(b)})`);
}
console.log(`✔ ${same} ملفًّا مطابقًا بايتًا ببايت`);
if (bad.length) {
  console.error(`\n✘ ${bad.length}:\n  ` + bad.join('\n  '));
  console.error('\nالإصلاح: انسخ من «تدبّر» (cp)، ولا تُحرِّر النسخة هنا ولا هناك.');
  process.exit(1);
}
console.log('المحرّكان ومراجعُهما كما في «تدبّر» بلا تغيير.');
