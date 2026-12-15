// before = Stage 2 audit run (branch 5cbe712); after = same rows, with the engine.ts hold.
import fs from 'node:fs'; import zlib from 'node:zlib';
const before = JSON.parse(zlib.gunzipSync(fs.readFileSync('/mnt/project-files/tajweed-validation/stage2/audit/charpath-108.json.gz')));
const after = [...JSON.parse(fs.readFileSync('charpath/outA.json')), ...JSON.parse(fs.readFileSync('charpath/outB.json'))];
const B = new Map(before.map(r => [r.name, r]));
let recs = 0, same = 0, siteChanges = [], otherDiff = [], held = 0, withSites = 0;
for (const a of after) {
  const b = B.get(a.name); recs++;
  if (!b) { otherDiff.push(a.name + ' missing before'); continue; }
  for (const k of ['skipped', 'pauses', 'uncertain', 'flags', 'withheld', 'alignFit', 'emphasis', 'words', 'optional'])
    if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) otherDiff.push(`${a.name} ${k}`);
  if (a.sites) withSites++;
  held += a.held ?? 0;
  const sa = a.sites ?? [], sb = b.sites ?? [];
  if (sa.length !== sb.length) { otherDiff.push(`${a.name} site count`); continue; }
  let changed = false;
  sa.forEach((s, i) => {
    const t = sb[i];
    if (JSON.stringify(s) === JSON.stringify(t)) return;
    changed = true;
    const keys = Object.keys({ ...s, ...t }).filter(k => JSON.stringify(s[k]) !== JSON.stringify(t[k]));
    siteChanges.push({ rec: a.name, w: s.w, word: a.words[s.w], kind: s.kind, name: s.name, keys, before: { atPause: t.atPause, verdict: t.verdict }, after: { atPause: s.atPause, verdict: s.verdict }, uncertain: a.uncertain });
  });
  if (!changed) same++;
}
console.log(JSON.stringify({ recs, withSites, recordsUnchanged: same, held, siteChanges, otherDiff }, null, 1));
