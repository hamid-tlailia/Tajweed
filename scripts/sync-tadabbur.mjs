#!/usr/bin/env node
// TAHQĪQ — التحقّق من ملفّات «تدبّر» المنقولة هنا، على إيداعٍ مثبَّت
//
// الضمان المُعلَن (انظر docs/TADABBUR-DIVERGENCE.md وscripts/tadabbur-pin.json):
//   ١) ملفّات data/phonetic الـ١١٤ مطابقةٌ بايتًا ببايت لنسختها في الإيداع المثبَّت.
//   ٢) الملفّان المفترقان (tajweed-worker.js وquran-asr-worker.js) = نسختُهما في
//      الإيداع المثبَّت + الرقعُ المسجَّلة بالترتيب، لا حرفَ زائدًا.
//   ٣) الأصلُ في «تدبّر» لم يتحرّك عن الإيداع المثبَّت في أيّ ملفٍّ مضمون.
// أيُّ اختلافٍ غيرِ مسجَّل، أو تحرّكٍ في الأصل، يُفشل الفحص. لا يُسكَت ليمرّ:
// إصلاحه قرارٌ من صاحب المستودع (نقلُ التغيير، أو تسجيلُه، أو نقلُ الإيداع المثبَّت).
//
// التشغيل: npm run sync:tadabbur -- /path/to/contemplating
//   TADABBUR_REF: المرجع الذي يُعدّ «الأصل الآن» (الافتراضي origin/HEAD ثم HEAD).
// يقرأ من كائنات git في «تدبّر» لا من ملفّات نسختها العاملة، ولا يكتب شيئًا فيها.

import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const MANIFEST = 'scripts/tadabbur-pin.json';
const PIN_RE = /^[0-9a-f]{40}$/;

const fail = [];
const sha = (b) => createHash('sha256').update(b).digest('hex');

const CANDIDATES = [
  process.argv[2],
  process.env.TADABBUR_DIR,
  path.resolve('../contemplating'),
  path.join(os.homedir(), 'hamid-tlailia/contemplating'),
  '/home/user/hamid-tlailia/contemplating',
].filter(Boolean);
const root = CANDIDATES.find((p) => fs.existsSync(path.join(p, '.git')));
if (!root) {
  console.error('لم يُوجد مستودع «تدبّر» (نسخة git). مرّر مساره:  npm run sync:tadabbur -- /path/to/contemplating');
  process.exit(2);
}

// git بلا صدفة، والمعاملات مصفوفة.
const git = (args, opts = {}) => execFileSync('git', ['-C', root, ...args], { maxBuffer: 64 << 20, ...opts });
const tryGit = (args) => { try { return git(args, { stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; } };

const m = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
const pin = m.pinnedCommit;
if (!PIN_RE.test(pin)) { console.error(`✘ الإيداع المثبَّت في ${MANIFEST} ليس hash كاملًا`); process.exit(1); }
if (!tryGit(['cat-file', '-e', `${pin}^{commit}`])) {
  console.error(`✘ الإيداع المثبَّت ${pin} ليس في نسخة «تدبّر» (${root}). اجلب تاريخها كاملًا (git fetch --unshallow).`);
  process.exit(1);
}
const refName = process.env.TADABBUR_REF || (tryGit(['rev-parse', '--verify', '-q', 'origin/HEAD']) ? 'origin/HEAD' : 'HEAD');
const ref = tryGit(['rev-parse', '--verify', '-q', `${refName}^{commit}`])?.toString().trim();
if (!ref) { console.error(`✘ المرجع ${refName} غير موجود في «تدبّر»`); process.exit(1); }

console.log(`«تدبّر»: ${root}`);
console.log(`الإيداع المثبَّت: ${pin}`);
console.log(`الأصل الآن (${refName}): ${ref}\n`);

const blobAt = (commit, p) => tryGit(['show', `${commit}:${p}`]);
const listAt = (commit, dir) =>
  (tryGit(['ls-tree', '-r', '--name-only', commit, '--', dir]) || Buffer.alloc(0)).toString().split('\n').filter(Boolean);

// ---- ١) الملفّات المطابقة
const { from, to, count } = m.identical;
const pinned = listAt(pin, from);
if (pinned.length !== count) fail.push(`${from}: في الإيداع المثبَّت ${pinned.length} ملفًّا، والمسجَّل ${count}`);
const hereNames = new Set(fs.existsSync(to) ? fs.readdirSync(to) : []);
let same = 0;
for (const src of pinned) {
  const name = src.slice(from.length);
  const dst = to + name;
  hereNames.delete(name);
  if (!fs.existsSync(dst)) { fail.push(`${dst}: ليس هنا`); continue; }
  if (sha(blobAt(pin, src)) === sha(fs.readFileSync(dst))) same++;
  else fail.push(`${dst}: اختلف عن الإيداع المثبَّت، وليس في السجلّ`);
}
for (const extra of hereNames) fail.push(`${to}${extra}: ملفٌّ هنا ليس في الإيداع المثبَّت`);
console.log(`✔ ${same} من ${pinned.length} ملفًّا مطابقًا بايتًا ببايت للإيداع المثبَّت`);

// ---- ٢) الملفّان المفترقان: الأصل المثبَّت + الرقع المسجَّلة = الملفّ هنا
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tadabbur-pin-'));
try {
  for (const d of m.diverged) {
    const base = blobAt(pin, d.source);
    if (!base) { fail.push(`${d.source}: ليس في الإيداع المثبَّت`); continue; }
    if (sha(base) !== d.sourceSha256AtPin) { fail.push(`${d.source}: بصمته في الإيداع المثبَّت لا تطابق المسجَّل`); continue; }
    const work = path.join(tmp, d.here);
    fs.mkdirSync(path.dirname(work), { recursive: true });
    fs.writeFileSync(work, base);
    let ok = true;
    for (const p of d.patches) {
      if (!fs.existsSync(p.file)) { fail.push(`${p.file}: الرقعة المسجَّلة مفقودة`); ok = false; break; }
      const body = fs.readFileSync(p.file);
      if (sha(body) !== p.sha256) { fail.push(`${p.file}: الرقعة تغيّرت عن بصمتها المسجَّلة (طلب #${p.pr})`); ok = false; break; }
      try {
        execFileSync('git', ['apply', '--whitespace=nowarn', path.resolve(p.file)], {
          cwd: tmp, stdio: ['ignore', 'ignore', 'pipe'],
          env: { ...process.env, GIT_CEILING_DIRECTORIES: path.dirname(tmp) },
        });
      } catch (e) {
        fail.push(`${p.file}: لا تنطبق على ما قبلها (طلب #${p.pr}): ${String(e.stderr || e.message).trim()}`);
        ok = false; break;
      }
    }
    if (!ok) continue;
    const expect = fs.readFileSync(work), actual = fs.existsSync(d.here) ? fs.readFileSync(d.here) : null;
    if (!actual) fail.push(`${d.here}: ليس هنا`);
    else if (sha(expect) !== sha(actual)) fail.push(`${d.here}: فيه اختلافٌ عن «تدبّر» غيرُ مسجَّل في ${m.ledger}`);
    else console.log(`✔ ${d.here} = ${d.source}@${pin.slice(0, 7)} + ${d.patches.length} رقعة مسجَّلة (الطلبات ${d.patches.map((p) => '#' + p.pr).join('، ')})`);
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

// ---- ٣) هل تحرّك الأصل عن الإيداع المثبَّت؟
const guarded = [...pinned, ...m.diverged.map((d) => d.source)];
const moved = [];
for (const p of guarded) {
  const a = blobAt(pin, p), b = blobAt(ref, p);
  if (!b) moved.push(`${p}: حُذف من الأصل`);
  else if (sha(a) !== sha(b)) moved.push(`${p}: تغيّر في الأصل`);
}
for (const p of listAt(ref, from)) if (!pinned.includes(p)) moved.push(`${p}: أُضيف في الأصل`);
if (moved.length) {
  const log = tryGit(['log', '--format=%h %ad %s', '--date=short', `${pin}..${ref}`, '--', ...guarded])?.toString().trim();
  fail.push(`الأصل في «تدبّر» تحرّك عن الإيداع المثبَّت:\n    ${moved.join('\n    ')}` + (log ? `\n    الإيداعات:\n      ${log.split('\n').join('\n      ')}` : ''));
} else console.log(`✔ الأصل (${refName}) لم يتحرّك عن الإيداع المثبَّت في أيّ ملفٍّ مضمون`);

if (fail.length) {
  console.error(`\n✘ ${fail.length}:\n  ` + fail.join('\n  '));
  console.error(
    '\nلا يُصلَح هذا بتعديل الرقع أو الإيداع المثبَّت ليمرّ الفحص. كلُّ ملفٍّ تحت ضمانٍ مُعلَن' +
    '\nلا يُعدَّل إلّا بوقوفٍ وسؤال (CLAUDE.md): اسأل صاحب المستودع، ثمّ سجِّل ما يقرّره في ' + m.ledger + '.'
  );
  process.exit(1);
}
console.log('\nالضمان قائم: المطابقُ مطابق، والمفترقُ مسجَّلٌ كلُّه، والأصلُ على الإيداع المثبَّت.');
